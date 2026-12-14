"use client";

import { AuditLogEntry } from "@/lib/secure-qa/types";

interface SecurityMonitorPanelProps {
    auditLogs: AuditLogEntry[];
    onClearLogs: () => void;
    lockdownOpen: boolean;
}

export function SecurityMonitorPanel({
    auditLogs,
    onClearLogs,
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

            {/* Compact 3-dot status strip */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#E2E8F0] px-3 py-1.5 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                    Screen Capture Exclusion: <strong className="text-slate-800">Active</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                    Global Key Hook: <strong className="text-slate-800">Active</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span
                        className={`h-1.5 w-1.5 rounded-full ${
                            lockdownOpen ? "bg-[#DC2626]" : "bg-[#059669]"
                        }`}
                    />
                    Process Watchdog:{" "}
                    <strong className={lockdownOpen ? "text-[#DC2626]" : "text-slate-800"}>
                        {lockdownOpen ? "Blocked" : "Active"}
                    </strong>
                </span>
            </div>

            {/* Live Scrolling Audit Log */}
            <div className="flex-1 overflow-auto bg-[#F8FAFC]/50 px-3 py-1.5 font-mono text-[11px]">
                {auditLogs.length === 0 ? (
                    <p className="py-4 text-center text-slate-400">
                        Telemetry stream ready. Keystroke mismatches &amp; policy events log here.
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
        </section>
    );
}
