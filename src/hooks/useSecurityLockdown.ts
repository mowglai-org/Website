"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SecurityEventInput } from "@/lib/secure-qa/auditLog";
import {
    matchCaptureShortcut,
    matchNavigationShortcut,
    UNMASK_COOLDOWN_MS,
} from "@/lib/secure-qa/securityPolicy";
import { enforceClipboardGuard } from "@/lib/secure-qa/tauriBridge";

export type MaskReason = "capture-shortcut" | "focus-lost" | "hidden";

export interface SecurityMaskState {
    masked: boolean;
    reason: MaskReason | null;
    trigger: string | null;
    maskedAt: string | null; // ISO
    /** ms left before auto-unmask; null while the window is still unfocused. */
    cooldownRemaining: number | null;
    windowFocused: boolean;
}

export interface UseSecurityLockdownOptions {
    enabled: boolean;
    onEvent: (event: SecurityEventInput) => void;
    /** Fires the instant a mask goes up (sound, stop auto-typing, etc.). */
    onMask?: (reason: MaskReason, trigger: string) => void;
}

const INITIAL: SecurityMaskState = {
    masked: false,
    reason: null,
    trigger: null,
    maskedAt: null,
    cooldownRemaining: null,
    windowFocused: true,
};

function clearClipboard() {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        // Rejects when the document is unfocused; the native guard covers that case.
        navigator.clipboard.writeText("").catch(() => {});
    }
    void enforceClipboardGuard(true, true);
}

function isAppFocused() {
    return document.visibilityState === "visible" && document.hasFocus();
}

export function useSecurityLockdown({ enabled, onEvent, onMask }: UseSecurityLockdownOptions) {
    const [state, setState] = useState<SecurityMaskState>(INITIAL);

    const onEventRef = useRef(onEvent);
    const onMaskRef = useRef(onMask);
    useEffect(() => {
        onEventRef.current = onEvent;
        onMaskRef.current = onMask;
    }, [onEvent, onMask]);

    const cooldownEndRef = useRef<number | null>(null);
    const maskedRef = useRef(false);

    const startCooldown = useCallback(() => {
        cooldownEndRef.current = Date.now() + UNMASK_COOLDOWN_MS;
        setState((s) => ({ ...s, windowFocused: true, cooldownRemaining: UNMASK_COOLDOWN_MS }));
    }, []);

    const cancelCooldown = useCallback(() => {
        cooldownEndRef.current = null;
        setState((s) => ({ ...s, windowFocused: false, cooldownRemaining: null }));
    }, []);

    const unmask = useCallback(() => {
        maskedRef.current = false;
        cooldownEndRef.current = null;
        setState({ ...INITIAL, windowFocused: true });
    }, []);

    const mask = useCallback(
        (reason: MaskReason, trigger: string) => {
            clearClipboard();
            const alreadyMasked = maskedRef.current;
            maskedRef.current = true;

            setState((s) => ({
                ...s,
                masked: true,
                reason: alreadyMasked && s.reason === "capture-shortcut" ? s.reason : reason,
                trigger: alreadyMasked && s.reason === "capture-shortcut" ? s.trigger : trigger,
                maskedAt: new Date().toISOString(),
            }));

            if (isAppFocused()) startCooldown();
            else cancelCooldown();

            // A focus-loss that follows a capture shortcut is the same incident.
            if (alreadyMasked && reason !== "capture-shortcut") return;

            onEventRef.current({
                type: reason === "capture-shortcut" ? "SCREEN_CAPTURE_BLOCKED" : "FOCUS_LOST_MASKED",
                target: trigger,
                detail:
                    reason === "capture-shortcut"
                        ? "Screen capture shortcut intercepted; document masked, clipboard cleared"
                        : "Window lost focus; document masked, clipboard cleared",
            });
            onMaskRef.current?.(reason, trigger);
        },
        [cancelCooldown, startCooldown]
    );

    /** Explicit dismissal: only honoured while the app actually has focus. */
    const dismissMask = useCallback(() => {
        if (!isAppFocused()) return false;
        unmask();
        return true;
    }, [unmask]);

    // Cooldown ticker
    const cooling = state.masked && state.cooldownRemaining !== null;
    useEffect(() => {
        if (!cooling) return;
        const id = window.setInterval(() => {
            const end = cooldownEndRef.current;
            if (end === null) return;
            const left = end - Date.now();
            if (left <= 0) unmask();
            else setState((s) => ({ ...s, cooldownRemaining: left }));
        }, 100);
        return () => window.clearInterval(id);
    }, [cooling, unmask]);

    // Drop the mask if the policy is switched off.
    useEffect(() => {
        if (!enabled && maskedRef.current) unmask();
    }, [enabled, unmask]);

    // Global listeners
    useEffect(() => {
        if (!enabled) return;

        const log = (event: SecurityEventInput) => onEventRef.current(event);

        const onKey = (e: KeyboardEvent) => {
            const capture = matchCaptureShortcut(e);
            if (capture) {
                e.preventDefault();
                e.stopPropagation();
                // PrintScreen often only emits keyup on Windows; avoid double-logging.
                if (e.type === "keyup" && capture !== "PrintScreen") return;
                if (e.type === "keydown" && capture === "PrintScreen") return;
                mask("capture-shortcut", capture);
                return;
            }
            if (e.type !== "keydown") return;
            const nav = matchNavigationShortcut(e);
            if (nav) {
                e.preventDefault();
                e.stopPropagation();
                log({ type: "NAVIGATION_BLOCKED", target: nav, detail: "Tab/window shortcut blocked" });
            }
        };

        const onClipboard = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            clearClipboard();
            log({
                type: "CLIPBOARD_BLOCKED",
                target: e.type,
                detail: `${e.type} blocked while borrower record is open`,
            });
        };

        const onDragOver = (e: DragEvent) => e.preventDefault();

        const onContextMenu = (e: MouseEvent) => {
            e.preventDefault();
            log({
                type: "CONTEXT_MENU_BLOCKED",
                target: "contextmenu",
                detail: "Right-click menu suppressed",
            });
        };

        const onBlur = () => mask("focus-lost", "window.blur");
        const onFocus = () => {
            clearClipboard();
            if (maskedRef.current && isAppFocused()) startCooldown();
        };
        const onVisibility = () => {
            if (document.visibilityState === "hidden") mask("hidden", "visibilitychange");
            else onFocus();
        };

        window.addEventListener("keydown", onKey, true);
        window.addEventListener("keyup", onKey, true);
        for (const t of ["copy", "cut", "paste", "dragstart", "drop"]) {
            document.addEventListener(t, onClipboard, true);
        }
        document.addEventListener("dragover", onDragOver, true);
        document.addEventListener("contextmenu", onContextMenu, true);
        window.addEventListener("blur", onBlur);
        window.addEventListener("focus", onFocus);
        document.addEventListener("visibilitychange", onVisibility);

        clearClipboard();
        if (!isAppFocused()) mask("focus-lost", "initial-unfocused");

        return () => {
            window.removeEventListener("keydown", onKey, true);
            window.removeEventListener("keyup", onKey, true);
            for (const t of ["copy", "cut", "paste", "dragstart", "drop"]) {
                document.removeEventListener(t, onClipboard, true);
            }
            document.removeEventListener("dragover", onDragOver, true);
            document.removeEventListener("contextmenu", onContextMenu, true);
            window.removeEventListener("blur", onBlur);
            window.removeEventListener("focus", onFocus);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [enabled, mask, startCooldown]);

    return { ...state, dismissMask, triggerMask: mask };
}
