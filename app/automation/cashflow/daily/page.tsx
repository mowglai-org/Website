"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
    AlertCircle,
    ArrowRight,
    BarChart3,
    Building2,
    CheckCircle2,
    Download,
    IndianRupee,
    Plus,
    TrendingUp,
    UserCog,
    Users,
    Wallet,
    X,
} from "lucide-react";
import { CashflowCalendar } from "@/components/cashflow/CashflowCalendar";
import { CashflowCharts } from "@/components/cashflow/CashflowCharts";
import { CashflowSelect } from "@/components/cashflow/CashflowSelect";
import { CashflowShell } from "@/components/cashflow/CashflowShell";
import { ReminderBadge } from "@/components/cashflow/ReminderBadge";
import { reminderNameClasses, reminderRowClasses } from "@/lib/cashflow/reminderStyles";
import { COPY } from "@/lib/cashflow/i18n";
import {
    computeLoanBalanceStatus,
    computeLoanReminderStatus,
    formatInrFromPaise,
    getRepaymentPeriodDays,
    previewPaymentImpact,
} from "@/lib/cashflow/math";
import {
    ClientStatus,
    exportCashflowExcelCsv,
    recordCashCollection,
    saveCashflowState,
} from "@/lib/cashflow/store";
import { useCashflowApp } from "@/lib/cashflow/useCashflowApp";

function CashflowDailyContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { state, setState, session, updateSession, ready } = useCashflowApp();
    const [loanId, setLoanId] = useState("");
    const [amountInr, setAmountInr] = useState("");
    const [savedMsg, setSavedMsg] = useState<string | null>(null);
    const [activeReminderBucket, setActiveReminderBucket] = useState<"orange" | "red" | null>(null);

    const openCustomerId = searchParams.get("customer");

    const t = COPY[session.lang];
    const isDark = session.theme === "dark";

    const activeLoans = useMemo(() => {
        if (!state) return [];
        const openLoans = state.loans.filter((l) => l.status !== "CLOSED");
        const allowedCustIds = new Set(
            state.customers
                .filter((c) => {
                    if (c.clientStatus === "SUPERSEDED" || c.clientStatus === "PAUSED") return false;
                    if (session.role === "AGENT") return c.allocatedAgentId === session.agentId;
                    if (session.role === "SUB_ADMIN") return c.cellCode === session.cellCode;
                    return true;
                })
                .map((c) => c.customerId)
        );
        return openLoans.filter((l) => allowedCustIds.has(l.customerId));
    }, [state, session.role, session.agentId, session.cellCode]);

    useEffect(() => {
        if (state && activeLoans.length > 0 && !loanId) {
            const first = activeLoans[0];
            const bal = computeLoanBalanceStatus(first, state.transactions);
            const suggested =
                bal.nextInstallmentDuePaise > 0 ? bal.nextInstallmentDuePaise : first.installmentPaise;
            setLoanId(first.id);
            setAmountInr((suggested / 100).toFixed(2));
        }
    }, [state, activeLoans, loanId]);

    const selectedLoan = useMemo(
        () => activeLoans.find((l) => l.id === loanId) || null,
        [activeLoans, loanId]
    );

    const selectedLoanBalance = useMemo(() => {
        if (!state || !selectedLoan) return null;
        return computeLoanBalanceStatus(selectedLoan, state.transactions);
    }, [state, selectedLoan]);

    const livePreview = useMemo(() => {
        if (!selectedLoan || !selectedLoanBalance) return null;
        const amt = Number(amountInr);
        if (!Number.isFinite(amt) || amt <= 0) return null;
        return previewPaymentImpact(selectedLoan, selectedLoanBalance, amt);
    }, [selectedLoan, selectedLoanBalance, amountInr]);

    const todayStr = new Date().toISOString().slice(0, 10);

    const metrics = useMemo(() => {
        if (!state) {
            return {
                todayCollected: 0,
                todayDisbursed: 0,
                totalCollected: 0,
                outstanding: 0,
                recoveryPct: 0,
                agentCollectedToday: 0,
                agentCollectedTotal: 0,
                agentToBeCollected: 0,
                branchCollectedToday: 0,
                branchTotalCollected: 0,
                branchToBeCollected: 0,
                branchOverdue: 0,
                branchUncollectedToday: 0,
                orangeCount: 0,
                redCount: 0,
                branchOrangeCount: 0,
                branchRedCount: 0,
                agentOrangeCount: 0,
                agentRedCount: 0,
                agentUncollectedList: [] as Array<{
                    agentId: string;
                    agentName: string;
                    pendingPaise: number;
                }>,
                branchProgress: [] as Array<{ code: string; name: string; pct: number; collected: number }>,
            };
        }

        const todayTxs = state.transactions.filter((tx) => tx.recordedAt.slice(0, 10) === todayStr);
        const todayCollected = todayTxs
            .filter((tx) => tx.txType === "COLLECTION")
            .reduce((s, tx) => s + tx.amountPaise, 0);
        const todayDisbursed = todayTxs
            .filter((tx) => tx.txType === "DISBURSEMENT")
            .reduce((s, tx) => s + tx.amountPaise, 0);

        const totalPayable = state.loans.reduce((s, l) => s + l.totalPayablePaise, 0);
        const totalCollected = state.loans.reduce((s, l) => s + l.collectedPaise, 0);
        const outstanding = Math.max(0, totalPayable - totalCollected);
        const recoveryPct =
            totalPayable > 0 ? Math.round((totalCollected / totalPayable) * 1000) / 10 : 0;

        const agentCustIds = new Set(
            state.customers
                .filter(
                    (c) =>
                        c.allocatedAgentId === session.agentId &&
                        c.clientStatus !== "SUPERSEDED"
                )
                .map((c) => c.customerId)
        );
        const agentLoans = state.loans.filter((l) => agentCustIds.has(l.customerId));
        const agentCollectedTotal = agentLoans.reduce((s, l) => s + l.collectedPaise, 0);
        const agentToBeCollected = Math.max(
            0,
            agentLoans.reduce((s, l) => s + l.totalPayablePaise, 0) - agentCollectedTotal
        );

        const agentCollectedToday = todayTxs
            .filter((tx) => tx.txType === "COLLECTION" && tx.agentId === session.agentId)
            .reduce((s, tx) => s + tx.amountPaise, 0);

        const branchCustIds = new Set(
            state.customers
                .filter((c) => c.cellCode === session.cellCode && c.clientStatus !== "SUPERSEDED")
                .map((c) => c.customerId)
        );
        const branchLoans = state.loans.filter((l) => branchCustIds.has(l.customerId));
        const branchTotalCollected = branchLoans.reduce((s, l) => s + l.collectedPaise, 0);
        const branchToBeCollected = Math.max(
            0,
            branchLoans.reduce((s, l) => s + l.totalPayablePaise, 0) - branchTotalCollected
        );

        const branchCollectedToday = todayTxs
            .filter((tx) => tx.txType === "COLLECTION" && tx.cellCode === session.cellCode)
            .reduce((s, tx) => s + tx.amountPaise, 0);

        const branchOverdue = state.customers.filter(
            (c) => c.cellCode === session.cellCode && c.clientStatus === "OVERDUE"
        ).length;

        let orangeCount = 0;
        let redCount = 0;
        let branchOrangeCount = 0;
        let branchRedCount = 0;
        let agentOrangeCount = 0;
        let agentRedCount = 0;

        for (const l of state.loans) {
            if (l.status === "CLOSED") continue;
            const rem = computeLoanReminderStatus(l, state.transactions);
            if (rem.color === "orange") {
                orangeCount += 1;
                if (branchCustIds.has(l.customerId)) branchOrangeCount += 1;
                if (agentCustIds.has(l.customerId)) agentOrangeCount += 1;
            } else if (rem.color === "red") {
                redCount += 1;
                if (branchCustIds.has(l.customerId)) branchRedCount += 1;
                if (agentCustIds.has(l.customerId)) agentRedCount += 1;
            }
        }

        // Sub-Admin Alert: compute how much is NOT collected today and from which agent
        const branchAgentsList = state.agents.filter((a) => a.cellCode === session.cellCode);
        const agentUncollectedList = branchAgentsList.map((ag) => {
            const agCustIds = new Set(
                state.customers
                    .filter(
                        (c) =>
                            c.allocatedAgentId === ag.id &&
                            c.cellCode === session.cellCode &&
                            c.clientStatus !== "SUPERSEDED"
                    )
                    .map((c) => c.customerId)
            );
            const agLoans = state.loans.filter(
                (l) => l.status !== "CLOSED" && agCustIds.has(l.customerId)
            );
            const expectedToday = agLoans.reduce((s, l) => s + l.installmentPaise, 0);
            const collectedTodayByAg = todayTxs
                .filter((tx) => tx.txType === "COLLECTION" && tx.agentId === ag.id)
                .reduce((s, tx) => s + tx.amountPaise, 0);
            return {
                agentId: ag.id,
                agentName: ag.name,
                pendingPaise: Math.max(0, expectedToday - collectedTodayByAg),
            };
        });
        const branchUncollectedToday = agentUncollectedList.reduce(
            (s, a) => s + a.pendingPaise,
            0
        );

        const branchProgress = state.cells.map((cell) => {
            const custIds = new Set(
                state.customers.filter((c) => c.cellCode === cell.code).map((c) => c.customerId)
            );
            const loans = state.loans.filter((l) => custIds.has(l.customerId));
            const payable = loans.reduce((s, l) => s + l.totalPayablePaise, 0);
            const collected = loans.reduce((s, l) => s + l.collectedPaise, 0);
            const pct = payable > 0 ? Math.round((collected / payable) * 100) : 0;
            return { code: cell.code, name: cell.name, pct, collected };
        });

        return {
            todayCollected,
            todayDisbursed,
            totalCollected,
            outstanding,
            recoveryPct,
            agentCollectedToday,
            agentCollectedTotal,
            agentToBeCollected,
            branchCollectedToday,
            branchTotalCollected,
            branchToBeCollected,
            branchOverdue,
            branchUncollectedToday,
            orangeCount,
            redCount,
            branchOrangeCount,
            branchRedCount,
            agentOrangeCount,
            agentRedCount,
            agentUncollectedList,
            branchProgress,
        };
    }, [state, todayStr, session.agentId, session.cellCode]);

    if (!ready || !state) {
        return (
            <CashflowShell session={session} onUpdateSession={updateSession} activeTab="daily">
                <div className="min-h-[60vh]" />
            </CashflowShell>
        );
    }

    const openedCustomer = openCustomerId
        ? state.customers.find((c) => c.customerId === openCustomerId) || null
        : null;
    const openedCustomerLoans = openedCustomer
        ? state.loans.filter((l) => l.customerId === openedCustomer.customerId)
        : [];
    const openedPrimaryLoan =
        openedCustomerLoans.find((l) => l.status !== "CLOSED") || openedCustomerLoans[0] || null;
    const openedBalance = openedPrimaryLoan
        ? computeLoanBalanceStatus(openedPrimaryLoan, state.transactions)
        : null;

    const scopedActiveLoans = state.loans.filter((l) => {
        if (l.status === "CLOSED") return false;
        const cust = state.customers.find((c) => c.customerId === l.customerId);
        if (!cust || cust.clientStatus === "SUPERSEDED" || cust.clientStatus === "PAUSED") return false;
        if (session.role === "AGENT") return cust.allocatedAgentId === session.agentId;
        if (session.role === "SUB_ADMIN") return cust.cellCode === session.cellCode;
        return true;
    });

    const reminderBucketItems = activeReminderBucket
        ? scopedActiveLoans
              .map((loan) => {
                  const customer = state.customers.find((c) => c.customerId === loan.customerId);
                  const reminder = computeLoanReminderStatus(loan, state.transactions);
                  const bal = computeLoanBalanceStatus(loan, state.transactions);
                  const agent = state.agents.find((a) => a.id === customer?.allocatedAgentId);
                  return { loan, customer, reminder, bal, agent };
              })
              .filter((item) => item.reminder.color === activeReminderBucket)
        : [];

    const handleCollect = (e: React.FormEvent) => {
        e.preventDefault();
        const amt = Number(amountInr);
        if (!loanId || !Number.isFinite(amt) || amt <= 0) return;

        let autoNote = "Full installment paid";
        if (livePreview?.kind === "ADVANCE") {
            autoNote = `Extra paid (+${formatInrFromPaise(livePreview.diffPaise)} advance)`;
        } else if (livePreview?.kind === "PARTIAL") {
            autoNote = `Partial payment (${formatInrFromPaise(livePreview.diffPaise)} due carried forward)`;
        } else if (livePreview?.kind === "SETTLED") {
            autoNote = "Final settlement payment";
        }

        const next = recordCashCollection(state, {
            loanId,
            amountInr: amt,
            agentId: session.agentId,
            note: autoNote,
        });
        setState(next);
        const updatedLoan = next.loans.find((l) => l.id === loanId);
        if (updatedLoan && updatedLoan.status !== "CLOSED") {
            const nextBal = computeLoanBalanceStatus(updatedLoan, next.transactions);
            const nextSug =
                nextBal.nextInstallmentDuePaise > 0
                    ? nextBal.nextInstallmentDuePaise
                    : updatedLoan.installmentPaise;
            setAmountInr((nextSug / 100).toFixed(2));
        } else {
            setLoanId("");
            setAmountInr("");
        }
        setSavedMsg(`+ ₹${amt.toFixed(2)}`);
        setTimeout(() => setSavedMsg(null), 2500);
    };

    const handleReassign = (customerId: string, newAgentId: string) => {
        const next = {
            ...state,
            customers: state.customers.map((c) =>
                c.customerId === customerId ? { ...c, allocatedAgentId: newAgentId } : c
            ),
        };
        saveCashflowState(next);
        setState(next);
    };

    const handleStatusChange = (customerId: string, status: ClientStatus) => {
        const next = {
            ...state,
            customers: state.customers.map((c) =>
                c.customerId === customerId ? { ...c, clientStatus: status } : c
            ),
        };
        saveCashflowState(next);
        setState(next);
    };

    const cardCls = isDark ? "border-[#2d2e30] bg-[#1e1e1e]" : "border-[#dadce0] bg-white";
    const inputCls = isDark
        ? "border-[#3c4043] bg-[#292a2d] text-[#e8eaed]"
        : "border-[#dadce0] bg-white text-[#202124]";
    const mutedCls = isDark ? "text-[#9aa0a6]" : "text-[#5f6368]";

    return (
        <CashflowShell session={session} onUpdateSession={updateSession} activeTab="daily">
            {/* =================================================================
                VIEW 1: FIELD AGENT — Ultra-simple mobile-first collection screen
               ================================================================= */}
            {session.role === "AGENT" && (
                <div className="mx-auto max-w-xl space-y-5">
                    <div>
                        <h1 className="text-xl font-semibold">{t.agentGreeting}</h1>
                        <p className={`text-sm ${mutedCls}`}>{session.userName}</p>
                    </div>

                    {/* Collected vs To Be Collected + Color-Coded Reminder Counts */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className={`rounded-2xl border p-4 ${cardCls}`}>
                            <div className="flex items-center justify-between">
                                <span className={`text-xs ${mutedCls}`}>Collected</span>
                                <Wallet className={`h-4 w-4 ${isDark ? "text-[#81c995]" : "text-[#1e8e3e]"}`} />
                            </div>
                            <p className="mt-1.5 text-lg font-semibold">
                                {formatInrFromPaise(metrics.agentCollectedTotal)}
                            </p>
                            <p className={`text-[11px] ${mutedCls}`}>
                                Today: {formatInrFromPaise(metrics.agentCollectedToday)}
                            </p>
                        </div>
                        <div className={`rounded-2xl border p-4 ${cardCls}`}>
                            <div className="flex items-center justify-between">
                                <span className={`text-xs ${mutedCls}`}>To Be Collected</span>
                                <TrendingUp className={`h-4 w-4 ${isDark ? "text-[#8ab4f8]" : "text-[#1a73e8]"}`} />
                            </div>
                            <p className="mt-1.5 text-lg font-semibold">
                                {formatInrFromPaise(metrics.agentToBeCollected)}
                            </p>
                            <p className={`text-[11px] ${mutedCls}`}>
                                {activeLoans.length} active loans
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setActiveReminderBucket("orange")}
                            className={`rounded-2xl border p-4 text-left transition hover:shadow-md ${
                                isDark
                                    ? "border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/15"
                                    : "border-orange-300 bg-orange-50 hover:bg-orange-100/80"
                            }`}
                        >
                            <span className="text-xs font-medium text-orange-700 dark:text-orange-300">
                                Due Today / 1 Missed
                            </span>
                            <p className="mt-1.5 text-xl font-bold text-orange-700 dark:text-orange-300">
                                {metrics.agentOrangeCount}
                            </p>
                            <span className="text-[10px] text-orange-700/80 underline dark:text-orange-300/80">
                                View list
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveReminderBucket("red")}
                            className={`rounded-2xl border p-4 text-left transition hover:shadow-md ${
                                isDark
                                    ? "border-red-500/30 bg-red-500/10 hover:bg-red-500/15"
                                    : "border-red-300 bg-red-50 hover:bg-red-100/80"
                            }`}
                        >
                            <span className="text-xs font-medium text-red-700 dark:text-red-300">
                                Home Visit (2+ Missed)
                            </span>
                            <p className="mt-1.5 text-xl font-bold text-red-700 dark:text-red-300">
                                {metrics.agentRedCount}
                            </p>
                            <span className="text-[10px] text-red-700/80 underline dark:text-red-300/80">
                                View list
                            </span>
                        </button>
                    </div>

                    {/* Big One-Tap Collect Box */}
                    {activeLoans.length === 0 ? (
                        <div className={`rounded-2xl border p-6 text-center ${cardCls}`}>
                            <p className={`text-sm ${mutedCls}`}>{t.noEntriesToday}</p>
                            <Link
                                href="/automation/cashflow/customers/new"
                                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#1a73e8] px-4 py-2 text-xs font-medium text-white"
                            >
                                <Plus className="h-4 w-4" />
                                {t.addCustomer}
                            </Link>
                        </div>
                    ) : (
                        <form onSubmit={handleCollect} className={`space-y-4 rounded-2xl border p-5 ${cardCls}`}>
                        <div className="flex items-center justify-between">
                            <h2 className="text-base font-semibold">{t.quickCollectTitle}</h2>
                            {savedMsg && (
                                <span
                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                        isDark
                                            ? "bg-[#81c995]/15 text-[#81c995]"
                                            : "bg-[#e6f4ea] text-[#137333]"
                                    }`}
                                >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    {savedMsg}
                                </span>
                            )}
                        </div>

                        <CashflowSelect
                            value={loanId}
                            isDark={isDark}
                            onChange={(id) => {
                                setLoanId(id);
                                const found = state.loans.find((l) => l.id === id);
                                if (found) {
                                    const bal = computeLoanBalanceStatus(found, state.transactions);
                                    const due =
                                        bal.nextInstallmentDuePaise > 0
                                            ? bal.nextInstallmentDuePaise
                                            : found.installmentPaise;
                                    setAmountInr((due / 100).toFixed(2));
                                }
                            }}
                            options={activeLoans.map((l) => {
                                const cust = state.customers.find((c) => c.customerId === l.customerId);
                                return {
                                    value: l.id,
                                    label: cust?.fullName || l.customerId,
                                    sublabel: `${l.customerId} • ${formatInrFromPaise(l.installmentPaise)} (${l.frequency})`,
                                };
                            })}
                        />

                        <input
                            type="number"
                            step="0.01"
                            min="1"
                            placeholder={t.amountInr}
                            value={amountInr}
                            onChange={(e) => setAmountInr(e.target.value)}
                            className={`w-full rounded-xl border px-3.5 py-3 text-lg font-semibold ${inputCls}`}
                            required
                        />

                        {livePreview && (
                            <div
                                className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
                                    livePreview.kind === "ADVANCE" || livePreview.kind === "SETTLED"
                                        ? isDark
                                            ? "bg-[#81c995]/15 text-[#81c995]"
                                            : "bg-[#e6f4ea] text-[#137333]"
                                        : livePreview.kind === "PARTIAL"
                                          ? isDark
                                              ? "bg-[#fdd663]/15 text-[#fdd663]"
                                              : "bg-[#fef7e0] text-[#b06000]"
                                          : isDark
                                            ? "bg-[#292a2d] text-[#e8eaed]"
                                            : "bg-[#f8f9fa] text-[#3c4043]"
                                }`}
                            >
                                {livePreview.kind === "ADVANCE" &&
                                    `${t.extraAdvanceTag}: +${formatInrFromPaise(livePreview.diffPaise)} • ${t.nextDueAmount}: ${formatInrFromPaise(livePreview.nextDueAfterPaise)}`}
                                {livePreview.kind === "PARTIAL" &&
                                    `${t.partialDueTag}: +${formatInrFromPaise(livePreview.diffPaise)} • ${t.nextDueAmount}: ${formatInrFromPaise(livePreview.nextDueAfterPaise)}`}
                                {livePreview.kind === "EXACT" &&
                                    `${t.fullEmiTag} • ${t.debtAfter}: ${formatInrFromPaise(livePreview.remainingDebtAfterPaise)}`}
                                {livePreview.kind === "SETTLED" && t.settledTag}
                            </div>
                        )}

                        <button
                            type="submit"
                            className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-semibold transition ${
                                isDark
                                    ? "bg-[#81c995] text-[#121212] hover:bg-[#a8dab5]"
                                    : "bg-[#1e8e3e] text-white hover:bg-[#188038]"
                            }`}
                        >
                            <CheckCircle2 className="h-4 w-4" />
                            {t.collectNow} {amountInr ? `₹${amountInr}` : ""}
                        </button>
                    </form>
                    )}

                    {/* Tap-to-Fill Client Checklist — Color-Coded Collection Queue */}
                    <div className={`overflow-hidden rounded-2xl border ${cardCls}`}>
                        <div
                            className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5 ${
                                isDark ? "border-[#2d2e30]" : "border-[#e8eaed]"
                            }`}
                        >
                            <h2 className="text-sm font-semibold">
                                Collect From ({activeLoans.length})
                            </h2>
                            <span className={`text-[11px] ${mutedCls}`}>
                                Orange: Due / 1 Missed • Red: Home Visit
                            </span>
                        </div>
                        <div className="divide-y divide-inherit">
                            {[...activeLoans]
                                .sort((a, b) => {
                                    const rank = (c: "red" | "orange" | "green") =>
                                        c === "red" ? 0 : c === "orange" ? 1 : 2;
                                    const ra = computeLoanReminderStatus(a, state.transactions).color;
                                    const rb = computeLoanReminderStatus(b, state.transactions).color;
                                    return rank(ra) - rank(rb);
                                })
                                .map((l) => {
                                    const cust = state.customers.find(
                                        (c) => c.customerId === l.customerId
                                    );
                                    const bal = computeLoanBalanceStatus(l, state.transactions);
                                    const reminder = computeLoanReminderStatus(l, state.transactions);
                                    const dueNow =
                                        bal.nextInstallmentDuePaise > 0
                                            ? bal.nextInstallmentDuePaise
                                            : l.installmentPaise;
                                    const selected = loanId === l.id;
                                    return (
                                        <div
                                            key={l.id}
                                            className={`flex items-center justify-between gap-2 px-5 py-3.5 transition ${
                                                selected
                                                    ? isDark
                                                        ? "bg-[#81c995]/10"
                                                        : "bg-[#e6f4ea]/60"
                                                    : reminderRowClasses(reminder.color, isDark)
                                            }`}
                                        >
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setLoanId(l.id);
                                                    setAmountInr((dueNow / 100).toFixed(2));
                                                }}
                                                className="flex-1 text-left"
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
                                                    <ReminderBadge
                                                        reminder={reminder}
                                                        isDark={isDark}
                                                    />
                                                </div>
                                                <p className={`mt-0.5 text-xs ${mutedCls}`}>
                                                    {t.nextDueAmount}: {formatInrFromPaise(dueNow)} •
                                                    To Collect:{" "}
                                                    {formatInrFromPaise(bal.remainingDebtPaise)}
                                                    {bal.advancePaise > 0 &&
                                                        ` • ${t.advanceCredit}: ${formatInrFromPaise(bal.advancePaise)}`}
                                                    {bal.carryForwardDuePaise > 0 &&
                                                        ` • ${t.carryForwardDue}: ${formatInrFromPaise(bal.carryForwardDuePaise)}`}
                                                </p>
                                            </button>
                                            <Link
                                                href={`/automation/cashflow/profile?id=${encodeURIComponent(l.customerId)}`}
                                                className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                                                    isDark
                                                        ? "border-[#3c4043] text-[#8ab4f8]"
                                                        : "border-[#dadce0] text-[#1a73e8]"
                                                }`}
                                            >
                                                {t.viewProfile}
                                            </Link>
                                        </div>
                                    );
                                })}
                        </div>
                    </div>

                    {/* Agent Repayment Calendar */}
                    <CashflowCalendar
                        loans={scopedActiveLoans}
                        customers={state.customers}
                        transactions={state.transactions}
                        isDark={isDark}
                        onSelectLoanToCollect={(selectedId, amt) => {
                            setLoanId(selectedId);
                            setAmountInr(amt);
                        }}
                    />

                    {/* Floating Bottom-Right Blue "+ Add Customer" Button for Agent */}
                    <Link
                        href="/automation/cashflow/customers/new"
                        className="fixed bottom-24 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-4 py-3 text-xs font-semibold text-white shadow-lg transition hover:bg-[#1765cc] md:bottom-8 md:right-8"
                    >
                        <Plus className="h-4 w-4" />
                        {t.addCustomer}
                    </Link>
                </div>
            )}

            {/* =================================================================
                VIEW 2: SUB-ADMIN — Clean Branch & Agent Oversight
               ================================================================= */}
            {session.role === "SUB_ADMIN" && (
                <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h1 className="text-xl font-semibold">{t.subAdminGreeting}</h1>
                            <p className={`text-sm ${mutedCls}`}>
                                {session.cellCode} • {session.userName}
                            </p>
                        </div>
                        <Link
                            href="/automation/cashflow/reports"
                            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium ${
                                isDark
                                    ? "border-[#3c4043] bg-[#292a2d] text-[#fdd663]"
                                    : "border-[#dadce0] bg-white text-[#b06000]"
                            }`}
                        >
                            {t.viewFullReport}
                            <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                    </div>

                    {/* Branch Collected vs To Be Collected + Color Reminders */}
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className={`rounded-2xl border p-4 ${cardCls}`}>
                            <div className="flex items-center justify-between">
                                <span className={`text-xs ${mutedCls}`}>Total Collected</span>
                                <Wallet className={`h-4 w-4 ${isDark ? "text-[#81c995]" : "text-[#1e8e3e]"}`} />
                            </div>
                            <p className="mt-2 text-2xl font-semibold">
                                {formatInrFromPaise(metrics.branchTotalCollected)}
                            </p>
                            <p className={`text-[11px] ${mutedCls}`}>
                                Today: {formatInrFromPaise(metrics.branchCollectedToday)}
                            </p>
                        </div>
                        <div className={`rounded-2xl border p-4 ${cardCls}`}>
                            <div className="flex items-center justify-between">
                                <span className={`text-xs ${mutedCls}`}>To Be Collected</span>
                                <TrendingUp className={`h-4 w-4 ${isDark ? "text-[#8ab4f8]" : "text-[#1a73e8]"}`} />
                            </div>
                            <p className="mt-2 text-2xl font-semibold">
                                {formatInrFromPaise(metrics.branchToBeCollected)}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setActiveReminderBucket("orange")}
                            className={`rounded-2xl border p-4 text-left transition hover:shadow-md ${
                                isDark
                                    ? "border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/15"
                                    : "border-orange-300 bg-orange-50 hover:bg-orange-100/80"
                            }`}
                        >
                            <span className="text-xs font-medium text-orange-700 dark:text-orange-300">
                                Due Today / 1 Missed
                            </span>
                            <p className="mt-2 text-2xl font-bold text-orange-700 dark:text-orange-300">
                                {metrics.branchOrangeCount}
                            </p>
                            <span className="text-[10px] text-orange-700/80 underline dark:text-orange-300/80">
                                View customer list
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveReminderBucket("red")}
                            className={`rounded-2xl border p-4 text-left transition hover:shadow-md ${
                                isDark
                                    ? "border-red-500/30 bg-red-500/10 hover:bg-red-500/15"
                                    : "border-red-300 bg-red-50 hover:bg-red-100/80"
                            }`}
                        >
                            <span className="text-xs font-medium text-red-700 dark:text-red-300">
                                Home Visit Required
                            </span>
                            <p className="mt-2 text-2xl font-bold text-red-700 dark:text-red-300">
                                {metrics.branchRedCount}
                            </p>
                            <span className="text-[10px] text-red-700/80 underline dark:text-red-300/80">
                                View customer list
                            </span>
                        </button>
                    </div>

                    {/* Sub-Admin Alert: Not Collected Today & From Which Agent */}
                    {metrics.branchUncollectedToday > 0 && (
                        <div
                            className={`rounded-2xl border p-4 ${
                                isDark
                                    ? "border-[#fdd663]/30 bg-[#fdd663]/10"
                                    : "border-[#f9ab00]/40 bg-[#fef7e0]"
                            }`}
                        >
                            <div className="mb-2 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <AlertCircle
                                        className={`h-4 w-4 ${
                                            isDark ? "text-[#fdd663]" : "text-[#b06000]"
                                        }`}
                                    />
                                    <h2 className="text-sm font-semibold">{t.pendingTodayAlert}</h2>
                                </div>
                                <span className="text-sm font-bold">
                                    {formatInrFromPaise(metrics.branchUncollectedToday)}
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {metrics.agentUncollectedList
                                    .filter((a) => a.pendingPaise > 0)
                                    .map((a) => (
                                        <span
                                            key={a.agentId}
                                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                                                isDark
                                                    ? "bg-black/30 text-[#fdd663]"
                                                    : "bg-white/80 text-[#b06000]"
                                            }`}
                                        >
                                            {a.agentName}: {formatInrFromPaise(a.pendingPaise)}{" "}
                                            {t.uncollectedToday}
                                        </span>
                                    ))}
                            </div>
                        </div>
                    )}

                    {/* Graphical Charts for Sub-Admin (Branch Scoped) */}
                    <CashflowCharts
                        transactions={state.transactions.filter(
                            (tx) => tx.cellCode === session.cellCode
                        )}
                        loans={state.loans.filter((l) => {
                            const cust = state.customers.find((c) => c.customerId === l.customerId);
                            return cust?.cellCode === session.cellCode;
                        })}
                        isDark={isDark}
                        lang={session.lang}
                        scopeLabel={session.cellCode}
                    />

                    {/* Branch Repayment Calendar */}
                    <CashflowCalendar
                        loans={scopedActiveLoans}
                        customers={state.customers}
                        transactions={state.transactions}
                        isDark={isDark}
                    />

                    {/* Branch Agents */}
                    <div className={`rounded-2xl border p-5 ${cardCls}`}>
                        <h2 className="mb-3 text-base font-semibold">{t.branchAgents}</h2>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {state.agents
                                .filter((a) => a.cellCode === session.cellCode)
                                .map((agent) => {
                                    const collected = state.transactions
                                        .filter(
                                            (tx) =>
                                                tx.agentId === agent.id && tx.txType === "COLLECTION"
                                        )
                                        .reduce((s, tx) => s + tx.amountPaise, 0);
                                    return (
                                        <div
                                            key={agent.id}
                                            className={`flex items-center justify-between rounded-xl border p-4 ${
                                                isDark ? "border-[#3c4043]" : "border-[#dadce0]"
                                            }`}
                                        >
                                            <div>
                                                <p className="text-sm font-medium">{agent.name}</p>
                                                <p className={`text-xs ${mutedCls}`}>{agent.cellCode}</p>
                                            </div>
                                            <p className="text-base font-semibold">
                                                {formatInrFromPaise(collected)}
                                            </p>
                                        </div>
                                    );
                                })}
                        </div>
                    </div>

                    {/* Branch Customers — 1-click Agent Reassign & Status */}
                    <div className={`overflow-hidden rounded-2xl border ${cardCls}`}>
                        <div
                            className={`border-b px-5 py-3.5 ${
                                isDark ? "border-[#2d2e30]" : "border-[#e8eaed]"
                            }`}
                        >
                            <h2 className="text-base font-semibold">{t.branchClients}</h2>
                        </div>
                        <div className="divide-y divide-inherit">
                            {state.customers
                                .filter(
                                    (c) =>
                                        c.cellCode === session.cellCode &&
                                        c.clientStatus !== "SUPERSEDED"
                                )
                                .map((c) => (
                                    <div
                                        key={c.customerId}
                                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                                    >
                                        <Link
                                            href={`/automation/cashflow/profile?id=${encodeURIComponent(c.customerId)}`}
                                            className="hover:underline"
                                        >
                                            <p className="text-sm font-medium">{c.fullName}</p>
                                            <p className={`text-xs ${mutedCls}`}>{c.customerId}</p>
                                        </Link>
                                        <div className="flex items-center gap-2">
                                            <select
                                                value={c.allocatedAgentId}
                                                onChange={(e) =>
                                                    handleReassign(c.customerId, e.target.value)
                                                }
                                                className={`rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
                                            >
                                                {state.agents.map((a) => (
                                                    <option key={a.id} value={a.id}>
                                                        {a.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <select
                                                value={c.clientStatus}
                                                onChange={(e) =>
                                                    handleStatusChange(
                                                        c.customerId,
                                                        e.target.value as ClientStatus
                                                    )
                                                }
                                                className={`rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
                                            >
                                                <option value="ACTIVE">ACTIVE</option>
                                                <option value="OVERDUE">OVERDUE</option>
                                                <option value="SETTLED">SETTLED</option>
                                            </select>
                                        </div>
                                    </div>
                                ))}
                        </div>
                    </div>
                </div>
            )}

            {/* =================================================================
                VIEW 3: ADMIN — Clean All-Branch Executive Summary
               ================================================================= */}
            {session.role === "ADMIN" && (
                <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">{t.adminGreeting}</h1>
                            <p className={`text-sm ${mutedCls}`}>{t.dailySubtitle}</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => exportCashflowExcelCsv(state)}
                            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition ${
                                isDark
                                    ? "bg-[#8ab4f8] text-[#202124] hover:bg-[#aecbfa]"
                                    : "bg-[#1a73e8] text-white hover:bg-[#1765cc]"
                            }`}
                        >
                            <Download className="h-4 w-4" />
                            {t.exportCsv}
                        </button>
                    </div>

                    {/* Global Collected vs To Be Collected + Color Reminders */}
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                        <div className={`rounded-2xl border p-4 ${cardCls}`}>
                            <div className="flex items-center justify-between">
                                <span className={`text-xs ${mutedCls}`}>Total Collected</span>
                                <Wallet className={`h-4 w-4 ${isDark ? "text-[#81c995]" : "text-[#1e8e3e]"}`} />
                            </div>
                            <p className="mt-2 text-2xl font-semibold">
                                {formatInrFromPaise(metrics.totalCollected)}
                            </p>
                            <p className={`text-[11px] ${mutedCls}`}>
                                Today: {formatInrFromPaise(metrics.todayCollected)}
                            </p>
                        </div>
                        <div className={`rounded-2xl border p-4 ${cardCls}`}>
                            <div className="flex items-center justify-between">
                                <span className={`text-xs ${mutedCls}`}>To Be Collected</span>
                                <TrendingUp className={`h-4 w-4 ${isDark ? "text-[#8ab4f8]" : "text-[#1a73e8]"}`} />
                            </div>
                            <p className="mt-2 text-2xl font-semibold">
                                {formatInrFromPaise(metrics.outstanding)}
                            </p>
                        </div>
                        <div className={`rounded-2xl border p-4 ${cardCls}`}>
                            <div className="flex items-center justify-between">
                                <span className={`text-xs ${mutedCls}`}>{t.recoveryRate}</span>
                                <BarChart3 className={`h-4 w-4 ${isDark ? "text-[#8ab4f8]" : "text-[#1a73e8]"}`} />
                            </div>
                            <p className="mt-2 text-2xl font-semibold">{metrics.recoveryPct}%</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setActiveReminderBucket("orange")}
                            className={`rounded-2xl border p-4 text-left transition hover:shadow-md ${
                                isDark
                                    ? "border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/15"
                                    : "border-orange-300 bg-orange-50 hover:bg-orange-100/80"
                            }`}
                        >
                            <span className="text-xs font-medium text-orange-700 dark:text-orange-300">
                                Due Today / 1 Missed
                            </span>
                            <p className="mt-2 text-2xl font-bold text-orange-700 dark:text-orange-300">
                                {metrics.orangeCount}
                            </p>
                            <span className="text-[10px] text-orange-700/80 underline dark:text-orange-300/80">
                                View customer list
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveReminderBucket("red")}
                            className={`rounded-2xl border p-4 text-left transition hover:shadow-md ${
                                isDark
                                    ? "border-red-500/30 bg-red-500/10 hover:bg-red-500/15"
                                    : "border-red-300 bg-red-50 hover:bg-red-100/80"
                            }`}
                        >
                            <span className="text-xs font-medium text-red-700 dark:text-red-300">
                                Home Visit Required
                            </span>
                            <p className="mt-2 text-2xl font-bold text-red-700 dark:text-red-300">
                                {metrics.redCount}
                            </p>
                            <span className="text-[10px] text-red-700/80 underline dark:text-red-300/80">
                                View customer list
                            </span>
                        </button>
                    </div>

                    {/* Graphical Charts for Admin (All Branches) */}
                    <CashflowCharts
                        transactions={state.transactions}
                        loans={state.loans}
                        isDark={isDark}
                        lang={session.lang}
                    />

                    {/* Branch Progress + 3 Simple Action Tiles */}
                    <div className="grid gap-6 lg:grid-cols-12">
                        <div className={`rounded-2xl border p-5 lg:col-span-7 ${cardCls}`}>
                            <div className="mb-4 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Building2 className={`h-4 w-4 ${isDark ? "text-[#8ab4f8]" : "text-[#1a73e8]"}`} />
                                    <h2 className="text-base font-semibold">{t.branchProgress}</h2>
                                </div>
                                <Link
                                    href="/automation/cashflow/reports"
                                    className={`text-xs font-medium ${
                                        isDark ? "text-[#8ab4f8]" : "text-[#1a73e8]"
                                    }`}
                                >
                                    {t.viewFullReport}
                                </Link>
                            </div>
                            <div className="space-y-4">
                                {metrics.branchProgress.map((b) => (
                                    <div key={b.code} className="space-y-1.5">
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="font-medium">
                                                {b.code} — {b.name}
                                            </span>
                                            <span className={`text-xs ${mutedCls}`}>
                                                {formatInrFromPaise(b.collected)} ({b.pct}%)
                                            </span>
                                        </div>
                                        <div
                                            className={`h-2 w-full overflow-hidden rounded-full ${
                                                isDark ? "bg-[#292a2d]" : "bg-[#e8eaed]"
                                            }`}
                                        >
                                            <div
                                                className={`h-full rounded-full ${
                                                    isDark ? "bg-[#8ab4f8]" : "bg-[#1a73e8]"
                                                }`}
                                                style={{ width: `${Math.max(4, b.pct)}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Secondary Inside Pages */}
                        <div className="space-y-3 lg:col-span-5">
                            <Link
                                href="/automation/cashflow/customers"
                                className={`flex items-center justify-between rounded-2xl border p-4 transition ${cardCls}`}
                            >
                                <div className="flex items-center gap-3">
                                    <Users className={`h-5 w-5 ${isDark ? "text-[#8ab4f8]" : "text-[#1a73e8]"}`} />
                                    <div>
                                        <p className="text-sm font-medium">{t.openCustomers}</p>
                                        <p className={`text-xs ${mutedCls}`}>{t.openCustomersDesc}</p>
                                    </div>
                                </div>
                                <ArrowRight className={`h-4 w-4 ${mutedCls}`} />
                            </Link>

                            <Link
                                href="/automation/cashflow/agents"
                                className={`flex items-center justify-between rounded-2xl border p-4 transition ${cardCls}`}
                            >
                                <div className="flex items-center gap-3">
                                    <UserCog className={`h-5 w-5 ${isDark ? "text-[#81c995]" : "text-[#1e8e3e]"}`} />
                                    <div>
                                        <p className="text-sm font-medium">{t.agentsTitle}</p>
                                        <p className={`text-xs ${mutedCls}`}>{t.agentsSubtitle}</p>
                                    </div>
                                </div>
                                <ArrowRight className={`h-4 w-4 ${mutedCls}`} />
                            </Link>

                            <Link
                                href="/automation/cashflow/reports"
                                className={`flex items-center justify-between rounded-2xl border p-4 transition ${cardCls}`}
                            >
                                <div className="flex items-center gap-3">
                                    <BarChart3 className={`h-5 w-5 ${isDark ? "text-[#fdd663]" : "text-[#e37400]"}`} />
                                    <div>
                                        <p className="text-sm font-medium">{t.openReports}</p>
                                        <p className={`text-xs ${mutedCls}`}>{t.openReportsDesc}</p>
                                    </div>
                                </div>
                                <ArrowRight className={`h-4 w-4 ${mutedCls}`} />
                            </Link>
                        </div>
                    </div>

                    {/* Global Repayment Calendar */}
                    <CashflowCalendar
                        loans={scopedActiveLoans}
                        customers={state.customers}
                        transactions={state.transactions}
                        isDark={isDark}
                    />

                    {/* Clean Compact Recent Activity Feed */}
                    <div className={`overflow-hidden rounded-2xl border ${cardCls}`}>
                        <div
                            className={`border-b px-5 py-3.5 ${
                                isDark ? "border-[#2d2e30]" : "border-[#e8eaed]"
                            }`}
                        >
                            <h2 className="text-base font-semibold">{t.liveFeed}</h2>
                        </div>
                        <div className="divide-y divide-inherit">
                            {state.transactions.slice(0, 6).map((tx) => {
                                const cust = state.customers.find(
                                    (c) => c.customerId === tx.customerId
                                );
                                return (
                                    <div
                                        key={tx.id}
                                        className="flex items-center justify-between gap-3 px-5 py-3"
                                    >
                                        <Link
                                            href={`/automation/cashflow/profile?id=${encodeURIComponent(tx.customerId)}`}
                                            className="hover:underline"
                                        >
                                            <p className="text-sm font-medium">
                                                {cust?.fullName || tx.customerId}
                                            </p>
                                            <p className={`text-xs ${mutedCls}`}>
                                                {tx.cellCode} • {tx.agentName}
                                            </p>
                                        </Link>
                                        <div className="text-right">
                                            <p
                                                className={`text-sm font-semibold ${
                                                    tx.txType === "COLLECTION"
                                                        ? isDark
                                                            ? "text-[#81c995]"
                                                            : "text-[#1e8e3e]"
                                                        : ""
                                                }`}
                                            >
                                                {tx.txType === "COLLECTION" ? "+" : "-"}
                                                {formatInrFromPaise(tx.amountPaise)}
                                            </p>
                                            <p className={`text-[11px] ${mutedCls}`}>{tx.txType}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Agent Repayment Calendar */}
                    <CashflowCalendar
                        loans={scopedActiveLoans}
                        customers={state.customers}
                        transactions={state.transactions}
                        isDark={isDark}
                        onSelectLoanToCollect={(selectedId, amt) => {
                            setLoanId(selectedId);
                            setAmountInr(amt);
                        }}
                    />

                    {/* Floating Bottom-Right Blue "+ Add Customer" Button for Agent */}
                    <Link
                        href="/automation/cashflow/customers/new"
                        className="fixed bottom-24 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-4 py-3 text-xs font-semibold text-white shadow-lg transition hover:bg-[#1765cc] md:bottom-8 md:right-8"
                    >
                        <Plus className="h-4 w-4" />
                        {t.addCustomer}
                    </Link>
                </div>
            )}
            {/* Clickable Orange / Red Reminder Customer List Modal */}
            <AnimatePresence>
                {activeReminderBucket && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
                        onClick={() => setActiveReminderBucket(null)}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.96, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96, y: 12 }}
                            onClick={(e) => e.stopPropagation()}
                            className={`max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-5 shadow-2xl sm:p-6 ${
                                isDark
                                    ? "border-white/15 bg-[#18191c] text-[#e8eaed]"
                                    : "border-black/10 bg-white text-[#202124]"
                            }`}
                        >
                            <div className="mb-4 flex items-center justify-between gap-3">
                                <div>
                                    <h3
                                        className={`text-base font-semibold ${
                                            activeReminderBucket === "red"
                                                ? "text-red-600 dark:text-red-400"
                                                : "text-orange-600 dark:text-orange-400"
                                        }`}
                                    >
                                        {activeReminderBucket === "red"
                                            ? "Home Visit Required (2+ Missed Dates)"
                                            : "Due Today / 1 Missed Date"}
                                    </h3>
                                    <p className={`text-xs ${mutedCls}`}>
                                        {reminderBucketItems.length} customer
                                        {reminderBucketItems.length === 1 ? "" : "s"} to collect from
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setActiveReminderBucket(null)}
                                    className="rounded-full p-1.5 hover:bg-black/5 dark:hover:bg-white/10"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            {reminderBucketItems.length === 0 ? (
                                <p className={`py-8 text-center text-sm ${mutedCls}`}>
                                    No customers in this category right now.
                                </p>
                            ) : (
                                <div className="space-y-2.5">
                                    {reminderBucketItems.map(({ loan, customer, reminder, bal, agent }) => {
                                        const dueNow =
                                            bal.nextInstallmentDuePaise > 0
                                                ? bal.nextInstallmentDuePaise
                                                : loan.installmentPaise;
                                        const periodDays = getRepaymentPeriodDays(
                                            loan.frequency,
                                            loan.repaymentEveryDays
                                        );
                                        return (
                                            <div
                                                key={loan.id}
                                                className={`rounded-2xl border p-4 ${
                                                    isDark ? "border-white/10" : "border-black/10"
                                                } ${reminderRowClasses(reminder.color, isDark)}`}
                                            >
                                                <div className="flex flex-wrap items-start justify-between gap-2">
                                                    <div>
                                                        <p
                                                            className={`text-sm font-semibold ${reminderNameClasses(
                                                                reminder.color,
                                                                isDark
                                                            )}`}
                                                        >
                                                            {customer?.fullName || loan.customerId}{" "}
                                                            <span className="font-mono text-xs font-normal opacity-75">
                                                                ({loan.customerId})
                                                            </span>
                                                        </p>
                                                        <p className={`mt-0.5 text-xs ${mutedCls}`}>
                                                            {customer?.address || "—"} • Agent:{" "}
                                                            {agent?.name || "—"}
                                                        </p>
                                                        <p className={`mt-0.5 text-xs ${mutedCls}`}>
                                                            Every {periodDays} day
                                                            {periodDays > 1 ? "s" : ""} • Next Due:{" "}
                                                            {reminder.nextDueDateIso}
                                                        </p>
                                                    </div>
                                                    <ReminderBadge reminder={reminder} isDark={isDark} />
                                                </div>

                                                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-2.5 text-xs dark:border-white/10">
                                                    <div className="flex flex-wrap gap-4">
                                                        <span>
                                                            EMI Due:{" "}
                                                            <strong>{formatInrFromPaise(dueNow)}</strong>
                                                        </span>
                                                        <span>
                                                            To Collect:{" "}
                                                            <strong>
                                                                {formatInrFromPaise(
                                                                    bal.remainingDebtPaise
                                                                )}
                                                            </strong>
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        {session.role === "AGENT" && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setLoanId(loan.id);
                                                                    setAmountInr((dueNow / 100).toFixed(2));
                                                                    setActiveReminderBucket(null);
                                                                }}
                                                                className="rounded-full bg-[#1e8e3e] px-3 py-1 text-[11px] font-medium text-white hover:bg-[#188038]"
                                                            >
                                                                Collect Now
                                                            </button>
                                                        )}
                                                        <Link
                                                            href={`/automation/cashflow/profile?id=${encodeURIComponent(
                                                                loan.customerId
                                                            )}`}
                                                            className={`rounded-full border px-3 py-1 text-[11px] font-medium ${
                                                                isDark
                                                                    ? "border-[#3c4043] text-[#8ab4f8]"
                                                                    : "border-[#dadce0] text-[#1a73e8]"
                                                            }`}
                                                        >
                                                            View Profile
                                                        </Link>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Auto-Opened New Customer Profile Modal on Home Page */}
            <AnimatePresence>
                {openedCustomer && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.96, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96, y: 12 }}
                            className={`max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border p-5 shadow-2xl sm:p-6 ${
                                isDark
                                    ? "border-white/15 bg-[#18191c] text-[#e8eaed]"
                                    : "border-black/10 bg-white text-[#202124]"
                            }`}
                        >
                            <div className="mb-4 flex items-start justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    {openedCustomer.facePhotoDataUrl && (
                                        <img
                                            src={openedCustomer.facePhotoDataUrl}
                                            alt={openedCustomer.fullName}
                                            className="h-12 w-12 rounded-2xl object-cover border border-black/10"
                                        />
                                    )}
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h2 className="text-lg font-semibold">
                                                {openedCustomer.fullName}
                                            </h2>
                                            <span className="rounded-full bg-[#e6f4ea] px-2 py-0.5 text-[10px] font-semibold text-[#137333]">
                                                {openedCustomer.customerId}
                                            </span>
                                        </div>
                                        <p className={`text-xs ${mutedCls}`}>
                                            {openedCustomer.aadhaarMasked} • {openedCustomer.email}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => router.replace("/automation/cashflow/daily")}
                                    className={`rounded-full p-1.5 ${mutedCls}`}
                                    aria-label="Close customer profile"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>

                            <div className="space-y-3 text-xs">
                                <div
                                    className={`rounded-2xl border p-3.5 ${
                                        isDark ? "border-white/10 bg-white/[0.03]" : "border-black/10 bg-[#f8f9fa]"
                                    }`}
                                >
                                    <p className={mutedCls}>{t.address}</p>
                                    <p className="mt-0.5 font-medium">{openedCustomer.address}</p>
                                </div>

                                {openedPrimaryLoan && openedBalance && (
                                    <div className="grid grid-cols-2 gap-2.5">
                                        <div
                                            className={`rounded-2xl border p-3 ${
                                                isDark ? "border-white/10" : "border-black/10"
                                            }`}
                                        >
                                            <p className={mutedCls}>{t.tookAmount}</p>
                                            <p className="mt-0.5 text-base font-semibold">
                                                {formatInrFromPaise(openedPrimaryLoan.principalPaise)}
                                            </p>
                                        </div>
                                        <div
                                            className={`rounded-2xl border p-3 ${
                                                isDark ? "border-white/10" : "border-black/10"
                                            }`}
                                        >
                                            <p className={mutedCls}>{t.currentDebt}</p>
                                            <p className="mt-0.5 text-base font-semibold">
                                                {formatInrFromPaise(openedBalance.remainingDebtPaise)}
                                            </p>
                                        </div>
                                        <div
                                            className={`rounded-2xl border p-3 ${
                                                isDark ? "border-white/10" : "border-black/10"
                                            }`}
                                        >
                                            <p className={mutedCls}>{t.nextDueAmount}</p>
                                            <p className="mt-0.5 text-sm font-semibold">
                                                {formatInrFromPaise(openedBalance.nextInstallmentDuePaise)}{" "}
                                                ({openedPrimaryLoan.frequency})
                                            </p>
                                        </div>
                                        <div
                                            className={`rounded-2xl border p-3 ${
                                                isDark ? "border-white/10" : "border-black/10"
                                            }`}
                                        >
                                            <p className={mutedCls}>{t.paidAmount}</p>
                                            <p className="mt-0.5 text-sm font-semibold">
                                                {formatInrFromPaise(openedPrimaryLoan.collectedPaise)}
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {openedCustomer.idPhotoDataUrl && (
                                    <div>
                                        <p className={`mb-1 ${mutedCls}`}>{t.aadhaarIdPhoto}</p>
                                        <img
                                            src={openedCustomer.idPhotoDataUrl}
                                            alt={t.aadhaarIdPhoto}
                                            className="h-28 w-full rounded-xl object-cover border border-black/10"
                                        />
                                    </div>
                                )}

                                <div className="flex gap-2 pt-2">
                                    <Link
                                        href={`/automation/cashflow/profile?id=${encodeURIComponent(openedCustomer.customerId)}`}
                                        className="flex-1 rounded-xl bg-[#1a73e8] px-4 py-2.5 text-center text-xs font-medium text-white"
                                    >
                                        {t.viewProfile}
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => router.replace("/automation/cashflow/daily")}
                                        className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
                                            isDark ? "border-white/15" : "border-black/15"
                                        }`}
                                    >
                                        OK
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </CashflowShell>
    );
}

export default function CashflowDailyPage() {
    return (
        <Suspense fallback={null}>
            <CashflowDailyContent />
        </Suspense>
    );
}
