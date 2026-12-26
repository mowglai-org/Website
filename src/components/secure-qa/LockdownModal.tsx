"use client";

import { useState } from "react";
import { CheckCircle2, Lock, ShieldAlert } from "lucide-react";
import { isTauriRuntime, verifySupervisorPin } from "@/lib/secure-qa/tauriBridge";

export interface LockdownModalProps {
    open: boolean;
    processName: string;
    recordId: string;
    actionStatus: string;
    /** Number of violations since the modal opened. */
    violationCount?: number;
    onResume: () => void;
    onPinRejected: () => void;
}

export function LockdownModal({
    open,
    processName,
    recordId,
    actionStatus,
    violationCount = 1,
    onResume,
    onPinRejected,
}: LockdownModalProps) {
    const [pin, setPin] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [checking, setChecking] = useState(false);

    if (!open) return null;

    const handleResume = async (e: React.FormEvent) => {
        e.preventDefault();
        if (checking) return;
        setChecking(true);
        const ok = await verifySupervisorPin(pin);
        setChecking(false);
        if (!ok) {
            setPin("");
            setError("Invalid Supervisor PIN. Attempt logged.");
            onPinRejected();
            return;
        }
        setPin("");
        setError(null);
        onResume();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md">
            <div className="w-full max-w-md overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl">
                {/* Red Shield Lock Header */}
                <div className="flex items-center gap-3 border-b border-red-100 bg-red-50 px-5 py-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DC2626] text-white">
                        <ShieldAlert className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900">
                            Unauthorized Application Stopped
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-600">
                            Background process{" "}
                            <strong className="font-mono text-[#DC2626]">
                                &ldquo;{processName}&rdquo;
                            </strong>{" "}
                            was automatically blocked to protect active borrower data.
                        </p>
                    </div>
                </div>

                <form onSubmit={(e) => void handleResume(e)} className="p-5">
                    {/* Policy Details Card */}
                    <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Policy</span>
                            <span className="font-medium text-slate-900">
                                Zero External Apps While {recordId} Is Open
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 pt-2">
                            <span className="text-slate-500">Status</span>
                            <span className="font-semibold text-[#DC2626]">
                                {actionStatus}
                                {violationCount > 1 && ` (${violationCount} violations)`}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 pt-2">
                            <span className="text-slate-500">Compliance</span>
                            <span className="inline-flex items-center gap-1 font-medium text-[#059669]">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Audit Event Logged
                            </span>
                        </div>
                    </div>

                    <div className="mt-4 space-y-1">
                        <label htmlFor="supervisor-pin" className="text-xs font-medium text-slate-700">
                            Supervisor PIN required to resume
                            {!isTauriRuntime() && (
                                <span className="font-normal text-slate-400"> (demo: 1234)</span>
                            )}
                        </label>
                        <div className="relative">
                            <Lock className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                            <input
                                id="supervisor-pin"
                                type="password"
                                inputMode="numeric"
                                value={pin}
                                onChange={(e) => {
                                    setPin(e.target.value);
                                    setError(null);
                                }}
                                placeholder="Enter Supervisor PIN"
                                autoComplete="off"
                                className="h-9 w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 font-mono text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                                autoFocus
                            />
                        </div>
                        {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}
                    </div>

                    <button
                        type="submit"
                        disabled={pin.trim().length === 0 || checking}
                        className="mt-4 flex h-9 w-full items-center justify-center rounded-md bg-[#0F172A] px-4 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                        Acknowledge &amp; Resume Work
                    </button>
                </form>
            </div>
        </div>
    );
}
