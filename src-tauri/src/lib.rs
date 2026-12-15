pub mod browser;
pub mod credentials;
pub mod desktop;
pub mod providers;
pub mod voice_offline;

use crate::browser::{
    BrowserDriverStatus, CdpManager, CloseTabResult, OpenTabResult, OrbiTabInfo,
    PageActionResult, PageInspection, ResolvedWebsite,
    detect_chrome_installation as probe_chrome, resolve_website_url as resolve_site_url,
};
use crate::credentials::{
    ProviderCredentialStatus, ProviderKind, credential_status, delete_keyring_key,
    resolve_api_key, save_keyring_key,
};
use crate::desktop::{
    AllowlistedAppId, DesktopLaunchResult, DesktopScanResult, open_allowlisted_desktop_app,
    scan_visible_desktop,
};
use crate::providers::{
    GeneratePlanRequest, ProviderCommandError, ProviderConnectionResult, VoiceTranscriptionResult,
    gemini, groq, validate_audio_mime,
};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::{
    Emitter, Manager,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct OrbPosition {
    pub x: i32,
    pub y: i32,
}

/// Validates and clamps orb screen coordinates to prevent corrupt off-screen values.
pub fn normalize_orb_position(pos: OrbPosition) -> OrbPosition {
    OrbPosition {
        x: pos.x.clamp(-16_384, 16_384),
        y: pos.y.clamp(-16_384, 16_384),
    }
}

/// Rejects unsafe URL schemes at the trusted Rust boundary (NFR-004).
pub fn is_allowed_http_url(raw: &str) -> bool {
    crate::browser::validate_http_url(raw).is_ok()
}

fn app_data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("Failed to resolve app data directory: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data directory: {e}"))?;
    Ok(dir)
}

fn orb_state_file(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app_data_dir(app)?.join("orb_position.json"))
}

fn chrome_profile_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app_data_dir(app)?.join("chrome-profile"))
}

