"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Calculator, CheckCircle2 } from "lucide-react";
import { CashflowSelect } from "@/components/cashflow/CashflowSelect";
import { CashflowShell } from "@/components/cashflow/CashflowShell";
import { ReminderBadge } from "@/components/cashflow/ReminderBadge";
import { reminderNameClasses, reminderRowClasses } from "@/lib/cashflow/reminderStyles";
import { COPY } from "@/lib/cashflow/i18n";
import {
    InterestModel,
    RepaymentFrequency,
    calculateLoanSchedule,
    computeInstallmentCountFromDays,
    computeLoanReminderStatus,
    formatInrFromPaise,
} from "@/lib/cashflow/math";
import { createLoanAndDisburse } from "@/lib/cashflow/store";
import { useCashflowApp } from "@/lib/cashflow/useCashflowApp";

export default function CashflowLoansPage() {
    const { state, setState, session, updateSession, ready } = useCashflowApp();
    const [principalStr, setPrincipalStr] = useState("");
    const [durationDaysStr, setDurationDaysStr] = useState("");
    const [repaymentEveryDaysStr, setRepaymentEveryDaysStr] = useState("");
    const [fixedReturnStr, setFixedReturnStr] = useState("");
    const [rateStr, setRateStr] = useState("");
    const [freq, setFreq] = useState<RepaymentFrequency>("DAILY");
    const [model, setModel] = useState<InterestModel>("FIXED_RETURN");
    const [customerId, setCustomerId] = useState("");
    const [savedMsg, setSavedMsg] = useState<string | null>(null);
    const [formError, setFormError] = useState<string | null>(null);

    const t = COPY[session.lang];
    const isDark = session.theme === "dark";

    const principal = Number(principalStr);
    const durationDays = Math.round(Number(durationDaysStr));
    const repaymentEveryDays = Math.round(Number(repaymentEveryDaysStr));
    const fixedReturn = Number(fixedReturnStr);
    const rate = Number(rateStr);

    const hasValidInputs =
        Number.isFinite(principal) &&
        principal > 0 &&
        Number.isFinite(durationDays) &&
        durationDays >= 1 &&
        Number.isFinite(repaymentEveryDays) &&
        repaymentEveryDays >= 1 &&
        (model === "FIXED_RETURN"
            ? Number.isFinite(fixedReturn) && fixedReturn > 0
            : Number.isFinite(rate) && rate >= 0);

    const activeCustomers = useMemo(() => {
        if (!state) return [];
        return state.customers.filter((c) => {
            if (c.clientStatus === "SUPERSEDED") return false;
            if (session.role === "AGENT") return c.allocatedAgentId === session.agentId;
            if (session.role === "SUB_ADMIN") return c.cellCode === session.cellCode;
            return true;
        });
    }, [state, session.role, session.agentId, session.cellCode]);

    const visibleLoans = useMemo(() => {
        if (!state) return [];
        const allowedIds = new Set(activeCustomers.map((c) => c.customerId));
        return state.loans.filter((l) => allowedIds.has(l.customerId));
    }, [state, activeCustomers]);

    useEffect(() => {
        if (activeCustomers.length > 0 && !customerId) {
            setCustomerId(activeCustomers[0].customerId);
        }
    }, [activeCustomers, customerId]);

    const installmentCount = useMemo(
        () =>
            hasValidInputs
                ? computeInstallmentCountFromDays(durationDays, freq, repaymentEveryDays)
                : 0,
        [hasValidInputs, durationDays, freq, repaymentEveryDays]
    );

    const schedule = useMemo(() => {
        if (!hasValidInputs) {
            return {
                principalPaise: 0,
                totalInterestPaise: 0,
                totalPayablePaise: 0,
                installmentPaise: 0,
                finalInstallmentPaise: 0,
                totalInstallments: 0,
                effectiveDays: 0,
                impliedAnnualRatePct: 0,
                flatReturnPct: 0,
            };
        }
        return calculateLoanSchedule({
            principalInr: principal,
            annualRatePct: rate,
            tenureCount: installmentCount,
            durationDays,
            repaymentEveryDays,
            fixedTotalReturnInr: fixedReturn,
            frequency: freq,
            model,
        });
    }, [hasValidInputs, principal, rate, installmentCount, durationDays, repaymentEveryDays, fixedReturn, freq, model]);

    if (!ready || !state) {
        return (
            <CashflowShell session={session} onUpdateSession={updateSession} activeTab="loans">
                <div className="min-h-[60vh]" />
            </CashflowShell>
        );
    }

    const handleDisburse = (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);
        if (!customerId) {
            setFormError("Please select a customer.");
            return;
        }
        if (!Number.isFinite(principal) || principal <= 0) {
            setFormError("Principal amount must be greater than 0.");
            return;
        }
        if (!Number.isFinite(durationDays) || durationDays < 1) {
            setFormError("Total Duration (Days) must be at least 1 (0 is not allowed).");
            return;
        }
        if (!Number.isFinite(repaymentEveryDays) || repaymentEveryDays < 1) {
            setFormError("Repay Every (Days) must be at least 1 (0 is not allowed).");
            return;
        }
        if (model === "FIXED_RETURN" && (!Number.isFinite(fixedReturn) || fixedReturn <= 0)) {
            setFormError("Total Return Amount must be greater than 0.");
            return;
        }
        const next = createLoanAndDisburse(state, {
            customerId,
            principalInr: principal,
            annualRatePct: schedule.impliedAnnualRatePct,
            tenureCount: schedule.totalInstallments,
            durationDays,
            repaymentEveryDays,
            fixedTotalReturnInr: model === "FIXED_RETURN" ? fixedReturn : undefined,
            frequency: freq,
            model,
            agentId: session.agentId,
        });
        setState(next);
        setSavedMsg(
            `${customerId} • ${formatInrFromPaise(schedule.principalPaise)} → ${formatInrFromPaise(
                schedule.totalPayablePaise
            )} (${formatInrFromPaise(schedule.installmentPaise)} every ${repaymentEveryDays}d)`
        );
        setTimeout(() => setSavedMsg(null), 4000);
    };

    const cardCls = isDark ? "border-[#2d2e30] bg-[#1e1e1e]" : "border-[#dadce0] bg-white";
    const inputCls = isDark
        ? "border-[#3c4043] bg-[#292a2d] text-[#e8eaed]"
        : "border-[#dadce0] bg-white text-[#202124]";
    const mutedCls = isDark ? "text-[#9aa0a6]" : "text-[#5f6368]";

    return (
        <CashflowShell session={session} onUpdateSession={updateSession} activeTab="loans">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-semibold sm:text-2xl">{t.loansTitle}</h1>
                    <p className={`mt-0.5 text-sm ${mutedCls}`}>
                        Dynamic EMI &amp; fixed-return calculator — enter any amount, days, return, or rate
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            setPrincipalStr("10000");
                            setDurationDaysStr("100");
                            setRepaymentEveryDaysStr("1");
                            setFixedReturnStr("12000");
                            setFreq("DAILY");
                            setModel("FIXED_RETURN");
                        }}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                            isDark
                                ? "border-[#3c4043] bg-[#292a2d] text-[#8ab4f8]"
                                : "border-[#dadce0] bg-white text-[#1a73e8]"
                        }`}
                    >
                        ₹10,000 → ₹12,000 / 100 Days
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setPrincipalStr("5000");
                            setDurationDaysStr("365");
                            setRateStr("24");
                            setFreq("DAILY");
                            setModel("FLAT");
                        }}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                            isDark
                                ? "border-[#3c4043] bg-[#292a2d] text-[#9aa0a6]"
                                : "border-[#dadce0] bg-white text-[#5f6368]"
                        }`}
                    >
                        ₹5,000 / 365 Days (24%)
                    </button>
                </div>
            </div>

            {savedMsg && (
                <div
                    className={`mb-5 flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-medium ${
                        isDark ? "bg-[#81c995]/15 text-[#81c995]" : "bg-[#e6f4ea] text-[#137333]"
                    }`}
                >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{savedMsg}</span>
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
                {/* Calculator + Disburse */}
                <form
                    onSubmit={handleDisburse}
                    className={`space-y-4 rounded-2xl border p-5 lg:col-span-6 ${cardCls}`}
                >
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Calculator className={`h-5 w-5 ${isDark ? "text-[#8ab4f8]" : "text-[#1a73e8]"}`} />
                            <h2 className="text-base font-semibold">Banking EMI &amp; Return Setup</h2>
                        </div>
                        <span className={`text-xs ${mutedCls}`}>
                            {schedule.totalInstallments} {freq.toLowerCase()} installments
                        </span>
                    </div>

                    {/* EMI / Calculation Mode */}
                    <div className="flex flex-wrap gap-2">
                        {(
                            [
                                { id: "FIXED_RETURN", label: "Fixed Return (₹)" },
                                { id: "FLAT", label: `${t.flat} (% p.a.)` },
                                { id: "REDUCING", label: `${t.reducing} EMI` },
                            ] as Array<{ id: InterestModel; label: string }>
                        ).map((m) => (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => setModel(m.id)}
                                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                                    model === m.id
                                        ? isDark
                                            ? "border-[#8ab4f8] bg-[#8ab4f8]/15 text-[#8ab4f8]"
                                            : "border-[#1a73e8] bg-[#e8f0fe] text-[#1a73e8]"
                                        : isDark
                                          ? "border-[#3c4043] text-[#9aa0a6]"
                                          : "border-[#dadce0] text-[#5f6368]"
                                }`}
                            >
                                {m.label}
                            </button>
                        ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                            <label className={`mb-1 block text-xs ${mutedCls}`}>
                                {t.principal}
                            </label>
                            <input
                                type="number"
                                min="1"
                                step="any"
                                value={principalStr}
                                onChange={(e) => {
                                    setFormError(null);
                                    setPrincipalStr(e.target.value);
                                }}
                                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                            />
                        </div>

                        <div>
                            <label className={`mb-1 block text-xs ${mutedCls}`}>
                                Total Duration (Days)
                            </label>
                            <input
                                type="number"
                                min="1"
                                step="1"
                                value={durationDaysStr}
                                onChange={(e) => {
                                    setFormError(null);
                                    setDurationDaysStr(e.target.value);
                                }}
                                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                            />
                        </div>

                        {model === "FIXED_RETURN" ? (
                            <div>
                                <label className={`mb-1 block text-xs ${mutedCls}`}>
                                    Total Return Amount (₹)
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    step="any"
                                    value={fixedReturnStr}
                                    onChange={(e) => {
                                        setFormError(null);
                                        setFixedReturnStr(e.target.value);
                                    }}
                                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                />
                            </div>
                        ) : (
                            <div>
                                <label className={`mb-1 block text-xs ${mutedCls}`}>
                                    {t.interestRate}
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={rateStr}
                                    onChange={(e) => {
                                        setFormError(null);
                                        setRateStr(e.target.value);
                                    }}
                                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                />
                            </div>
                        )}

                        <div>
                            <label className={`mb-1 block text-xs ${mutedCls}`}>
                                Repay Every (Days)
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    value={repaymentEveryDaysStr}
                                    onChange={(e) => {
                                        setFormError(null);
                                        const v = e.target.value;
                                        setRepaymentEveryDaysStr(v);
                                        const num = Math.round(Number(v) || 1);
                                        setFreq(num >= 28 ? "MONTHLY" : num === 7 ? "WEEKLY" : "DAILY");
                                    }}
                                    className={`w-24 rounded-xl border px-3 py-2.5 text-sm ${inputCls}`}
                                />
                                <div className="flex flex-wrap gap-1">
                                    {[
                                        { d: "1", l: "1d" },
                                        { d: "5", l: "5d" },
                                        { d: "7", l: "7d" },
                                        { d: "30", l: "30d" },
                                        { d: "31", l: "31d" },
                                    ].map((p) => (
                                        <button
                                            key={p.d}
                                            type="button"
                                            onClick={() => {
                                                setRepaymentEveryDaysStr(p.d);
                                                const num = Number(p.d);
                                                setFreq(
                                                    num >= 28
                                                        ? "MONTHLY"
                                                        : num === 7
                                                          ? "WEEKLY"
                                                          : "DAILY"
                                                );
                                            }}
                                            className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                                                repaymentEveryDaysStr === p.d
                                                    ? isDark
                                                        ? "border-[#8ab4f8] bg-[#8ab4f8]/15 text-[#8ab4f8]"
                                                        : "border-[#1a73e8] bg-[#e8f0fe] text-[#1a73e8]"
                                                    : isDark
                                                      ? "border-[#3c4043] text-[#9aa0a6]"
                                                      : "border-[#dadce0] text-[#5f6368]"
                                            }`}
                                        >
                                            {p.l}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Banking EMI Output Summary */}
                    <div
                        className={`grid grid-cols-2 gap-3 rounded-xl p-4 sm:grid-cols-4 ${
                            isDark ? "bg-[#292a2d]" : "bg-[#f8f9fa]"
                        }`}
                    >
                        <div>
                            <p className={`text-[11px] ${mutedCls}`}>
                                EMI {hasValidInputs ? `(Every ${repaymentEveryDays}d)` : ""}
                            </p>
                            <p className="mt-0.5 text-base font-semibold text-[#1a73e8] dark:text-[#8ab4f8]">
                                {formatInrFromPaise(schedule.installmentPaise)}
                            </p>
                        </div>
                        <div>
                            <p className={`text-[11px] ${mutedCls}`}>
                                {t.totalInterest} ({schedule.flatReturnPct}%)
                            </p>
                            <p className="mt-0.5 text-base font-semibold">
                                {formatInrFromPaise(schedule.totalInterestPaise)}
                            </p>
                        </div>
                        <div>
                            <p className={`text-[11px] ${mutedCls}`}>{t.totalPayable}</p>
                            <p className="mt-0.5 text-base font-semibold">
                                {formatInrFromPaise(schedule.totalPayablePaise)}
                            </p>
                        </div>
                        <div>
                            <p className={`text-[11px] ${mutedCls}`}>Effective Rate</p>
                            <p className="mt-0.5 text-base font-semibold">
                                {schedule.impliedAnnualRatePct}% p.a.
                            </p>
                        </div>
                    </div>

                    {formError && (
                        <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
                            {formError}
                        </p>
                    )}

                    <div className="flex flex-wrap gap-3">
                        <CashflowSelect
                            value={customerId}
                            onChange={setCustomerId}
                            isDark={isDark}
                            className="min-w-[200px] flex-1"
                            options={activeCustomers.map((c) => ({
                                value: c.customerId,
                                label: c.fullName,
                                sublabel: `${c.customerId} • ${c.cellCode}`,
                            }))}
                        />
                        <button
                            type="submit"
                            className={`rounded-xl px-5 py-2.5 text-sm font-medium transition ${
                                isDark
                                    ? "bg-[#8ab4f8] text-[#202124] hover:bg-[#aecbfa]"
                                    : "bg-[#1a73e8] text-white hover:bg-[#1765cc]"
                            }`}
                        >
                            {t.disburseBtn}
                        </button>
                    </div>
                </form>

                {/* Active Loans List with Color-Coded Reminders */}
                <div className={`overflow-hidden rounded-2xl border lg:col-span-6 ${cardCls}`}>
                    <div
                        className={`flex items-center justify-between border-b px-5 py-3.5 ${
                            isDark ? "border-[#2d2e30]" : "border-[#e8eaed]"
                        }`}
                    >
                        <h2 className="text-base font-semibold">
                            {t.activeLoans} ({visibleLoans.length})
                        </h2>
                        <span className={`text-[11px] ${mutedCls}`}>
                            Orange: Due / 1 Missed • Red: Home Visit
                        </span>
                    </div>

                    <div className="divide-y divide-inherit">
                        {visibleLoans.map((l) => {
                            const cust = state.customers.find((c) => c.customerId === l.customerId);
                            const reminder = computeLoanReminderStatus(l, state.transactions);
                            const remainingPaise = Math.max(0, l.totalPayablePaise - l.collectedPaise);
                            const pct =
                                l.totalPayablePaise > 0
                                    ? Math.min(100, Math.round((l.collectedPaise / l.totalPayablePaise) * 100))
                                    : 0;
                            return (
                                <div
                                    key={l.id}
                                    className={`px-5 py-3.5 transition ${reminderRowClasses(reminder.color, isDark)}`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <Link
                                            href={`/automation/cashflow/profile?id=${encodeURIComponent(l.customerId)}`}
                                            className="hover:underline"
                                        >
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p
                                                    className={`text-sm font-semibold ${reminderNameClasses(
                                                        reminder.color,
                                                        isDark
                                                    )}`}
                                                >
                                                    {cust?.fullName || l.customerId}
                                                </p>
                                                <ReminderBadge reminder={reminder} isDark={isDark} />
                                            </div>
                                            <p className={`mt-0.5 text-xs ${mutedCls}`}>
                                                {l.frequency} • {l.totalInstallments} ×{" "}
                                                {formatInrFromPaise(l.installmentPaise)}
                                            </p>
                                        </Link>
                                        <div className="text-right">
                                            <p className="text-xs font-medium">
                                                Collected:{" "}
                                                <strong className="text-emerald-600 dark:text-emerald-400">
                                                    {formatInrFromPaise(l.collectedPaise)}
                                                </strong>
                                            </p>
                                            <p className={`text-xs ${mutedCls}`}>
                                                To Collect:{" "}
                                                <strong>{formatInrFromPaise(remainingPaise)}</strong> ({pct}%)
                                            </p>
                                        </div>
                                    </div>
                                    <div
                                        className={`mt-2 h-1.5 w-full overflow-hidden rounded-full ${
                                            isDark ? "bg-[#292a2d]" : "bg-[#e8eaed]"
                                        }`}
                                    >
                                        <div
                                            className={`h-full rounded-full ${
                                                reminder.color === "red"
                                                    ? "bg-red-500"
                                                    : reminder.color === "orange"
                                                      ? "bg-orange-500"
                                                      : isDark
                                                        ? "bg-[#81c995]"
                                                        : "bg-[#1e8e3e]"
                                            }`}
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </CashflowShell>
    );
}
