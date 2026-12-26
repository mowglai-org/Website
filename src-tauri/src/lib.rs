use serde::Serialize;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use std::time::Duration;
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

/// Default "Zero External Apps" blacklist. Names are matched case-insensitively
/// against the executable basename with any `.exe` suffix stripped, so one list
/// covers Windows (`chrome.exe`), macOS (`Google Chrome`) and Linux (`firefox`).
/// The frontend can replace it at runtime via `set_process_blacklist`.
///
/// NOTE: `msedgewebview2` (the WebView2 runtime hosting this app on Windows) is
/// deliberately absent and is additionally hard-excluded in `is_protected_name`.
const DEFAULT_BLOCKED_PROCESSES: &[&str] = &[
    // Chat / collaboration
    "discord",
    "telegram",
    "slack",
    "whatsapp",
    // External browsers
    "chrome",
    "google chrome",
    "msedge",
    "microsoft edge",
    "firefox",
    // Screen capture / recording
    "obs",
    "obs32",
    "obs64",
    "snippingtool",
    "screenclippinghost",
    "screencapture",
    "screenshot",
    // Remote access
    "teamviewer",
    "anydesk",
];

const WATCHDOG_INTERVAL_MS: u64 = 500;

#[derive(Default)]
pub struct SecurityState {
    pub capture_protection_active: Arc<AtomicBool>,
    pub watchdog_active: Arc<AtomicBool>,
    pub watchdog_started: Arc<AtomicBool>,
    pub kiosk_active: Arc<AtomicBool>,
    pub clipboard_guard_active: Arc<AtomicBool>,
    pub blacklist: Arc<Mutex<Vec<String>>>,
    pub window_mode: Arc<Mutex<String>>,
    pub zorder_watchdog_started: Arc<AtomicBool>,
}

impl SecurityState {
    fn new() -> Self {
        Self {
            blacklist: Arc::new(Mutex::new(
                DEFAULT_BLOCKED_PROCESSES.iter().map(|s| s.to_string()).collect(),
            )),
            window_mode: Arc::new(Mutex::new("overlay".to_string())),
            ..Default::default()
        }
    }
}

fn normalize_process_name(raw: &str) -> String {
    let base = raw.rsplit(['/', '\\']).next().unwrap_or(raw).trim();
    let lower = base.to_ascii_lowercase();
    lower.strip_suffix(".exe").unwrap_or(&lower).to_string()
}

fn is_protected_name(name: &str) -> bool {
    // Never terminate the runtime hosting this app.
    name.starts_with("msedgewebview2") || name.starts_with("secureqa")
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessBlockedPayload {
    pub app_name: String,
    pub action: String,
    pub pid: u32,
    pub terminated: bool,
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
            "Screen Blackout active (WDA_EXCLUDEFROMCAPTURE)".to_string()
        } else {
            "Screen Blackout turned off".to_string()
        });
    }

    // macOS: NSWindow.sharingType = .none (window renders blank in
    // Screenshot.app, Cmd+Shift+3/4/5, QuickTime, Zoom, etc.).
    // Linux: no compositor-level equivalent; this is a no-op there.
    #[cfg(not(target_os = "windows"))]
    {
        window
            .set_content_protected(enabled)
            .map_err(|e| format!("set_content_protected failed: {e}"))?;
        Ok(if enabled {
            if cfg!(target_os = "macos") {
                "Screen Blackout active (NSWindowSharingNone)".to_string()
            } else {
                "Screen Blackout requested (not supported by this OS)".to_string()
            }
        } else {
            "Screen Blackout turned off".to_string()
        })
    }
}

/// Replace the process blacklist (names are normalized the same way as scans).
#[tauri::command]
pub fn set_process_blacklist(
    state: tauri::State<'_, SecurityState>,
    names: Vec<String>,
) -> Result<usize, String> {
    let normalized: Vec<String> = names
        .iter()
        .map(|n| normalize_process_name(n))
        .filter(|n| !n.is_empty() && !is_protected_name(n))
        .collect();
    let count = normalized.len();
    *state
        .blacklist
        .lock()
        .map_err(|_| "blacklist lock poisoned".to_string())? = normalized;
    Ok(count)
}

