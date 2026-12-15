export type RepaymentFrequency = "DAILY" | "WEEKLY" | "MONTHLY";
export type InterestModel = "FIXED_RETURN" | "FLAT" | "REDUCING";

export interface LoanCalculationInput {
    principalInr: number;
    annualRatePct: number;
    tenureCount: number;
    durationDays?: number;
    fixedTotalReturnInr?: number;
    frequency: RepaymentFrequency;
    model: InterestModel;
}

export interface LoanCalculationResult {
    principalPaise: number;
    totalInterestPaise: number;
    totalPayablePaise: number;
    installmentPaise: number;
    finalInstallmentPaise: number;
    totalInstallments: number;
    effectiveDays: number;
    impliedAnnualRatePct: number;
    flatReturnPct: number;
}

const PERIODS_PER_YEAR: Record<RepaymentFrequency, number> = {
    DAILY: 365,
    WEEKLY: 52,
    MONTHLY: 12,
};

const DAYS_PER_PERIOD: Record<RepaymentFrequency, number> = {
    DAILY: 1,
    WEEKLY: 7,
    MONTHLY: 30,
};

export function computeInstallmentCountFromDays(
    durationDays: number,
    frequency: RepaymentFrequency
): number {
    const days = Math.max(1, Math.round(durationDays));
    if (frequency === "DAILY") return days;
    if (frequency === "WEEKLY") return Math.max(1, Math.ceil(days / 7));
    return Math.max(1, Math.ceil(days / 30));
}

export function calculateLoanSchedule(input: LoanCalculationInput): LoanCalculationResult {
    const principalPaise = Math.max(0, Math.round(input.principalInr * 100));
    const hasDays = typeof input.durationDays === "number" && input.durationDays > 0;
    const effectiveDays = hasDays
        ? Math.max(1, Math.round(input.durationDays!))
        : Math.max(1, Math.floor(input.tenureCount)) * DAYS_PER_PERIOD[input.frequency];
    const n = hasDays
        ? computeInstallmentCountFromDays(effectiveDays, input.frequency)
        : Math.max(1, Math.floor(input.tenureCount));
    const rate = Math.max(0, input.annualRatePct);
    const periodsPerYear = PERIODS_PER_YEAR[input.frequency];

    if (principalPaise === 0) {
        return {
            principalPaise: 0,
            totalInterestPaise: 0,
            totalPayablePaise: 0,
            installmentPaise: 0,
            finalInstallmentPaise: 0,
            totalInstallments: n,
            effectiveDays,
            impliedAnnualRatePct: 0,
            flatReturnPct: 0,
        };
    }

    let totalInterestPaise: number;
    let totalPayablePaise: number;

    if (input.model === "FIXED_RETURN") {
        const fixedReturnPaise = Math.max(
            0,
            Math.round((input.fixedTotalReturnInr ?? input.principalInr) * 100)
        );
        totalPayablePaise = fixedReturnPaise;
        totalInterestPaise = Math.max(0, totalPayablePaise - principalPaise);
    } else if (input.model === "FLAT") {
        // Exact flat interest pro-rated over effectiveDays / 365
        totalInterestPaise = hasDays
            ? Math.round(principalPaise * (rate / 100) * (effectiveDays / 365))
            : Math.round((principalPaise * (rate / 100) * n) / periodsPerYear);
        totalPayablePaise = principalPaise + totalInterestPaise;
    } else {
        // Reducing balance periodic EMI
        const r = rate / 100 / periodsPerYear;
        if (r === 0) {
            totalInterestPaise = 0;
        } else {
            const factor = Math.pow(1 + r, n);
            const exactEmi = (principalPaise * r * factor) / (factor - 1);
            const totalPayable = Math.round(exactEmi * n);
            totalInterestPaise = Math.max(0, totalPayable - principalPaise);
        }
        totalPayablePaise = principalPaise + totalInterestPaise;
    }

    const installmentPaise = Math.floor(totalPayablePaise / n);
    const finalInstallmentPaise = totalPayablePaise - installmentPaise * (n - 1);
    const flatReturnPct = Number(((totalInterestPaise / principalPaise) * 100).toFixed(2));
    const impliedAnnualRatePct =
        effectiveDays > 0
            ? Number((((totalInterestPaise / principalPaise) * (365 / effectiveDays)) * 100).toFixed(2))
            : 0;

    return {
        principalPaise,
        totalInterestPaise,
        totalPayablePaise,
        installmentPaise,
        finalInstallmentPaise,
        totalInstallments: n,
        effectiveDays,
        impliedAnnualRatePct,
        flatReturnPct,
    };
}

