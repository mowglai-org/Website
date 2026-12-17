import { KycEntryValues } from "./kycTypes";
import { DEMO_SUPERVISOR_PIN } from "./securityPolicy";

export type WindowMode = "overlay" | "split" | "pill";

export interface WindowModeAdaptedEvent {
    mode: WindowMode;
    reason: string;
}

export interface ExternalFieldMismatchEvent {
    fieldKey: string;
    fieldLabel: string;
    enteredValue: string;
    expectedValue: string;
    ruleMessage: string;
    timestamp: string;
}

export interface ClientSyncResult {
    ok: boolean;
    native: boolean;
    message: string;
}

export interface ProcessBlockedEvent {
    appName: string;
    action: string;
    pid: number;
    terminated: boolean;
    timestamp: string;
}

interface TauriInternals {
    invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
    transformCallback?: <T = unknown>(
        callback: (response: { payload: T }) => void,
        once?: boolean
    ) => number;
}

function getTauriInternals(): TauriInternals | null {
    if (typeof window === "undefined") return null;
    const w = window as unknown as { __TAURI_INTERNALS__?: TauriInternals };
    return w.__TAURI_INTERNALS__ ?? null;
}

export function isTauriRuntime(): boolean {
    return getTauriInternals() !== null;
}

export async function setScreenCaptureProtection(
    enabled: boolean
): Promise<{ ok: boolean; native: boolean; message: string }> {
    const tauri = getTauriInternals();
    if (!tauri) {
        return {
            ok: true,
            native: false,
            message: enabled
                ? "Screen Blackout enabled (privacy shield active)"
                : "Screen Blackout turned off",
        };
    }

    try {
        const message = await tauri.invoke<string>("set_screen_capture_protection", {
            enabled,
        });
        return { ok: true, native: true, message };
    } catch (err) {
        return {
            ok: false,
            native: true,
            message: err instanceof Error ? err.message : String(err),
        };
    }
}

export async function startProcessWatchdog(
    enabled: boolean
): Promise<{ ok: boolean; native: boolean; message: string }> {
    const tauri = getTauriInternals();
    if (!tauri) {
        return {
            ok: true,
            native: false,
            message: enabled ? "Session Lock active" : "Session Lock paused",
        };
    }

    try {
        const message = await tauri.invoke<string>("start_process_watchdog", {
            enabled,
        });
        return { ok: true, native: true, message };
    } catch (err) {
        return {
            ok: false,
            native: true,
            message: err instanceof Error ? err.message : String(err),
        };
    }
}

export async function enforceClipboardGuard(
    enabled: boolean,
    clearNow = true
): Promise<{ ok: boolean; native: boolean; message: string }> {
    const tauri = getTauriInternals();
    if (!tauri) {
        return {
            ok: true,
            native: false,
            message: enabled ? "Clipboard disabled" : "Clipboard enabled",
        };
    }

    try {
        const message = await tauri.invoke<string>("enforce_clipboard_guard", {
            enabled,
            clearNow,
        });
        return { ok: true, native: true, message };
    } catch (err) {
        return {
            ok: false,
            native: true,
            message: err instanceof Error ? err.message : String(err),
        };
    }
}

export async function setProcessBlacklist(names: readonly string[]): Promise<number | null> {
    const tauri = getTauriInternals();
    if (!tauri) return null;
    try {
        return await tauri.invoke<number>("set_process_blacklist", { names: [...names] });
    } catch {
        return null;
    }
}

/**
 * Outbound Sync (SecureQA -> Client Software).
 * In Tauri desktop mode, locates the target window ("BANKING INFORMATION") and mirrors
 * normalized KYC values. In web demo mode, returns a simulated mirror confirmation.
 */
export async function syncRecordToExternalWindow(
    record: KycEntryValues,
    targetWindowTitle = "BANKING INFORMATION"
): Promise<ClientSyncResult> {
    const tauri = getTauriInternals();
    if (!tauri) {
        return {
            ok: true,
            native: false,
            message: `Mirrored ${Object.keys(record).length} fields to "${targetWindowTitle}" (Web Demo)`,
        };
    }

    try {
        const message = await tauri.invoke<string>("sync_record_to_external_window", {
            recordJson: record,
            targetWindowTitle,
        });
        return { ok: true, native: true, message };
    } catch (err) {
        return {
            ok: false,
            native: true,
            message: err instanceof Error ? err.message : String(err),
        };
    }
}

/** Native check in the Tauri shell; demo PIN comparison in the browser preview. */
export async function verifySupervisorPin(pin: string): Promise<boolean> {
    const tauri = getTauriInternals();
    if (!tauri) return pin.trim() === DEMO_SUPERVISOR_PIN;
    try {
        return await tauri.invoke<boolean>("verify_supervisor_pin", { pin });
    } catch {
        return false;
    }
}

export async function setWindowMode(
    mode: WindowMode,
    targetWindowTitle = "BANKING INFORMATION"
): Promise<ClientSyncResult> {
    const tauri = getTauriInternals();
    if (!tauri) {
        const label =
            mode === "overlay"
                ? "Mode A: Full Overlay"
                : mode === "split"
                  ? "Mode B: Docked Split-Screen"
                  : "Mode C: Floating Action Pill";
        return { ok: true, native: false, message: `${label} (Web Demo)` };
    }
    try {
        const message = await tauri.invoke<string>("set_window_mode", {
            mode,
            targetWindowTitle,
        });
        return { ok: true, native: true, message };
    } catch (err) {
        return {
            ok: false,
            native: true,
            message: err instanceof Error ? err.message : String(err),
        };
    }
}

export async function detectWindowConflictAndAdapt(): Promise<ClientSyncResult> {
    const tauri = getTauriInternals();
    if (!tauri) {
        return {
            ok: true,
            native: false,
            message: "No conflict in browser preview",
        };
    }
    try {
        const message = await tauri.invoke<string>("detect_window_conflict_and_adapt");
        return { ok: true, native: true, message };
    } catch (err) {
        return {
            ok: false,
            native: true,
            message: err instanceof Error ? err.message : String(err),
        };
    }
}

export async function triggerWinformsSaveAndDismissModal(
    targetWindowTitle = "BANKING INFORMATION"
): Promise<ClientSyncResult> {
    const tauri = getTauriInternals();
    if (!tauri) {
        return {
            ok: true,
            native: false,
            message: `Synced & Saved in "${targetWindowTitle}" (modal dismissed, Image Name preserved)`,
        };
    }
    try {
        const message = await tauri.invoke<string>("trigger_winforms_save_and_dismiss_modal", {
            targetWindowTitle,
        });
        return { ok: true, native: true, message };
    } catch (err) {
        return {
            ok: false,
            native: true,
            message: err instanceof Error ? err.message : String(err),
        };
    }
}

export async function listenTauriEvent<T>(
    eventName: string,
    handler: (payload: T) => void
): Promise<() => void> {
    const tauri = getTauriInternals();
    if (!tauri || !tauri.transformCallback) {
        return () => {};
    }

    try {
        const callbackId = tauri.transformCallback<T>((event) => {
            handler(event.payload);
        });
        const eventId = await tauri.invoke<number>("plugin:event|listen", {
            event: eventName,
            target: { kind: "Any" },
            handler: callbackId,
        });
        return () => {
            void tauri.invoke("plugin:event|unlisten", {
                event: eventName,
                eventId,
            });
        };
    } catch {
        return () => {};
    }
}
