"use client";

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
        <div className="border-t border-[#E2E8F0] bg-[#F1F5F9] px-3 py-2.5">
            <div className="mb-2 flex items-center justify-between text-[11px] text-slate-600">
                <span>
                    Virtual Input Target: <strong className="text-slate-900">{activeFieldLabel}</strong>
                </span>
                {autoTyping && (
                    <span className="font-mono text-[10px] font-semibold uppercase text-amber-700">
                        Auto-Assist Active
                    </span>
                )}
            </div>

            <div className="space-y-1">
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
                                    className={`h-7 rounded border px-2 font-mono text-[11px] font-medium shadow-[0_1px_0_0_#CBD5E1] transition active:translate-y-[1px] active:shadow-none ${
                                        isWide ? "min-w-[60px] px-3" : "min-w-[26px] sm:min-w-[30px]"
                                    } ${
                                        isActive
                                            ? lastKeyMismatch
                                                ? "border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]"
                                                : "border-[#059669] bg-[#ECFDF5] text-[#059669]"
                                            : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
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
