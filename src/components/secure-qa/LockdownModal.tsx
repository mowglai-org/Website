"use client";

import { useState } from "react";
import { CheckCircle2, Lock, ShieldAlert } from "lucide-react";

interface LockdownModalProps {
    open: boolean;
    processName: string;
    recordId: string;
    actionStatus: string;
    onResume: () => void;
}

export function LockdownModal({
    open,
    processName,
    recordId,
    actionStatus,
    onResume,
}: LockdownModalProps) {
    const [requirePin, setRequirePin] = useState(false);
    const [pin, setPin] = useState("");
    const [error, setError] = useState<string | null>(null);

    if (!open) return null;

    const handleResume = (e: React.FormEvent) => {
        e.preventDefault();
        if (requirePin && pin.trim() !== "1234") {
            setError("Invalid Supervisor PIN. Demo PIN is 1234.");
            return;
        }
        setPin("");
        setError(null);
        onResume();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-sm">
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

                <form onSubmit={handleResume} className="p-5">
                    {/* Policy Details Card */}
                    <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Policy</span>
                            <span className="font-medium text-slate-900">
                                Zero External Apps While Record #{recordId} Is Open
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 pt-2">
                            <span className="text-slate-500">Status</span>
                            <span className="font-semibold text-[#DC2626]">
                                {actionStatus}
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

                    {/* Optional Supervisor PIN Toggle */}
                    <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                        <input
                            type="checkbox"
                            checked={requirePin}
                            onChange={(e) => {
                                setRequirePin(e.target.checked);
                                setError(null);
                            }}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-[#0F172A] focus:ring-[#2563EB]"
                        />
                        <span>Require Supervisor PIN (1234)</span>
                    </label>

                    {requirePin && (
                        <div className="mt-2.5 space-y-1">
                            <div className="relative">
                                <Lock className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                                <input
                                    type="password"
                                    value={pin}
                                    onChange={(e) => setPin(e.target.value)}
                                    placeholder="Enter PIN (1234)"
                                    className="h-9 w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 font-mono text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                                    autoFocus
                                />
                            </div>
                            {error && (
                                <p className="text-xs font-medium text-[#DC2626]">{error}</p>
                            )}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="mt-4 flex h-9 w-full items-center justify-center rounded-md bg-[#0F172A] px-4 text-xs font-medium text-white transition hover:bg-slate-800"
                    >
                        Acknowledge &amp; Resume Work
                    </button>
                </form>
            </div>
        </div>
    );
}