export function formatInrFromPaise(paise: number): string {
    return `₹${(paise / 100).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

export interface LoanBalanceInput {
    id: string;
    totalPayablePaise: number;
    installmentPaise: number;
    totalInstallments: number;
    collectedPaise: number;
    frequency: RepaymentFrequency;
    createdAt: string;
}

export interface PaymentLogItem {
    id: string;
    txType: "DISBURSEMENT" | "COLLECTION";
    amountPaise: number;
    recordedAt: string;
    agentName: string;
    note: string;
    variancePaise: number; // >0 = Extra/Advance, <0 = Partial/Short, 0 = Exact
    remainingDebtAfterPaise: number;
    runningAdvanceAfterPaise: number;
    runningDueAfterPaise: number;
}

export interface LoanBalanceStatus {
    remainingDebtPaise: number;
    expectedTillNowPaise: number;
    advancePaise: number; // Extra paid carried forward as advance credit
    carryForwardDuePaise: number; // Unpaid partial shortfall added to next period
    nextInstallmentDuePaise: number; // Regular EMI - Advance + Carry-Forward Due
    installmentsCovered: number;
    elapsedPeriods: number;
    ledger: PaymentLogItem[];
}

export function computeLoanBalanceStatus(
    loan: LoanBalanceInput,
    transactions: Array<{
        id: string;
        loanId: string;
        txType: "DISBURSEMENT" | "COLLECTION";
        amountPaise: number;
        recordedAt: string;
        agentName: string;
        note: string;
    }>
): LoanBalanceStatus {
    const remainingDebtPaise = Math.max(0, loan.totalPayablePaise - loan.collectedPaise);

    // Chronological transactions for this loan
    const loanTxs = transactions
        .filter((tx) => tx.loanId === loan.id)
        .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime());

    const collectionTxs = loanTxs.filter((tx) => tx.txType === "COLLECTION");

    // Calculate scheduled periods elapsed since loan start (at least as many periods as collections made, min 1 if active)
    const createdMs = new Date(loan.createdAt).getTime();
    const nowMs = Date.now();
    const daysElapsed = Math.max(0, (nowMs - createdMs) / (1000 * 60 * 60 * 24));
    const timeBasedPeriods =
        loan.frequency === "DAILY"
            ? Math.floor(daysElapsed) + 1
            : loan.frequency === "WEEKLY"
              ? Math.floor(daysElapsed / 7) + 1
              : Math.floor(daysElapsed / 30) + 1;

    const elapsedPeriods = Math.min(
        loan.totalInstallments,
        Math.max(1, timeBasedPeriods, collectionTxs.length)
    );

    // Running advance / carry-forward due across each payment entry
    let runningPaid = 0;
    let collectionIndex = 0;
    const ledger: PaymentLogItem[] = loanTxs.map((tx) => {
        if (tx.txType === "DISBURSEMENT") {
            return {
                ...tx,
                variancePaise: 0,
                remainingDebtAfterPaise: loan.totalPayablePaise,
                runningAdvanceAfterPaise: 0,
                runningDueAfterPaise: 0,
            };
        }

        collectionIndex += 1;
        runningPaid += tx.amountPaise;
        const expectedAtThisStep = Math.min(
            loan.totalPayablePaise,
            collectionIndex * loan.installmentPaise
        );
        const variancePaise = tx.amountPaise - loan.installmentPaise;
        const cumulativeDelta = runningPaid - expectedAtThisStep;
        return {
            ...tx,
            variancePaise,
            remainingDebtAfterPaise: Math.max(0, loan.totalPayablePaise - runningPaid),
            runningAdvanceAfterPaise: cumulativeDelta > 0 ? cumulativeDelta : 0,
            runningDueAfterPaise: cumulativeDelta < 0 ? Math.abs(cumulativeDelta) : 0,
        };
    });

    // Compare actual collected against expected scheduled installments till now
    const expectedTillNowPaise = Math.min(
        loan.totalPayablePaise,
        Math.max(collectionTxs.length, elapsedPeriods) * loan.installmentPaise
    );

    // If no collections have been made yet on day 1, treat carry-forward due as 0 (just regular EMI due)
    let advancePaise = 0;
    let carryForwardDuePaise = 0;
    if (collectionTxs.length > 0 || elapsedPeriods > 1) {
        const delta = loan.collectedPaise - expectedTillNowPaise;
        if (delta > 0) {
            advancePaise = delta;
        } else if (delta < 0) {
            carryForwardDuePaise = Math.abs(delta);
        }
    }

    let nextInstallmentDuePaise = 0;
    if (remainingDebtPaise > 0) {
        if (advancePaise > 0) {
            nextInstallmentDuePaise = Math.max(
                0,
                Math.min(remainingDebtPaise, loan.installmentPaise - advancePaise)
            );
        } else if (carryForwardDuePaise > 0) {
            nextInstallmentDuePaise = Math.min(
                remainingDebtPaise,
                loan.installmentPaise + carryForwardDuePaise
            );
        } else {
            nextInstallmentDuePaise = Math.min(remainingDebtPaise, loan.installmentPaise);
        }
    }

    const installmentsCovered =
        loan.installmentPaise > 0 ? Math.floor(loan.collectedPaise / loan.installmentPaise) : 0;

    return {
        remainingDebtPaise,
        expectedTillNowPaise,
        advancePaise,
        carryForwardDuePaise,
        nextInstallmentDuePaise,
        installmentsCovered,
        elapsedPeriods,
        ledger: ledger.reverse(), // newest first for UI
    };
}

export function previewPaymentImpact(
    loan: LoanBalanceInput,
    currentStatus: LoanBalanceStatus,
    enteringAmountInr: number
): {
    kind: "EXACT" | "ADVANCE" | "PARTIAL" | "SETTLED";
    diffPaise: number;
    nextDueAfterPaise: number;
    remainingDebtAfterPaise: number;
} {
    const payPaise = Math.max(0, Math.round(enteringAmountInr * 100));
    const remainingDebtAfterPaise = Math.max(0, currentStatus.remainingDebtPaise - payPaise);

    if (remainingDebtAfterPaise === 0) {
        return {
            kind: "SETTLED",
            diffPaise: 0,
            nextDueAfterPaise: 0,
            remainingDebtAfterPaise: 0,
        };
    }

    const targetDue =
        currentStatus.nextInstallmentDuePaise > 0
            ? currentStatus.nextInstallmentDuePaise
            : loan.installmentPaise;
    const diffPaise = payPaise - targetDue;

    if (diffPaise > 0) {
        const newAdvance = diffPaise;
        return {
            kind: "ADVANCE",
            diffPaise: newAdvance,
            nextDueAfterPaise: Math.max(
                0,
                Math.min(remainingDebtAfterPaise, loan.installmentPaise - newAdvance)
            ),
            remainingDebtAfterPaise,
        };
    }

    if (diffPaise < 0) {
        const shortfall = Math.abs(diffPaise);
        return {
            kind: "PARTIAL",
            diffPaise: shortfall,
            nextDueAfterPaise: Math.min(
                remainingDebtAfterPaise,
                loan.installmentPaise + shortfall
            ),
            remainingDebtAfterPaise,
        };
    }

    return {
        kind: "EXACT",
        diffPaise: 0,
        nextDueAfterPaise: Math.min(remainingDebtAfterPaise, loan.installmentPaise),
        remainingDebtAfterPaise,
    };
}

export type ReminderLevel = "ON_TRACK" | "DUE_TODAY" | "MISSED_ONCE" | "HOME_VISIT";
export type ReminderColor = "green" | "orange" | "red";

export interface LoanReminderStatus {
    level: ReminderLevel;
    color: ReminderColor;
    label: string;
    actionLabel: string;
    missedCount: number;
    dueToday: boolean;
    paidToday: boolean;
    nextDueDateIso: string;
}

function startOfDayMs(dateInput: Date | string): number {
    const d = typeof dateInput === "string" ? new Date(dateInput) : new Date(dateInput.getTime());
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function computeLoanReminderStatus(
    loan: LoanBalanceInput & { status?: "ACTIVE" | "CLOSED" | "OVERDUE" },
    transactions: Array<{
        loanId: string;
        txType: "DISBURSEMENT" | "COLLECTION";
        recordedAt: string;
    }>,
    now: Date = new Date()
): LoanReminderStatus {
    const remainingDebtPaise = Math.max(0, loan.totalPayablePaise - loan.collectedPaise);
    const todayIso = now.toISOString().slice(0, 10);

    if (remainingDebtPaise <= 0 || loan.status === "CLOSED") {
        return {
            level: "ON_TRACK",
            color: "green",
            label: "Settled",
            actionLabel: "Loan Closed",
            missedCount: 0,
            dueToday: false,
            paidToday: true,
            nextDueDateIso: todayIso,
        };
    }

    const periodDays = loan.frequency === "DAILY" ? 1 : loan.frequency === "WEEKLY" ? 7 : 30;
    const createdDayMs = startOfDayMs(loan.createdAt);
    const todayDayMs = startOfDayMs(now);
    const daysSinceStart = Math.max(0, Math.floor((todayDayMs - createdDayMs) / 86400000));

    const collectionTxs = transactions.filter(
        (tx) => tx.loanId === loan.id && tx.txType === "COLLECTION"
    );
    const paidToday = collectionTxs.some((tx) => tx.recordedAt.slice(0, 10) === todayIso);

    // Scheduled installments whose due date was strictly before today
    const periodsBeforeToday = Math.min(
        loan.totalInstallments,
        Math.floor(daysSinceStart / periodDays)
    );
    const installmentsCovered =
        loan.installmentPaise > 0 ? Math.floor(loan.collectedPaise / loan.installmentPaise) : 0;
    const missedBeforeToday = Math.max(0, periodsBeforeToday - installmentsCovered);
    const isScheduledToday = daysSinceStart % periodDays === 0;

    // Calculate next due date ISO
    const nextPeriodIdx = Math.min(loan.totalInstallments - 1, installmentsCovered);
    const nextDueMs = createdDayMs + nextPeriodIdx * periodDays * 86400000;
    const nextDueDateIso = new Date(nextDueMs).toISOString().slice(0, 10);

    // 2+ missed dates -> RED (Home Visit Required)
    if (missedBeforeToday >= 2) {
        return {
            level: "HOME_VISIT",
            color: "red",
            label: "Home Visit Required",
            actionLabel: `Missed ${missedBeforeToday} dates — Agent Home Visit`,
            missedCount: missedBeforeToday,
            dueToday: true,
            paidToday,
            nextDueDateIso,
        };
    }

    // 1 missed date -> ORANGE (Follow up)
    if (missedBeforeToday === 1) {
        return {
            level: "MISSED_ONCE",
            color: "orange",
            label: "1 Missed Date",
            actionLabel: "Missed 1 payment — Collect Today",
            missedCount: 1,
            dueToday: true,
            paidToday,
            nextDueDateIso,
        };
    }

    // Due today -> ORANGE
    if (isScheduledToday && !paidToday) {
        return {
            level: "DUE_TODAY",
            color: "orange",
            label: "Due Today",
            actionLabel: "Payment Due Today",
            missedCount: 0,
            dueToday: true,
            paidToday: false,
            nextDueDateIso: todayIso,
        };
    }

    // Paid on schedule -> GREEN
    return {
        level: "ON_TRACK",
        color: "green",
        label: paidToday ? "Paid Today" : "On Track",
        actionLabel: paidToday ? "Collected Today" : "Up to Date",
        missedCount: 0,
        dueToday: false,
        paidToday,
        nextDueDateIso,
    };
}
