"use client";

import { ClipboardList, Cpu, Keyboard, Lock, MonitorOff, ShieldCheck } from "lucide-react";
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
        <section className="rounded-xl border border-[#1E293B] bg-[#111827] p-4 shadow-xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                        OS-Lockdown &amp; Anti-DLP Telemetry
                    </h2>
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                    Win32 Native Hook Simulation
                </span>
            </div>

            <div className="mb-4 grid gap-2 font-mono text-[11px] sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#0B0F17] px-3 py-2">
                    <span className="flex items-center gap-2 text-slate-300">
                        <MonitorOff className="h-3.5 w-3.5 text-[#10B981]" />
                        Window Capture (WDA_EXCLUDEFROMCAPTURE)
                    </span>
                    <span className="font-bold text-[#10B981]">PROTECTED</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#0B0F17] px-3 py-2">
                    <span className="flex items-center gap-2 text-slate-300">
                        <Keyboard className="h-3.5 w-3.5 text-[#10B981]" />
                        Global Hook (Alt+Tab / Win / PrtScn)
                    </span>
                    <span className="font-bold text-[#10B981]">LOCKED</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#0B0F17] px-3 py-2">
                    <span className="flex items-center gap-2 text-slate-300">
                        <Cpu className="h-3.5 w-3.5 text-[#10B981]" />
                        Unauthorized Process Watchdog
                    </span>
                    <span className={`font-bold ${lockdownOpen ? "text-[#EF4444]" : "text-[#10B981]"}`}>
                        {lockdownOpen ? "THREAT BLOCKED" : "SCANNING (0 THREATS)"}
                    </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#0B0F17] px-3 py-2">
                    <span className="flex items-center gap-2 text-slate-300">
                        <Lock className="h-3.5 w-3.5 text-[#10B981]" />
                        Clipboard Isolation
                    </span>
                    <span className="font-bold text-[#10B981]">SANDBOXED</span>
                </div>
            </div>

            {/* Live Audit & Typo Event Stream */}
            <div className="overflow-hidden rounded-lg border border-[#1E293B] bg-[#0B0F17]">
                <div className="flex items-center justify-between border-b border-[#1E293B] px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                        <ClipboardList className="h-3.5 w-3.5 text-[#10B981]" />
                        Live Audit &amp; Discrepancy Log ({auditLogs.length})
                    </span>
                    {auditLogs.length > 0 && (
                        <button
                            type="button"
                            onClick={onClearLogs}
                            className="text-[11px] text-slate-400 hover:text-white"
                        >
                            Clear
                        </button>
                    )}
                </div>

                {auditLogs.length === 0 ? (
                    <p className="p-4 text-center font-mono text-[11px] text-slate-500">
                        No discrepancies yet. Type a wrong letter or trigger Simulate Breach to test live logging.
                    </p>
                ) : (
                    <div className="max-h-40 divide-y divide-[#1E293B] overflow-y-auto font-mono text-[11px]">
                        {auditLogs.map((log) => (
                            <div key={log.id} className="px-3 py-2">
                                <span
                                    className={
                                        log.kind === "TYPO"
                                            ? "text-[#EF4444]"
                                            : log.kind === "SECURITY"
                                              ? "text-[#F59E0B]"
                                              : "text-[#10B981]"
                                    }
                                >
                                    [{log.timestamp}]
                                </span>{" "}
                                <span className="text-slate-300">{log.detail}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}
