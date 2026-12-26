"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
    ChevronRight,
    FileSpreadsheet,
    Plus,
    Search,
    ShieldAlert,
    UserCheck,
    X,
} from "lucide-react";
import { CashflowShell } from "@/components/cashflow/CashflowShell";
import { ReminderBadge } from "@/components/cashflow/ReminderBadge";
import { reminderNameClasses, reminderRowClasses } from "@/lib/cashflow/reminderStyles";
import { COPY } from "@/lib/cashflow/i18n";
import {
    computeLoanBalanceStatus,
    computeLoanReminderStatus,
    formatInrFromPaise,
} from "@/lib/cashflow/math";
import { exportCustomersLoanExcel, hashAadhaarDigits } from "@/lib/cashflow/store";
import { useCashflowApp } from "@/lib/cashflow/useCashflowApp";

export default function CashflowCustomersPage() {
    const { state, session, updateSession, ready } = useCashflowApp();
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "ARCHIVED">("ALL");

    const t = COPY[session.lang];
    const isDark = session.theme === "dark";

    const visibleCustomers = useMemo(() => {
        if (!state) return [];
        return state.customers.filter((c) => {
            if (session.role === "AGENT") return c.allocatedAgentId === session.agentId;
            if (session.role === "SUB_ADMIN") return c.cellCode === session.cellCode;
            return true;
        });
    }, [state, session.role, session.agentId, session.cellCode]);

    const filteredCustomers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const qDigits = q.replace(/\D/g, "");
        const qHash = qDigits.length === 12 ? hashAadhaarDigits(qDigits) : null;

        return visibleCustomers.filter((c) => {
            if (statusFilter === "ACTIVE" && (c.clientStatus === "PAUSED" || c.clientStatus === "SETTLED" || c.clientStatus === "SUPERSEDED")) {
                return false;
            }
            if (statusFilter === "ARCHIVED" && c.clientStatus !== "PAUSED" && c.clientStatus !== "SETTLED") {
                return false;
            }
            if (!q) return true;
            if (c.fullName.toLowerCase().includes(q)) return true;
            if (c.customerId.toLowerCase().includes(q)) return true;
            if (c.aadhaarMasked.toLowerCase().includes(q)) return true;
            if (qDigits && c.aadhaarDigits && c.aadhaarDigits.includes(qDigits)) return true;
            if (qHash && c.aadhaarDigitsHash === qHash) return true;
            if (c.witness?.fullName.toLowerCase().includes(q)) return true;
            if (qDigits && c.witness?.mobile.replace(/\D/g, "").includes(qDigits)) return true;
            return false;
        });
    }, [visibleCustomers, searchQuery, statusFilter]);

    if (!ready || !state) {
        return (
            <CashflowShell session={session} onUpdateSession={updateSession} activeTab="customers">
                <div className="min-h-[60vh]" />
            </CashflowShell>
        );
    }

    const cardCls = isDark
        ? "border-white/10 bg-[#18191c]/85 backdrop-blur-xl"
        : "border-black/[0.08] bg-white/90 backdrop-blur-xl";
    const inputCls = isDark
        ? "border-white/10 bg-white/[0.05] text-[#e8eaed] placeholder:text-[#9aa0a6]"
        : "border-black/10 bg-white text-[#202124] placeholder:text-[#5f6368]";
    const mutedCls = isDark ? "text-[#9aa0a6]" : "text-[#5f6368]";

    return (
        <CashflowShell session={session} onUpdateSession={updateSession} activeTab="customers">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-semibold sm:text-2xl">{t.customersTitle}</h1>
                    <p className={`mt-0.5 text-sm ${mutedCls}`}>{t.customersSubtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => exportCustomersLoanExcel(state, filteredCustomers)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium shadow-sm transition ${
                            isDark
                                ? "border-[#81c995]/40 bg-[#81c995]/15 text-[#81c995] hover:bg-[#81c995]/25"
                                : "border-[#1e8e3e]/30 bg-[#e6f4ea] text-[#137333] hover:bg-[#ceead6]"
                        }`}
                    >
                        <FileSpreadsheet className="h-4 w-4" />
                        {t.exportExcelBtn}
                    </button>

                    {session.role !== "AGENT" && (
                        <Link
                            href="/automation/cashflow/customers/new"
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#1a73e8] px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-[#1765cc]"
                        >
                            <Plus className="h-4 w-4" />
                            {t.addCustomer}
                        </Link>
                    )}
                </div>
            </div>

            {/* Instant Search by Customer Name, Aadhaar Number, or Customer ID (includes Paused / Settled past accounts) */}
            <div className="mb-4 space-y-2.5">
                <div className="relative">
                    <Search
                        className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${mutedCls}`}
                    />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t.searchCustomersPlaceholder}
                        className={`w-full rounded-2xl border py-3 pl-10 pr-10 text-sm outline-none transition focus:border-[#1a73e8] ${inputCls}`}
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            aria-label="Clear search"
                            className={`absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 transition hover:bg-black/10 ${mutedCls}`}
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    {(
                        [
                            { id: "ALL", label: t.filterAll },
                            { id: "ACTIVE", label: t.filterActive },
                            { id: "ARCHIVED", label: t.filterArchived },
                        ] as const
                    ).map((pill) => (
                        <button
                            key={pill.id}
                            type="button"
                            onClick={() => setStatusFilter(pill.id)}
                            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                                statusFilter === pill.id
                                    ? "bg-[#1a73e8] text-white"
                                    : isDark
                                      ? "border border-white/10 bg-white/[0.04] text-[#9aa0a6] hover:text-white"
                                      : "border border-black/10 bg-white text-[#5f6368] hover:text-[#202124]"
                            }`}
                        >
                            {pill.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className={`overflow-hidden rounded-2xl border ${cardCls}`}>
                <div
                    className={`flex items-center justify-between border-b px-5 py-3.5 ${
                        isDark ? "border-white/10" : "border-black/[0.08]"
                    }`}
                >
                    <h2 className="text-base font-semibold">
                        {t.customerList} ({filteredCustomers.length}
                        {searchQuery.trim() ? ` / ${visibleCustomers.length}` : ""})
                    </h2>
                </div>

                <div className="divide-y divide-inherit">
                    {filteredCustomers.length === 0 && (
                        <p className={`p-8 text-center text-sm ${mutedCls}`}>
                            {searchQuery.trim()
                                ? `No customer found matching "${searchQuery.trim()}".`
                                : t.noLogsYet}
                        </p>
                    )}
                    {filteredCustomers.map((c) => {
                        const voided = c.clientStatus === "SUPERSEDED";
                        const custLoans = state.loans.filter((l) => l.customerId === c.customerId);
                        const activeLoan =
                            custLoans.find((l) => l.status !== "CLOSED") || custLoans[0];
                        const totalTaken = custLoans.reduce((s, l) => s + l.principalPaise, 0);
                        const totalPaid = custLoans.reduce((s, l) => s + l.collectedPaise, 0);
                        const bal = activeLoan
                            ? computeLoanBalanceStatus(activeLoan, state.transactions)
                            : null;
                        const reminder = activeLoan
                            ? computeLoanReminderStatus(activeLoan, state.transactions)
                            : null;
                        const assignedAgent = state.agents.find((a) => a.id === c.allocatedAgentId);

                        return (
                            <div
                                key={c.customerId}
                                className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition ${
                                    voided
                                        ? "opacity-50"
                                        : reminder
                                          ? reminderRowClasses(reminder.color, isDark)
                                          : isDark
                                            ? "hover:bg-white/[0.03]"
                                            : "hover:bg-black/[0.02]"
                                }`}
                            >
                                <Link
                                    href={`/automation/cashflow/profile?id=${encodeURIComponent(c.customerId)}`}
                                    className="flex min-w-[220px] flex-1 items-center gap-3.5"
                                >
                                    {c.facePhotoDataUrl ? (
                                        <img
                                            src={c.facePhotoDataUrl}
                                            alt={c.fullName}
                                            className="h-11 w-11 shrink-0 rounded-full object-cover border border-black/10"
                                        />
                                    ) : (
                                        <div
                                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                                                isDark
                                                    ? "bg-[#8ab4f8]/15 text-[#8ab4f8]"
                                                    : "bg-[#e8f0fe] text-[#1a73e8]"
                                            }`}
                                        >
                                            {c.fullName.slice(0, 1).toUpperCase()}
                                        </div>
                                    )}
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p
                                                className={`truncate text-sm font-semibold ${
                                                    reminder
                                                        ? reminderNameClasses(reminder.color, isDark)
                                                        : ""
                                                }`}
                                            >
                                                {c.fullName}{" "}
                                                <span
                                                    className={`ml-1 font-mono text-xs font-normal ${
                                                        isDark ? "text-[#8ab4f8]" : "text-[#1a73e8]"
                                                    }`}
                                                >
                                                    {c.customerId}
                                                </span>
                                            </p>
                                            {reminder && !voided && c.clientStatus !== "PAUSED" && (
                                                <ReminderBadge reminder={reminder} isDark={isDark} />
                                            )}
                                            {(c.clientStatus === "PAUSED" || c.clientStatus === "SETTLED") && (
                                                <span
                                                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                                        isDark
                                                            ? "bg-[#fdd663]/15 text-[#fdd663]"
                                                            : "bg-[#fef7e0] text-[#b06000]"
                                                    }`}
                                                >
                                                    {c.clientStatus === "PAUSED"
                                                        ? t.pausedStoppedBadge
                                                        : "Settled • Can Rejoin"}
                                                </span>
                                            )}
                                            {c.witness && (
                                                <span
                                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                                        isDark
                                                            ? "bg-white/10 text-[#e8eaed]"
                                                            : "bg-black/[0.06] text-[#3c4043]"
                                                    }`}
                                                >
                                                    <UserCheck className="h-3 w-3" />
                                                    Witness: {c.witness.fullName}
                                                </span>
                                            )}
                                        </div>
                                        <p className={`truncate text-xs ${mutedCls}`}>
                                            {c.aadhaarMasked} •{" "}
                                            {c.city ? `${c.city}, ${c.stateName || ""}` : c.address} •{" "}
                                            {assignedAgent?.name || c.cellCode}
                                        </p>
                                    </div>
                                </Link>

                                <div className="flex flex-wrap items-center gap-4 text-xs">
                                    <div>
                                        <p className={mutedCls}>{t.tookAmount}</p>
                                        <p className="font-semibold">
                                            {formatInrFromPaise(totalTaken)}
                                        </p>
                                    </div>
                                    <div>
                                        <p className={mutedCls}>{t.paidAmount}</p>
                                        <p
                                            className={`font-semibold ${
                                                isDark ? "text-[#81c995]" : "text-[#1e8e3e]"
                                            }`}
                                        >
                                            {formatInrFromPaise(totalPaid)}
                                        </p>
                                    </div>
                                    {bal && (
                                        <div>
                                            <p className={mutedCls}>{t.currentDebt}</p>
                                            <p className="font-semibold">
                                                {formatInrFromPaise(bal.remainingDebtPaise)}
                                            </p>
                                        </div>
                                    )}

                                    <div className="flex items-center gap-2">
                                        {!voided && (
                                            <Link
                                                href={`/automation/cashflow/customers/new?void=${encodeURIComponent(c.customerId)}`}
                                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium ${
                                                    isDark
                                                        ? "border-[#fdd663]/40 text-[#fdd663]"
                                                        : "border-[#f9ab00] text-[#b06000]"
                                                }`}
                                            >
                                                <ShieldAlert className="h-3 w-3" />
                                                {t.voidReissue}
                                            </Link>
                                        )}
                                        <Link
                                            href={`/automation/cashflow/profile?id=${encodeURIComponent(c.customerId)}`}
                                            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border ${
                                                isDark ? "border-white/10" : "border-black/10"
                                            }`}
                                        >
                                            <ChevronRight className="h-4 w-4" />
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {session.role === "AGENT" && (
                <Link
                    href="/automation/cashflow/customers/new"
                    className="fixed bottom-24 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-4 py-3 text-xs font-semibold text-white shadow-lg transition hover:bg-[#1765cc] md:bottom-8 md:right-8"
                >
                    <Plus className="h-4 w-4" />
                    {t.addCustomer}
                </Link>
            )}
        </CashflowShell>
    );
}
