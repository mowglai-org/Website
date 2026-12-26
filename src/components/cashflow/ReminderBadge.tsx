"use client";

import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { LoanReminderStatus } from "@/lib/cashflow/math";

export function ReminderBadge({
    reminder,
    isDark,
}: {
    reminder: LoanReminderStatus;
    isDark: boolean;
}) {
    if (reminder.color === "red") {
        return (
            <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    isDark
                        ? "border-red-500/40 bg-red-500/20 text-red-300"
                        : "border-red-300 bg-red-100 text-red-700"
                }`}
            >
                <AlertTriangle className="h-3 w-3 shrink-0" />
                {reminder.label}
            </span>
        );
    }

    if (reminder.color === "orange") {
        return (
            <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    isDark
                        ? "border-orange-500/40 bg-orange-500/20 text-orange-300"
                        : "border-orange-300 bg-orange-100 text-orange-700"
                }`}
            >
                <Clock className="h-3 w-3 shrink-0" />
                {reminder.label}
            </span>
        );
    }

    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                isDark
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-emerald-300 bg-emerald-50 text-emerald-700"
            }`}
        >
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            {reminder.label}
        </span>
    );
}
