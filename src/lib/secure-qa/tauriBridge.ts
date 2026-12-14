export interface SecurityViolationEvent {
    process_name: string;
    pid: number;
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
                ? "Screen Blackout (DLP) simulated in browser preview"
                : "Screen Blackout disabled (browser preview)",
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
            message: enabled
                ? "Process Watchdog armed (browser preview — use Test Lockdown to simulate)"
                : "Process Watchdog paused (browser preview)",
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

export async function setKioskLockdown(
    enabled: boolean
): Promise<{ ok: boolean; native: boolean; message: string }> {
    const tauri = getTauriInternals();
    if (!tauri) {
        return {
            ok: true,
            native: false,
            message: enabled
                ? "Kiosk Pin simulated in browser preview (Ctrl+Shift+U to exit)"
                : "Kiosk Pin disabled (browser preview)",
        };
    }

    try {
        const message = await tauri.invoke<string>("set_kiosk_lockdown", {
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
            message: enabled
                ? "Clipboard Guard active (browser preview)"
                : "Clipboard Guard disabled",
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
