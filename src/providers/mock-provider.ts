import { MAX_V1_ACTIONS, parseSafeHttpUrl, type AllowlistedDesktopAppId } from "../actions/schema";
import {
  ProviderError,
  type GeneratePlanInput,
  type LLMProvider,
  type ProviderConnectionResult,
} from "./types";

const KNOWN_SERVICE_URLS: Record<string, string> = {
  claude: "https://claude.ai",
  anthropic: "https://www.anthropic.com",
  chatgpt: "https://chatgpt.com",
  openai: "https://platform.openai.com",
  gemini: "https://gemini.google.com",
  supabase: "https://supabase.com",
  firebase: "https://firebase.google.com",
  vercel: "https://vercel.com",
  netlify: "https://www.netlify.com",
  notion: "https://www.notion.so",
  linear: "https://linear.app",
  figma: "https://www.figma.com",
  github: "https://github.com",
  gitlab: "https://gitlab.com",
  google: "https://www.google.com",
  youtube: "https://www.youtube.com",
  reddit: "https://www.reddit.com",
  wikipedia: "https://www.wikipedia.org",
  stackoverflow: "https://stackoverflow.com",
  "stack overflow": "https://stackoverflow.com",
  langgraph: "https://langchain-ai.github.io/langgraph/",
  fastapi: "https://fastapi.tiangolo.com/",
  tauri: "https://v2.tauri.app/",
  cloudflare: "https://www.cloudflare.com",
  aws: "https://aws.amazon.com",
  azure: "https://azure.microsoft.com",
  docker: "https://www.docker.com",
  npm: "https://www.npmjs.com",
  pypi: "https://pypi.org",
  mdn: "https://developer.mozilla.org",
  neon: "https://neon.tech",
  neondb: "https://neon.tech",
  "neon db": "https://neon.tech",
  mongodb: "https://www.mongodb.com",
  postgresql: "https://www.postgresql.org",
  postgres: "https://www.postgresql.org",
  redis: "https://redis.io",
};

const DESKTOP_APP_ALIASES: Array<{ pattern: RegExp; appId: AllowlistedDesktopAppId; label: string }> = [
  { pattern: /\b(google\s+chrome|chrome)\b/i, appId: "chrome", label: "Google Chrome" },
  { pattern: /\b(visual\s+studio\s+code|vs\s*code|vscode)\b/i, appId: "vscode", label: "VS Code" },
  { pattern: /\bnotepad\b/i, appId: "notepad", label: "Notepad" },
  { pattern: /\b(calculator|calc)\b/i, appId: "calculator", label: "Calculator" },
  { pattern: /\b(windows\s+terminal|terminal|wt)\b/i, appId: "terminal", label: "Windows Terminal" },
  { pattern: /\b(file\s+explorer|explorer)\b/i, appId: "explorer", label: "File Explorer" },
  { pattern: /\b(microsoft\s+edge|edge)\b/i, appId: "edge", label: "Microsoft Edge" },
];

export interface MockProviderOptions {
  model?: string;
  simulateError?: ProviderError | null;
  simulateMalformedOnce?: boolean;
  simulateAlwaysMalformed?: boolean;
}

/**
 * Splits multi-target user commands (e.g., "open supabase and node DB in diffrent tabs")
 * into clean individual targets while tolerating common spelling variations.
 */
export function extractMultiTargets(rawRequest: string): {
  mode: "open" | "search";
  targets: string[];
} {
  const trimmed = rawRequest.trim();
  const isSearchMode = /^\s*search\b/i.test(trimmed);

  let cleaned = trimmed
    .replace(/^(please\s+)?(can\s+you\s+)?/i, "")
    .replace(/^(open|launch|start|load|go\s+to|visit|search(\s+google)?(\s+for)?)\s+/i, "")
    .replace(
      /\s+(?:in|on|into|with)\s+(?:a\s+|an\s+|two\s+|three\s+|four\s+|five\s+|its\s+)?(?:own\s+)?(?:dif+e?r[ae]?nt|sep[ae]?r[ae]?te|new|other|another|individual|each|multiple)\s+tabs?(?:\s+(?:in|on)\s+(?:google\s+)?chrome)?[.!?]*$/i,
      "",
    )
    .replace(/\s+(?:in|on|into)\s+(?:a\s+)?(?:new\s+)?tabs?(?:\s+(?:in|on)\s+(?:google\s+)?chrome)?[.!?]*$/i, "")
    .replace(/\s+(?:in|on)\s+(?:google\s+)?chrome[.!?]*$/i, "")
    .replace(/[.!?]+$/g, "")
    .trim();

  // Handle patterns like "chrome and open supabase, firebase"
  cleaned = cleaned.replace(/\band\s+(open|launch|search(\s+for)?)\s+/gi, ", ");

  const rawParts = cleaned
    .split(/\s*(?:,|\band\b|&|\+)\s*/i)
    .map((part) =>
      part
        .replace(/^(?:the\s+)?(?:official\s+)?/i, "")
        .replace(/\s+(?:website|site|app|docs|documentation)$/i, "")
        .trim(),
    )
    .filter((part) => part.length > 0);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const part of rawParts) {
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(part);
    }
  }

  return {
    mode: isSearchMode ? "search" : "open",
    targets: unique,
  };
}

