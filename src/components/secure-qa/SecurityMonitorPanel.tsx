"use client";

import { useMemo } from "react";
import { Ban, Camera, Clipboard, Keyboard, ShieldAlert, ShieldCheck } from "lucide-react";
import {
    formatAuditTime,
    SecurityAuditEvent,
    SecurityEventType,
} from "@/lib/secure-qa/auditLog";
import { WATCHDOG_INTERVAL_MS } from "@/lib/secure-qa/securityPolicy";

export interface SecurityMonitorPanelProps {
    sessionLockActive: boolean;
    nativeRuntime: boolean;
    captureProtectionNative: boolean;
    /** True while the Unauthorized Application modal is open. */
    processViolationActive: boolean;
    /** True while the screen-capture mask is up. */
    captureMaskActive: boolean;
    auditLog: readonly SecurityAuditEvent[];
    onTestExternalAppBlock: () => void;
}

type Tone = "ok" | "warn" | "alert" | "off";

const TONE_CLS: Record<Tone, { badge: string; icon: string }> = {
    ok: { badge: "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]", icon: "text-[#059669]" },
    warn: { badge: "border-amber-200 bg-amber-50 text-amber-800", icon: "text-amber-600" },
    alert: { badge: "border-red-300 bg-red-600 text-white", icon: "text-[#DC2626]" },
    off: { badge: "border-slate-200 bg-slate-100 text-slate-500", icon: "text-slate-400" },
};

const EVENT_LABEL: Record<SecurityEventType, string> = {
    SCREEN_CAPTURE_BLOCKED: "Screen capture blocked",
    FOCUS_LOST_MASKED: "Focus lost — masked",
    PROCESS_TERMINATED: "Terminated",
    PROCESS_TERMINATION_FAILED: "Kill failed",
    CLIPBOARD_BLOCKED: "Clipboard blocked",
    NAVIGATION_BLOCKED: "Navigation blocked",
    CONTEXT_MENU_BLOCKED: "Context menu blocked",
    HARDWARE_INPUT_BLOCKED: "Hardware key blocked",
    SUPERVISOR_OVERRIDE: "Supervisor override",
    SUPERVISOR_PIN_REJECTED: "PIN rejected",
    POLICY_CHANGED: "Policy changed",
    CLIENT_SYNC: "Client app synced",
    EXTERNAL_ENTRY_MISMATCH: "External mismatch",
};

function lastOf(log: readonly SecurityAuditEvent[], types: SecurityEventType[]) {
    return log.find((e) => types.includes(e.type)) ?? null;
}

function countOf(log: readonly SecurityAuditEvent[], types: SecurityEventType[]) {
    return log.reduce((n, e) => (types.includes(e.type) ? n + 1 : n), 0);
}

