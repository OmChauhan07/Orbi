use crate::browser::CdpManager;
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::ffi::OsString;
use std::os::windows::ffi::OsStringExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM, TRUE};
use windows::Win32::System::Threading::{
    OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
    QueryFullProcessImageNameW,
};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId,
    IsIconic, IsWindowVisible, SW_RESTORE, SetForegroundWindow, ShowWindow,
};
use windows::core::{BOOL, PWSTR};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AllowlistedAppId {
    Chrome,
    Vscode,
    Notepad,
    Calculator,
    Terminal,
    Explorer,
    Edge,
}

impl AllowlistedAppId {
    pub fn as_str(self) -> &'static str {
        match self {
            AllowlistedAppId::Chrome => "chrome",
            AllowlistedAppId::Vscode => "vscode",
            AllowlistedAppId::Notepad => "notepad",
            AllowlistedAppId::Calculator => "calculator",
            AllowlistedAppId::Terminal => "terminal",
            AllowlistedAppId::Explorer => "explorer",
            AllowlistedAppId::Edge => "edge",
        }
    }

    pub fn display_name(self) -> &'static str {
        match self {
            AllowlistedAppId::Chrome => "Google Chrome",
            AllowlistedAppId::Vscode => "Visual Studio Code",
            AllowlistedAppId::Notepad => "Notepad",
            AllowlistedAppId::Calculator => "Calculator",
            AllowlistedAppId::Terminal => "Windows Terminal",
            AllowlistedAppId::Explorer => "File Explorer",
            AllowlistedAppId::Edge => "Microsoft Edge",
        }
    }

    pub fn all() -> &'static [AllowlistedAppId] {
        &[
            AllowlistedAppId::Chrome,
            AllowlistedAppId::Vscode,
            AllowlistedAppId::Notepad,
            AllowlistedAppId::Calculator,
            AllowlistedAppId::Terminal,
            AllowlistedAppId::Explorer,
            AllowlistedAppId::Edge,
        ]
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VisibleWindowInfo {
    pub pid: u32,
    pub process_name: String,
    pub title: String,
    pub app_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopScanResult {
    pub visible_windows: Vec<VisibleWindowInfo>,
    pub running_app_ids: Vec<String>,
    pub installed_app_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopLaunchResult {
    pub app_id: String,
    pub action: String,
    pub detail: String,
}

struct EnumCollector {
    windows: Vec<(isize, VisibleWindowInfo)>,
}

/// Maps a Windows executable filename to an allowlisted ORBI appId if recognized.
pub fn map_process_name_to_app_id(process_name: &str) -> Option<AllowlistedAppId> {
    let lower = process_name.trim().to_ascii_lowercase();
    match lower.as_str() {
        "chrome.exe" => Some(AllowlistedAppId::Chrome),
        "code.exe" => Some(AllowlistedAppId::Vscode),
        "notepad.exe" => Some(AllowlistedAppId::Notepad),
        "calc.exe" | "calculatorapp.exe" => Some(AllowlistedAppId::Calculator),
        "windowsterminal.exe" | "wt.exe" => Some(AllowlistedAppId::Terminal),
        "explorer.exe" => Some(AllowlistedAppId::Explorer),
        "msedge.exe" => Some(AllowlistedAppId::Edge),
        _ => None,
    }
}

pub fn resolve_allowlisted_executable(app_id: AllowlistedAppId) -> Option<PathBuf> {
    let candidates: Vec<PathBuf> = match app_id {
        AllowlistedAppId::Chrome => crate::browser::cdp::standard_chrome_candidates(),
        AllowlistedAppId::Vscode => {
            let mut list = Vec::new();
            if let Ok(local) = std::env::var("LOCALAPPDATA") {
                list.push(Path::new(&local).join("Programs\\Microsoft VS Code\\Code.exe"));
            }
            if let Ok(pf) = std::env::var("PROGRAMFILES") {
                list.push(Path::new(&pf).join("Microsoft VS Code\\Code.exe"));
            }
            list
        }
        AllowlistedAppId::Notepad => {
            let win_dir = std::env::var("WINDIR").unwrap_or_else(|_| "C:\\Windows".to_string());
            vec![Path::new(&win_dir).join("System32\\notepad.exe")]
        }
        AllowlistedAppId::Calculator => {
            let win_dir = std::env::var("WINDIR").unwrap_or_else(|_| "C:\\Windows".to_string());
            vec![Path::new(&win_dir).join("System32\\calc.exe")]
        }
        AllowlistedAppId::Terminal => {
            let mut list = Vec::new();
            if let Ok(local) = std::env::var("LOCALAPPDATA") {
                list.push(Path::new(&local).join("Microsoft\\WindowsApps\\wt.exe"));
            }
            list
        }
        AllowlistedAppId::Explorer => {
            let win_dir = std::env::var("WINDIR").unwrap_or_else(|_| "C:\\Windows".to_string());
            vec![Path::new(&win_dir).join("explorer.exe")]
        }
        AllowlistedAppId::Edge => {
            let mut list = Vec::new();
            for key in ["PROGRAMFILES(X86)", "PROGRAMFILES"] {
                if let Ok(base) = std::env::var(key) {
                    list.push(Path::new(&base).join("Microsoft\\Edge\\Application\\msedge.exe"));
                }
            }
            list
        }
    };

    candidates.into_iter().find(|path| path.is_file())
}

fn read_process_filename(pid: u32) -> Option<String> {
    if pid == 0 {
        return None;
    }
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buf = vec![0u16; 512];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(
            handle,
            PROCESS_NAME_WIN32,
            PWSTR(buf.as_mut_ptr()),
            &mut len,
        )
        .is_ok();
        let _ = CloseHandle(handle);
        if !ok || len == 0 {
            return None;
        }
        let full = OsString::from_wide(&buf[..len as usize]);
        Path::new(&full)
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
    }
}

unsafe extern "system" fn enum_window_proc(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let collector = &mut *(lparam.0 as *mut EnumCollector);

    if !IsWindowVisible(hwnd).as_bool() {
        return TRUE;
    }

    let text_len = GetWindowTextLengthW(hwnd);
    if text_len <= 0 {
        return TRUE;
    }

    let mut title_buf = vec![0u16; (text_len as usize) + 1];
    let copied = GetWindowTextW(hwnd, &mut title_buf);
    if copied <= 0 {
        return TRUE;
    }
    let title = String::from_utf16_lossy(&title_buf[..copied as usize]).trim().to_string();
    if title.is_empty() || title.starts_with("ORBI —") {
        return TRUE;
    }

    let mut pid: u32 = 0;
    GetWindowThreadProcessId(hwnd, Some(&mut pid));
    let process_name = read_process_filename(pid).unwrap_or_else(|| "unknown".to_string());
    if process_name.eq_ignore_ascii_case("orbi.exe") {
        return TRUE;
    }

    // Skip generic desktop shell container noise with empty or program manager titles
    if process_name.eq_ignore_ascii_case("explorer.exe") && title == "Program Manager" {
        return TRUE;
    }

    let app_id = map_process_name_to_app_id(&process_name).map(|id| id.as_str().to_string());
    let truncated_title: String = title.chars().take(90).collect();

    collector.windows.push((
        hwnd.0 as isize,
        VisibleWindowInfo {
            pid,
            process_name,
            title: truncated_title,
            app_id,
        },
    ));

    TRUE
}

fn collect_visible_windows_with_handles() -> Vec<(isize, VisibleWindowInfo)> {
    let mut collector = EnumCollector {
        windows: Vec::new(),
    };
    unsafe {
        let ptr = (&mut collector as *mut EnumCollector) as isize;
        let _ = EnumWindows(Some(enum_window_proc), LPARAM(ptr));
    }
    collector.windows
}

/// Scans visible desktop windows without taking screenshots or injecting input.
pub fn scan_visible_desktop() -> DesktopScanResult {
    let pairs = collect_visible_windows_with_handles();
    let mut running_set = BTreeSet::new();
    let mut visible_windows = Vec::new();

    for (_, info) in pairs {
        if let Some(app_id) = &info.app_id {
            running_set.insert(app_id.clone());
        }
        if visible_windows.len() < 25 {
            visible_windows.push(info);
        }
    }

    let installed_app_ids = AllowlistedAppId::all()
        .iter()
        .filter(|app| resolve_allowlisted_executable(**app).is_some())
        .map(|app| app.as_str().to_string())
        .collect();

    DesktopScanResult {
        visible_windows,
        running_app_ids: running_set.into_iter().collect(),
        installed_app_ids,
    }
}

pub async fn open_allowlisted_desktop_app(
    app_id: AllowlistedAppId,
    chrome_profile_dir: PathBuf,
    cdp: &CdpManager,
    headless: bool,
) -> Result<DesktopLaunchResult, String> {
    if app_id == AllowlistedAppId::Chrome {
        let status = cdp.ensure_ready(chrome_profile_dir, headless).await?;
        let action = if status.running { "cdp_ready" } else { "launched" };
        return Ok(DesktopLaunchResult {
            app_id: app_id.as_str().to_string(),
            action: action.to_string(),
            detail: format!("{} is open and connected for ORBI tab actions.", app_id.display_name()),
        });
    }

    // Check visible windows on screen first; focus existing window if already open.
    let windows = collect_visible_windows_with_handles();
    if let Some((hwnd_raw, win_info)) = windows
        .into_iter()
        .find(|(_, info)| info.app_id.as_deref() == Some(app_id.as_str()))
    {
        unsafe {
            let hwnd = HWND(hwnd_raw as *mut core::ffi::c_void);
            if IsIconic(hwnd).as_bool() {
                let _ = ShowWindow(hwnd, SW_RESTORE);
            }
            let _ = SetForegroundWindow(hwnd);
        }
        return Ok(DesktopLaunchResult {
            app_id: app_id.as_str().to_string(),
            action: "focused".to_string(),
            detail: format!(
                "Found {} already open on screen ({}) and brought it forward.",
                app_id.display_name(),
                win_info.title
            ),
        });
    }

    let exe_path = resolve_allowlisted_executable(app_id).ok_or_else(|| {
        format!(
            "{} is not installed in standard Windows paths.",
            app_id.display_name()
        )
    })?;

    Command::new(&exe_path)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("Failed to launch {}: {e}", app_id.display_name()))?;

    Ok(DesktopLaunchResult {
        app_id: app_id.as_str().to_string(),
        action: "launched".to_string(),
        detail: format!("Launched {} ({}).", app_id.display_name(), exe_path.display()),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_known_process_names_to_allowlisted_ids() {
        assert_eq!(map_process_name_to_app_id("chrome.exe"), Some(AllowlistedAppId::Chrome));
        assert_eq!(map_process_name_to_app_id("Code.exe"), Some(AllowlistedAppId::Vscode));
        assert_eq!(map_process_name_to_app_id("NOTEPAD.EXE"), Some(AllowlistedAppId::Notepad));
        assert_eq!(map_process_name_to_app_id("powershell.exe"), None);
    }

    #[test]
    fn desktop_scan_returns_without_crashing() {
        let result = scan_visible_desktop();
        assert!(result.installed_app_ids.contains(&"notepad".to_string()));
    }
}