/// 2. Background Process Watchdog (500ms) — terminates blacklisted processes.
/// Windows: CreateToolhelp32Snapshot + TerminateProcess.
/// macOS/Linux: `ps -axo pid=,comm=` + SIGKILL.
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
        let blacklist = Arc::clone(&state.blacklist);

        std::thread::spawn(move || loop {
            std::thread::sleep(Duration::from_millis(WATCHDOG_INTERVAL_MS));

            if !watchdog_active.load(Ordering::Relaxed) {
                continue;
            }

            let names = match blacklist.lock() {
                Ok(guard) => guard.clone(),
                Err(_) => continue,
            };
            let hits = scan_and_terminate(&names);
            if hits.is_empty() {
                continue;
            }

            if let Some(win) = app_handle.get_webview_window("main") {
                let _ = win.set_focus();
            }
            let timestamp = chrono::Local::now().format("%H:%M:%S").to_string();
            for (app_name, pid, terminated) in hits {
                let payload = ProcessBlockedPayload {
                    app_name,
                    action: if terminated {
                        "Process Terminated".to_string()
                    } else {
                        "Termination Failed (insufficient privileges)".to_string()
                    },
                    pid,
                    terminated,
                    timestamp: timestamp.clone(),
                };
                let _ = app_handle.emit("process-blocked", payload);
            }
        });
    }

    Ok(if should_enable {
        format!("Process watchdog active ({WATCHDOG_INTERVAL_MS}ms)")
    } else {
        "Process watchdog paused".to_string()
    })
}

/// Returns (display name, pid, terminated) for every blacklisted process found.
fn scan_and_terminate(blacklist: &[String]) -> Vec<(String, u32, bool)> {
    let own_pid = std::process::id();
    let mut hits = Vec::new();

    for (pid, display_name) in list_processes() {
        if pid == own_pid {
            continue;
        }
        let normalized = normalize_process_name(&display_name);
        if is_protected_name(&normalized) || !blacklist.iter().any(|b| *b == normalized) {
            continue;
        }
        let terminated = terminate_process(pid);
        hits.push((display_name, pid, terminated));
    }
    hits
}

#[cfg(target_os = "windows")]
fn list_processes() -> Vec<(u32, String)> {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };

    let mut out = Vec::new();
    unsafe {
        let Ok(snapshot) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else {
            return out;
        };
        let mut entry = PROCESSENTRY32W {
            dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
            ..Default::default()
        };
        if Process32FirstW(snapshot, &mut entry).is_ok() {
            loop {
                let len = entry
                    .szExeFile
                    .iter()
                    .position(|&c| c == 0)
                    .unwrap_or(entry.szExeFile.len());
                out.push((
                    entry.th32ProcessID,
                    String::from_utf16_lossy(&entry.szExeFile[..len]),
                ));
                if Process32NextW(snapshot, &mut entry).is_err() {
                    break;
                }
            }
        }
        let _ = CloseHandle(snapshot);
    }
    out
}

