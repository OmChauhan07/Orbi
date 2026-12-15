import type {
  BrowserDriver,
  BrowserDriverStatus,
  CloseTabResult,
  DesktopLaunchResult,
  DesktopScanResult,
  InteractiveElementInfo,
  OpenTabResult,
  OrbiTabInfo,
  PageActionResult,
  PageInspection,
  ResolvedWebsite,
} from "./driver";
import { buildGoogleSearchUrl, parseSafeHttpUrl, type AllowlistedDesktopAppId } from "./schema";

export interface MockDriverBehavior {
  chromeInstalled?: boolean;
  chromeRunning?: boolean;
  failOnUrls?: string[];
  delayMs?: number;
  runningDesktopApps?: AllowlistedDesktopAppId[];
}

/**
 * In-memory Chrome & desktop driver mock for offline UI/orchestrator verification and tests.
 */
export class MockBrowserDriver implements BrowserDriver {
  readonly name = "MockBrowserDriver";
  private behavior: MockDriverBehavior;
  private nextTabId = 101;
  private tabs = new Map<number, OrbiTabInfo>();
  private pageValues = new Map<number, Record<string, string>>();
  private runningApps: Set<AllowlistedDesktopAppId>;

  constructor(behavior: MockDriverBehavior = {}) {
    this.behavior = {
      chromeInstalled: true,
      chromeRunning: false,
      ...behavior,
    };
    this.runningApps = new Set(behavior.runningDesktopApps ?? []);
  }

  setBehavior(next: MockDriverBehavior): void {
    this.behavior = { ...this.behavior, ...next };
  }

  simulateUserClosedTab(tabId: number): void {
    this.tabs.delete(tabId);
  }

  async getStatus(): Promise<BrowserDriverStatus> {
    return {
      installed: this.behavior.chromeInstalled ?? true,
      running: this.behavior.chromeRunning ?? false,
      driverName: this.name,
      executablePath:
        this.behavior.chromeInstalled === false
          ? null
          : "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe (Mock)",
    };
  }

  async ensureChromeReady(): Promise<BrowserDriverStatus> {
    if (this.behavior.chromeInstalled === false) {
      throw new Error("Google Chrome installation was not found on this Windows device.");
    }
    this.behavior.chromeRunning = true;
    this.runningApps.add("chrome");
    return this.getStatus();
  }

