"use client";

import { useMemo } from "react";
import { Calculator, RefreshCw, Sparkles } from "lucide-react";
import { LoanDraftState, evaluateLoanDraft } from "@/lib/cashflow/loanDraft";
import { DurationUnit, formatInrFromPaise } from "@/lib/cashflow/math";

interface LoanCalculatorFieldsProps {
    draft: LoanDraftState;
    onChange: (next: LoanDraftState) => void;
    isDark: boolean;
    compact?: boolean;
    title?: string;
}

export function LoanCalculatorFields({
    draft,
    onChange,
    isDark,
    compact = false,
    title = "Loan & Auto-EMI Calculator",
}: LoanCalculatorFieldsProps) {
    const evaluated = useMemo(() => evaluateLoanDraft(draft), [draft]);

    const inputCls = isDark
        ? "border-white/10 bg-white/[0.05] text-[#e8eaed] placeholder:text-[#9aa0a6]"
        : "border-black/10 bg-white text-[#202124] placeholder:text-[#5f6368]";
    const mutedCls = isDark ? "text-[#9aa0a6]" : "text-[#5f6368]";

    const displayedRepayValue = draft.manualRepayOverride
        ? draft.manualRepayStr
        : evaluated.autoTotalPayableInr > 0
          ? String(evaluated.autoTotalPayableInr)
          : "";

    const patch = (partial: Partial<LoanDraftState>) => onChange({ ...draft, ...partial });

    return (
        <div
            className={`space-y-3.5 rounded-2xl border p-4 ${
                isDark ? "border-white/10 bg-white/[0.03]" : "border-black/10 bg-[#f8f9fa]"
            }`}
        >
            {/* Header + Presets */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Calculator className={`h-4 w-4 ${isDark ? "text-[#8ab4f8]" : "text-[#1a73e8]"}`} />
                    <h3 className="text-xs font-semibold uppercase tracking-wide">{title}</h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() =>
                            onChange({
                                principalStr: "10000",
                                durationValueStr: "100",
                                durationUnit: "DAYS",
                                rateStr: "73",
                                rateModel: "FLAT",
                                repayEveryStr: "1",
                                repayEveryUnit: "DAYS",
                                manualRepayOverride: true,
                                manualRepayStr: "12000",
                            })
                        }
                        className="rounded-full border border-[#1a73e8]/30 px-2.5 py-0.5 text-[11px] font-medium text-[#1a73e8] dark:text-[#8ab4f8]"
                    >
                        ₹10k → ₹12k / 100d
                    </button>
                    <button
                        type="button"
                        onClick={() =>
                            onChange({
                                principalStr: "10000",
                                durationValueStr: "6",
                                durationUnit: "MONTHS",
                                rateStr: "24",
                                rateModel: "FLAT",
                                repayEveryStr: "1",
                                repayEveryUnit: "MONTHS",
                                manualRepayOverride: false,
                                manualRepayStr: "",
                            })
                        }
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            isDark
                                ? "border-white/15 text-[#9aa0a6] hover:text-white"
                                : "border-black/15 text-[#5f6368] hover:text-[#202124]"
                        }`}
                    >
                        ₹10k / 6 Months @ 24%
                    </button>
                </div>
            </div>

            {/* Interest Formula Mode */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                    {(
                        [
                            { id: "FLAT", label: "Flat Rate (% p.a.)" },
                            { id: "REDUCING", label: "Reducing Balance EMI" },
                        ] as const
                    ).map((m) => (
                        <button
                            key={m.id}
                            type="button"
                            onClick={() => patch({ rateModel: m.id, manualRepayOverride: false })}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                                !draft.manualRepayOverride && draft.rateModel === m.id
                                    ? "border-[#1a73e8] bg-[#1a73e8]/10 text-[#1a73e8] dark:text-[#8ab4f8]"
                                    : isDark
                                      ? "border-white/10 text-[#9aa0a6]"
                                      : "border-black/10 text-[#5f6368]"
                            }`}
                        >
                            {m.label}
                        </button>
                    ))}
                </div>
                <span className={`text-[11px] ${mutedCls}`}>
                    {draft.manualRepayOverride ? "Manual Repay Mode" : "Auto-Calculated from Rate"}
                </span>
            </div>

            {/* Row 1: Principal + Duration (Days / Months) + Interest Rate (%) */}
            <div className={`grid gap-3 ${compact ? "sm:grid-cols-3" : "sm:grid-cols-3"}`}>
                <div>
                    <label className={`mb-1 block text-[11px] font-medium ${mutedCls}`}>
                        Principal Amount (₹)
                    </label>
                    <input
                        type="number"
                        min="1"
                        step="any"
                        placeholder="e.g. 10000"
                        value={draft.principalStr}
                        onChange={(e) => patch({ principalStr: e.target.value })}
                        className={`w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-[#1a73e8] ${inputCls}`}
                    />
                </div>

                <div>
                    <label className={`mb-1 block text-[11px] font-medium ${mutedCls}`}>
                        Loan Duration ({draft.durationUnit === "MONTHS" ? "Months" : "Days"})
                    </label>
                    <div className="flex gap-1.5">
                        <input
                            type="number"
                            min="1"
                            step="1"
                            placeholder={draft.durationUnit === "MONTHS" ? "e.g. 6" : "e.g. 100"}
                            value={draft.durationValueStr}
                            onChange={(e) => patch({ durationValueStr: e.target.value })}
                            className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm outline-none focus:border-[#1a73e8] ${inputCls}`}
                        />
                        <div
                            className={`inline-flex shrink-0 rounded-xl border p-0.5 text-[11px] font-medium ${
                                isDark ? "border-white/10 bg-white/[0.04]" : "border-black/10 bg-white"
                            }`}
                        >
                            {(["DAYS", "MONTHS"] as DurationUnit[]).map((u) => (
                                <button
                                    key={u}
                                    type="button"
                                    onClick={() => patch({ durationUnit: u })}
                                    className={`rounded-lg px-2 py-1 transition ${
                                        draft.durationUnit === u
                                            ? "bg-[#1a73e8] text-white"
                                            : mutedCls
                                    }`}
                                >
                                    {u === "DAYS" ? "Days" : "Mo"}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div>
                    <label className={`mb-1 block text-[11px] font-medium ${mutedCls}`}>
                        Interest Rate (% p.a.)
                    </label>
                    <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="e.g. 24"
                        value={draft.rateStr}
                        onChange={(e) =>
                            patch({
                                rateStr: e.target.value,
                                manualRepayOverride: false,
                            })
                        }
                        className={`w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-[#1a73e8] ${inputCls}`}
                    />
                </div>
            </div>

            {/* Row 2: Repay Every (Days / Months) + Auto/Manual Total Repay Amount (₹) */}
            <div className="grid gap-3 sm:grid-cols-2">
                <div>
                    <label className={`mb-1 block text-[11px] font-medium ${mutedCls}`}>
                        Repay After Every ({draft.repayEveryUnit === "MONTHS" ? "Months" : "Days"})
                    </label>
                    <div className="flex gap-1.5">
                        <input
                            type="number"
                            min="1"
                            step="1"
                            placeholder="e.g. 1"
                            value={draft.repayEveryStr}
                            onChange={(e) => patch({ repayEveryStr: e.target.value })}
                            className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm outline-none focus:border-[#1a73e8] ${inputCls}`}
                        />
                        <div
                            className={`inline-flex shrink-0 rounded-xl border p-0.5 text-[11px] font-medium ${
                                isDark ? "border-white/10 bg-white/[0.04]" : "border-black/10 bg-white"
                            }`}
                        >
                            {(["DAYS", "MONTHS"] as DurationUnit[]).map((u) => (
                                <button
                                    key={u}
                                    type="button"
                                    onClick={() => patch({ repayEveryUnit: u })}
                                    className={`rounded-lg px-2 py-1 transition ${
                                        draft.repayEveryUnit === u
                                            ? "bg-[#1a73e8] text-white"
                                            : mutedCls
                                    }`}
                                >
                                    {u === "DAYS" ? "Days" : "Mo"}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                        {[
                            { v: "1", u: "DAYS" as DurationUnit, l: "Daily (1d)" },
                            { v: "7", u: "DAYS" as DurationUnit, l: "Weekly (7d)" },
                            { v: "15", u: "DAYS" as DurationUnit, l: "15 Days" },
                            { v: "1", u: "MONTHS" as DurationUnit, l: "Monthly (1m)" },
                        ].map((p) => (
                            <button
                                key={p.l}
                                type="button"
                                onClick={() => patch({ repayEveryStr: p.v, repayEveryUnit: p.u })}
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                                    draft.repayEveryStr === p.v && draft.repayEveryUnit === p.u
                                        ? "border-[#1a73e8] bg-[#1a73e8]/10 text-[#1a73e8] dark:text-[#8ab4f8]"
                                        : isDark
                                          ? "border-white/10 text-[#9aa0a6]"
                                          : "border-black/10 text-[#5f6368]"
                                }`}
                            >
                                {p.l}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <div className="mb-1 flex items-center justify-between">
                        <label className={`text-[11px] font-medium ${mutedCls}`}>
                            Total Repay Amount (₹) — Auto or Manual
                        </label>
                        {draft.manualRepayOverride ? (
                            <button
                                type="button"
                                onClick={() => patch({ manualRepayOverride: false, manualRepayStr: "" })}
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1a73e8] dark:text-[#8ab4f8]"
                            >
                                <RefreshCw className="h-3 w-3" />
                                Switch to Auto
                            </button>
                        ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                <Sparkles className="h-3 w-3" />
                                Auto-Calculated
                            </span>
                        )}
                    </div>
                    <input
                        type="number"
                        min="1"
                        step="any"
                        placeholder="Auto-calculated or type custom ₹"
                        value={displayedRepayValue}
                        onChange={(e) =>
                            patch({
                                manualRepayOverride: true,
                                manualRepayStr: e.target.value,
                            })
                        }
                        className={`w-full rounded-xl border px-3 py-2 text-sm font-semibold outline-none focus:border-[#1a73e8] ${inputCls}`}
                    />
                    <p className={`mt-1 text-[10px] ${mutedCls}`}>
                        Type any custom amount to override manually, or adjust Principal/Duration/Rate for auto calculation.
                    </p>
                </div>
            </div>

            {/* Live Calculation Output Strip */}
            {evaluated.schedule && (
                <div
                    className={`grid grid-cols-2 gap-3 rounded-xl p-3.5 sm:grid-cols-4 ${
                        isDark ? "bg-white/[0.05]" : "bg-white border border-black/[0.06]"
                    }`}
                >
                    <div>
                        <p className={`text-[10px] ${mutedCls}`}>
                            Installment ({evaluated.schedule.totalInstallments} × every{" "}
                            {draft.repayEveryStr}
                            {draft.repayEveryUnit === "MONTHS" ? "mo" : "d"})
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-[#1a73e8] dark:text-[#8ab4f8]">
                            {formatInrFromPaise(evaluated.schedule.installmentPaise)}
                        </p>
                    </div>
                    <div>
                        <p className={`text-[10px] ${mutedCls}`}>
                            Total Interest ({evaluated.schedule.flatReturnPct}%)
                        </p>
                        <p className="mt-0.5 text-sm font-semibold">
                            {formatInrFromPaise(evaluated.schedule.totalInterestPaise)}
                        </p>
                    </div>
                    <div>
                        <p className={`text-[10px] ${mutedCls}`}>
                            Total Repay ({evaluated.durationDays}d)
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatInrFromPaise(evaluated.schedule.totalPayablePaise)}
                        </p>
                    </div>
                    <div>
                        <p className={`text-[10px] ${mutedCls}`}>Effective Rate</p>
                        <p className="mt-0.5 text-sm font-semibold">
                            {evaluated.schedule.impliedAnnualRatePct}% p.a.
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
