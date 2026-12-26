"use client";

import { useState } from "react";
import {
    CheckCircle2,
    ChevronDown,
    EyeOff,
    Film,
    Link2,
    Shield,
    ShieldAlert,
    Volume2,
    VolumeX,
} from "lucide-react";
import { KycSourceImage } from "@/lib/secure-qa/kycTypes";
import { WindowMode } from "@/lib/secure-qa/tauriBridge";

interface TopBarProps {
    records: readonly KycSourceImage[];
    processedImages?: ReadonlySet<string>;
    activeRecordId: string;
    onSelectRecord: (recordId: string) => void;
    muted: boolean;
    onToggleMute: () => void;
    screenBlackout: boolean;
    onToggleScreenBlackout: () => void;
    sessionLockActive: boolean;
    onToggleSessionLock: () => void;
    onSimulateBlockedApp: () => void;
    lockdownOpen: boolean;
    onOpenVideoIngest: () => void;
    clientSyncState: "ACTIVE" | "MIRRORED" | "SYNCING";
    onToggleClientMirror: () => void;
    windowMode: WindowMode;
    onChangeWindowMode: (mode: WindowMode) => void;
}

export function TopBar({
    records,
    processedImages,
    activeRecordId,
    onSelectRecord,
    muted,
    onToggleMute,
    screenBlackout,
    onToggleScreenBlackout,
    sessionLockActive,
    onToggleSessionLock,
    onSimulateBlockedApp,
    lockdownOpen,
    onOpenVideoIngest,
    clientSyncState,
    onToggleClientMirror,
    windowMode,
    onChangeWindowMode,
}: TopBarProps) {
    const [popoverOpen, setPopoverOpen] = useState(false);

    return (
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-[#0F172A] px-4 text-slate-100">
            {/* 1. Left: Shield + SecureQA + Banking Information (KYC) */}
            <div className="flex min-w-0 items-center gap-2.5">
                <Shield className="h-4 w-4 shrink-0 text-[#059669]" />
                <span className="text-[13px] font-semibold tracking-tight text-white">
                    SecureQA
                </span>
                <span className="hidden h-3.5 w-px bg-slate-700 sm:inline-block" />
                <span className="hidden truncate text-xs text-slate-400 sm:inline">
                    Banking Information (KYC)
                </span>
            </div>

            {/* 2. Center: Active Record Dropdown + Window Mode Switcher */}
            <div className="flex items-center gap-2">
                <select
                    value={activeRecordId}
                    onChange={(e) => onSelectRecord(e.target.value)}
                    className="h-7 max-w-[180px] rounded border border-slate-700 bg-slate-800/80 px-2 font-mono text-xs text-slate-100 outline-none focus:border-blue-500 sm:max-w-none"
                >
                    {records.map((r) => (
                        <option key={r.imageName} value={r.imageName}>
                            {processedImages?.has(r.imageName) ? "✓ " : ""}
                            {r.imageName}
                        </option>
                    ))}
                </select>

                <div
                    className="hidden items-center rounded border border-slate-700 bg-slate-900 p-0.5 text-[10px] md:inline-flex"
                    title="Adaptive Co-Existence Window Mode"
                >
                    {(
                        [
                            { id: "overlay", label: "Full Overlay" },
                            { id: "split", label: "Split-Screen Dock" },
                            { id: "pill", label: "Floating Pill" },
                        ] as Array<{ id: WindowMode; label: string }>
                    ).map((m) => (
                        <button
                            key={m.id}
                            type="button"
                            onClick={() => onChangeWindowMode(m.id)}
                            className={`rounded-sm px-2 py-0.5 font-medium transition ${
                                windowMode === m.id
                                    ? "bg-[#059669] text-white"
                                    : "text-slate-400 hover:text-slate-200"
                            }`}
                        >
                            {m.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* 3. Right: Controls */}
            <div className="flex items-center gap-1.5">
                <button
                    type="button"
                    onClick={onOpenVideoIngest}
                    className="inline-flex h-7 items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-2.5 text-[11px] font-medium text-slate-200 transition hover:bg-slate-800"
                    title="Import Screen Recording (.mp4 / .webm / .mov)"
                >
                    <Film className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="hidden lg:inline">Import Screen Recording</span>
                </button>

                <button
                    type="button"
                    onClick={onToggleClientMirror}
                    className="inline-flex h-7 items-center gap-1.5 rounded border border-emerald-700/60 bg-emerald-950/50 px-2.5 text-[11px] font-medium text-emerald-200 transition hover:bg-emerald-950"
                    title="Toggle Client Software Mirror Feed"
                >
                    <Link2 className="h-3 w-3 text-emerald-400" />
                    <span className="hidden xl:inline">Client Window Sync:</span>
                    <strong className="font-mono">{clientSyncState}</strong>
                </button>

                <button
                    type="button"
                    onClick={onToggleMute}
                    className="inline-flex h-7 items-center gap-1.5 rounded border border-slate-700 bg-slate-800/70 px-2.5 text-[11px] font-medium text-slate-200 transition hover:bg-slate-800"
                >
                    {muted ? (
                        <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                        <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                    <span className="hidden md:inline">
                        Audio Beep: {muted ? "Off" : "On"}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={onToggleScreenBlackout}
                    className={`inline-flex h-7 items-center gap-1.5 rounded border px-2.5 text-[11px] font-medium transition ${
                        screenBlackout
                            ? "border-emerald-700/70 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-950"
                            : "border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                    }`}
                >
                    <EyeOff className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">
                        Screen Blackout: {screenBlackout ? "On" : "Off"}
                    </span>
                </button>

                {/* Session Lock: ACTIVE pill + Popover */}
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => setPopoverOpen((o) => !o)}
                        className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition ${
                            lockdownOpen
                                ? "border-red-500/60 bg-red-950/70 text-red-200"
                                : sessionLockActive
                                  ? "border-emerald-600/60 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-950"
                                  : "border-slate-600 bg-slate-800 text-slate-300"
                        }`}
                    >
                        <span
                            className={`h-1.5 w-1.5 rounded-full ${
                                lockdownOpen
                                    ? "bg-red-400"
                                    : sessionLockActive
                                      ? "bg-emerald-400"
                                      : "bg-slate-400"
                            }`}
                        />
                        <span>
                            Session Lock:{" "}
                            <strong className="font-semibold">
                                {lockdownOpen
                                    ? "INTERVENED"
                                    : sessionLockActive
                                      ? "ACTIVE"
                                      : "PAUSED"}
                            </strong>
                        </span>
                        <ChevronDown className="h-3 w-3 opacity-70" />
                    </button>

                    {popoverOpen && (
                        <>
                            <div
                                className="fixed inset-0 z-30"
                                onClick={() => setPopoverOpen(false)}
                            />
                            <div className="absolute right-0 z-40 mt-1.5 w-72 rounded-md border border-slate-200 bg-white p-3 text-slate-800 shadow-lg">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                    <span className="text-xs font-semibold text-slate-900">
                                        Active Session Protections
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            onToggleSessionLock();
                                        }}
                                        className="text-[11px] font-medium text-blue-600 hover:underline"
                                    >
                                        {sessionLockActive ? "Pause Lock" : "Resume Lock"}
                                    </button>
                                </div>

                                <ul className="mt-2.5 space-y-1.5 text-[11px] text-slate-600">
                                    <li className="flex items-center gap-2">
                                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                                        <span>External browsers &amp; chat apps blocked</span>
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                                        <span>Screen capture &amp; snipping tools blocked</span>
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                                        <span>Copy / paste clipboard disabled</span>
                                    </li>
                                </ul>

                                <div className="mt-3 border-t border-slate-100 pt-2.5">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPopoverOpen(false);
                                            onSimulateBlockedApp();
                                        }}
                                        className="flex w-full items-center justify-center gap-1.5 rounded bg-[#DC2626] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-red-700"
                                    >
                                        <ShieldAlert className="h-3.5 w-3.5" />
                                        Simulate Blocked App
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}
