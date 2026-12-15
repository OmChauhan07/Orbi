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
}