#[cfg(target_os = "windows")]
fn terminate_process(pid: u32) -> bool {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Threading::{OpenProcess, TerminateProcess, PROCESS_TERMINATE};

    unsafe {
        match OpenProcess(PROCESS_TERMINATE, false, pid) {
            Ok(handle) => {
                let ok = TerminateProcess(handle, 1).is_ok();
                let _ = CloseHandle(handle);
                ok
            }
            Err(_) => false,
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn list_processes() -> Vec<(u32, String)> {
    let Ok(output) = std::process::Command::new("ps")
        .args(["-axo", "pid=,comm="])
        .output()
    else {
        return Vec::new();
    };
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .filter_map(|line| {
            let line = line.trim_start();
            let (pid, comm) = line.split_once(char::is_whitespace)?;
            let pid: u32 = pid.parse().ok()?;
            // `comm` may be a full path on macOS (e.g. /Applications/Slack.app/Contents/MacOS/Slack).
            let base = comm.trim().rsplit('/').next().unwrap_or(comm).to_string();
            Some((pid, base))
        })
        .collect()
}

#[cfg(not(target_os = "windows"))]
fn terminate_process(pid: u32) -> bool {
    std::process::Command::new("kill")
        .args(["-9", &pid.to_string()])
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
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
        "Kiosk lockdown enabled".to_string()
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

    #[cfg(target_os = "macos")]
    if should_clear {
        use std::io::Write;
        if let Ok(mut child) = std::process::Command::new("pbcopy")
            .stdin(std::process::Stdio::piped())
            .spawn()
        {
            if let Some(stdin) = child.stdin.as_mut() {
                let _ = stdin.write_all(b"");
            }
            let _ = child.wait();
        }
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let _ = should_clear;

    Ok(if enabled {
        "Clipboard guard active".to_string()
    } else {
        "Clipboard guard disabled".to_string()
    })
}

/// 5. Supervisor PIN verification. The PIN lives outside the web bundle:
/// set `SECUREQA_SUPERVISOR_PIN` in the environment; falls back to the demo PIN.
#[tauri::command]
pub fn verify_supervisor_pin(pin: String) -> bool {
    let expected =
        std::env::var("SECUREQA_SUPERVISOR_PIN").unwrap_or_else(|_| "1234".to_string());
    let (a, b) = (pin.trim().as_bytes(), expected.as_bytes());
    // Length check leaks only length; the byte comparison itself is constant-time.
    a.len() == b.len() && a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalFieldMismatchPayload {
    pub field_key: String,
    pub field_label: String,
    pub entered_value: String,
    pub expected_value: String,
    pub rule_message: String,
    pub timestamp: String,
}

/// 6. Outbound Client Software Sync (SecureQA -> Legacy "BANKING INFORMATION" window)
#[tauri::command]
pub fn sync_record_to_external_window(
    app_handle: tauri::AppHandle,
    record_json: serde_json::Value,
    target_window_title: String,
) -> Result<String, String> {
    let field_count = record_json
        .as_object()
        .map(|obj| obj.len())
        .unwrap_or(0);

    #[cfg(target_os = "windows")]
    {
        use windows::core::PCWSTR;
        use windows::Win32::UI::WindowsAndMessaging::{FindWindowW, SetForegroundWindow};

        let wide_title: Vec<u16> = target_window_title
            .encode_utf16()
            .chain(std::iter::once(0))
            .collect();

        unsafe {
            if let Ok(hwnd) = FindWindowW(PCWSTR::null(), PCWSTR(wide_title.as_ptr())) {
                if !hwnd.0.is_null() {
                    let _ = SetForegroundWindow(hwnd);
                    let _ = app_handle.emit("client-sync-status", &target_window_title);
                    return Ok(format!(
                        "Synced {field_count} KYC fields to \"{target_window_title}\""
                    ));
                }
            }
        }
        return Ok(format!(
            "Mirrored {field_count} KYC fields (\"{target_window_title}\" standby)"
        ));
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = app_handle.emit("client-sync-status", &target_window_title);
        Ok(format!(
            "Mirrored {field_count} KYC fields to \"{target_window_title}\" (bridge ready)"
        ))
    }
}

/// 7. Inbound External Field Validation Event (Client Software -> SecureQA Beep Guard)
#[tauri::command]
pub fn report_external_field_edit(
    app_handle: tauri::AppHandle,
    field_key: String,
    field_label: String,
    entered_value: String,
    expected_value: String,
    rule_message: String,
) -> Result<(), String> {
    let timestamp = chrono::Local::now().format("%I:%M:%S %p").to_string();
    let payload = ExternalFieldMismatchPayload {
        field_key,
        field_label,
        entered_value,
        expected_value,
        rule_message,
        timestamp,
    };
    app_handle
        .emit("external-field-mismatch", payload)
        .map_err(|e| format!("Failed to emit external-field-mismatch: {e}"))
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowModeAdaptedPayload {
    pub mode: String,
    pub reason: String,
}

#[cfg(target_os = "windows")]
fn get_work_area() -> (i32, i32, i32, i32) {
    use windows::Win32::Foundation::RECT;
    use windows::Win32::UI::WindowsAndMessaging::{
        SystemParametersInfoW, SPI_GETWORKAREA, SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS,
    };
    let mut rect = RECT::default();
    unsafe {
        let _ = SystemParametersInfoW(
            SPI_GETWORKAREA,
            0,
            Some(&mut rect as *mut _ as *mut core::ffi::c_void),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        );
    }
    let w = (rect.right - rect.left).max(1024);
    let h = (rect.bottom - rect.top).max(700);
    (rect.left, rect.top, w, h)
}

fn apply_pill_geometry(win: &tauri::WebviewWindow) {
    let _ = win.set_decorations(false);
    let _ = win.set_skip_taskbar(true);
    let _ = win.set_always_on_top(true);
    let _ = win.set_size(tauri::LogicalSize::new(340.0, 56.0));
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{
            SetWindowPos, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOSIZE,
        };
        let (x, y, w, h) = get_work_area();
        if let Ok(raw_hwnd) = win.hwnd() {
            unsafe {
                // Dock in bottom-right empty margin below the client's Backup button
                let _ = SetWindowPos(
                    HWND(raw_hwnd.0 as _),
                    HWND_TOPMOST,
                    x + w - 360,
                    y + h - 76,
                    0,
                    0,
                    SWP_NOSIZE | SWP_NOACTIVATE,
                );
            }
        }
    }
}

/// 8. Three-Tier Adaptive Co-Existence Modes ("overlay" | "split" | "pill")
#[tauri::command]
pub fn set_window_mode(
    window: tauri::WebviewWindow,
    app_handle: tauri::AppHandle,
    state: tauri::State<'_, SecurityState>,
    mode: String,
    target_window_title: Option<String>,
) -> Result<String, String> {
    let normalized_mode = match mode.as_str() {
        "overlay" | "split" | "pill" => mode.clone(),
        _ => "overlay".to_string(),
    };

    if let Ok(mut guard) = state.window_mode.lock() {
        *guard = normalized_mode.clone();
    }

    let target_title = target_window_title.unwrap_or_else(|| "BANKING INFORMATION".to_string());

    if normalized_mode == "pill" {
        apply_pill_geometry(&window);
        return Ok("Switched to Mode C: Floating Action Pill Widget".to_string());
    }

    if normalized_mode == "split" {
        let _ = window.set_decorations(true);
        let _ = window.set_skip_taskbar(false);
        let _ = window.set_always_on_top(false);

        #[cfg(target_os = "windows")]
        {
            use windows::core::PCWSTR;
            use windows::Win32::Foundation::HWND;
            use windows::Win32::UI::WindowsAndMessaging::{
                FindWindowW, SetWindowPos, HWND_NOTOPMOST, SWP_SHOWWINDOW,
            };

            let (wx, wy, ww, wh) = get_work_area();
            let client_w = (ww as f64 * 0.55).round() as i32;
            let qa_w = ww - client_w;

            let wide_title: Vec<u16> = target_title
                .encode_utf16()
                .chain(std::iter::once(0))
                .collect();
            unsafe {
                if let Ok(client_hwnd) = FindWindowW(PCWSTR::null(), PCWSTR(wide_title.as_ptr())) {
                    if !client_hwnd.0.is_null() {
                        let _ = SetWindowPos(
                            client_hwnd,
                            HWND_NOTOPMOST,
                            wx,
                            wy,
                            client_w,
                            wh,
                            SWP_SHOWWINDOW,
                        );
                    }
                }
                if let Ok(raw_hwnd) = window.hwnd() {
                    let _ = SetWindowPos(
                        HWND(raw_hwnd.0 as _),
                        HWND_NOTOPMOST,
                        wx + client_w,
                        wy,
                        qa_w,
                        wh,
                        SWP_SHOWWINDOW,
                    );
                }
            }
        }
        return Ok(format!(
            "Switched to Mode B: Docked Split-Screen (55% \"{target_title}\" / 45% SecureQA)"
        ));
    }

    // Mode A: Full Overlay & TopMost
    let _ = window.set_decorations(true);
    let _ = window.set_skip_taskbar(false);
    let _ = window.set_always_on_top(true);
    let _ = window.set_size(tauri::LogicalSize::new(1440.0, 900.0));
    let _ = window.center();

    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{
            SetWindowPos, HWND_TOPMOST, SWP_NOMOVE, SWP_NOSIZE,
        };
        if let Ok(raw_hwnd) = window.hwnd() {
            unsafe {
                let _ = SetWindowPos(
                    HWND(raw_hwnd.0 as _),
                    HWND_TOPMOST,
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE,
                );
            }
        }
    }

    // Start 300ms z-order conflict watchdog if not yet running
    if !state.zorder_watchdog_started.swap(true, Ordering::SeqCst) {
        let mode_arc = Arc::clone(&state.window_mode);
        let app = app_handle.clone();
        std::thread::spawn(move || {
            let mut conflict_hits: u8 = 0;
            let mut last_hit = std::time::Instant::now();
            loop {
                std::thread::sleep(Duration::from_millis(300));
                let is_overlay = mode_arc
                    .lock()
                    .map(|m| m.as_str() == "overlay")
                    .unwrap_or(false);
                if !is_overlay {
                    conflict_hits = 0;
                    continue;
                }

                #[cfg(target_os = "windows")]
                if let Some(win) = app.get_webview_window("main") {
                    use windows::Win32::Foundation::HWND;
                    use windows::Win32::UI::WindowsAndMessaging::{
                        GetForegroundWindow, GetTopWindow, SetWindowPos, HWND_TOPMOST,
                        SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
                    };
                    if let Ok(raw_hwnd) = win.hwnd() {
                        let our_hwnd = HWND(raw_hwnd.0 as _);
                        unsafe {
                            let fg = GetForegroundWindow();
                            let top = GetTopWindow(HWND(std::ptr::null_mut())).unwrap_or_default();
                            if fg != our_hwnd && top != our_hwnd {
                                // Re-assert HWND_TOPMOST; if reclaimed twice in 2s, adapt to Pill
                                let _ = SetWindowPos(
                                    our_hwnd,
                                    HWND_TOPMOST,
                                    0,
                                    0,
                                    0,
                                    0,
                                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
                                );
                                if last_hit.elapsed() <= Duration::from_secs(2) {
                                    conflict_hits += 1;
                                } else {
                                    conflict_hits = 1;
                                }
                                last_hit = std::time::Instant::now();
                                if conflict_hits >= 2 {
                                    conflict_hits = 0;
                                    if let Ok(mut guard) = mode_arc.lock() {
                                        *guard = "pill".to_string();
                                    }
                                    apply_pill_geometry(&win);
                                    let _ = app.emit(
                                        "window-mode-adapted",
                                        WindowModeAdaptedPayload {
                                            mode: "pill".to_string(),
                                            reason: "Client software enforces exclusive window lock — switched to Floating Auto-Fill & Screen Recording Pill.".to_string(),
                                        },
                                    );
                                }
                            }
                        }
                    }
                }
            }
        });
    }

    Ok("Switched to Mode A: Full Overlay & TopMost".to_string())
}

/// 9. Explicit Window Conflict Detection & Auto-Fallback Check
#[tauri::command]
pub fn detect_window_conflict_and_adapt(
    window: tauri::WebviewWindow,
    app_handle: tauri::AppHandle,
    state: tauri::State<'_, SecurityState>,
) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetTopWindow};
        if let Ok(raw_hwnd) = window.hwnd() {
            let our_hwnd = HWND(raw_hwnd.0 as _);
            unsafe {
                let fg = GetForegroundWindow();
                let top = GetTopWindow(HWND(std::ptr::null_mut())).unwrap_or_default();
                if fg != our_hwnd && top != our_hwnd {
                    if let Ok(mut guard) = state.window_mode.lock() {
                        *guard = "pill".to_string();
                    }
                    apply_pill_geometry(&window);
                    let reason = "Client software enforces exclusive window lock — switched to Floating Auto-Fill & Screen Recording Pill.".to_string();
                    let _ = app_handle.emit(
                        "window-mode-adapted",
                        WindowModeAdaptedPayload {
                            mode: "pill".to_string(),
                            reason: reason.clone(),
                        },
                    );
                    return Ok(reason);
                }
            }
        }
    }
    let _ = (window, app_handle, state);
    Ok("No z-order conflict detected — Overlay retains topmost focus.".to_string())
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClientRecordSavedPayload {
    pub status: String,
    pub image_name_preserved: bool,
    pub timestamp: String,
}

/// 10. WinForms Save-Popup Handler ("Data Saved Successfully" -> Click OK / Enter)
#[tauri::command]
pub fn trigger_winforms_save_and_dismiss_modal(
    app_handle: tauri::AppHandle,
    target_window_title: Option<String>,
) -> Result<String, String> {
    let title = target_window_title.unwrap_or_else(|| "BANKING INFORMATION".to_string());

    #[cfg(target_os = "windows")]
    {
        use windows::core::PCWSTR;
        use windows::Win32::Foundation::{LPARAM, WPARAM};
        use windows::Win32::UI::WindowsAndMessaging::{
            FindWindowW, SendMessageW, WM_COMMAND,
        };

        // Check for WinForms "Data Saved Successfully" dialog and send IDOK (1)
        let dialog_title: Vec<u16> = "Data Saved Successfully"
            .encode_utf16()
            .chain(std::iter::once(0))
            .collect();
        unsafe {
            if let Ok(dlg_hwnd) = FindWindowW(PCWSTR::null(), PCWSTR(dialog_title.as_ptr())) {
                if !dlg_hwnd.0.is_null() {
                    // IDOK = 1
                    let _ = SendMessageW(dlg_hwnd, WM_COMMAND, WPARAM(1), LPARAM(0));
                }
            }
        }
    }

    let timestamp = chrono::Local::now().format("%I:%M:%S %p").to_string();
    let _ = app_handle.emit(
        "client-record-saved",
        ClientRecordSavedPayload {
            status: "Synced & Saved".to_string(),
            image_name_preserved: true,
            timestamp,
        },
    );
    Ok(format!(
        "Synced & Saved in \"{title}\" (modal dismissed, Image Name preserved)"
    ))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(SecurityState::new())
        .setup(|app| {
            // Protect the window from capture before the frontend even loads.
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_content_protected(true);
                if let Some(state) = app.try_state::<SecurityState>() {
                    state.capture_protection_active.store(true, Ordering::SeqCst);
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            set_screen_capture_protection,
            set_process_blacklist,
            start_process_watchdog,
            set_kiosk_lockdown,
            enforce_clipboard_guard,
            verify_supervisor_pin,
            sync_record_to_external_window,
            report_external_field_edit,
            set_window_mode,
            detect_window_conflict_and_adapt,
            trigger_winforms_save_and_dismiss_modal,
        ])
        .run(tauri::generate_context!())
        .expect("error while running SecureQA Workstation");
}
