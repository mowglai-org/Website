"use client";

import { useEffect, useState } from "react";
import {
    Bell,
    ChevronDown,
    Clock,
    MonitorOff,
    ShieldAlert,
    ShieldCheck,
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
    onTestBeep: () => void;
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
    onTestBeep,
    lockdownOpen,
    onTestPrintScreen,
    onTestRestrictedApp,
}: TopBarProps) {
    const [sessionSeconds, setSessionSeconds] = useState(0);
    const [breachMenuOpen, setBreachMenuOpen] = useState(false);

    useEffect(() => {
        const timer = window.setInterval(() => {
            setSessionSeconds((s) => s + 1);
        }, 1000);
        return () => window.clearInterval(timer);
    }, []);

    const mins = String(Math.floor(sessionSeconds / 60)).padStart(2, "0");
    const secs = String(sessionSeconds % 60).padStart(2, "0");

    return (
        <header className="sticky top-0 z-30 border-b border-[#1E293B] bg-[#0B0F17]/95 backdrop-blur-md">
            <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
                {/* Left: App Logo + Title + Badge */}
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]">
                        <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
                                SecureQA Workstation v1.0
                            </h1>
                            <span className="rounded border border-[#1E293B] bg-[#111827] px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#10B981]">
                                STANDALONE SIDE-BY-SIDE MODE
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                            Deterministic Mortgage QA &amp; Win32 Anti-DLP Shell
                        </p>
                    </div>
                </div>

                {/* Center: Active Record Selector + Session Clock + Accuracy */}
                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={activeRecordId}
                        onChange={(e) => onSelectRecord(e.target.value)}
                        className="rounded-lg border border-[#1E293B] bg-[#111827] px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-[#10B981]"
                    >
                        {records.map((r) => (
                            <option key={r.recordId} value={r.recordId}>
                                Record #{r.recordId} - {r.fields.fullName}
                            </option>
                        ))}
                    </select>

                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#111827] px-2.5 py-1.5 font-mono text-xs text-slate-300">
                        <Clock className="h-3.5 w-3.5 text-[#10B981]" />
                        <span>{mins}:{secs}</span>
                    </div>

                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#111827] px-2.5 py-1.5 font-mono text-xs text-slate-300">
                        <span>Accuracy:</span>
                        <strong className="text-[#10B981]">{accuracyPct}%</strong>
                    </div>
                </div>

                {/* Right: Audio Beep Toggle + Test Beep + DLP Shield + Simulate Breach */}
                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center overflow-hidden rounded-lg border border-[#1E293B] bg-[#111827]">
                        <button
                            type="button"
                            onClick={onToggleMute}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition ${
                                muted
                                    ? "text-slate-400 hover:text-white"
                                    : "text-[#10B981] hover:bg-white/5"
                            }`}
                        >
                            {muted ? (
                                <VolumeX className="h-3.5 w-3.5" />
                            ) : (
                                <Volume2 className="h-3.5 w-3.5" />
                            )}
                            <span>Audio Beep: {muted ? "OFF" : "ON"}</span>
                        </button>
                        <button
                            type="button"
                            onClick={onTestBeep}
                            className="border-l border-[#1E293B] px-2 py-1.5 text-xs text-slate-300 transition hover:bg-white/5 hover:text-white"
                            title="Test Beep"
                        >
                            <Bell className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[11px] font-semibold ${
                            lockdownOpen
                                ? "border-[#EF4444]/60 bg-[#EF44441A] text-[#EF4444]"
                                : "border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981]"
                        }`}
                    >
                        <span
                            className={`h-2 w-2 rounded-full ${
                                lockdownOpen ? "bg-[#EF4444]" : "bg-[#10B981] animate-pulse"
                            }`}
                        />
                        DLP Shield: {lockdownOpen ? "LOCKED" : "ACTIVE"}
                    </span>

                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setBreachMenuOpen((o) => !o)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EF4444]/50 bg-[#EF44441A] px-3 py-1.5 text-xs font-semibold text-[#EF4444] transition hover:bg-[#EF4444]/25"
                        >
                            <ShieldAlert className="h-3.5 w-3.5" />
                            <span>Simulate Breach</span>
                            <ChevronDown className="h-3.5 w-3.5" />
                        </button>

                        {breachMenuOpen && (
                            <div className="absolute right-0 z-50 mt-1.5 w-64 rounded-xl border border-[#1E293B] bg-[#111827] p-1.5 shadow-2xl">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setBreachMenuOpen(false);
                                        onTestPrintScreen();
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-200 transition hover:bg-white/5"
                                >
                                    <MonitorOff className="h-3.5 w-3.5 text-[#F59E0B]" />
                                    <span>Test PrintScreen Block</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setBreachMenuOpen(false);
                                        onTestRestrictedApp();
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#EF4444] transition hover:bg-[#EF44441A]"
                                >
                                    <ShieldAlert className="h-3.5 w-3.5" />
                                    <span>Test Restricted App (Chrome)</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
}