export function SecurityMonitorPanel({
    sessionLockActive,
    nativeRuntime,
    captureProtectionNative,
    processViolationActive,
    captureMaskActive,
    auditLog,
    onTestExternalAppBlock,
}: SecurityMonitorPanelProps) {
    const rows = useMemo(() => {
        const procTypes: SecurityEventType[] = ["PROCESS_TERMINATED", "PROCESS_TERMINATION_FAILED"];
        const capTypes: SecurityEventType[] = ["SCREEN_CAPTURE_BLOCKED", "FOCUS_LOST_MASKED"];
        const clipTypes: SecurityEventType[] = ["CLIPBOARD_BLOCKED", "CONTEXT_MENU_BLOCKED"];
        const keyTypes: SecurityEventType[] = ["HARDWARE_INPUT_BLOCKED"];

        const lastProc = lastOf(auditLog, procTypes);
        const lastCap = lastOf(auditLog, capTypes);
        const lastClip = lastOf(auditLog, clipTypes);
        const procCount = countOf(auditLog, procTypes);
        const capCount = countOf(auditLog, capTypes);
        const clipCount = countOf(auditLog, clipTypes);
        const keyCount = countOf(auditLog, keyTypes);

        const off = !sessionLockActive;

        return [
            {
                key: "apps",
                icon: Ban,
                label: "Zero External Apps Open",
                sub: lastProc
                    ? `Last: ${lastProc.target} @ ${formatAuditTime(lastProc.timestamp)} • ${procCount} total`
                    : nativeRuntime
                      ? `Native watchdog polling every ${WATCHDOG_INTERVAL_MS}ms`
                      : "Browser preview — native watchdog unavailable",
                badge: off
                    ? "PAUSED"
                    : processViolationActive
                      ? "VIOLATION DETECTED • TERMINATED"
                      : nativeRuntime
                        ? "ENFORCED"
                        : "SIMULATED",
                tone: (off ? "off" : processViolationActive ? "alert" : nativeRuntime ? "ok" : "warn") as Tone,
                flash: processViolationActive,
            },
            {
                key: "capture",
                icon: Camera,
                label: "Screen Capture & Snipping Tools",
                sub: lastCap
                    ? `Last: ${lastCap.target} @ ${formatAuditTime(lastCap.timestamp)} • ${capCount} total`
                    : captureProtectionNative
                      ? "OS-level capture exclusion active"
                      : "Focus/shortcut masking (web fallback)",
                badge: off
                    ? "PAUSED"
                    : captureMaskActive
                      ? `BLOCKED & MASKED • ${lastCap ? formatAuditTime(lastCap.timestamp) : ""}`
                      : captureProtectionNative
                        ? "OS EXCLUDED"
                        : "MASK ON BLUR",
                tone: (off ? "off" : captureMaskActive ? "alert" : captureProtectionNative ? "ok" : "warn") as Tone,
                flash: captureMaskActive,
            },
            {
                key: "clip",
                icon: Clipboard,
                label: "Copy / Paste & Clipboard",
                sub: lastClip
                    ? `Last: ${lastClip.target} @ ${formatAuditTime(lastClip.timestamp)}`
                    : "Copy, cut, paste, drag & drop intercepted",
                badge: off ? "PAUSED" : `DISABLED • ${clipCount} BLOCKED`,
                tone: (off ? "off" : clipCount > 0 ? "warn" : "ok") as Tone,
                flash: false,
            },
            {
                key: "keys",
                icon: Keyboard,
                label: "Hardware Keyboard on PII Fields",
                sub: "Virtual only: KYC No., Names, DOB, Address, Zip",
                badge: off ? "PAUSED" : `VIRTUAL ONLY • ${keyCount} BLOCKED`,
                tone: (off ? "off" : "ok") as Tone,
                flash: false,
            },
        ];
    }, [
        auditLog,
        captureMaskActive,
        captureProtectionNative,
        nativeRuntime,
        processViolationActive,
        sessionLockActive,
    ]);

    const anyAlert = processViolationActive || captureMaskActive;

    return (
        <section className="flex h-full flex-col overflow-hidden bg-white">
            <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-3">
                <div className="flex items-center gap-1.5">
                    {anyAlert ? (
                        <ShieldAlert className="h-3.5 w-3.5 animate-pulse text-[#DC2626]" />
                    ) : (
                        <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
                    )}
                    <span className="text-xs font-semibold tracking-[-0.01em] text-slate-800">
                        System Isolation &amp; Process Guard
                    </span>
                </div>
                <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        !sessionLockActive
                            ? TONE_CLS.off.badge
                            : anyAlert
                              ? TONE_CLS.alert.badge
                              : TONE_CLS.ok.badge
                    }`}
                >
                    {!sessionLockActive ? "PAUSED" : anyAlert ? "INCIDENT" : "ENFORCED"}
                </span>
            </div>

            <div className="flex-1 overflow-auto px-3 py-2">
                <div className="divide-y divide-slate-100">
                    {rows.map((row) => {
                        const Icon = row.icon;
                        const cls = TONE_CLS[row.tone];
                        return (
                            <div key={row.key} className="flex items-center justify-between gap-2 py-1">
                                <span className="flex min-w-0 items-center gap-1.5">
                                    <Icon className={`h-3 w-3 shrink-0 ${cls.icon}`} />
                                    <span className="min-w-0">
                                        <span className="block truncate text-[11px] text-slate-700">
                                            {row.label}
                                        </span>
                                        <span className="block truncate font-mono text-[9px] text-slate-400">
                                            {row.sub}
                                        </span>
                                    </span>
                                </span>
                                <span
                                    className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${cls.badge} ${
                                        row.flash ? "animate-pulse" : ""
                                    }`}
                                >
                                    {row.badge}
                                </span>
                            </div>
                        );
                    })}
                </div>

                {auditLog.length > 0 && (
                    <div className="mt-2 space-y-0.5 border-t border-slate-200 pt-1.5">
                        {auditLog.slice(0, 4).map((ev) => (
                            <div
                                key={ev.id}
                                className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-0.5 font-mono text-[10px] text-slate-700"
                            >
                                <span className="truncate">
                                    <span className="font-semibold text-slate-900">
                                        {EVENT_LABEL[ev.type]}
                                    </span>{" "}
                                    {ev.target}
                                </span>
                                <span className="shrink-0 text-slate-400">
                                    {formatAuditTime(ev.timestamp)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="flex h-7 shrink-0 items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-3">
                <span className="font-mono text-[10px] text-slate-500">
                    {auditLog.length} audit event{auditLog.length === 1 ? "" : "s"} • exported with summary CSV
                </span>
                <button
                    type="button"
                    onClick={onTestExternalAppBlock}
                    className="text-[11px] font-medium text-slate-600 underline decoration-slate-300 underline-offset-2 transition hover:text-[#DC2626] hover:decoration-[#DC2626]"
                >
                    Test External App Block
                </button>
            </div>
        </section>
    );
}
