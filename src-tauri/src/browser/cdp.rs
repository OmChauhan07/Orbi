use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::Mutex;
use tokio_tungstenite::tungstenite::Message;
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

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InteractiveElementInfo {
    pub index: usize,
    pub tag: String,
    pub role: String,
    pub label: String,
    pub input_type: Option<String>,
    pub placeholder: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageInspection {
    pub tab_id: u64,
    pub url: String,
    pub title: String,
    pub interactive_elements: Vec<InteractiveElementInfo>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageActionResult {
    pub tab_id: u64,
    pub url: String,
    pub title: String,
    pub detail: String,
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
    #[serde(rename = "webSocketDebuggerUrl", default)]
    pub web_socket_debugger_url: String,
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

    pub async fn inspect_page(&self, tab_id: u64) -> Result<PageInspection, String> {
        let ws_url = self.resolve_owned_tab_ws_url(tab_id).await?;
        let expr = r#"(() => {
            const items = [];
            const seen = new Set();
            const candidates = document.querySelectorAll('a, button, input, textarea, select, [role="button"], [role="link"], [contenteditable="true"]');
            for (const el of candidates) {
                if (items.length >= 25) break;
                const rect = el.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0) continue;
                const tag = el.tagName.toLowerCase();
                const role = el.getAttribute('role') || (tag === 'a' ? 'link' : tag === 'button' ? 'button' : 'control');
                const inputType = tag === 'input' ? (el.getAttribute('type') || 'text') : null;
                const placeholder = el.getAttribute('placeholder') || null;
                const rawLabel = el.getAttribute('aria-label') || el.innerText || el.getAttribute('value') || el.getAttribute('title') || el.getAttribute('name') || placeholder || '';
                const label = rawLabel.replace(/\s+/g, ' ').trim().slice(0, 80);
                if (!label && tag !== 'input' && tag !== 'textarea') continue;
                const key = `${tag}:${role}:${label}:${placeholder || ''}`;
                if (seen.has(key)) continue;
                seen.add(key);
                items.push({ index: items.length, tag, role, label, inputType, placeholder });
            }
            return {
                url: location.href,
                title: document.title || '',
                interactiveElements: items
            };
        })()"#;

        let val = Self::cdp_eval_value(&ws_url, expr).await?;
        let url = val.get("url").and_then(|v| v.as_str()).unwrap_or("").to_string();
        let title = val.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string();
        let elements_val = val.get("interactiveElements").cloned().unwrap_or_else(|| serde_json::json!([]));
        let interactive_elements: Vec<InteractiveElementInfo> =
            serde_json::from_value(elements_val).unwrap_or_default();

        Ok(PageInspection {
            tab_id,
            url,
            title,
            interactive_elements,
        })
    }

    pub async fn click_element(
        &self,
        tab_id: u64,
        target_text: &str,
    ) -> Result<PageActionResult, String> {
        let needle = target_text.trim();
        if needle.is_empty() || needle.len() > 200 {
            return Err("targetText must be between 1 and 200 characters.".to_string());
        }
        let ws_url = self.resolve_owned_tab_ws_url(tab_id).await?;
        let needle_json = serde_json::to_string(needle).map_err(|e| e.to_string())?;
        let expr = format!(
            r#"(() => {{
                const needle = ({needle_json}).toLowerCase();
                const els = Array.from(document.querySelectorAll('button, a, [role="button"], [role="link"], input[type="submit"], input[type="button"], summary'));
                let best = null;
                let bestScore = -1;
                for (const el of els) {{
                    const r = el.getBoundingClientRect();
                    if (r.width <= 0 || r.height <= 0) continue;
                    const txt = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('value') || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
                    const low = txt.toLowerCase();
                    if (!low) continue;
                    let score = -1;
                    if (low === needle) score = 3;
                    else if (low.startsWith(needle)) score = 2;
                    else if (low.includes(needle)) score = 1;
                    if (score > bestScore) {{
                        bestScore = score;
                        best = {{ el, label: txt.slice(0, 80) }};
                    }}
                }}
                if (!best) return {{ found: false }};
                best.el.scrollIntoView({{ block: 'center', inline: 'center' }});
                const rect = best.el.getBoundingClientRect();
                return {{
                    found: true,
                    label: best.label,
                    x: rect.left + rect.width / 2,
                    y: rect.top + rect.height / 2,
                    url: location.href,
                    title: document.title || ''
                }};
            }})()"#
        );

        let info = Self::cdp_eval_value(&ws_url, &expr).await?;
        if !info.get("found").and_then(|v| v.as_bool()).unwrap_or(false) {
            return Err(format!("Could not find a visible clickable element matching \"{needle}\" on tab #{tab_id}."));
        }

        let x = info.get("x").and_then(|v| v.as_f64()).ok_or("Missing click x coordinate")?;
        let y = info.get("y").and_then(|v| v.as_f64()).ok_or("Missing click y coordinate")?;
        let label = info.get("label").and_then(|v| v.as_str()).unwrap_or(needle).to_string();

        Self::cdp_ws_send_batch(
            &ws_url,
            vec![
                ("Input.dispatchMouseEvent", serde_json::json!({ "type": "mouseMoved", "x": x, "y": y })),
                ("Input.dispatchMouseEvent", serde_json::json!({ "type": "mousePressed", "x": x, "y": y, "button": "left", "clickCount": 1 })),
                ("Input.dispatchMouseEvent", serde_json::json!({ "type": "mouseReleased", "x": x, "y": y, "button": "left", "clickCount": 1 })),
            ],
        )
        .await?;

        tokio::time::sleep(Duration::from_millis(150)).await;
        let state = Self::cdp_eval_value(&ws_url, "({ url: location.href, title: document.title || '' })").await
            .unwrap_or_else(|_| serde_json::json!({}));

        Ok(PageActionResult {
            tab_id,
            url: state.get("url").and_then(|v| v.as_str()).unwrap_or("").to_string(),
            title: state.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string(),
            detail: format!("Clicked \"{label}\" on tab #{tab_id}."),
        })
    }

    pub async fn type_text(
        &self,
        tab_id: u64,
        target_field: &str,
        text: &str,
        submit: bool,
    ) -> Result<PageActionResult, String> {
        if text.is_empty() || text.len() > 1000 {
            return Err("text must be between 1 and 1000 characters.".to_string());
        }
        let ws_url = self.resolve_owned_tab_ws_url(tab_id).await?;
        let field_json = serde_json::to_string(target_field.trim()).map_err(|e| e.to_string())?;
        let expr = format!(
            r#"(() => {{
                const fieldNeedle = ({field_json}).toLowerCase();
                const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]'));
                let chosen = null;
                let bestScore = -1;
                for (const el of inputs) {{
                    const r = el.getBoundingClientRect();
                    if (r.width <= 0 || r.height <= 0 || el.disabled) continue;
                    const id = el.id || '';
                    const labelEl = id ? document.querySelector(`label[for="${{CSS.escape(id)}}"]`) : null;
                    const meta = [
                        el.getAttribute('aria-label') || '',
                        el.getAttribute('placeholder') || '',
                        el.getAttribute('name') || '',
                        id,
                        labelEl ? labelEl.innerText : ''
                    ].join(' ').replace(/\s+/g, ' ').trim();
                    const low = meta.toLowerCase();
                    let score = 0;
                    if (!fieldNeedle || fieldNeedle === 'first' || fieldNeedle === 'input') score = 1;
                    else if (low === fieldNeedle) score = 4;
                    else if (low.includes(fieldNeedle)) score = 3;
                    else if (fieldNeedle === 'search' && (el.getAttribute('type') === 'search' || low.includes('search') || low.includes('query'))) score = 3;
                    if (score > bestScore) {{
                        bestScore = score;
                        chosen = {{ el, meta: meta.slice(0, 60) || 'input' }};
                    }}
                }}
                if (!chosen || bestScore <= 0) return {{ found: false }};
                chosen.el.scrollIntoView({{ block: 'center', inline: 'center' }});
                chosen.el.focus();
                if ('value' in chosen.el) {{
                    chosen.el.value = '';
                    chosen.el.dispatchEvent(new Event('input', {{ bubbles: true }}));
                }}
                const isPassword = (chosen.el.getAttribute('type') || '').toLowerCase() === 'password';
                return {{ found: true, field: chosen.meta, isPassword }};
            }})()"#
        );

        let info = Self::cdp_eval_value(&ws_url, &expr).await?;
        if !info.get("found").and_then(|v| v.as_bool()).unwrap_or(false) {
            return Err(format!("Could not find a visible input matching \"{target_field}\" on tab #{tab_id}."));
        }

        let is_password = info.get("isPassword").and_then(|v| v.as_bool()).unwrap_or(false);
        let field_name = info.get("field").and_then(|v| v.as_str()).unwrap_or("input").to_string();

        let mut commands = vec![("Input.insertText", serde_json::json!({ "text": text }))];
        if submit {
            commands.push((
                "Input.dispatchKeyEvent",
                serde_json::json!({ "type": "keyDown", "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13 }),
            ));
            commands.push((
                "Input.dispatchKeyEvent",
                serde_json::json!({ "type": "keyUp", "key": "Enter", "code": "Enter", "windowsVirtualKeyCode": 13 }),
            ));
        }

        Self::cdp_ws_send_batch(&ws_url, commands).await?;
        tokio::time::sleep(Duration::from_millis(150)).await;
        let state = Self::cdp_eval_value(&ws_url, "({ url: location.href, title: document.title || '' })").await
            .unwrap_or_else(|_| serde_json::json!({}));

        let safe_summary = if is_password {
            format!("Typed into password field \"{field_name}\" on tab #{tab_id}.")
        } else {
            format!("Typed \"{text}\" into \"{field_name}\" on tab #{tab_id}{}.", if submit { " and pressed Enter" } else { "" })
        };

        Ok(PageActionResult {
            tab_id,
            url: state.get("url").and_then(|v| v.as_str()).unwrap_or("").to_string(),
            title: state.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string(),
            detail: safe_summary,
        })
    }

    pub async fn scroll_page(
        &self,
        tab_id: u64,
        direction: &str,
    ) -> Result<PageActionResult, String> {
        let dir = direction.trim().to_ascii_lowercase();
        if !matches!(dir.as_str(), "up" | "down" | "top" | "bottom") {
            return Err("direction must be one of: up, down, top, bottom.".to_string());
        }
        let ws_url = self.resolve_owned_tab_ws_url(tab_id).await?;
        let dir_json = serde_json::to_string(&dir).map_err(|e| e.to_string())?;
        let expr = format!(
            r#"(() => {{
                const d = {dir_json};
                if (d === 'down') window.scrollBy(0, 500);
                else if (d === 'up') window.scrollBy(0, -500);
                else if (d === 'top') window.scrollTo(0, 0);
                else if (d === 'bottom') window.scrollTo(0, document.documentElement.scrollHeight || document.body.scrollHeight || 0);
                return {{ url: location.href, title: document.title || '', scrollY: Math.round(window.scrollY || 0) }};
            }})()"#
        );

        let state = Self::cdp_eval_value(&ws_url, &expr).await?;
        let scroll_y = state.get("scrollY").and_then(|v| v.as_i64()).unwrap_or(0);
        Ok(PageActionResult {
            tab_id,
            url: state.get("url").and_then(|v| v.as_str()).unwrap_or("").to_string(),
            title: state.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string(),
            detail: format!("Scrolled {dir} on tab #{tab_id} (scrollY={scroll_y}px)."),
        })
    }

    async fn resolve_owned_tab_ws_url(&self, tab_id: u64) -> Result<String, String> {
        let (port, target_id) = {
            let guard = self.inner.lock().await;
            let port = guard.port.ok_or_else(|| {
                "Google Chrome is not running under ORBI control yet. Open a tab first.".to_string()
            })?;
            let owned = guard.registry.get(tab_id).ok_or_else(|| {
                format!("Tab #{tab_id} is not an active ORBI-owned session tab.")
            })?;
            (port, owned.target_id.clone())
        };

        let client = build_loopback_client()?;
        let targets = Self::fetch_targets(&client, port).await?;
        let found = targets
            .into_iter()
            .find(|t| t.id == target_id)
            .ok_or_else(|| format!("ORBI tab #{tab_id} is no longer open in Chrome."))?;

        if !found.web_socket_debugger_url.starts_with(&format!("ws://127.0.0.1:{port}/")) {
            return Err("Invalid or missing localhost CDP WebSocket debugger URL for tab.".to_string());
        }
        Ok(found.web_socket_debugger_url)
    }

    async fn cdp_ws_send_batch(
        ws_url: &str,
        commands: Vec<(&str, serde_json::Value)>,
    ) -> Result<Vec<serde_json::Value>, String> {
        let (mut ws_stream, _) = tokio::time::timeout(
            Duration::from_secs(5),
            tokio_tungstenite::connect_async(ws_url),
        )
        .await
        .map_err(|_| "Timed out connecting to Chrome tab WebSocket.".to_string())?
        .map_err(|e| format!("Failed to connect to Chrome tab WebSocket: {e}"))?;

        let mut results = Vec::with_capacity(commands.len());
        for (idx, (method, params)) in commands.into_iter().enumerate() {
            let req_id = (idx + 1) as u64;
            let payload = serde_json::json!({
                "id": req_id,
                "method": method,
                "params": params
            });
            ws_stream
                .send(Message::Text(payload.to_string().into()))
                .await
                .map_err(|e| format!("CDP WebSocket send error: {e}"))?;

            let resp = tokio::time::timeout(Duration::from_secs(5), async {
                while let Some(msg) = ws_stream.next().await {
                    let msg = msg.map_err(|e| format!("CDP WebSocket read error: {e}"))?;
                    if let Message::Text(text) = msg {
                        if let Ok(val) = serde_json::from_str::<serde_json::Value>(&text) {
                            if val.get("id").and_then(|v| v.as_u64()) == Some(req_id) {
                                return Ok(val);
                            }
                        }
                    }
                }
                Err("Chrome tab WebSocket closed before responding.".to_string())
            })
            .await
            .map_err(|_| format!("Timed out waiting for CDP method {method}."))??;

            if let Some(err) = resp.get("error") {
                return Err(format!("CDP {method} error: {err}"));
            }
            results.push(resp.get("result").cloned().unwrap_or(serde_json::Value::Null));
        }

        let _ = ws_stream.close(None).await;
        Ok(results)
    }

    async fn cdp_eval_value(ws_url: &str, expression: &str) -> Result<serde_json::Value, String> {
        let mut results = Self::cdp_ws_send_batch(
            ws_url,
            vec![(
                "Runtime.evaluate",
                serde_json::json!({
                    "expression": expression,
                    "returnByValue": true,
                    "awaitPromise": false
                }),
            )],
        )
        .await?;

        let first = results.pop().unwrap_or(serde_json::Value::Null);
        if let Some(exc) = first.get("exceptionDetails") {
            return Err(format!("Page inspection exception: {exc}"));
        }
        Ok(first
            .get("result")
            .and_then(|r| r.get("value"))
            .cloned()
            .unwrap_or(serde_json::Value::Null))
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
            web_socket_debugger_url: String::new(),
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

    #[tokio::test]
    async fn live_headless_chrome_cdp_page_interactions() {
        use std::io::{Read, Write};
        let status = detect_chrome_installation();
        if !status.installed {
            return;
        }

        // Serve a local HTTP test fixture page over 127.0.0.1 for safe, offline DOM testing
        let listener = TcpListener::bind("127.0.0.1:0").expect("bind test HTTP server");
        let server_port = listener.local_addr().unwrap().port();
        let html = r#"<!doctype html><html><head><title>ORBI Test Page</title></head>
<body style="height:2200px">
  <label for="search-box">Search Docs</label>
  <input id="search-box" type="text" placeholder="Search items" />
  <button id="go-btn" onclick="document.getElementById('result').textContent='submitted:' + document.getElementById('search-box').value">Run Search</button>
  <div id="result">idle</div>
</body></html>"#;
        let response = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            html.len(),
            html
        );
        std::thread::spawn(move || {
            for stream in listener.incoming().flatten().take(4) {
                let mut s = stream;
                let mut buf = [0u8; 512];
                let _ = s.read(&mut buf);
                let _ = s.write_all(response.as_bytes());
            }
        });

        let temp_dir = std::env::temp_dir().join(format!("orbi_cdp_interact_test_{}", std::process::id()));
        let manager = CdpManager::new();

        let opened = manager
            .open_tab(
                temp_dir.clone(),
                &format!("http://127.0.0.1:{server_port}/"),
                true,
                true,
            )
            .await
            .expect("open local test page");

        tokio::time::sleep(Duration::from_millis(400)).await;

        let inspected = manager.inspect_page(opened.tab.tab_id).await.expect("inspect page");
        assert_eq!(inspected.title, "ORBI Test Page");
        assert!(inspected.interactive_elements.len() >= 2);

        let typed = manager
            .type_text(opened.tab.tab_id, "Search Docs", "tauri cdp", false)
            .await
            .expect("type text");
        assert!(typed.detail.contains("tauri cdp"));

        let clicked = manager
            .click_element(opened.tab.tab_id, "Run Search")
            .await
            .expect("click button");
        assert!(clicked.detail.contains("Run Search"));

        // Verify DOM updated via inspect/eval
        let ws = manager.resolve_owned_tab_ws_url(opened.tab.tab_id).await.unwrap();
        let dom_val = CdpManager::cdp_eval_value(&ws, "document.getElementById('result').textContent")
            .await
            .unwrap();
        assert_eq!(dom_val.as_str(), Some("submitted:tauri cdp"));

        let scrolled = manager.scroll_page(opened.tab.tab_id, "down").await.expect("scroll down");
        assert!(scrolled.detail.contains("scrollY="));

        manager.shutdown_managed_child().await;
        let _ = std::fs::remove_dir_all(&temp_dir);
    }
}
