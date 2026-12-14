use serde::Serialize;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
};
use std::time::Duration;
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

const BLOCKED_PROCESSES: &[&str] = &[
    "snippingtool.exe",
    "screenclippinghost.exe",
    "discord.exe",
    "telegram.exe",
];

#[derive(Default)]
pub struct SecurityState {
    pub capture_protection_active: Arc<AtomicBool>,
    pub watchdog_active: Arc<AtomicBool>,
    pub watchdog_started: Arc<AtomicBool>,
    pub kiosk_active: Arc<AtomicBool>,
    pub clipboard_guard_active: Arc<AtomicBool>,
}

#[derive(Clone, Serialize)]
pub struct SecurityViolationPayload {
    pub process_name: String,
    pub pid: u32,
    pub timestamp: String,
}

/// 1. Screen Capture Governance via Win32 SetWindowDisplayAffinity
#[tauri::command]
pub fn set_screen_capture_protection(
    window: tauri::Window,
    state: tauri::State<'_, SecurityState>,
    enabled: bool,
) -> Result<String, String> {
    state
        .capture_protection_active
        .store(enabled, Ordering::SeqCst);

    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{
            SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_NONE,
        };

        let raw_hwnd = window.hwnd().map_err(|e| format!("Failed to get HWND: {e}"))?;
        let hwnd = HWND(raw_hwnd.0 as _);
        let affinity = if enabled {
            WDA_EXCLUDEFROMCAPTURE
        } else {
            WDA_NONE
        };

        unsafe {
            SetWindowDisplayAffinity(hwnd, affinity)
                .map_err(|e| format!("SetWindowDisplayAffinity failed: {e}"))?;
        }
        return Ok(if enabled {
            "WDA_EXCLUDEFROMCAPTURE enabled".to_string()
        } else {
            "WDA_NONE restored".to_string()
        });
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = window;
        Ok(if enabled {
            "Screen capture protection active (non-Windows stub)".to_string()
        } else {
            "Screen capture protection disabled (non-Windows stub)".to_string()
        })
    }
}

/// 2. Background Process Watchdog via CreateToolhelp32Snapshot (1500ms interval)
#[tauri::command]
pub fn start_process_watchdog(
    app_handle: tauri::AppHandle,
    state: tauri::State<'_, SecurityState>,
    enabled: Option<bool>,
) -> Result<String, String> {
    let should_enable = enabled.unwrap_or(true);
    state.watchdog_active.store(should_enable, Ordering::SeqCst);

    if !state.watchdog_started.swap(true, Ordering::SeqCst) {
        let watchdog_active = Arc::clone(&state.watchdog_active);

        std::thread::spawn(move || loop {
            std::thread::sleep(Duration::from_millis(1500));

            if !watchdog_active.load(Ordering::Relaxed) {
                continue;
            }

            if let Some((process_name, pid)) = scan_for_restricted_process() {
                let timestamp = chrono::Local::now().format("%H:%M:%S").to_string();
                let payload = SecurityViolationPayload {
                    process_name,
                    pid,
                    timestamp,
                };
                let _ = app_handle.emit("security-violation", payload);
            }
        });
    }

    Ok(if should_enable {
        "Process watchdog active (1500ms scan)".to_string()
    } else {
        "Process watchdog paused".to_string()
    })
}

fn scan_for_restricted_process() -> Option<(String, u32)> {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::CloseHandle;
        use windows::Win32::System::Diagnostics::ToolHelp::{
            CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
            TH32CS_SNAPPROCESS,
        };

        unsafe {
            let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0).ok()?;
            let mut entry = PROCESSENTRY32W {
                dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
                ..Default::default()
            };

            let mut match_found: Option<(String, u32)> = None;

            if Process32FirstW(snapshot, &mut entry).is_ok() {
                loop {
                    let len = entry
                        .szExeFile
                        .iter()
                        .position(|&c| c == 0)
                        .unwrap_or(entry.szExeFile.len());
                    let exe_name = String::from_utf16_lossy(&entry.szExeFile[..len]);
                    let lower = exe_name.to_ascii_lowercase();

                    if BLOCKED_PROCESSES.iter().any(|&blocked| blocked == lower) {
                        match_found = Some((exe_name, entry.th32ProcessID));
                        break;
                    }

                    if Process32NextW(snapshot, &mut entry).is_err() {
                        break;
                    }
                }
            }

            let _ = CloseHandle(snapshot);
            return match_found;
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        None
    }
}

/// 3. Kiosk Lockdown Mode + Emergency Exit Shortcut (Ctrl+Shift+U)
#[tauri::command]
pub fn set_kiosk_lockdown(
    window: tauri::Window,
    app_handle: tauri::AppHandle,
    state: tauri::State<'_, SecurityState>,
    enabled: bool,
) -> Result<String, String> {
    state.kiosk_active.store(enabled, Ordering::SeqCst);

    window
        .set_always_on_top(enabled)
        .map_err(|e| format!("set_always_on_top failed: {e}"))?;
    window
        .set_fullscreen(enabled)
        .map_err(|e| format!("set_fullscreen failed: {e}"))?;

    let emergency_shortcut =
        Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyU);

    if enabled {
        let kiosk_flag = Arc::clone(&state.kiosk_active);
        let _ = app_handle.global_shortcut().unregister(emergency_shortcut);
        app_handle
            .global_shortcut()
            .on_shortcut(emergency_shortcut, move |app, _shortcut, event| {
                if event.state() == ShortcutState::Pressed && kiosk_flag.load(Ordering::Relaxed) {
                    kiosk_flag.store(false, Ordering::SeqCst);
                    if let Some(win) = app.get_webview_window("main") {
                        let _ = win.set_fullscreen(false);
                        let _ = win.set_always_on_top(false);
                    }
                    let _ = app.emit("kiosk-emergency-exit", ());
                }
            })
            .map_err(|e| format!("Failed to register Ctrl+Shift+U shortcut: {e}"))?;
    } else {
        let _ = app_handle.global_shortcut().unregister(emergency_shortcut);
    }

    Ok(if enabled {
        "Kiosk lockdown enabled (Ctrl+Shift+U emergency exit)".to_string()
    } else {
        "Kiosk lockdown disabled".to_string()
    })
}

/// 4. Clipboard Guard via Win32 EmptyClipboard
#[tauri::command]
pub fn enforce_clipboard_guard(
    state: tauri::State<'_, SecurityState>,
    enabled: bool,
    clear_now: Option<bool>,
) -> Result<String, String> {
    state
        .clipboard_guard_active
        .store(enabled, Ordering::SeqCst);

    let should_clear = enabled && clear_now.unwrap_or(true);

    #[cfg(target_os = "windows")]
    if should_clear {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::System::DataExchange::{
            CloseClipboard, EmptyClipboard, OpenClipboard,
        };

        unsafe {
            if OpenClipboard(HWND(std::ptr::null_mut())).is_ok() {
                let _ = EmptyClipboard();
                let _ = CloseClipboard();
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    let _ = should_clear;

    Ok(if enabled {
        "Clipboard guard active".to_string()
    } else {
        "Clipboard guard disabled".to_string()
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(SecurityState::default())
        .invoke_handler(tauri::generate_handler![
            set_screen_capture_protection,
            start_process_watchdog,
            set_kiosk_lockdown,
            enforce_clipboard_guard,
        ])
        .run(tauri::generate_context!())
        .expect("error while running SecureQA Workstation");
}
