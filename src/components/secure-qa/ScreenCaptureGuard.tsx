"use client";

import { ShieldAlert } from "lucide-react";
import { MaskReason } from "@/hooks/useSecurityLockdown";
import { formatAuditTime } from "@/lib/secure-qa/auditLog";

export interface ScreenCaptureGuardProps {
    masked: boolean;
    reason: MaskReason | null;
    trigger: string | null;
    maskedAt: string | null;
    cooldownRemaining: number | null;
    windowFocused: boolean;
    onDismiss: () => void;
}

const REASON_COPY: Record<MaskReason, string> = {
    "capture-shortcut": "A screen capture shortcut was intercepted.",
    "focus-lost": "The workstation lost focus — a capture tool or another app may be active.",
    hidden: "The workstation was hidden or minimised.",
};

/** Modal shown while the document is masked; dismissable only once focus is back. */
export function ScreenCaptureGuard({
    masked,
    reason,
    trigger,
    maskedAt,
    cooldownRemaining,
    windowFocused,
    onDismiss,
}: ScreenCaptureGuardProps) {
    if (!masked || !reason) return null;

    const seconds = cooldownRemaining !== null ? Math.ceil(cooldownRemaining / 1000) : null;

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
            <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="capture-guard-title"
                className="w-full max-w-md overflow-hidden rounded-lg border-2 border-[#DC2626] bg-white shadow-2xl"
            >
                <div className="flex items-center gap-3 bg-[#DC2626] px-5 py-4 text-white">
                    <ShieldAlert className="h-6 w-6 shrink-0 animate-pulse" />
                    <div>
                        <h2 id="capture-guard-title" className="font-mono text-sm font-bold tracking-wide">
                            SCREEN CAPTURE INTERCEPTED
                        </h2>
                        <p className="text-xs text-red-100">Unauthorized Screen Grab Blocked</p>
                    </div>
                </div>

                <div className="space-y-3 p-5 text-xs text-slate-700">
                    <p>{REASON_COPY[reason]}</p>
                    <div className="space-y-1.5 rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-[11px]">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Trigger</span>
                            <span className="font-semibold text-slate-900">{trigger}</span>
                        </div>
                        {maskedAt && (
                            <div className="flex justify-between">
                                <span className="text-slate-500">Time</span>
                                <span className="text-slate-900">{formatAuditTime(maskedAt)}</span>
                            </div>
                        )}
                        <div className="flex justify-between">
                            <span className="text-slate-500">Action</span>
                            <span className="font-semibold text-[#DC2626]">
                                PII Masked • Clipboard Cleared • Logged
                            </span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onDismiss}
                        disabled={!windowFocused}
                        className="flex h-9 w-full items-center justify-center rounded-md bg-[#0F172A] text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                        {windowFocused
                            ? `Dismiss & Unmask${seconds !== null ? ` (auto in ${seconds}s)` : ""}`
                            : "Return focus to SecureQA to continue"}
                    </button>
                </div>
            </div>
        </div>
    );
}
