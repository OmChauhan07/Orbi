import { describe, expect, it } from "vitest";
import {
  OpenAICompatibleLocalProvider,
  parseRustProviderError,
} from "../../src/providers/tauri-provider";
import { MAX_HISTORY_ENTRIES, OrbiLocalStore } from "../../src/storage/local-store";
import {
  VoiceController,
  type SpeechRecognitionLike,
} from "../../src/voice/voice-controller";

describe("providers, local store, and voice controller", () => {
  it("parses structured Rust provider errors cleanly", () => {
    const rateErr = parseRustProviderError(
      JSON.stringify({ code: "RATE_LIMITED", message: "429 quota", retryable: false }),
    );
    expect(rateErr.code).toBe("RATE_LIMITED");
    expect(rateErr.retryable).toBe(false);

    const netErr = parseRustProviderError(
      JSON.stringify({ code: "NETWORK_ERROR", message: "timeout", retryable: true }),
    );
    expect(netErr.code).toBe("NETWORK_ERROR");
    expect(netErr.retryable).toBe(true);
  });

  it("normalizes OpenAI-compatible local endpoint output and errors", async () => {
    const okProvider = new OpenAICompatibleLocalProvider({
      baseUrl: "http://127.0.0.1:11434",
      model: "llama3.2",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    summary: "Open Claude",
                    needsClarification: false,
                    actions: [
                      {
                        id: "act-1",
                        tool: "open_tab",
                        args: { url: "https://claude.ai" },
                        reason: "Open Claude",
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
    });

    const plan = (await okProvider.generateActionPlan({
      userRequest: "Open Claude",
      availableTools: [],
      systemInstruction: "Plan",
    })) as { summary: string };
    expect(plan.summary).toBe("Open Claude");

    const authFailProvider = new OpenAICompatibleLocalProvider({
      baseUrl: "http://127.0.0.1:11434",
      model: "llama3.2",
      fetchImpl: async () => new Response("Unauthorized", { status: 401 }),
    });

    await expect(
      authFailProvider.generateActionPlan({
        userRequest: "Open Claude",
        availableTools: [],
        systemInstruction: "Plan",
      }),
    ).rejects.toThrow("authentication failed");
  });

  it("bounds history to MAX_HISTORY_ENTRIES and clears it on request (FR-021)", () => {
    const store = new OrbiLocalStore();
    for (let i = 0; i < MAX_HISTORY_ENTRIES + 10; i++) {
      store.appendHistory({
        id: `run-${i}`,
        timestampIso: new Date().toISOString(),
        userRequest: `Task ${i}`,
        providerId: "mock",
        model: "orbi-mock-v1",
        summary: "Summary",
        outcome: "completed",
        steps: [],
      });
    }

    expect(store.loadHistory()).toHaveLength(MAX_HISTORY_ENTRIES);
    store.clearHistory();
    expect(store.loadHistory()).toHaveLength(0);
  });

  it("handles voice input gracefully when unsupported or active", () => {
    const unsupported = new VoiceController(null);
    expect(unsupported.isSupported()).toBe(false);
    let capturedError = "";
    expect(
      unsupported.startClickToTalk({
        onInterim: () => {},
        onFinal: () => {},
        onError: (msg) => {
          capturedError = msg;
        },
        onListeningChange: () => {},
      }),
    ).toBe(false);
    expect(capturedError).toContain("unavailable");

    class FakeSpeech implements SpeechRecognitionLike {
      continuous = false;
      interimResults = false;
      lang = "en-US";
      onresult: SpeechRecognitionLike["onresult"] = null;
      onerror: SpeechRecognitionLike["onerror"] = null;
      onend: SpeechRecognitionLike["onend"] = null;
      start(): void {
        this.onresult?.({
          results: [{ isFinal: true, 0: { transcript: "Open Claude" } }],
        });
        this.onend?.();
      }
      stop(): void {
        this.onend?.();
      }
      abort(): void {}
    }

    const supported = new VoiceController(FakeSpeech);
    expect(supported.isSupported()).toBe(true);
    let finalTranscript = "";
    const states: boolean[] = [];
    supported.startClickToTalk({
      onInterim: () => {},
      onFinal: (txt) => {
        finalTranscript = txt;
      },
      onError: () => {},
      onListeningChange: (listening) => states.push(listening),
    });

    expect(finalTranscript).toBe("Open Claude");
    expect(states).toEqual([true, false]);
  });
});
