import type { ResolvedWebsite } from "../actions/driver";
import type { ActionPlanEnvelope } from "../actions/schema";

export type ProviderId = "mock" | "gemini" | "groq";

export type ProviderErrorCode =
  | "AUTH_FAILED"
  | "RATE_LIMITED"
  | "NETWORK_ERROR"
  | "MALFORMED_OUTPUT"
  | "NOT_CONFIGURED"
  | "UNKNOWN";

export class ProviderError extends Error {
  readonly code: ProviderErrorCode;
  readonly retryable: boolean;

  constructor(code: ProviderErrorCode, message: string, retryable = false) {
    super(message);
    this.name = "ProviderError";
    this.code = code;
    this.retryable = retryable;
  }
}

export interface PageSummaryContext {
  tabId: number;
  url: string;
  title: string;
  interactiveElements: Array<{
    tag: string;
    role: string;
    text: string;
    placeholder: string;
  }>;
}

export interface ToolDefinition {
  name:
    | "open_tab"
    | "search_web"
    | "close_ORBI_tab"
    | "open_desktop_app"
    | "inspect_page"
    | "click_element"
    | "type_text"
    | "scroll_page";
  description: string;
  parameters: Record<string, string>;
}

export interface GeneratePlanInput {
  userRequest: string;
  availableTools: ToolDefinition[];
  systemInstruction: string;
  orbiOpenTabIds?: number[];
  activePageContext?: PageSummaryContext | null;
  runningDesktopApps?: string[];
  repairFeedback?: string;
  resolveWebsiteUrl?: (query: string) => Promise<ResolvedWebsite>;
}

export interface ProviderConnectionResult {
  ok: boolean;
  message: string;
}

export interface ProviderCredentialStatus {
  providerId: ProviderId;
  configured: boolean;
  source: "mock" | "keyring" | "env" | "none";
  maskedHint: string | null;
}

export interface LLMProvider {
  id: ProviderId;
  displayName: string;
  model: string;
  generateActionPlan(input: GeneratePlanInput): Promise<unknown>;
  testConnection(): Promise<ProviderConnectionResult>;
}

export interface NormalizedPlanResult {
  plan: ActionPlanEnvelope;
  repaired: boolean;
}