  async openTab(url: string, active = true): Promise<OpenTabResult> {
    const parsed = parseSafeHttpUrl(url);
    if (!parsed) {
      throw new Error(`Rejected unsafe or invalid URL: ${url}`);
    }

    if (this.behavior.delayMs && this.behavior.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.behavior.delayMs));
    }

    if (this.behavior.failOnUrls?.some((pattern) => parsed.href.includes(pattern))) {
      throw new Error(`Mock driver failed to open URL: ${parsed.href}`);
    }

    await this.ensureChromeReady();

    if (active) {
      for (const tab of this.tabs.values()) {
        tab.active = false;
      }
    }

    const tabId = this.nextTabId++;
    const tab: OrbiTabInfo = {
      tabId,
      url: parsed.href,
      title: parsed.hostname,
      active,
    };
    this.tabs.set(tabId, tab);
    return { tab };
  }

  async closeOrbiTab(tabId: number): Promise<CloseTabResult> {
    if (!this.tabs.has(tabId)) {
      return {
        tabId,
        closed: false,
        alreadyClosed: true,
      };
    }

    this.tabs.delete(tabId);
    return { tabId, closed: true };
  }

  async listOrbiTabs(): Promise<OrbiTabInfo[]> {
    return Array.from(this.tabs.values()).map((tab) => ({ ...tab }));
  }

  async scanDesktopApps(): Promise<DesktopScanResult> {
    const running = Array.from(this.runningApps);
    return {
      visibleWindows: running.map((appId, idx) => ({
        pid: 1000 + idx,
        processName: `${appId}.exe`,
        title: `${appId} window (Mock)`,
        appId,
      })),
      runningAppIds: running,
      installedAppIds: ["chrome", "vscode", "notepad", "calculator", "terminal", "explorer", "edge"],
    };
  }

  async openDesktopApp(appId: AllowlistedDesktopAppId): Promise<DesktopLaunchResult> {
    if (appId === "chrome") {
      await this.ensureChromeReady();
      return {
        appId,
        action: "cdp_ready",
        detail: "Google Chrome is open and connected for ORBI tab actions.",
      };
    }

    const alreadyOpen = this.runningApps.has(appId);
    this.runningApps.add(appId);
    return {
      appId,
      action: alreadyOpen ? "focused" : "launched",
      detail: alreadyOpen
        ? `Focused running ${appId} window.`
        : `Launched ${appId} desktop app (Mock).`,
    };
  }

  async resolveWebsiteUrl(query: string): Promise<ResolvedWebsite> {
    const clean = query.trim();
    const lower = clean.toLowerCase();
    const mockMap: Record<string, string> = {
      perplexity: "https://www.perplexity.ai",
      render: "https://render.com",
      leetcode: "https://leetcode.com",
      stripe: "https://stripe.com",
      lovable: "https://lovable.dev",
      bolt: "https://bolt.new",
      hostinger: "https://www.hostinger.com",
    };
    if (mockMap[lower]) {
      return { query: clean, url: mockMap[lower], method: "curated" };
    }
    return {
      query: clean,
      url: buildGoogleSearchUrl(clean),
      method: "search_fallback",
    };
  }

  private getOwnedTab(tabId: number): OrbiTabInfo {
    const tab = this.tabs.get(tabId);
    if (!tab) {
      throw new Error(`Tab #${tabId} is not an active ORBI-owned session tab.`);
    }
    return tab;
  }

  private buildMockElements(tab: OrbiTabInfo): InteractiveElementInfo[] {
    return [
      {
        index: 1,
        tag: "input",
        role: "textbox",
        label: "Search",
        inputType: "search",
        placeholder: `Search ${tab.title}...`,
      },
      {
        index: 2,
        tag: "button",
        role: "button",
        label: "Search",
      },
      {
        index: 3,
        tag: "button",
        role: "button",
        label: "Get Started",
      },
      {
        index: 4,
        tag: "a",
        role: "link",
        label: "Pricing",
      },
      {
        index: 5,
        tag: "a",
        role: "link",
        label: "Documentation",
      },
    ];
  }

  async inspectPage(tabId: number): Promise<PageInspection> {
    const tab = this.getOwnedTab(tabId);
    return {
      tabId: tab.tabId,
      url: tab.url,
      title: tab.title,
      interactiveElements: this.buildMockElements(tab),
    };
  }

  async clickElement(tabId: number, targetText: string): Promise<PageActionResult> {
    const tab = this.getOwnedTab(tabId);
    const needle = targetText.trim().toLowerCase();
    const elements = this.buildMockElements(tab);
    const matched = elements.find(
      (el) =>
        el.label.toLowerCase().includes(needle) ||
        (el.placeholder?.toLowerCase().includes(needle) ?? false),
    );
    if (!matched) {
      throw new Error(`No clickable element matching "${targetText}" found on tab #${tabId}.`);
    }
    return {
      tabId: tab.tabId,
      url: tab.url,
      title: tab.title,
      detail: `Clicked <${matched.tag}> "${matched.label}" on tab #${tabId}`,
    };
  }

  async typeText(
    tabId: number,
    targetField: string,
    text: string,
    submit = false,
  ): Promise<PageActionResult> {
    const tab = this.getOwnedTab(tabId);
    const needle = targetField.trim().toLowerCase();
    const elements = this.buildMockElements(tab);
    const matched = elements.find(
      (el) =>
        (el.tag === "input" || el.tag === "textarea") &&
        (el.label.toLowerCase().includes(needle) ||
          (el.placeholder?.toLowerCase().includes(needle) ?? false) ||
          needle === "search" ||
          needle === "prompt" ||
          needle === "query" ||
          needle === "input"),
    );
    if (!matched) {
      throw new Error(`No editable input matching "${targetField}" found on tab #${tabId}.`);
    }
    const existing = this.pageValues.get(tabId) ?? {};
    existing[matched.label] = text;
    this.pageValues.set(tabId, existing);
    return {
      tabId: tab.tabId,
      url: tab.url,
      title: tab.title,
      detail: submit
        ? `Typed into "${matched.label}" and submitted on tab #${tabId}`
        : `Typed into "${matched.label}" on tab #${tabId}`,
    };
  }

  async scrollPage(
    tabId: number,
    direction: "up" | "down" | "top" | "bottom",
  ): Promise<PageActionResult> {
    const tab = this.getOwnedTab(tabId);
    return {
      tabId: tab.tabId,
      url: tab.url,
      title: tab.title,
      detail: `Scrolled ${direction} on tab #${tabId}`,
    };
  }
}
