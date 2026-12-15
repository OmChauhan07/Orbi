import { invoke } from "@tauri-apps/api/core";
import type {
  BrowserDriver,
  BrowserDriverStatus,
  CloseTabResult,
  DesktopLaunchResult,
  DesktopScanResult,
  OpenTabResult,
  OrbiTabInfo,
  PageActionResult,
  PageInspection,
  ResolvedWebsite,
} from "./driver";
import type { AllowlistedDesktopAppId } from "./schema";

/**
 * Live Windows Google Chrome CDP & desktop scanner driver backed by Tauri Rust commands.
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

  async scanDesktopApps(): Promise<DesktopScanResult> {
    return invoke<DesktopScanResult>("scan_desktop_apps");
  }

  async openDesktopApp(appId: AllowlistedDesktopAppId): Promise<DesktopLaunchResult> {
    return invoke<DesktopLaunchResult>("open_desktop_app", { appId });
  }

  async resolveWebsiteUrl(query: string): Promise<ResolvedWebsite> {
    return invoke<ResolvedWebsite>("resolve_website_url", { query });
  }

  async inspectPage(tabId: number): Promise<PageInspection> {
    return invoke<PageInspection>("browser_inspect_page", { tabId });
  }

  async clickElement(tabId: number, targetText: string): Promise<PageActionResult> {
    return invoke<PageActionResult>("browser_click_element", { tabId, targetText });
  }

  async typeText(
    tabId: number,
    targetField: string,
    text: string,
    submit = false,
  ): Promise<PageActionResult> {
    return invoke<PageActionResult>("browser_type_text", {
      tabId,
      targetField,
      text,
      submit,
    });
  }

  async scrollPage(
    tabId: number,
    direction: "up" | "down" | "top" | "bottom",
  ): Promise<PageActionResult> {
    return invoke<PageActionResult>("browser_scroll_page", { tabId, direction });
  }
}
