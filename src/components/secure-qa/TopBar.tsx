"use client";

import {
    EyeOff,
    Lock,
    Radar,
    Shield,
    Volume2,
    VolumeX,
} from "lucide-react";
import { MortgageRecord } from "@/lib/secure-qa/types";

interface TopBarProps {
    records: MortgageRecord[];
    activeRecordId: string;
    onSelectRecord: (recordId: string) => void;
    accuracyPct: string;
    isTauri: boolean;
    screenBlackout: boolean;
    onToggleScreenBlackout: () => void;
    watchdogActive: boolean;
    onToggleWatchdog: () => void;
    kioskPin: boolean;
    onToggleKioskPin: () => void;
    muted: boolean;
    onToggleMute: () => void;
    lockdownOpen: boolean;
}

export function TopBar({
    records,
    activeRecordId,
    onSelectRecord,
    accuracyPct,
    isTauri,
    screenBlackout,
    onToggleScreenBlackout,
    watchdogActive,
    onToggleWatchdog,
    kioskPin,
    onToggleKioskPin,
    muted,
    onToggleMute,
    lockdownOpen,
}: TopBarProps) {
    return (
        <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-[#0F172A] px-3 text-slate-100">
            {/* Left: Minimal geometric shield + SecureQA | Mortgage Intake & Endpoint DLP Workstation */}
            <div className="flex min-w-0 items-center gap-2">
                <Shield className="h-4 w-4 shrink-0 text-[#059669]" />
                <span className="text-[13px] font-semibold tracking-tight text-white">
                    SecureQA
                </span>
                <span className="hidden h-3.5 w-px bg-slate-700 md:inline-block" />
                <span className="hidden truncate text-xs text-slate-400 lg:inline">
                    Mortgage Intake &amp; Endpoint DLP Workstation
                </span>
                <span
                    className={`hidden rounded border px-1.5 py-0.5 font-mono text-[10px] xl:inline-block ${
                        isTauri
                            ? "border-emerald-700/60 bg-emerald-950/60 text-emerald-300"
                            : "border-slate-700 bg-slate-800/70 text-slate-400"
                    }`}
                    title={
                        isTauri
                            ? "Running inside Tauri v2 Desktop with Win32 API hooks"
                            : "Running in browser preview (Win32 hooks simulated)"
                    }
                >
                    {isTauri ? "WIN32 NATIVE" : "WEB PREVIEW"}
                </span>
            </div>

            {/* Center: Batch Record Selector + Live Accuracy */}
            <div className="flex items-center gap-2.5">
                <select
                    value={activeRecordId}
                    onChange={(e) => onSelectRecord(e.target.value)}
                    className="h-7 max-w-[230px] rounded border border-slate-700 bg-slate-800/80 px-2 font-mono text-xs text-slate-100 outline-none focus:border-blue-500 sm:max-w-none"
                >
                    {records.map((r) => (
                        <option key={r.recordId} value={r.recordId}>
                            #{r.recordId} — {r.fields.fullName}
                        </option>
                    ))}
                </select>

                <span className="hidden font-mono text-xs text-slate-300 md:inline">
                    Accuracy:{" "}
                    <strong className={lockdownOpen ? "text-red-400" : "text-emerald-400"}>
                        {accuracyPct}%
                    </strong>
                </span>
            </div>

            {/* Right: Real Win32 & QA Toggles */}
            <div className="flex items-center gap-1.5">
                <button
                    type="button"
                    onClick={onToggleScreenBlackout}
                    title="Toggle Win32 SetWindowDisplayAffinity (WDA_EXCLUDEFROMCAPTURE)"
                    className={`inline-flex h-7 items-center gap-1.5 rounded border px-2 text-[11px] font-medium transition ${
                        screenBlackout
                            ? "border-emerald-700/70 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-950"
                            : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                    }`}
                >
                    <span
                        className={`h-1.5 w-1.5 rounded-full ${
                            screenBlackout ? "bg-[#059669]" : "bg-slate-500"
                        }`}
                    />
                    <EyeOff className="h-3 w-3 shrink-0" />
                    <span className="hidden xl:inline">Screen Blackout (DLP):</span>
                    <span className="font-mono font-semibold">
                        {screenBlackout ? "ON" : "OFF"}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={onToggleWatchdog}
                    title="Toggle Win32 Process Watchdog (SnippingTool.exe, Discord.exe, Telegram.exe)"
                    className={`inline-flex h-7 items-center gap-1.5 rounded border px-2 text-[11px] font-medium transition ${
                        watchdogActive
                            ? "border-emerald-700/70 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-950"
                            : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                    }`}
                >
                    <span
                        className={`h-1.5 w-1.5 rounded-full ${
                            lockdownOpen
                                ? "bg-[#DC2626]"
                                : watchdogActive
                                  ? "bg-[#059669]"
                                  : "bg-slate-500"
                        }`}
                    />
                    <Radar className="h-3 w-3 shrink-0" />
                    <span className="hidden xl:inline">Process Watchdog:</span>
                    <span className="font-mono font-semibold">
                        {watchdogActive ? "ON" : "OFF"}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={onToggleKioskPin}
                    title="Toggle Always-On-Top & Fullscreen Kiosk Pin (Ctrl+Shift+U to exit)"
                    className={`hidden h-7 items-center gap-1.5 rounded border px-2 text-[11px] font-medium transition sm:inline-flex ${
                        kioskPin
                            ? "border-blue-600/70 bg-blue-950/60 text-blue-200 hover:bg-blue-950"
                            : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                    }`}
                >
                    <Lock className="h-3 w-3 shrink-0" />
                    <span className="hidden xl:inline">Kiosk Pin:</span>
                    <span className="font-mono font-semibold">
                        {kioskPin ? "ON" : "OFF"}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={onToggleMute}
                    title="Toggle 880Hz Web Audio API Typo Alert Beep"
                    className="inline-flex h-7 items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-2 text-[11px] font-medium text-slate-200 transition hover:bg-slate-800"
                >
                    {muted ? (
                        <VolumeX className="h-3 w-3 text-slate-400" />
                    ) : (
                        <Volume2 className="h-3 w-3 text-emerald-400" />
                    )}
                    <span className="hidden xl:inline">Audio Beep:</span>
                    <span className="font-mono font-semibold">
                        {muted ? "OFF" : "ON"}
                    </span>
                </button>
            </div>
        </header>
    );
}
