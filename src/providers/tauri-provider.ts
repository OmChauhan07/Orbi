import { invoke } from "@tauri-apps/api/core";
import {
  ProviderError,
  type GeneratePlanInput,
  type LLMProvider,
  type ProviderConnectionResult,
  type ProviderCredentialStatus,
  type ProviderErrorCode,
  type ProviderId,
} from "./types";

export const PROVIDER_MODELS: Record<ProviderId, readonly string[]> = {
  mock: ["orbi-mock-v1"],
  gemini: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
  groq: [
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant",
    "meta-llama/llama-4-scout-17b-16e-instruct",
  ],
};

interface RawProviderError {
  code?: string;
  message?: string;
  retryable?: boolean;
}

export function parseRustProviderError(err: unknown): ProviderError {
  const rawString = typeof err === "string" ? err : err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(rawString) as RawProviderError;
    const validCodes: ProviderErrorCode[] = [
      "AUTH_FAILED",
      "RATE_LIMITED",
      "NETWORK_ERROR",
      "MALFORMED_OUTPUT",
      "NOT_CONFIGURED",
      "UNKNOWN",
    ];
    const code = validCodes.includes(parsed.code as ProviderErrorCode)
      ? (parsed.code as ProviderErrorCode)
      : "UNKNOWN";
    return new ProviderError(
      code,
      parsed.message ?? "Provider request failed.",
      Boolean(parsed.retryable),
    );
  } catch {
    return new ProviderError("UNKNOWN", rawString || "Provider request failed.", false);
  }
}

/**
 * Provider adapter delegating Gemini & Groq calls to the trusted Rust Tauri layer (NFR-006).
 */
export class TauriLLMProvider implements LLMProvider {
  readonly id: "gemini" | "groq";
  readonly displayName: string;
  model: string;

  constructor(id: "gemini" | "groq", model?: string) {
    this.id = id;
    this.displayName = id === "gemini" ? "Google Gemini" : "Groq";
    this.model = model ?? PROVIDER_MODELS[id][0] ?? "";
  }

  async generateActionPlan(input: GeneratePlanInput): Promise<unknown> {
    try {
      return await invoke<unknown>("generate_provider_action_plan", {
        request: {
          providerId: this.id,
          model: this.model,
          userRequest: input.userRequest,
          systemInstruction: input.systemInstruction,
          availableTools: input.availableTools.map((tool) => ({
            name: tool.name,
            description: tool.description,
          })),
          orbiOpenTabIds: input.orbiOpenTabIds ?? [],
          runningDesktopApps: input.runningDesktopApps ?? [],
          activePageContext: input.activePageContext ?? null,
          repairFeedback: input.repairFeedback ?? null,
        },
      });
    } catch (err) {
      throw parseRustProviderError(err);
    }
  }

  async testConnection(): Promise<ProviderConnectionResult> {
    return invoke<ProviderConnectionResult>("test_provider_connection", {
      providerId: this.id,
      model: this.model,
    });
  }
}

export async function getProviderCredentialStatus(
  providerId: "gemini" | "groq",
): Promise<ProviderCredentialStatus> {
  return invoke<ProviderCredentialStatus>("get_provider_credential_status", {
    providerId,
  });
}

export async function saveProviderApiKey(
  providerId: "gemini" | "groq",
  apiKey: string,
): Promise<void> {
  await invoke("save_provider_api_key", { providerId, apiKey });
}

export async function deleteProviderApiKey(providerId: "gemini" | "groq"): Promise<void> {
  await invoke("delete_provider_api_key", { providerId });
}

/**
 * Optional local/OpenAI-compatible endpoint adapter interface for Phase 4+ extensibility (e.g. Ollama).
 */
export class OpenAICompatibleLocalProvider implements LLMProvider {
  readonly id = "mock" as const;
  readonly displayName: string;
  model: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: {
    displayName?: string;
    baseUrl: string;
    model: string;
    fetchImpl?: typeof fetch;
  }) {
    this.displayName = config.displayName ?? "Local OpenAI-Compatible";
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.model = config.model;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async generateActionPlan(input: GeneratePlanInput): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: input.systemInstruction },
            { role: "user", content: input.userRequest },
          ],
        }),
      });
    } catch (err) {
      throw new ProviderError(
        "NETWORK_ERROR",
        `Failed to reach local endpoint ${this.baseUrl}: ${err instanceof Error ? err.message : String(err)}`,
        true,
      );
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new ProviderError("AUTH_FAILED", "Local endpoint authentication failed.", false);
      }
      if (response.status === 429) {
        throw new ProviderError("RATE_LIMITED", "Local endpoint rate limit reached.", false);
      }
      throw new ProviderError(
        "NETWORK_ERROR",
        `Local endpoint returned HTTP ${response.status}`,
        response.status >= 500,
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      throw new ProviderError("MALFORMED_OUTPUT", "Empty response from local endpoint.", false);
    }

    try {
      return JSON.parse(content);
    } catch {
      throw new ProviderError("MALFORMED_OUTPUT", "Local endpoint did not return valid JSON.", false);
    }
  }

  async testConnection(): Promise<ProviderConnectionResult> {
    try {
      const resp = await this.fetchImpl(`${this.baseUrl}/v1/models`);
      return resp.ok
        ? { ok: true, message: `Connected to ${this.baseUrl}` }
        : { ok: false, message: `Endpoint returned HTTP ${resp.status}` };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Failed to reach endpoint",
      };
    }
  }
}
