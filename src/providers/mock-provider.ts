import {
  ProviderError,
  type GeneratePlanInput,
  type LLMProvider,
  type ProviderConnectionResult,
} from "./types";

const KNOWN_SERVICE_URLS: Record<string, string> = {
  claude: "https://claude.ai",
  chatgpt: "https://chatgpt.com",
  gemini: "https://gemini.google.com",
  github: "https://github.com",
  google: "https://www.google.com",
  youtube: "https://www.youtube.com",
  langgraph: "https://langchain-ai.github.io/langgraph/",
  fastapi: "https://fastapi.tiangolo.com/",
  tauri: "https://v2.tauri.app/",
};

export interface MockProviderOptions {
  model?: string;
  simulateError?: ProviderError | null;
  simulateMalformedOnce?: boolean;
  simulateAlwaysMalformed?: boolean;
}

/**
 * Deterministic offline LLM provider for Phase 1 UI/orchestrator verification and unit tests.
 */
export class MockProvider implements LLMProvider {
  readonly id = "mock" as const;
  readonly displayName = "Mock Provider (Offline)";
  model: string;

  private options: MockProviderOptions;
  private malformedCount = 0;

  constructor(options: MockProviderOptions = {}) {
    this.model = options.model ?? "orbi-mock-v1";
    this.options = options;
  }

  setOptions(next: MockProviderOptions): void {
    this.options = next;
    this.malformedCount = 0;
  }

  async testConnection(): Promise<ProviderConnectionResult> {
    if (this.options.simulateError) {
      return { ok: false, message: this.options.simulateError.message };
    }
    return { ok: true, message: `Mock provider ready (${this.model}).` };
  }

  async generateActionPlan(input: GeneratePlanInput): Promise<unknown> {
    if (this.options.simulateError) {
      throw this.options.simulateError;
    }

    if (this.options.simulateAlwaysMalformed) {
      return { invalid: true, actions: "not-an-array" };
    }

    if (this.options.simulateMalformedOnce && this.malformedCount === 0 && !input.repairFeedback) {
      this.malformedCount += 1;
      return { summary: "Broken draft", wrongField: 123 };
    }

    const request = input.userRequest.trim();
    const lower = request.toLowerCase();

    if (!request || lower === "open something" || lower === "help") {
      return {
        summary: "Request needs clarification before creating browser actions.",
        actions: [],
        needsClarification: true,
        clarificationQuestion:
          "Which website would you like me to open, or what should I search Google for?",
      };
    }

    if (lower.includes("close") && lower.includes("tab")) {
      const openIds = input.orbiOpenTabIds ?? [];
      const latestTabId = openIds.at(-1);
      if (!latestTabId) {
        return {
          summary: "No ORBI-created tabs are open in this session.",
          actions: [],
          needsClarification: true,
          clarificationQuestion:
            "ORBI has no open tabs from this session to close. Would you like to open a site instead?",
        };
      }
      return {
        summary: `Close ORBI session tab #${latestTabId}.`,
        needsClarification: false,
        actions: [
          {
            id: "act-1",
            tool: "close_ORBI_tab",
            args: { tabId: latestTabId },
            reason: "Close the most recent tab created by ORBI in this session",
          },
        ],
      };
    }

    if (lower.startsWith("search ") || lower.includes("search google for")) {
      const query = request
        .replace(/^search\s+(google\s+for\s+)?/i, "")
        .replace(/^google\s+/i, "")
        .trim();
      const safeQuery = query || request;
      return {
        summary: `Search Google for "${safeQuery}".`,
        needsClarification: false,
        actions: [
          {
            id: "act-1",
            tool: "search_web",
            args: { query: safeQuery },
            reason: `Search Google for ${safeQuery}`,
          },
        ],
      };
    }

    const matchedUrls: Array<{ label: string; url: string }> = [];
    for (const [key, url] of Object.entries(KNOWN_SERVICE_URLS)) {
      if (lower.includes(key)) {
        matchedUrls.push({ label: key, url });
      }
    }

    const urlMatches = request.match(/https?:\/\/[^\s,]+/gi) ?? [];
    for (const rawUrl of urlMatches) {
      matchedUrls.push({ label: rawUrl, url: rawUrl });
    }

    if (matchedUrls.length > 0) {
      const limited = matchedUrls.slice(0, 5);
      return {
        summary: `Open ${limited.map((item) => item.label).join(", ")} in Chrome.`,
        needsClarification: false,
        actions: limited.map((item, idx) => ({
          id: `act-${idx + 1}`,
          tool: "open_tab",
          args: { url: item.url, active: idx === limited.length - 1 },
          reason: `Open ${item.label} in a new Chrome tab`,
        })),
      };
    }

    if (lower.includes("delete") || lower.includes("purchase") || lower.includes("submit form")) {
      return {
        summary: "Requested operation is outside ORBI V1 capabilities.",
        actions: [],
        needsClarification: true,
        clarificationQuestion:
          "ORBI V1 only supports opening tabs, searching Google, and closing ORBI-created tabs. Would you like to open the site instead?",
      };
    }

    return {
      summary: `Search Google for "${request}".`,
      needsClarification: false,
      actions: [
        {
          id: "act-1",
          tool: "search_web",
          args: { query: request },
          reason: `Search Google for "${request}"`,
        },
      ],
    };
  }
}

export { ProviderError };
