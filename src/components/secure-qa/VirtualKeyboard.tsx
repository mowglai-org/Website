"use client";

import { useState } from "react";

const KEY_ROWS = [
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "/"],
    ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "#", "."],
    ["A", "S", "D", "F", "G", "H", "J", "K", "L", "$", ",", "'"],
    ["CAPS", "SHIFT", "Z", "X", "C", "V", "B", "N", "M", "@", "SPACE", "BACK"],
];

const WIDE = new Set(["SPACE", "BACK", "CAPS", "SHIFT"]);

export interface VirtualKeyboardProps {
    lastKey: string | null;
    lastKeyMismatch: boolean;
    autoTyping: boolean;
    activeFieldLabel: string;
    /** In Auto-Assist mode letter casing is resolved for the operator. */
    caseAssist: boolean;
    /** Receives the literal character to insert, or "BACK". */
    onVirtualKeyPress: (key: string) => void;
}

export function VirtualKeyboard({
    lastKey,
    lastKeyMismatch,
    autoTyping,
    activeFieldLabel,
    caseAssist,
    onVirtualKeyPress,
}: VirtualKeyboardProps) {
    const [caps, setCaps] = useState(false);
    const [shift, setShift] = useState(false);
    const upper = caps !== shift;

    const normalizedLast = lastKey ? (lastKey === " " ? "SPACE" : lastKey.toUpperCase()) : null;

    const press = (k: string) => {
        if (k === "CAPS") return setCaps((c) => !c);
        if (k === "SHIFT") return setShift((s) => !s);
        if (k === "BACK") return onVirtualKeyPress("BACK");
        const ch = k === "SPACE" ? " " : /^[A-Z]$/.test(k) ? (upper ? k : k.toLowerCase()) : k;
        onVirtualKeyPress(ch);
        if (shift) setShift(false);
    };

    return (
        <div className="shrink-0 border-t border-[#E2E8F0] bg-[#F1F5F9] px-3 py-2">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-600">
                <span>
                    Virtual Input Target: <strong className="text-slate-900">{activeFieldLabel}</strong>
                </span>
                <span className="font-mono text-[10px] font-semibold uppercase">
                    {autoTyping ? (
                        <span className="text-amber-700">Auto-Assist Active</span>
                    ) : caseAssist ? (
                        <span className="text-[#2563EB]">Case auto-resolved</span>
                    ) : (
                        <span className="text-slate-500">{upper ? "UPPER" : "lower"}</span>
                    )}
                </span>
            </div>

            <div className="space-y-1">
                {KEY_ROWS.map((row, rIdx) => (
                    <div key={rIdx} className="flex flex-wrap justify-center gap-1">
                        {row.map((k) => {
                            const isActive = normalizedLast === k;
                            const isToggle =
                                (k === "CAPS" && caps) || (k === "SHIFT" && shift);
                            const label =
                                k === "BACK"
                                    ? "⌫"
                                    : /^[A-Z]$/.test(k) && !upper && !caseAssist
                                      ? k.toLowerCase()
                                      : k;
                            return (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => press(k)}
                                    className={`h-7 rounded border px-2 font-mono text-[11px] font-medium shadow-[0_1px_0_0_#CBD5E1] transition active:translate-y-[1px] active:shadow-none ${
                                        WIDE.has(k) ? "min-w-[56px] px-3" : "min-w-[26px] sm:min-w-[30px]"
                                    } ${
                                        isToggle
                                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                                            : isActive
                                              ? lastKeyMismatch
                                                  ? "border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]"
                                                  : "border-[#059669] bg-[#ECFDF5] text-[#059669]"
                                              : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                                    }`}
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                ))}
            </div>
        </div>
    );
}
