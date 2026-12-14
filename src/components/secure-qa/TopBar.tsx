"use client";

import { useState } from "react";
import {
    ChevronDown,
    MonitorOff,
    Shield,
    ShieldAlert,
    Volume2,
    VolumeX,
} from "lucide-react";
import { MortgageRecord } from "@/lib/secure-qa/types";

interface TopBarProps {
    records: MortgageRecord[];
    activeRecordId: string;
    onSelectRecord: (recordId: string) => void;
    accuracyPct: string;
    muted: boolean;
    onToggleMute: () => void;
    lockdownOpen: boolean;
    onTestPrintScreen: () => void;
    onTestRestrictedApp: () => void;
}

export function TopBar({
    records,
    activeRecordId,
    onSelectRecord,
    accuracyPct,
    muted,
    onToggleMute,
    lockdownOpen,
    onTestPrintScreen,
    onTestRestrictedApp,
}: TopBarProps) {
    const [menuOpen, setMenuOpen] = useState(false);

    return (
        <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-[#0F172A] px-4 text-slate-100">
            {/* Left: Minimal geometric shield + SecureQA | Mortgage Intake & Validation Engine */}
            <div className="flex items-center gap-2.5">
                <Shield className="h-4 w-4 text-emerald-400" />
                <span className="text-[13px] font-semibold tracking-tight text-white">
                    SecureQA
                </span>
                <span className="h-3.5 w-px bg-slate-700" />
                <span className="hidden text-xs text-slate-400 sm:inline">
                    Mortgage Intake &amp; Validation Engine
                </span>
            </div>

            {/* Center: Batch Record Selector + Live Accuracy */}
            <div className="flex items-center gap-3">
                <select
                    value={activeRecordId}
                    onChange={(e) => onSelectRecord(e.target.value)}
                    className="h-7 rounded border border-slate-700 bg-slate-800/80 px-2.5 font-mono text-xs text-slate-100 outline-none focus:border-blue-500"
                >
                    {records.map((r) => (
                        <option key={r.recordId} value={r.recordId}>
                            #{r.recordId} — {r.fields.fullName}
                        </option>
                    ))}
                </select>

                <span className="hidden font-mono text-xs text-slate-300 md:inline">
                    Accuracy: <strong className="text-emerald-400">{accuracyPct}%</strong>
                </span>
            </div>

            {/* Right: Compact Flat Controls */}
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={onToggleMute}
                    className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
                >
                    {muted ? (
                        <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                        <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                    <span className="hidden sm:inline">
                        Audio Alert: {muted ? "Off" : "On"}
                    </span>
                </button>

                <div className="hidden items-center gap-1.5 text-xs text-slate-300 lg:flex">
                    <span
                        className={`h-1.5 w-1.5 rounded-full ${
                            lockdownOpen ? "bg-red-500" : "bg-emerald-400"
                        }`}
                    />
                    <span>
                        DLP Policy: {lockdownOpen ? "Frozen" : "Enforced"}
                    </span>
                </div>

                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setMenuOpen((o) => !o)}
                        className="inline-flex h-7 items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                    >
                        <span>Compliance Test</span>
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    </button>

                    {menuOpen && (
                        <>
                            <div
                                className="fixed inset-0 z-40"
                                onClick={() => setMenuOpen(false)}
                            />
                            <div className="absolute right-0 z-50 mt-1 w-64 rounded-md border border-slate-200 bg-white py-1 text-slate-800 shadow-lg">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        onTestPrintScreen();
                                    }}
                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium hover:bg-slate-50"
                                >
                                    <MonitorOff className="h-3.5 w-3.5 text-amber-600" />
                                    <span>Simulate Screen Capture Block</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        onTestRestrictedApp();
                                    }}
                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
                                >
                                    <ShieldAlert className="h-3.5 w-3.5" />
                                    <span>Simulate Unauthorized App (Lockdown)</span>
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}