#[tauri::command]
fn load_orb_position(app: tauri::AppHandle) -> Result<Option<OrbPosition>, String> {
    let path = orb_state_file(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let contents =
        fs::read_to_string(&path).map_err(|e| format!("Failed to read orb position: {e}"))?;
    let parsed: OrbPosition =
        serde_json::from_str(&contents).map_err(|e| format!("Invalid orb position JSON: {e}"))?;
    Ok(Some(normalize_orb_position(parsed)))
}

#[tauri::command]
fn save_orb_position(app: tauri::AppHandle, position: OrbPosition) -> Result<(), String> {
    let path = orb_state_file(&app)?;
    let normalized = normalize_orb_position(position);
    let json = serde_json::to_string_pretty(&normalized)
        .map_err(|e| format!("Failed to serialize orb position: {e}"))?;
    fs::write(&path, json).map_err(|e| format!("Failed to save orb position: {e}"))?;
    Ok(())
}

#[tauri::command]
fn hide_to_tray(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window
            .hide()
            .map_err(|e| format!("Failed to hide window to tray: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn quit_orbi(app: tauri::AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn detect_chrome_installation() -> BrowserDriverStatus {
    probe_chrome()
}

#[tauri::command]
async fn get_provider_credential_status(
    app: tauri::AppHandle,
    provider_id: ProviderKind,
) -> Result<ProviderCredentialStatus, String> {
    let dir = app_data_dir(&app).ok();
    Ok(credential_status(provider_id, dir.as_deref()))
}

#[tauri::command]
async fn save_provider_api_key(
    provider_id: ProviderKind,
    api_key: String,
) -> Result<(), String> {
    save_keyring_key(provider_id, &api_key)
}

#[tauri::command]
async fn delete_provider_api_key(provider_id: ProviderKind) -> Result<(), String> {
    delete_keyring_key(provider_id)
}

#[tauri::command]
async fn test_provider_connection(
    app: tauri::AppHandle,
    provider_id: ProviderKind,
    model: String,
) -> Result<ProviderConnectionResult, String> {
    let dir = app_data_dir(&app).ok();
    let Some(resolved) = resolve_api_key(provider_id, dir.as_deref()) else {
        return Ok(ProviderConnectionResult {
            ok: false,
            message: format!(
                "No {} API key configured. Add it in Settings or set {} in your local .env file.",
                provider_id.as_str(),
                provider_id.env_var_name()
            ),
        });
    };

    Ok(match provider_id {
        ProviderKind::Gemini => gemini::test_connection(&resolved.value, &model).await,
        ProviderKind::Groq => groq::test_connection(&resolved.value, &model).await,
    })
}

#[tauri::command]
async fn generate_provider_action_plan(
    app: tauri::AppHandle,
    request: GeneratePlanRequest,
) -> Result<serde_json::Value, String> {
    let provider_kind = match request.provider_id.as_str() {
        "gemini" => ProviderKind::Gemini,
        "groq" => ProviderKind::Groq,
        other => {
            return Err(ProviderCommandError::new(
                "UNKNOWN",
                format!("Unsupported native provider '{other}'."),
                false,
            )
            .into_command_err());
        }
    };

    let dir = app_data_dir(&app).ok();
    let resolved = resolve_api_key(provider_kind, dir.as_deref()).ok_or_else(|| {
        ProviderCommandError::new(
            "NOT_CONFIGURED",
            format!(
                "No {} API key found. Add {} to .env or save it in Settings.",
                provider_kind.as_str(),
                provider_kind.env_var_name()
            ),
            false,
        )
        .into_command_err()
    })?;

    let result = match provider_kind {
        ProviderKind::Gemini => gemini::generate_plan(&resolved.value, &request).await,
        ProviderKind::Groq => groq::generate_plan(&resolved.value, &request).await,
    };

    result.map_err(ProviderCommandError::into_command_err)
}

#[tauri::command]
async fn browser_get_status(cdp: tauri::State<'_, CdpManager>) -> Result<BrowserDriverStatus, String> {
    Ok(cdp.status().await)
}

#[tauri::command]
async fn browser_ensure_ready(
    app: tauri::AppHandle,
    cdp: tauri::State<'_, CdpManager>,
) -> Result<BrowserDriverStatus, String> {
    let profile = chrome_profile_dir(&app)?;
    let headless = std::env::var("ORBI_CHROME_HEADLESS").as_deref() == Ok("1");
    cdp.ensure_ready(profile, headless).await
}

#[tauri::command]
async fn browser_open_tab(
    app: tauri::AppHandle,
    cdp: tauri::State<'_, CdpManager>,
    url: String,
    active: Option<bool>,
) -> Result<OpenTabResult, String> {
    let profile = chrome_profile_dir(&app)?;
    let headless = std::env::var("ORBI_CHROME_HEADLESS").as_deref() == Ok("1");
    cdp.open_tab(profile, &url, active.unwrap_or(true), headless)
        .await
}

#[tauri::command]
async fn browser_close_orbi_tab(
    cdp: tauri::State<'_, CdpManager>,
    tab_id: u64,
) -> Result<CloseTabResult, String> {
    cdp.close_orbi_tab(tab_id).await
}

#[tauri::command]
async fn browser_list_orbi_tabs(
    cdp: tauri::State<'_, CdpManager>,
) -> Result<Vec<OrbiTabInfo>, String> {
    cdp.list_orbi_tabs().await
}

#[tauri::command]
async fn resolve_website_url(query: String) -> ResolvedWebsite {
    resolve_site_url(&query).await
}

#[tauri::command]
async fn browser_inspect_page(
    tab_id: u64,
    cdp: tauri::State<'_, CdpManager>,
) -> Result<PageInspection, String> {
    cdp.inspect_page(tab_id).await
}

#[tauri::command]
async fn browser_click_element(
    tab_id: u64,
    target_text: String,
    cdp: tauri::State<'_, CdpManager>,
) -> Result<PageActionResult, String> {
    cdp.click_element(tab_id, &target_text).await
}

#[tauri::command]
async fn browser_type_text(
    tab_id: u64,
    target_field: String,
    text: String,
    submit: Option<bool>,
    cdp: tauri::State<'_, CdpManager>,
) -> Result<PageActionResult, String> {
    cdp.type_text(tab_id, &target_field, &text, submit.unwrap_or(false)).await
}

#[tauri::command]
async fn browser_scroll_page(
    tab_id: u64,
    direction: String,
    cdp: tauri::State<'_, CdpManager>,
) -> Result<PageActionResult, String> {
    cdp.scroll_page(tab_id, &direction).await
}

#[tauri::command]
async fn scan_desktop_apps() -> DesktopScanResult {
    tauri::async_runtime::spawn_blocking(scan_visible_desktop)
        .await
        .unwrap_or_else(|_| DesktopScanResult {
            visible_windows: Vec::new(),
            running_app_ids: Vec::new(),
            installed_app_ids: Vec::new(),
        })
}

#[tauri::command]
async fn open_desktop_app(
    app: tauri::AppHandle,
    cdp: tauri::State<'_, CdpManager>,
    app_id: AllowlistedAppId,
) -> Result<DesktopLaunchResult, String> {
    let profile = chrome_profile_dir(&app)?;
    let headless = std::env::var("ORBI_CHROME_HEADLESS").as_deref() == Ok("1");
    open_allowlisted_desktop_app(app_id, profile, &cdp, headless).await
}

const MAX_AUDIO_BASE64_LEN: usize = 10_000_000;

#[tauri::command]
async fn transcribe_voice_audio(
    app: tauri::AppHandle,
    audio_base64: String,
    mime_type: String,
    preferred_provider: Option<ProviderKind>,
) -> Result<VoiceTranscriptionResult, String> {
    if audio_base64.trim().is_empty() || audio_base64.len() > MAX_AUDIO_BASE64_LEN {
        return Err(ProviderCommandError::new(
            "UNKNOWN",
            "Recorded audio snippet is empty or exceeds the 10 MB limit.",
            false,
        )
        .into_command_err());
    }

    let clean_mime = validate_audio_mime(&mime_type).map_err(ProviderCommandError::into_command_err)?;
    let dir = app_data_dir(&app).ok();

    let order: Vec<ProviderKind> = match preferred_provider {
        Some(ProviderKind::Gemini) => vec![ProviderKind::Gemini, ProviderKind::Groq],
        Some(ProviderKind::Groq) | None => vec![ProviderKind::Groq, ProviderKind::Gemini],
    };

    for kind in order {
        if let Some(resolved) = resolve_api_key(kind, dir.as_deref()) {
            let text = match kind {
                ProviderKind::Groq => groq::transcribe_audio(&resolved.value, &audio_base64, clean_mime).await,
                ProviderKind::Gemini => gemini::transcribe_audio(&resolved.value, &audio_base64, clean_mime).await,
            }
            .map_err(ProviderCommandError::into_command_err)?;

            return Ok(VoiceTranscriptionResult {
                text,
                provider_id: kind.as_str().to_string(),
            });
        }
    }

    if clean_mime == "audio/wav" {
        let offline_b64 = audio_base64.clone();
        let text = tauri::async_runtime::spawn_blocking(move || voice_offline::transcribe_wav_offline(&offline_b64))
            .await
            .map_err(|e| ProviderCommandError::new("UNKNOWN", format!("Speech task failed: {e}"), false).into_command_err())?
            .map_err(|msg| ProviderCommandError::new("UNKNOWN", msg, false).into_command_err())?;

        return Ok(VoiceTranscriptionResult {
            text,
            provider_id: "windows-offline".to_string(),
        });
    }

    Err(ProviderCommandError::new(
        "NOT_CONFIGURED",
        "No Groq or Gemini API key is configured, and offline fallback requires WAV audio.",
        false,
    )
    .into_command_err())
}

fn toggle_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let visible = window.is_visible().unwrap_or(true);
        if visible {
            let _ = window.hide();
        } else {
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(CdpManager::new())
        .setup(|app| {
            let show_item = MenuItem::with_id(app, "tray_toggle", "Show / Hide ORBI", true, None::<&str>)?;
            let expand_item = MenuItem::with_id(app, "tray_expand", "Open Assistant Panel", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "tray_quit", "Quit ORBI", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &expand_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("ORBI — Desktop Browser Agent")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "tray_toggle" => toggle_main_window(app),
                    "tray_expand" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                        let _ = app.emit("orbi:expand-panel", ());
                    }
                    "tray_quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }
            tray_builder.build(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_orb_position,
            save_orb_position,
            hide_to_tray,
            quit_orbi,
            detect_chrome_installation,
            get_provider_credential_status,
            save_provider_api_key,
            delete_provider_api_key,
            test_provider_connection,
            generate_provider_action_plan,
            browser_get_status,
            browser_ensure_ready,
            browser_open_tab,
            browser_close_orbi_tab,
            browser_list_orbi_tabs,
            resolve_website_url,
            browser_inspect_page,
            browser_click_element,
            browser_type_text,
            browser_scroll_page,
            scan_desktop_apps,
            open_desktop_app,
            transcribe_voice_audio
        ])
        .run(tauri::generate_context!())
        .expect("error while running ORBI desktop application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clamps_extreme_orb_coordinates() {
        let clamped = normalize_orb_position(OrbPosition {
            x: 99_999,
            y: -99_999,
        });
        assert_eq!(clamped, OrbPosition { x: 16_384, y: -16_384 });
    }

    #[test]
    fn allows_only_http_and_https_urls() {
        assert!(is_allowed_http_url("https://claude.ai"));
        assert!(is_allowed_http_url("http://localhost:3000"));
        assert!(!is_allowed_http_url("javascript:alert(1)"));
        assert!(!is_allowed_http_url("file:///C:/Windows/win.ini"));
        assert!(!is_allowed_http_url("chrome://settings"));
        assert!(!is_allowed_http_url("data:text/html,hi"));
    }
}
