import type { AllowlistedDesktopAppId } from "./schema";

export interface BrowserDriverStatus {
  installed: boolean;
  running: boolean;
  driverName: string;
  executablePath: string | null;
}

export interface OrbiTabInfo {
  tabId: number;
  url: string;
  title: string;
  active: boolean;
}

export interface OpenTabResult {
  tab: OrbiTabInfo;
}

export interface CloseTabResult {
  tabId: number;
  closed: boolean;
  alreadyClosed?: boolean;
}

export interface VisibleWindowInfo {
  pid: number;
  processName: string;
  title: string;
  appId: string | null;
}

export interface DesktopScanResult {
  visibleWindows: VisibleWindowInfo[];
  runningAppIds: string[];
  installedAppIds: string[];
}

export interface DesktopLaunchResult {
  appId: AllowlistedDesktopAppId;
  action: string;
  detail: string;
}

export interface ResolvedWebsite {
  query: string;
  url: string;
  method: string;
}

export interface InteractiveElementInfo {
  index: number;
  tag: string;
  role: string;
  label: string;
  inputType?: string | null;
  placeholder?: string | null;
}

export interface PageInspection {
  tabId: number;
  url: string;
  title: string;
  interactiveElements: InteractiveElementInfo[];
}

export interface PageActionResult {
  tabId: number;
  url: string;
  title: string;
  detail: string;
}

export interface BrowserDriver {
  readonly name: string;
  getStatus(): Promise<BrowserDriverStatus>;
  ensureChromeReady(): Promise<BrowserDriverStatus>;
  openTab(url: string, active?: boolean): Promise<OpenTabResult>;
  closeOrbiTab(tabId: number): Promise<CloseTabResult>;
  listOrbiTabs(): Promise<OrbiTabInfo[]>;
  scanDesktopApps(): Promise<DesktopScanResult>;
  openDesktopApp(appId: AllowlistedDesktopAppId): Promise<DesktopLaunchResult>;
  resolveWebsiteUrl(query: string): Promise<ResolvedWebsite>;
  inspectPage(tabId: number): Promise<PageInspection>;
  clickElement(tabId: number, targetText: string): Promise<PageActionResult>;
  typeText(
    tabId: number,
    targetField: string,
    text: string,
    submit?: boolean,
  ): Promise<PageActionResult>;
  scrollPage(
    tabId: number,
    direction: "up" | "down" | "top" | "bottom",
  ): Promise<PageActionResult>;
}
