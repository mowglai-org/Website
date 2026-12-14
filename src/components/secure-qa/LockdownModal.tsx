"use client";

import { useState } from "react";
import { Lock, ShieldAlert } from "lucide-react";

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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md overflow-hidden rounded-lg border border-slate-300 bg-white shadow-2xl">
                {/* Crisp Corporate Red Header Banner */}
                <div className="flex items-center gap-3 bg-[#DC2626] px-5 py-3.5 text-white">
                    <ShieldAlert className="h-5 w-5 shrink-0" />
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-red-100">
                            Enterprise Endpoint DLP Enforcement
                        </p>
                        <h2 className="text-sm font-semibold">
                            Workstation Locked — Endpoint Compliance Policy
                        </h2>
                    </div>
                </div>

                <div className="p-5">
                    <p className="text-xs leading-relaxed text-slate-600">
                        An unauthorized background process was detected by the OS-level watchdog.
                        Active input has been suspended, clipboard contents wiped, and a compliance
                        incident logged.
                    </p>

                    {/* Incident Metadata Table */}
                    <div className="mt-4 overflow-hidden rounded border border-[#E2E8F0]">
                        <table className="w-full text-left font-mono text-[11px]">
                            <tbody className="divide-y divide-[#E2E8F0]">
                                <tr>
                                    <th className="bg-[#F8FAFC] px-3 py-1.5 font-medium text-slate-500">
                                        Incident ID
                                    </th>
                                    <td className="px-3 py-1.5 text-slate-900">{incidentId}</td>
                                </tr>
                                <tr>
                                    <th className="bg-[#F8FAFC] px-3 py-1.5 font-medium text-slate-500">
                                        Blocked Process
                                    </th>
                                    <td className="px-3 py-1.5 font-semibold text-[#DC2626]">
                                        {processName}
                                    </td>
                                </tr>
                                <tr>
                                    <th className="bg-[#F8FAFC] px-3 py-1.5 font-medium text-slate-500">
                                        Workstation
                                    </th>
                                    <td className="px-3 py-1.5 text-slate-900">{workstationId}</td>
                                </tr>
                                <tr>
                                    <th className="bg-[#F8FAFC] px-3 py-1.5 font-medium text-slate-500">
                                        Timestamp
                                    </th>
                                    <td className="px-3 py-1.5 text-slate-900">{timestamp}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <form onSubmit={handleSubmit} className="mt-4 space-y-2.5">
                        <label className="block text-xs font-medium text-slate-700">
                            Supervisor PIN Override{" "}
                            <span className="font-mono text-slate-500">(Demo PIN: 1234)</span>
                        </label>
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <Lock className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                                <input
                                    type="password"
                                    value={pin}
                                    onChange={(e) => setPin(e.target.value)}
                                    placeholder="1234"
                                    className="h-9 w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 font-mono text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                                    autoFocus
                                />
                            </div>
                            <button
                                type="submit"
                                className="h-9 rounded-md bg-[#0F172A] px-4 text-xs font-medium text-white transition hover:bg-slate-800"
                            >
                                Unlock
                            </button>
                        </div>
                        {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}
                    </form>
                </div>
            </div>
        </div>
    );
}
