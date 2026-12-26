import { KycFieldKey } from "./kycTypes";

/** Polling interval used by the native watchdog (mirrors WATCHDOG_INTERVAL_MS in lib.rs). */
export const WATCHDOG_INTERVAL_MS = 500;

/** Masking stays up for this long after focus returns (or after a capture shortcut). */
export const UNMASK_COOLDOWN_MS = 3000;

/** Browser-only fallback PIN. In the Tauri shell the PIN is verified natively (SECUREQA_SUPERVISOR_PIN). */
export const DEMO_SUPERVISOR_PIN = "1234";

/**
 * "Zero External Apps" blacklist pushed to the native watchdog on startup.
 * Matched case-insensitively against the executable basename with `.exe` stripped.
 */
export const PROCESS_BLACKLIST: readonly string[] = [
    "discord",
    "telegram",
    "slack",
    "whatsapp",
    "chrome",
    "google chrome",
    "msedge",
    "microsoft edge",
    "firefox",
    "obs",
    "obs32",
    "obs64",
    "snippingtool",
    "screenclippinghost",
    "screencapture",
    "screenshot",
    "teamviewer",
    "anydesk",
];

/** KYC fields treated as PII: blurred while masked, and hardware-keyboard locked. */
export const PII_FIELDS: readonly KycFieldKey[] = [
    "kycNumber",
    "name",
    "guardianName",
    "dob",
    "address",
    "zip",
    "relatedPersonName",
];

export function isPiiField(key: KycFieldKey): boolean {
    return PII_FIELDS.includes(key);
}

/** Returns a label if the key event is a known screenshot shortcut. */
export function matchCaptureShortcut(e: KeyboardEvent): string | null {
    if (e.key === "PrintScreen" || e.code === "PrintScreen") return "PrintScreen";
    if (e.metaKey && e.shiftKey && ["Digit3", "Digit4", "Digit5"].includes(e.code)) {
        return `Cmd+Shift+${e.code.slice(-1)}`;
    }
    if (e.shiftKey && (e.ctrlKey || e.metaKey) && e.code === "KeyS") {
        return `${e.ctrlKey ? "Ctrl" : "Meta"}+Shift+S`;
    }
    return null;
}

/** Returns a label if the key event would open/close a tab or window. */
export function matchNavigationShortcut(e: KeyboardEvent): string | null {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
    const mod = e.metaKey ? "Cmd" : "Ctrl";
    if (e.code === "KeyT") return `${mod}+T (new tab)`;
    if (e.code === "KeyN") return `${mod}+N (new window)`;
    if (e.code === "KeyW") return `${mod}+W (close tab)`;
    return null;
}
