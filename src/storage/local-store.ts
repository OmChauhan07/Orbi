import type { ExecutionRunReport } from "../agent/orchestrator";
import type { ProviderId } from "../providers/types";

export const MAX_HISTORY_ENTRIES = 50;
const PREFS_KEY = "orbi.preferences.v1";
const HISTORY_KEY = "orbi.history.v1";

export interface OrbiPreferences {
  selectedProvider: ProviderId;
  selectedModels: Record<ProviderId, string>;
  voiceEnabled: boolean;
  voiceConsentAccepted: boolean;
  speakResponses: boolean;
  voiceAutoConfirm: boolean;
}

export const DEFAULT_PREFERENCES: OrbiPreferences = {
  selectedProvider: "mock",
  selectedModels: {
    mock: "orbi-mock-v1",
    gemini: "gemini-2.5-flash",
    groq: "llama-3.3-70b-versatile",
  },
  voiceEnabled: false,
  voiceConsentAccepted: false,
  speakResponses: true,
  voiceAutoConfirm: true,
};

export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Stores non-secret ORBI preferences and bounded execution history locally.
 * Never persists API keys, cookies, or authorization tokens.
 */
export class OrbiLocalStore {
  private readonly storage: StorageBackend;

  constructor(storage?: StorageBackend) {
    this.storage = storage ?? createMemoryOrBrowserStorage();
  }

  loadPreferences(): OrbiPreferences {
    try {
      const raw = this.storage.getItem(PREFS_KEY);
      if (!raw) return structuredClone(DEFAULT_PREFERENCES);
      const parsed = JSON.parse(raw) as Partial<OrbiPreferences>;
      return {
        selectedProvider: isValidProviderId(parsed.selectedProvider)
          ? parsed.selectedProvider
          : DEFAULT_PREFERENCES.selectedProvider,
        selectedModels: {
          ...DEFAULT_PREFERENCES.selectedModels,
          ...(parsed.selectedModels ?? {}),
        },
        voiceEnabled: Boolean(parsed.voiceEnabled),
        voiceConsentAccepted: Boolean(parsed.voiceConsentAccepted),
        speakResponses: parsed.speakResponses !== false,
        voiceAutoConfirm: parsed.voiceAutoConfirm !== false,
      };
    } catch {
      return structuredClone(DEFAULT_PREFERENCES);
    }
  }

  savePreferences(prefs: OrbiPreferences): void {
    this.storage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }

  loadHistory(): ExecutionRunReport[] {
    try {
      const raw = this.storage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ExecutionRunReport[]).slice(0, MAX_HISTORY_ENTRIES) : [];
    } catch {
      return [];
    }
  }

  appendHistory(entry: ExecutionRunReport): ExecutionRunReport[] {
    const next = [entry, ...this.loadHistory()].slice(0, MAX_HISTORY_ENTRIES);
    this.storage.setItem(HISTORY_KEY, JSON.stringify(next));
    return next;
  }

  clearHistory(): void {
    this.storage.removeItem(HISTORY_KEY);
  }
}

function isValidProviderId(value: unknown): value is ProviderId {
  return value === "mock" || value === "gemini" || value === "groq";
}

function createMemoryOrBrowserStorage(): StorageBackend {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  };
}
