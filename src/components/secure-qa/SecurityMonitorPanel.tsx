"use client";

import { AuditLogEntry } from "@/lib/secure-qa/types";

interface SecurityMonitorPanelProps {
    auditLogs: AuditLogEntry[];
    onClearLogs: () => void;
    onTestLockdown: () => void;
    screenBlackout: boolean;
    watchdogActive: boolean;
    clipboardGuard: boolean;
    kioskPin: boolean;
    lockdownOpen: boolean;
}

export function SecurityMonitorPanel({
    auditLogs,
    onClearLogs,
    onTestLockdown,
    screenBlackout,
    watchdogActive,
    clipboardGuard,
    kioskPin,
    lockdownOpen,
}: SecurityMonitorPanelProps) {
    return (
        <section className="flex h-full flex-col overflow-hidden bg-white">
            <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-3">
                <span className="text-xs font-semibold tracking-[-0.01em] text-slate-800">
                    Endpoint Security &amp; Audit Telemetry
                </span>
                {auditLogs.length > 0 && (
                    <button
                        type="button"
                        onClick={onClearLogs}
                        className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
                    >
                        Clear
                    </button>
                )}
            </div>

            {/* Compact telemetry status strip */}
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 border-b border-[#E2E8F0] px-3 py-1.5 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                    <span
                        className={`h-1.5 w-1.5 rounded-full ${
                            screenBlackout ? "bg-[#059669]" : "bg-slate-400"
                        }`}
                    />
                    Capture Blackout:{" "}
                    <strong className="text-slate-800">
                        {screenBlackout ? "Active" : "Off"}
                    </strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span
                        className={`h-1.5 w-1.5 rounded-full ${
                            clipboardGuard ? "bg-[#059669]" : "bg-slate-400"
                        }`}
                    />
                    Clipboard Guard:{" "}
                    <strong className="text-slate-800">
                        {clipboardGuard ? "Active" : "Off"}
                    </strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span
                        className={`h-1.5 w-1.5 rounded-full ${
                            lockdownOpen
                                ? "bg-[#DC2626]"
                                : watchdogActive
                                  ? "bg-[#059669]"
                                  : "bg-slate-400"
                        }`}
                    />
                    Watchdog:{" "}
                    <strong className={lockdownOpen ? "text-[#DC2626]" : "text-slate-800"}>
                        {lockdownOpen ? "Blocked" : watchdogActive ? "Active" : "Paused"}
                    </strong>
                </span>
                {kioskPin && (
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                        Kiosk: <strong className="text-slate-800">Pinned</strong>
                    </span>
                )}
            </div>

            {/* Live Scrolling Audit Log */}
            <div className="flex-1 overflow-auto bg-[#F8FAFC]/50 px-3 py-1.5 font-mono text-[11px]">
                {auditLogs.length === 0 ? (
                    <p className="py-4 text-center text-slate-400">
                        Telemetry stream ready. Keystroke mismatches &amp; Win32 DLP events log here.
                    </p>
                ) : (
                    <div className="space-y-1">
                        {auditLogs.map((log) => (
                            <div key={log.id} className="truncate">
                                <span
                                    className={
                                        log.kind === "TYPO"
                                            ? "font-semibold text-[#DC2626]"
                                            : log.kind === "SECURITY"
                                              ? "font-semibold text-amber-700"
                                              : "font-semibold text-[#059669]"
                                    }
                                >
                                    [{log.timestamp}]
                                </span>{" "}
                                <span className="text-slate-700">{log.detail}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Discreet Telemetry Footer */}
            <div className="flex h-6 shrink-0 items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[10px] text-slate-500">
                <span className="font-mono">
                    Blocklist: SnippingTool.exe, Discord.exe, Telegram.exe
                </span>
                <button
                    type="button"
                    onClick={onTestLockdown}
                    className="font-medium text-slate-500 underline decoration-slate-300 underline-offset-2 transition hover:text-[#DC2626] hover:decoration-[#DC2626]"
                >
                    Test Lockdown
                </button>
            </div>
        </section>
    );
}
