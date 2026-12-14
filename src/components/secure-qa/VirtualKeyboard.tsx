"use client";

import { Keyboard } from "lucide-react";

const KEY_ROWS = [
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "/"],
    ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "@", "."],
    ["A", "S", "D", "F", "G", "H", "J", "K", "L", "$", ",", "'"],
    ["Z", "X", "C", "V", "B", "N", "M", "SPACE", "BACK"],
];

interface VirtualKeyboardProps {
    lastKey: string | null;
    lastKeyMismatch: boolean;
    autoTyping: boolean;
    activeFieldLabel: string;
    onVirtualKeyPress: (key: string) => void;
}

export function VirtualKeyboard({
    lastKey,
    lastKeyMismatch,
    autoTyping,
    activeFieldLabel,
    onVirtualKeyPress,
}: VirtualKeyboardProps) {
    const normalizedLast = lastKey ? (lastKey === " " ? "SPACE" : lastKey.toUpperCase()) : null;

    return (
        <div className="rounded-xl border border-[#1E293B] bg-[#0B0F17] p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                    <Keyboard className="h-4 w-4 text-[#10B981]" />
                    <span className="font-semibold text-slate-200">Virtual On-Screen Keyboard</span>
                    <span className="rounded border border-[#1E293B] bg-[#111827] px-2 py-0.5 font-mono text-[10px] text-slate-400">
                        Target: {activeFieldLabel}
                    </span>
                </div>
                {autoTyping && (
                    <span className="rounded-full bg-[#F59E0B]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#F59E0B]">
                        AUTO-TYPING STREAM ACTIVE
                    </span>
                )}
            </div>

            <div className="space-y-1.5">
                {KEY_ROWS.map((row, rIdx) => (
                    <div key={rIdx} className="flex flex-wrap justify-center gap-1">
                        {row.map((k) => {
                            const isActive = normalizedLast === k;
                            const isWide = k === "SPACE" || k === "BACK";
                            return (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => onVirtualKeyPress(k)}
                                    className={`h-8 rounded-md border px-2 font-mono text-[11px] font-semibold transition sm:h-9 ${
                                        isWide ? "min-w-[68px] px-3" : "min-w-[28px] sm:min-w-[32px]"
                                    } ${
                                        isActive
                                            ? lastKeyMismatch
                                                ? "border-[#EF4444] bg-[#EF4444] text-white"
                                                : "border-[#10B981] bg-[#10B981] text-[#0B0F17]"
                                            : "border-[#1E293B] bg-[#111827] text-slate-300 hover:border-slate-600 hover:text-white"
                                    }`}
                                >
                                    {k === "SPACE" ? "SPACE" : k === "BACK" ? "⌫" : k}
                                </button>
                            );
                        })}
                    </div>
                ))}
            </div>
        </div>
    );
}
