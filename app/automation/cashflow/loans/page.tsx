"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { CashflowSelect } from "@/components/cashflow/CashflowSelect";
import { CashflowShell } from "@/components/cashflow/CashflowShell";
import { LoanCalculatorFields } from "@/components/cashflow/LoanCalculatorFields";
import { EMPTY_LOAN_DRAFT, LoanDraftState, evaluateLoanDraft } from "@/lib/cashflow/loanDraft";
import { ReminderBadge } from "@/components/cashflow/ReminderBadge";
import { reminderNameClasses, reminderRowClasses } from "@/lib/cashflow/reminderStyles";
import { COPY } from "@/lib/cashflow/i18n";
import { computeLoanReminderStatus, formatInrFromPaise } from "@/lib/cashflow/math";
import { createLoanAndDisburse } from "@/lib/cashflow/store";
import { useCashflowApp } from "@/lib/cashflow/useCashflowApp";

export default function CashflowLoansPage() {
    const { state, setState, session, updateSession, ready } = useCashflowApp();
    const [loanDraft, setLoanDraft] = useState<LoanDraftState>(EMPTY_LOAN_DRAFT);
    const [customerId, setCustomerId] = useState("");
    const [savedMsg, setSavedMsg] = useState<string | null>(null);
    const [formError, setFormError] = useState<string | null>(null);

    const t = COPY[session.lang];
    const isDark = session.theme === "dark";

    const evaluated = useMemo(() => evaluateLoanDraft(loanDraft), [loanDraft]);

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
        if (!evaluated.valid || !evaluated.schedule) {
            setFormError(
                "Enter a valid Principal (> 0), Duration (Days or Months ≥ 1), Repay interval (≥ 1), and Rate or Total Repay Amount."
            );
            return;
        }

        const targetCustomer = state.customers.find((c) => c.customerId === customerId);
        const resolvedAgentId =
            session.role === "AGENT"
                ? session.agentId
                : targetCustomer?.allocatedAgentId || state.agents[0]?.id || "agent-demo-1";

        const next = createLoanAndDisburse(state, {
            customerId,
            principalInr: evaluated.principalInr,
            annualRatePct: evaluated.schedule.impliedAnnualRatePct,
            tenureCount: evaluated.schedule.totalInstallments,
            durationDays: evaluated.durationDays,
            repaymentEveryDays: evaluated.repaymentEveryDays,
            fixedTotalReturnInr:
                evaluated.effectiveModel === "FIXED_RETURN"
                    ? evaluated.finalTotalPayableInr
                    : undefined,
            frequency: evaluated.frequency,
            model: evaluated.effectiveModel,
            agentId: resolvedAgentId,
        });
        setState(next);
        setLoanDraft(EMPTY_LOAN_DRAFT);
        setSavedMsg(
            `${customerId} • ${formatInrFromPaise(evaluated.schedule.principalPaise)} → ${formatInrFromPaise(
                evaluated.schedule.totalPayablePaise
            )} (${formatInrFromPaise(evaluated.schedule.installmentPaise)} every ${loanDraft.repayEveryStr}${
                loanDraft.repayEveryUnit === "MONTHS" ? "mo" : "d"
            })`
        );
        setTimeout(() => setSavedMsg(null), 4500);
    };

    const cardCls = isDark ? "border-[#2d2e30] bg-[#1e1e1e]" : "border-[#dadce0] bg-white";
    const mutedCls = isDark ? "text-[#9aa0a6]" : "text-[#5f6368]";

    return (
        <CashflowShell session={session} onUpdateSession={updateSession} activeTab="loans">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-semibold sm:text-2xl">{t.loansTitle}</h1>
                    <p className={`mt-0.5 text-sm ${mutedCls}`}>
                        Auto-calculates Repay Amount &amp; EMI from Principal, Duration (Days/Months) &amp; Rate — with full manual override
                    </p>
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
                    <LoanCalculatorFields
                        draft={loanDraft}
                        onChange={(next) => {
                            setFormError(null);
                            setLoanDraft(next);
                        }}
                        isDark={isDark}
                        title="Banking EMI & Auto-Repay Setup"
                    />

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
                                sublabel: `${c.customerId} • ${c.cellCode}${
                                    c.clientStatus === "PAUSED" ? " (Paused — will Rejoin)" : ""
                                }`,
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
                        {visibleLoans.length === 0 && (
                            <p className={`p-8 text-center text-sm ${mutedCls}`}>{t.noLogsYet}</p>
                        )}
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
