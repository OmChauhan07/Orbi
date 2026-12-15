use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::Mutex;
use url::Url;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserDriverStatus {
    pub installed: bool,
    pub running: bool,
    pub driver_name: String,
    pub executable_path: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OrbiTabInfo {
    pub tab_id: u64,
    pub url: String,
    pub title: String,
    pub active: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenTabResult {
    pub tab: OrbiTabInfo,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CloseTabResult {
    pub tab_id: u64,
    pub closed: bool,
    pub already_closed: bool,
}

#[derive(Debug, Clone)]
pub struct OwnedTab {
    pub tab_id: u64,
    pub target_id: String,
    pub url: String,
    pub title: String,
    pub active: bool,
}

#[derive(Debug, Default)]
pub struct SessionTabRegistry {
    next_tab_id: u64,
    tabs: HashMap<u64, OwnedTab>,
}

impl SessionTabRegistry {
    pub fn new() -> Self {
        Self {
            next_tab_id: 1,
            tabs: HashMap::new(),
        }
    }

    pub fn register(&mut self, target_id: String, url: String, title: String, active: bool) -> OrbiTabInfo {
        if active {
            for tab in self.tabs.values_mut() {
                tab.active = false;
            }
        }
        let tab_id = self.next_tab_id;
        self.next_tab_id += 1;
        let owned = OwnedTab {
            tab_id,
            target_id,
            url: url.clone(),
            title: title.clone(),
            active,
        };
        self.tabs.insert(tab_id, owned);
        OrbiTabInfo {
            tab_id,
            url,
            title,
            active,
        }
    }

    pub fn get(&self, tab_id: u64) -> Option<&OwnedTab> {
        self.tabs.get(&tab_id)
    }

    pub fn remove(&mut self, tab_id: u64) -> Option<OwnedTab> {
        self.tabs.remove(&tab_id)
    }

    /// Reconciles ORBI-owned tabs with live CDP targets, pruning any user-closed tabs.
    pub fn reconcile_with_targets(&mut self, live_targets: &[CdpTarget]) -> Vec<OrbiTabInfo> {
        let by_target_id: HashMap<&str, &CdpTarget> = live_targets
            .iter()
            .filter(|t| t.target_type == "page")
            .map(|t| (t.id.as_str(), t))
            .collect();

        let mut to_remove = Vec::new();
        for (tab_id, owned) in &mut self.tabs {
            if let Some(target) = by_target_id.get(owned.target_id.as_str()) {
                owned.url = target.url.clone();
                if !target.title.is_empty() {
                    owned.title = target.title.clone();
                }
            } else {
                to_remove.push(*tab_id);
            }
        }

        for tab_id in to_remove {
            self.tabs.remove(&tab_id);
        }

        let mut result: Vec<OrbiTabInfo> = self
            .tabs
            .values()
            .map(|t| OrbiTabInfo {
                tab_id: t.tab_id,
                url: t.url.clone(),
                title: t.title.clone(),
                active: t.active,
            })
            .collect();
        result.sort_by_key(|t| t.tab_id);
        result
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct CdpTarget {
    pub id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub url: String,
    #[serde(rename = "type", default)]
    pub target_type: String,
}

pub fn validate_http_url(raw: &str) -> Result<Url, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 2048 {
        return Err("URL is empty or exceeds maximum length (2048).".to_string());
    }
    let parsed = Url::parse(trimmed).map_err(|e| format!("Invalid URL: {e}"))?;
    match parsed.scheme() {
        "http" | "https" => Ok(parsed),
        scheme => Err(format!("Disallowed URL scheme '{scheme}:'. Only http and https are allowed.")),
    }
}

pub fn build_cdp_new_endpoint(port: u16, target_url: &Url) -> String {
    let encoded: String = url::form_urlencoded::byte_serialize(target_url.as_str().as_bytes()).collect();
    format!("http://127.0.0.1:{port}/json/new?{encoded}")
}

pub fn standard_chrome_candidates() -> Vec<PathBuf> {
    let mut candidates = Vec::new();
    for env_key in ["PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"] {
        if let Ok(base) = std::env::var(env_key) {
            candidates.push(
                Path::new(&base)
                    .join("Google")
                    .join("Chrome")
                    .join("Application")
                    .join("chrome.exe"),
            );
        }
    }
    candidates
}

pub fn detect_chrome_installation() -> BrowserDriverStatus {
    for candidate in standard_chrome_candidates() {
        if candidate.is_file() {
            return BrowserDriverStatus {
                installed: true,
                running: false,
                driver_name: "ChromeCDP".to_string(),
                executable_path: Some(candidate.to_string_lossy().into_owned()),
            };
        }
    }
    BrowserDriverStatus {
        installed: false,
        running: false,
        driver_name: "ChromeCDP".to_string(),
        executable_path: None,
    }
}

fn build_loopback_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .no_proxy()
        .timeout(Duration::from_secs(2))
        .build()
        .map_err(|e| format!("Failed to initialize CDP HTTP client: {e}"))
}

fn allocate_ephemeral_port() -> Result<u16, String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|e| format!("Failed to bind local ephemeral port for Chrome CDP: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("Failed to inspect local port: {e}"))?
        .port();
    Ok(port)
}

#[derive(Debug)]
struct CdpSessionInner {
    port: Option<u16>,
    child: Option<Child>,
    profile_dir: Option<PathBuf>,
    registry: SessionTabRegistry,
}

impl CdpSessionInner {
    fn new() -> Self {
        Self {
            port: None,
            child: None,
            profile_dir: None,
            registry: SessionTabRegistry::new(),
        }
    }
}

#[derive(Clone)]
pub struct CdpManager {
    inner: Arc<Mutex<CdpSessionInner>>,
}

impl Default for CdpManager {
    fn default() -> Self {
        Self::new()
    }
}

impl CdpManager {
    pub fn new() -> Self {
        Self {
            inner: Arc::new(Mutex::new(CdpSessionInner::new())),
        }
    }

    pub async fn status(&self) -> BrowserDriverStatus {
        let mut status = detect_chrome_installation();
        let port = {
            let guard = self.inner.lock().await;
            guard.port
        };
        if let Some(p) = port {
            if let Ok(client) = build_loopback_client() {
                if Self::ping_cdp(&client, p).await {
                    status.running = true;
                }
            }
        }
        status
    }

    pub async fn ensure_ready(&self, profile_dir: PathBuf, headless: bool) -> Result<BrowserDriverStatus, String> {
        let mut status = detect_chrome_installation();
        let exe_path = status.executable_path.clone().ok_or_else(|| {
            "Google Chrome was not found on this Windows machine. Install Chrome to execute browser actions.".to_string()
        })?;

        let client = build_loopback_client()?;
        {
            let mut guard = self.inner.lock().await;
            if let Some(port) = guard.port {
                if Self::ping_cdp(&client, port).await {
                    status.running = true;
                    return Ok(status);
                }
                guard.port = None;
                guard.child = None;
                guard.registry = SessionTabRegistry::new();
            }

            std::fs::create_dir_all(&profile_dir)
                .map_err(|e| format!("Failed to create ORBI Chrome profile directory: {e}"))?;

            let port = allocate_ephemeral_port()?;
            let mut cmd = Command::new(&exe_path);
            cmd.arg(format!("--remote-debugging-port={port}"))
                .arg("--remote-debugging-address=127.0.0.1")
                .arg(format!("--user-data-dir={}", profile_dir.to_string_lossy()))
                .arg("--no-first-run")
                .arg("--no-default-browser-check");

            if headless {
                cmd.arg("--headless=new");
            }
            cmd.arg("about:blank")
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null());

            let child = cmd
                .spawn()
                .map_err(|e| format!("Failed to launch Google Chrome: {e}"))?;

            guard.port = Some(port);
            guard.child = Some(child);
            guard.profile_dir = Some(profile_dir);
        }

        let port = {
            let guard = self.inner.lock().await;
            guard.port.ok_or_else(|| "Missing Chrome CDP port".to_string())?
        };

        for _ in 0..40 {
            if Self::ping_cdp(&client, port).await {
                status.running = true;
                return Ok(status);
            }
            tokio::time::sleep(Duration::from_millis(200)).await;
        }

        Err("Launched Google Chrome, but its local DevTools endpoint did not become ready in time.".to_string())
    }

    pub async fn open_tab(
        &self,
        profile_dir: PathBuf,
        raw_url: &str,
        active: bool,
        headless: bool,
    ) -> Result<OpenTabResult, String> {
        let parsed = validate_http_url(raw_url)?;
        self.ensure_ready(profile_dir, headless).await?;

        let port = {
            let guard = self.inner.lock().await;
            guard.port.ok_or_else(|| "Chrome CDP port unavailable".to_string())?
        };

        let client = build_loopback_client()?;
        let endpoint = build_cdp_new_endpoint(port, &parsed);

        let resp = client
            .put(&endpoint)
            .send()
            .await
            .map_err(|e| format!("CDP open_tab request failed: {e}"))?;

        if !resp.status().is_success() {
            return Err(format!("Chrome CDP returned HTTP {} for open_tab", resp.status()));
        }

        let target: CdpTarget = resp
            .json()
            .await
            .map_err(|e| format!("Failed to parse Chrome CDP tab response: {e}"))?;

        if active {
            let _ = client
                .get(format!("http://127.0.0.1:{port}/json/activate/{}", target.id))
                .send()
                .await;
        }

        let title = if target.title.trim().is_empty() {
            parsed.host_str().unwrap_or("New Tab").to_string()
        } else {
            target.title.clone()
        };

        let mut guard = self.inner.lock().await;
        let tab = guard.registry.register(target.id, parsed.to_string(), title, active);
        Ok(OpenTabResult { tab })
    }

    pub async fn list_orbi_tabs(&self) -> Result<Vec<OrbiTabInfo>, String> {
        let port = {
            let guard = self.inner.lock().await;
            guard.port
        };

        let Some(port) = port else {
            return Ok(Vec::new());
        };

        let client = build_loopback_client()?;
        let live_targets = match Self::fetch_targets(&client, port).await {
            Ok(targets) => targets,
            Err(_) => {
                // Chrome was likely closed manually by the user; reset stale CDP session cleanly.
                let mut guard = self.inner.lock().await;
                guard.port = None;
                guard.child = None;
                guard.registry = SessionTabRegistry::new();
                return Ok(Vec::new());
            }
        };

        let mut guard = self.inner.lock().await;
        Ok(guard.registry.reconcile_with_targets(&live_targets))
    }

    pub async fn close_orbi_tab(&self, tab_id: u64) -> Result<CloseTabResult, String> {
        let (port, target_id) = {
            let guard = self.inner.lock().await;
            let Some(port) = guard.port else {
                return Ok(CloseTabResult {
                    tab_id,
                    closed: false,
                    already_closed: true,
                });
            };
            let owned = guard.registry.get(tab_id).ok_or_else(|| {
                format!("Tab #{tab_id} is not owned by ORBI in the current session.")
            })?;
            (port, owned.target_id.clone())
        };

        let client = build_loopback_client()?;
        let resp = client
            .get(format!("http://127.0.0.1:{port}/json/close/{target_id}"))
            .send()
            .await
            .map_err(|e| format!("CDP close_ORBI_tab request failed: {e}"))?;

        let closed_ok = resp.status().is_success();
        {
            let mut guard = self.inner.lock().await;
            guard.registry.remove(tab_id);
        }

        if !closed_ok {
            return Ok(CloseTabResult {
                tab_id,
                closed: false,
                already_closed: true,
            });
        }

        Ok(CloseTabResult {
            tab_id,
            closed: true,
            already_closed: false,
        })
    }

    pub async fn shutdown_managed_child(&self) {
        let mut guard = self.inner.lock().await;
        if let Some(mut child) = guard.child.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
        guard.port = None;
        guard.registry = SessionTabRegistry::new();
    }

    async fn ping_cdp(client: &reqwest::Client, port: u16) -> bool {
        matches!(
            client
                .get(format!("http://127.0.0.1:{port}/json/version"))
                .send()
                .await,
            Ok(resp) if resp.status().is_success()
        )
    }

    async fn fetch_targets(client: &reqwest::Client, port: u16) -> Result<Vec<CdpTarget>, String> {
        let resp = client
            .get(format!("http://127.0.0.1:{port}/json/list"))
            .send()
            .await
            .map_err(|e| format!("Failed to query Chrome CDP targets: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Chrome CDP /json/list returned HTTP {}", resp.status()));
        }
        resp.json::<Vec<CdpTarget>>()
            .await
            .map_err(|e| format!("Failed to parse Chrome CDP /json/list: {e}"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_full_url_with_query_params_for_cdp_new() {
        let parsed = validate_http_url("https://www.google.com/search?q=FastAPI+DI&hl=en").unwrap();
        let endpoint = build_cdp_new_endpoint(9222, &parsed);
        assert_eq!(
            endpoint,
            "http://127.0.0.1:9222/json/new?https%3A%2F%2Fwww.google.com%2Fsearch%3Fq%3DFastAPI%2BDI%26hl%3Den"
        );
    }

    #[test]
    fn session_registry_tracks_and_prunes_user_closed_tabs() {
        let mut reg = SessionTabRegistry::new();
        let tab1 = reg.register("TARGET-1".into(), "https://claude.ai".into(), "Claude".into(), false);
        let tab2 = reg.register("TARGET-2".into(), "https://gemini.google.com".into(), "Gemini".into(), true);
        assert_eq!(tab1.tab_id, 1);
        assert_eq!(tab2.tab_id, 2);

        // Simulate user manually closing TARGET-1 in Chrome while TARGET-2 remains open
        let live = vec![CdpTarget {
            id: "TARGET-2".into(),
            title: "Google Gemini".into(),
            url: "https://gemini.google.com/app".into(),
            target_type: "page".into(),
        }];
        let reconciled = reg.reconcile_with_targets(&live);
        assert_eq!(reconciled.len(), 1);
        assert_eq!(reconciled[0].tab_id, 2);
        assert_eq!(reconciled[0].title, "Google Gemini");
        assert!(reg.get(1).is_none());
    }

    #[tokio::test]
    async fn live_headless_chrome_cdp_open_list_close() {
        let status = detect_chrome_installation();
        if !status.installed {
            return;
        }

        let temp_dir = std::env::temp_dir().join(format!("orbi_cdp_rust_test_{}", std::process::id()));
        let manager = CdpManager::new();

        let opened = manager
            .open_tab(temp_dir.clone(), "https://example.com/?a=1&b=2", true, true)
            .await
            .expect("should open tab in headless Chrome");

        let tabs = manager.list_orbi_tabs().await.expect("should list ORBI tabs");
        assert_eq!(tabs.len(), 1);
        assert_eq!(tabs[0].tab_id, opened.tab.tab_id);

        let closed = manager
            .close_orbi_tab(opened.tab.tab_id)
            .await
            .expect("should close ORBI-owned tab");
        assert!(closed.closed);

        // Clean up test Chrome process and temp profile directory
        manager.shutdown_managed_child().await;
        let _ = std::fs::remove_dir_all(&temp_dir);
    }
}
