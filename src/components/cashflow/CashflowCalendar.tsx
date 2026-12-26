"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { ReminderBadge } from "@/components/cashflow/ReminderBadge";
import {
    computeLoanBalanceStatus,
    computeLoanReminderStatus,
    formatInrFromPaise,
    getRepaymentPeriodDays,
    toLocalDateIso,
} from "@/lib/cashflow/math";
import { reminderNameClasses, reminderRowClasses } from "@/lib/cashflow/reminderStyles";
import { CashTransaction, CashflowCustomer, CashflowLoan } from "@/lib/cashflow/store";

interface CashflowCalendarProps {
    loans: CashflowLoan[];
    customers: CashflowCustomer[];
    transactions: CashTransaction[];
    isDark: boolean;
    onSelectLoanToCollect?: (loanId: string, amountInr: string) => void;
}

interface CalendarDayEntry {
    loan: CashflowLoan;
    customer: CashflowCustomer | undefined;
    color: "green" | "orange" | "red";
    reminder: ReturnType<typeof computeLoanReminderStatus>;
    duePaise: number;
    periodDays: number;
    isNextDue: boolean;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CashflowCalendar({
    loans,
    customers,
    transactions,
    isDark,
    onSelectLoanToCollect,
}: CashflowCalendarProps) {
    const today = useMemo(() => new Date(), []);
    const todayIso = useMemo(() => toLocalDateIso(today), [today]);

    const [viewYear, setViewYear] = useState(today.getFullYear());
    const [viewMonth, setViewMonth] = useState(today.getMonth());
    const [selectedDateIso, setSelectedDateIso] = useState(todayIso);

    const monthStart = useMemo(() => new Date(viewYear, viewMonth, 1), [viewYear, viewMonth]);
    const daysInMonth = useMemo(
        () => new Date(viewYear, viewMonth + 1, 0).getDate(),
        [viewYear, viewMonth]
    );
    const startWeekday = monthStart.getDay();

    const dayEntriesMap = useMemo(() => {
        const map = new Map<string, CalendarDayEntry[]>();
        const monthFirstMs = new Date(viewYear, viewMonth, 1).getTime();
        const monthLastMs = new Date(viewYear, viewMonth, daysInMonth).getTime();

        for (const loan of loans) {
            if (loan.status === "CLOSED") continue;
            const customer = customers.find((c) => c.customerId === loan.customerId);
            const reminder = computeLoanReminderStatus(loan, transactions, today);
            const bal = computeLoanBalanceStatus(loan, transactions);
            const duePaise =
                bal.nextInstallmentDuePaise > 0 ? bal.nextInstallmentDuePaise : loan.installmentPaise;
            const periodDays = getRepaymentPeriodDays(loan.frequency, loan.repaymentEveryDays);

            const created = new Date(loan.createdAt);
            const createdStartMs = new Date(
                created.getFullYear(),
                created.getMonth(),
                created.getDate()
            ).getTime();

            const addedDates = new Set<string>();
            const pushEntry = (dateIso: string, color: "green" | "orange" | "red", isNextDue: boolean) => {
                if (addedDates.has(dateIso)) return;
                addedDates.add(dateIso);
                const list = map.get(dateIso) || [];
                list.push({
                    loan,
                    customer,
                    color,
                    reminder,
                    duePaise,
                    periodDays,
                    isNextDue,
                });
                map.set(dateIso, list);
            };

            // Always show the customer's next due / overdue reminder on today (if overdue/due today) or on nextDueDateIso
            if (reminder.color === "red" || reminder.color === "orange") {
                pushEntry(todayIso, reminder.color, true);
            }
            pushEntry(
                reminder.nextDueDateIso,
                reminder.color === "red" ? "red" : "orange",
                true
            );

            // Plot scheduled payment dates falling within the visible month
            const stepMs = periodDays * 86400000;
            const firstK =
                createdStartMs >= monthFirstMs
                    ? 0
                    : Math.max(0, Math.ceil((monthFirstMs - createdStartMs) / stepMs));
            const maxK = Math.min(
                loan.totalInstallments - 1,
                Math.floor((monthLastMs - createdStartMs) / stepMs)
            );

            for (let k = firstK; k <= maxK && k - firstK <= 40; k++) {
                const dt = new Date(createdStartMs + k * stepMs);
                const iso = toLocalDateIso(dt);
                const isPast = iso < todayIso;
                const isCovered = k < bal.installmentsCovered;
                const entryColor: "green" | "orange" | "red" = isCovered
                    ? "green"
                    : isPast
                      ? reminder.color === "red"
                          ? "red"
                          : "orange"
                      : "orange";
                pushEntry(iso, entryColor, iso === reminder.nextDueDateIso);
            }
        }

        // Sort entries on each day: Red first, then Orange, then Green
        const rank = (c: "red" | "orange" | "green") => (c === "red" ? 0 : c === "orange" ? 1 : 2);
        for (const [k, list] of map.entries()) {
            map.set(
                k,
                list.sort((a, b) => rank(a.color) - rank(b.color))
            );
        }
        return map;
    }, [loans, customers, transactions, today, todayIso, viewYear, viewMonth, daysInMonth]);

    const selectedEntries = dayEntriesMap.get(selectedDateIso) || [];

    const prevMonth = () => {
        if (viewMonth === 0) {
            setViewYear((y) => y - 1);
            setViewMonth(11);
        } else {
            setViewMonth((m) => m - 1);
        }
    };

    const nextMonth = () => {
        if (viewMonth === 11) {
            setViewYear((y) => y + 1);
            setViewMonth(0);
        } else {
            setViewMonth((m) => m + 1);
        }
    };

    const monthLabel = monthStart.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
    });

    const cardCls = isDark ? "border-[#2d2e30] bg-[#1e1e1e]" : "border-[#dadce0] bg-white";
    const mutedCls = isDark ? "text-[#9aa0a6]" : "text-[#5f6368]";

    return (
        <div className={`overflow-hidden rounded-2xl border ${cardCls}`}>
            <div
                className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5 ${
                    isDark ? "border-[#2d2e30]" : "border-[#e8eaed]"
                }`}
            >
                <div className="flex items-center gap-2">
                    <CalendarIcon className={`h-4 w-4 ${isDark ? "text-[#8ab4f8]" : "text-[#1a73e8]"}`} />
                    <h2 className="text-base font-semibold">Repayment &amp; Due Date Calendar</h2>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={prevMonth}
                        className={`rounded-lg border p-1.5 ${
                            isDark ? "border-[#3c4043] hover:bg-[#292a2d]" : "border-[#dadce0] hover:bg-[#f8f9fa]"
                        }`}
                        aria-label="Previous month"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="min-w-[130px] text-center text-xs font-semibold">
                        {monthLabel}
                    </span>
                    <button
                        type="button"
                        onClick={nextMonth}
                        className={`rounded-lg border p-1.5 ${
                            isDark ? "border-[#3c4043] hover:bg-[#292a2d]" : "border-[#dadce0] hover:bg-[#f8f9fa]"
                        }`}
                        aria-label="Next month"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setViewYear(today.getFullYear());
                            setViewMonth(today.getMonth());
                            setSelectedDateIso(todayIso);
                        }}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                            isDark
                                ? "border-[#3c4043] text-[#8ab4f8]"
                                : "border-[#dadce0] text-[#1a73e8]"
                        }`}
                    >
                        Today
                    </button>
                </div>
            </div>

            <div className="grid gap-0 lg:grid-cols-12">
                {/* Month Grid */}
                <div className="p-4 lg:col-span-7">
                    <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-medium">
                        {WEEKDAYS.map((w) => (
                            <div key={w} className={mutedCls}>
                                {w}
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1.5">
                        {Array.from({ length: startWeekday }).map((_, i) => (
                            <div key={`empty-${i}`} className="h-14 rounded-lg" />
                        ))}

                        {Array.from({ length: daysInMonth }).map((_, idx) => {
                            const dayNum = idx + 1;
                            const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(
                                dayNum
                            ).padStart(2, "0")}`;
                            const entries = dayEntriesMap.get(iso) || [];
                            const hasRed = entries.some((e) => e.color === "red");
                            const hasOrange = entries.some((e) => e.color === "orange");
                            const hasGreen = entries.some((e) => e.color === "green");
                            const isSelected = selectedDateIso === iso;
                            const isToday = iso === todayIso;

                            return (
                                <button
                                    key={iso}
                                    type="button"
                                    onClick={() => setSelectedDateIso(iso)}
                                    className={`flex h-14 flex-col items-start justify-between rounded-xl border p-1.5 text-left transition ${
                                        isSelected
                                            ? isDark
                                                ? "border-[#8ab4f8] bg-[#8ab4f8]/15"
                                                : "border-[#1a73e8] bg-[#e8f0fe]/70"
                                            : hasRed
                                              ? isDark
                                                  ? "border-red-500/40 bg-red-500/10"
                                                  : "border-red-300 bg-red-50"
                                              : hasOrange
                                                ? isDark
                                                    ? "border-orange-500/40 bg-orange-500/10"
                                                    : "border-orange-300 bg-orange-50"
                                                : isDark
                                                  ? "border-[#2d2e30] hover:bg-[#292a2d]"
                                                  : "border-[#e8eaed] hover:bg-[#f8f9fa]"
                                    }`}
                                >
                                    <span
                                        className={`text-[11px] font-semibold ${
                                            isToday
                                                ? "rounded-full bg-[#1a73e8] px-1.5 text-white"
                                                : ""
                                        }`}
                                    >
                                        {dayNum}
                                    </span>

                                    {entries.length > 0 && (
                                        <div className="flex w-full items-center justify-between gap-1">
                                            <div className="flex items-center gap-0.5">
                                                {hasRed && (
                                                    <span className="h-2 w-2 rounded-full bg-red-500" />
                                                )}
                                                {hasOrange && (
                                                    <span className="h-2 w-2 rounded-full bg-orange-500" />
                                                )}
                                                {!hasRed && !hasOrange && hasGreen && (
                                                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                                )}
                                            </div>
                                            <span className={`text-[10px] font-medium ${mutedCls}`}>
                                                {entries.length}
                                            </span>
                                        </div>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Selected Date Customer List */}
                <div
                    className={`border-t p-4 lg:col-span-5 lg:border-l lg:border-t-0 ${
                        isDark ? "border-[#2d2e30]" : "border-[#e8eaed]"
                    }`}
                >
                    <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-xs font-semibold uppercase tracking-wide">
                            Due on {selectedDateIso} ({selectedEntries.length})
                        </h3>
                        <span className={`text-[10px] ${mutedCls}`}>
                            Orange: Due / 1 Missed • Red: Home Visit
                        </span>
                    </div>

                    {selectedEntries.length === 0 ? (
                        <p className={`py-8 text-center text-xs ${mutedCls}`}>
                            No repayments scheduled on {selectedDateIso}.
                        </p>
                    ) : (
                        <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
                            {selectedEntries.map((item) => (
                                <div
                                    key={`${selectedDateIso}-${item.loan.id}`}
                                    className={`rounded-xl border p-3 ${
                                        isDark ? "border-[#2d2e30]" : "border-[#e8eaed]"
                                    } ${reminderRowClasses(item.color, isDark)}`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <p
                                                className={`truncate text-sm font-semibold ${reminderNameClasses(
                                                    item.color,
                                                    isDark
                                                )}`}
                                            >
                                                {item.customer?.fullName || item.loan.customerId}
                                            </p>
                                            <p className={`text-[11px] ${mutedCls}`}>
                                                Every {item.periodDays} day
                                                {item.periodDays > 1 ? "s" : ""} • Next Due:{" "}
                                                {item.reminder.nextDueDateIso}
                                            </p>
                                        </div>
                                        <ReminderBadge reminder={item.reminder} isDark={isDark} />
                                    </div>

                                    <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                                        <span>
                                            EMI Due:{" "}
                                            <strong>{formatInrFromPaise(item.duePaise)}</strong>
                                        </span>
                                        <div className="flex items-center gap-2">
                                            {onSelectLoanToCollect && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onSelectLoanToCollect(
                                                            item.loan.id,
                                                            (item.duePaise / 100).toFixed(2)
                                                        )
                                                    }
                                                    className="rounded-full bg-[#1e8e3e] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#188038]"
                                                >
                                                    Collect
                                                </button>
                                            )}
                                            <Link
                                                href={`/automation/cashflow/profile?id=${encodeURIComponent(
                                                    item.loan.customerId
                                                )}`}
                                                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                                                    isDark
                                                        ? "border-[#3c4043] text-[#8ab4f8]"
                                                        : "border-[#dadce0] text-[#1a73e8]"
                                                }`}
                                            >
                                                Profile
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
