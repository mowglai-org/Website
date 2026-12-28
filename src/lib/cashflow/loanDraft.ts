import {
    DurationUnit,
    InterestModel,
    LoanCalculationResult,
    RepaymentFrequency,
    calculateLoanSchedule,
    computeInstallmentCountFromDays,
    convertDurationToDays,
    frequencyFromIntervalDays,
} from "@/lib/cashflow/math";

export interface LoanDraftState {
    principalStr: string;
    durationValueStr: string;
    durationUnit: DurationUnit;
    rateStr: string;
    rateModel: "FLAT" | "REDUCING";
    repayEveryStr: string;
    repayEveryUnit: DurationUnit;
    /** When true, manualRepayStr overrides the auto-calculated repay amount. */
    manualRepayOverride: boolean;
    manualRepayStr: string;
}

export const EMPTY_LOAN_DRAFT: LoanDraftState = {
    principalStr: "",
    durationValueStr: "",
    durationUnit: "DAYS",
    rateStr: "",
    rateModel: "FLAT",
    repayEveryStr: "1",
    repayEveryUnit: "DAYS",
    manualRepayOverride: false,
    manualRepayStr: "",
};

export interface ComputedLoanDraft {
    valid: boolean;
    principalInr: number;
    durationDays: number;
    repaymentEveryDays: number;
    frequency: RepaymentFrequency;
    effectiveModel: InterestModel;
    ratePct: number;
    autoTotalPayableInr: number;
    finalTotalPayableInr: number;
    schedule: LoanCalculationResult | null;
}

export function evaluateLoanDraft(draft: LoanDraftState): ComputedLoanDraft {
    const principalInr = Number(draft.principalStr);
    const rawDuration = Number(draft.durationValueStr);
    const durationDays = convertDurationToDays(rawDuration, draft.durationUnit);
    const rawEvery = Number(draft.repayEveryStr);
    const repaymentEveryDays = convertDurationToDays(rawEvery, draft.repayEveryUnit);
    const ratePct = draft.rateStr.trim() === "" ? 0 : Number(draft.rateStr);

    const frequency = frequencyFromIntervalDays(repaymentEveryDays || 1);

    const baseValid =
        Number.isFinite(principalInr) &&
        principalInr > 0 &&
        durationDays >= 1 &&
        repaymentEveryDays >= 1 &&
        Number.isFinite(ratePct) &&
        ratePct >= 0;

    if (!baseValid) {
        return {
            valid: false,
            principalInr: 0,
            durationDays: 0,
            repaymentEveryDays: 0,
            frequency,
            effectiveModel: draft.manualRepayOverride ? "FIXED_RETURN" : draft.rateModel,
            ratePct: 0,
            autoTotalPayableInr: 0,
            finalTotalPayableInr: 0,
            schedule: null,
        };
    }

    const tenureCount = computeInstallmentCountFromDays(
        durationDays,
        frequency,
        repaymentEveryDays
    );

    const autoSchedule = calculateLoanSchedule({
        principalInr,
        annualRatePct: ratePct,
        tenureCount,
        durationDays,
        repaymentEveryDays,
        frequency,
        model: draft.rateModel,
    });
    const autoTotalPayableInr = Number((autoSchedule.totalPayablePaise / 100).toFixed(2));

    if (draft.manualRepayOverride) {
        const manualVal = Number(draft.manualRepayStr);
        if (!Number.isFinite(manualVal) || manualVal <= 0) {
            return {
                valid: false,
                principalInr,
                durationDays,
                repaymentEveryDays,
                frequency,
                effectiveModel: "FIXED_RETURN",
                ratePct,
                autoTotalPayableInr,
                finalTotalPayableInr: 0,
                schedule: null,
            };
        }
        const manualSchedule = calculateLoanSchedule({
            principalInr,
            annualRatePct: ratePct,
            tenureCount,
            durationDays,
            repaymentEveryDays,
            fixedTotalReturnInr: manualVal,
            frequency,
            model: "FIXED_RETURN",
        });
        return {
            valid: true,
            principalInr,
            durationDays,
            repaymentEveryDays,
            frequency,
            effectiveModel: "FIXED_RETURN",
            ratePct: manualSchedule.impliedAnnualRatePct,
            autoTotalPayableInr,
            finalTotalPayableInr: manualVal,
            schedule: manualSchedule,
        };
    }

    return {
        valid: true,
        principalInr,
        durationDays,
        repaymentEveryDays,
        frequency,
        effectiveModel: draft.rateModel,
        ratePct,
        autoTotalPayableInr,
        finalTotalPayableInr: autoTotalPayableInr,
        schedule: autoSchedule,
    };
}
