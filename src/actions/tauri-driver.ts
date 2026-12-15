import { invoke } from "@tauri-apps/api/core";
import type {
  BrowserDriver,
  BrowserDriverStatus,
  CloseTabResult,
  OpenTabResult,
  OrbiTabInfo,
} from "./driver";

/**
 * Live Windows Google Chrome CDP driver backed by Tauri Rust commands (Phase 3).
 */
export class TauriBrowserDriver implements BrowserDriver {
  readonly name = "ChromeCDP";

  async getStatus(): Promise<BrowserDriverStatus> {
    return invoke<BrowserDriverStatus>("browser_get_status");
  }

  async ensureChromeReady(): Promise<BrowserDriverStatus> {
    return invoke<BrowserDriverStatus>("browser_ensure_ready");
  }

  async openTab(url: string, active = true): Promise<OpenTabResult> {
    return invoke<OpenTabResult>("browser_open_tab", { url, active });
  }

  async closeOrbiTab(tabId: number): Promise<CloseTabResult> {
    return invoke<CloseTabResult>("browser_close_orbi_tab", { tabId });
  }

  async listOrbiTabs(): Promise<OrbiTabInfo[]> {
    return invoke<OrbiTabInfo[]>("browser_list_orbi_tabs");
  }
}