function matchDesktopApp(target: string): { appId: AllowlistedDesktopAppId; label: string } | null {
  for (const entry of DESKTOP_APP_ALIASES) {
    if (entry.pattern.test(target) && target.replace(entry.pattern, "").trim().length === 0) {
      return { appId: entry.appId, label: entry.label };
    }
  }
  return null;
}

function resolveKnownServiceUrl(target: string): string | null {
  const normalized = target.trim().toLowerCase().replace(/\s+/g, " ");
  if (KNOWN_SERVICE_URLS[normalized]) {
    return KNOWN_SERVICE_URLS[normalized];
  }
  return null;
}

/**
 * Deterministic offline LLM provider for testing, mock workflows, and fallback reliability.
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
    const runningApps = new Set((input.runningDesktopApps ?? []).map((a) => a.toLowerCase()));

    if (!request || lower === "open something" || lower === "help") {
      return {
        summary: "Request needs clarification before creating actions.",
        actions: [],
        needsClarification: true,
        clarificationQuestion:
          "Which website or allowlisted app would you like me to open, or what should I search Google for?",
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

    if (lower.includes("delete") || lower.includes("purchase") || lower.includes("submit form")) {
      return {
        summary: "Requested operation is outside ORBI allowlisted capabilities.",
        actions: [],
        needsClarification: true,
        clarificationQuestion:
          "ORBI only supports opening tabs, searching Google, closing ORBI-created tabs, and opening allowlisted desktop apps. Would you like to open a website instead?",
      };
    }

    const { mode, targets } = extractMultiTargets(request);
    const hasOpenOrSearchIntent =
      /^(open|launch|start|load|go\s+to|visit|search)\b/i.test(request) ||
      targets.length > 1;

    if (hasOpenOrSearchIntent && targets.length > 0) {
      const actions: Array<Record<string, unknown>> = [];
      const labels: string[] = [];

      for (const target of targets) {
        if (actions.length >= MAX_V1_ACTIONS) break;

        const desktopMatch = mode === "open" ? matchDesktopApp(target) : null;
        if (desktopMatch) {
          const isVisible = runningApps.has(desktopMatch.appId);
          labels.push(desktopMatch.label);
          actions.push({
            id: `act-${actions.length + 1}`,
            tool: "open_desktop_app",
            args: { appId: desktopMatch.appId },
            reason: isVisible
              ? `${desktopMatch.label} is open on screen; focus/connect it`
              : `Launch ${desktopMatch.label} on desktop`,
          });
          continue;
        }

        const directUrl = parseSafeHttpUrl(target);
        if (directUrl && mode === "open") {
          labels.push(directUrl.hostname);
          actions.push({
            id: `act-${actions.length + 1}`,
            tool: "open_tab",
            args: { url: directUrl.href, active: true },
            reason: `Open ${directUrl.href} in a new Chrome tab`,
          });
          continue;
        }

        if (mode === "open" && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(target)) {
          const domainUrl = parseSafeHttpUrl(`https://${target}`);
          if (domainUrl) {
            labels.push(domainUrl.hostname);
            actions.push({
              id: `act-${actions.length + 1}`,
              tool: "open_tab",
              args: { url: domainUrl.href, active: true },
              reason: `Open ${domainUrl.href} in a new Chrome tab`,
            });
            continue;
          }
        }

        const knownUrl = mode === "open" ? resolveKnownServiceUrl(target) : null;
        if (knownUrl) {
          labels.push(target);
          actions.push({
            id: `act-${actions.length + 1}`,
            tool: "open_tab",
            args: { url: knownUrl, active: true },
            reason: `Open ${target} (${knownUrl}) in a separate Chrome tab`,
          });
          continue;
        }

        if (mode === "open" && input.resolveWebsiteUrl) {
          try {
            const resolved = await input.resolveWebsiteUrl(target);
            if (resolved.method !== "search_fallback" && parseSafeHttpUrl(resolved.url)) {
              labels.push(target);
              actions.push({
                id: `act-${actions.length + 1}`,
                tool: "open_tab",
                args: { url: resolved.url, active: true },
                reason: `Resolved ${target} to ${resolved.url} and opening in a separate tab`,
              });
              continue;
            }
          } catch {
            // Fall through to clean per-target search_web
          }
        }

        labels.push(target);
        actions.push({
          id: `act-${actions.length + 1}`,
          tool: "search_web",
          args: { query: target },
          reason: `Search Google for "${target}" in a separate Chrome tab`,
        });
      }

      if (actions.length > 0) {
        return {
          summary: `Detected ${actions.length} target(s) (${labels.join(", ")}) — executing ${actions.length} separate action(s).`,
          needsClarification: false,
          actions,
        };
      }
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
