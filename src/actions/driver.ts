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

export interface BrowserDriver {
  readonly name: string;
  getStatus(): Promise<BrowserDriverStatus>;
  ensureChromeReady(): Promise<BrowserDriverStatus>;
  openTab(url: string, active?: boolean): Promise<OpenTabResult>;
  closeOrbiTab(tabId: number): Promise<CloseTabResult>;
  listOrbiTabs(): Promise<OrbiTabInfo[]>;
}
