"use client";

import { useState } from "react";
import { AlertOctagon, Lock, ShieldAlert, Unlock } from "lucide-react";

interface LockdownModalProps {
    open: boolean;
    incidentId: string;
    processName: string;
    timestamp: string;
    workstationId: string;
    onUnlock: () => void;
}

export function LockdownModal({
    open,
    incidentId,
    processName,
    timestamp,
    workstationId,
    onUnlock,
}: LockdownModalProps) {
    const [pin, setPin] = useState("");
    const [error, setError] = useState<string | null>(null);

    if (!open) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (pin.trim() === "1234") {
            setPin("");
            setError(null);
            onUnlock();
        } else {
            setError("Invalid Supervisor PIN. Demo PIN is 1234.");
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F17]/90 p-4 backdrop-blur-md">
            <div className="w-full max-w-lg rounded-2xl border-2 border-[#EF4444] bg-[#111827] p-6 text-slate-100 shadow-2xl sm:p-8">
                <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EF44441A] text-[#EF4444]">
                        <ShieldAlert className="h-7 w-7" />
                    </div>
                    <div>
                        <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#EF4444]">
                            COMPLIANCE LOCKDOWN ACTIVE
                        </p>
                        <h2 className="text-lg font-bold text-white sm:text-xl">
                            SECURITY LOCKDOWN TRIGGERED — UNAUTHORIZED PROCESS DETECTED ({processName})
                        </h2>
                    </div>
                </div>

                <div className="mb-5 space-y-2 rounded-xl border border-[#EF4444]/40 bg-[#EF44441A] p-4 font-mono text-xs">
                    <div className="flex items-start gap-2 text-red-200">
                        <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                        <span>
                            Supervisor alert has been logged and active clipboard contents were wiped.
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 border-t border-[#EF4444]/25 pt-2 text-[11px] text-slate-300">
                        <span>Incident ID: {incidentId}</span>
                        <span>Timestamp: {timestamp}</span>
                        <span>Workstation: {workstationId}</span>
                        <span>Process: {processName}</span>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                    <label className="block text-xs font-medium text-slate-300">
                        Admin Override Unlock{" "}
                        <span className="font-mono text-[#10B981]">(Demo PIN: 1234)</span>
                    </label>
                    <div className="flex gap-2">
                        <div className="relative flex-1">
                            <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
                            <input
                                type="password"
                                placeholder="Enter 1234"
                                value={pin}
                                onChange={(e) => setPin(e.target.value)}
                                className="w-full rounded-xl border border-[#1E293B] bg-[#0B0F17] py-2.5 pl-9 pr-3 font-mono text-sm text-white outline-none focus:border-[#10B981]"
                                autoFocus
                            />
                        </div>
                        <button
                            type="submit"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#10B981] px-4 py-2.5 text-xs font-semibold text-[#0B0F17] transition hover:opacity-90"
                        >
                            <Unlock className="h-4 w-4" />
                            Unlock Workstation
                        </button>
                    </div>
                    {error && <p className="text-xs font-medium text-[#EF4444]">{error}</p>}
                </form>
            </div>
        </div>
    );
}
