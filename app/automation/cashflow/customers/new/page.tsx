"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Calculator, Lock, UserCheck, UserPlus } from "lucide-react";
import { CashflowSelect } from "@/components/cashflow/CashflowSelect";
import { CashflowShell } from "@/components/cashflow/CashflowShell";
import { PhotoCaptureInput } from "@/components/cashflow/PhotoCaptureInput";
import { COPY } from "@/lib/cashflow/i18n";
import {
    InterestModel,
    RepaymentFrequency,
    calculateLoanSchedule,
    computeInstallmentCountFromDays,
    formatInrFromPaise,
} from "@/lib/cashflow/math";
import { createImmutableCustomer } from "@/lib/cashflow/store";
import { useCashflowApp } from "@/lib/cashflow/useCashflowApp";

function NewCustomerContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { state, setState, session, updateSession, ready } = useCashflowApp();

    const voidTargetId = searchParams.get("void") || undefined;

    const [fullName, setFullName] = useState("");
    const [aadhaarRaw, setAadhaarRaw] = useState("");
    const [email, setEmail] = useState("");
    const [streetAddress, setStreetAddress] = useState("");
    const [city, setCity] = useState("");
    const [stateName, setStateName] = useState("");
    const [pincode, setPincode] = useState("");
    const [cellCode, setCellCode] = useState(session.cellCode || "NCR-01");
    const [rmName, setRmName] = useState(session.userName || "Aarav Mehta");
    const [agentId, setAgentId] = useState(session.agentId || "agent-1");
    const [facePhoto, setFacePhoto] = useState<string | undefined>(undefined);
    const [idPhoto, setIdPhoto] = useState<string | undefined>(undefined);

    const [includeWitness, setIncludeWitness] = useState(false);
    const [witnessName, setWitnessName] = useState("");
    const [witnessMobile, setWitnessMobile] = useState("");
    const [witnessAadhaar, setWitnessAadhaar] = useState("");
    const [witnessAddress, setWitnessAddress] = useState("");
    const [witnessPhoto, setWitnessPhoto] = useState<string | undefined>(undefined);
    const [witnessIdPhoto, setWitnessIdPhoto] = useState<string | undefined>(undefined);

    const [principalStr, setPrincipalStr] = useState<string>("");
    const [durationDaysStr, setDurationDaysStr] = useState<string>("");
    const [repaymentEveryDaysStr, setRepaymentEveryDaysStr] = useState<string>("");
    const [fixedTotalReturnStr, setFixedTotalReturnStr] = useState<string>("");
    const [annualRateStr, setAnnualRateStr] = useState<string>("");
    const [frequency, setFrequency] = useState<RepaymentFrequency>("DAILY");
    const [model, setModel] = useState<InterestModel>("FIXED_RETURN");

    const principalInr = Number(principalStr);
    const durationDays = Math.round(Number(durationDaysStr));
    const repaymentEveryDays = Math.round(Number(repaymentEveryDaysStr));
    const fixedTotalReturnInr = Number(fixedTotalReturnStr);
    const annualRatePct = Number(annualRateStr);

    const [error, setError] = useState<string | null>(null);

    const t = COPY[session.lang];
    const isDark = session.theme === "dark";

    useEffect(() => {
        if (session.role === "AGENT") {
            setAgentId(session.agentId);
            setCellCode(session.cellCode);
        } else if (session.role === "SUB_ADMIN") {
            setCellCode(session.cellCode);
        }
    }, [session.role, session.agentId, session.cellCode]);

    useEffect(() => {
        if (!state || !voidTargetId) return;
        const target = state.customers.find((c) => c.customerId === voidTargetId);
        if (!target) return;
        if (session.role === "AGENT" && target.allocatedAgentId !== session.agentId) {
            setError(t.notAssignedError);
            return;
        }
        if (session.role === "SUB_ADMIN" && target.cellCode !== session.cellCode) {
            setError(t.notAssignedError);
            return;
        }
        setFullName(target.fullName);
        setEmail(target.email);
        setStreetAddress(target.streetAddress || target.address);
        setCity(target.city || "");
        setStateName(target.stateName || "");
        setPincode(target.pincode || "");
        setCellCode(target.cellCode);
        setRmName(target.rmName);
        setAgentId(target.allocatedAgentId);
    }, [state, voidTargetId, session.role, session.agentId, session.cellCode, t.notAssignedError]);

    const schedulePreview = useMemo(() => {
        if (
            !Number.isFinite(principalInr) ||
            principalInr <= 0 ||
            !Number.isFinite(durationDays) ||
            durationDays < 1 ||
            !Number.isFinite(repaymentEveryDays) ||
            repaymentEveryDays < 1
        ) {
            return null;
        }
        if (
            model === "FIXED_RETURN" &&
            (!Number.isFinite(fixedTotalReturnInr) || fixedTotalReturnInr <= 0)
        ) {
            return null;
        }
        return calculateLoanSchedule({
            principalInr,
            annualRatePct: Number.isFinite(annualRatePct) ? annualRatePct : 0,
            tenureCount: computeInstallmentCountFromDays(
                durationDays,
                frequency,
                repaymentEveryDays
            ),
            durationDays,
            repaymentEveryDays,
            fixedTotalReturnInr,
            frequency,
            model,
        });
    }, [
        principalInr,
        annualRatePct,
        durationDays,
        repaymentEveryDays,
        fixedTotalReturnInr,
        frequency,
        model,
    ]);

    if (!ready || !state) {
        return (
            <CashflowShell session={session} onUpdateSession={updateSession} activeTab="customers">
                <div className="min-h-[60vh]" />
            </CashflowShell>
        );
    }

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        // Verify all required details before creating
        if (fullName.trim().length < 2) {
            setError("Please enter customer's full name.");
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            setError("Please enter a valid email address.");
            return;
        }
        if (!streetAddress.trim() || !city.trim() || !stateName.trim() || !/^\d{6}$/.test(pincode.trim())) {
            setError("Please fill complete address including a valid 6-digit PIN code.");
            return;
        }

        if (!voidTargetId) {
            const hasAnyLoanField =
                principalStr.trim() !== "" ||
                durationDaysStr.trim() !== "" ||
                repaymentEveryDaysStr.trim() !== "" ||
                fixedTotalReturnStr.trim() !== "";
            if (hasAnyLoanField) {
                if (!Number.isFinite(principalInr) || principalInr <= 0) {
                    setError("Loan amount must be greater than 0.");
                    return;
                }
                if (!Number.isFinite(durationDays) || durationDays < 1) {
                    setError("Duration (Days) must be at least 1 (0 is not allowed).");
                    return;
                }
                if (!Number.isFinite(repaymentEveryDays) || repaymentEveryDays < 1) {
                    setError("Repay Every (Days) must be at least 1 (0 is not allowed).");
                    return;
                }
                if (
                    model === "FIXED_RETURN" &&
                    (!Number.isFinite(fixedTotalReturnInr) || fixedTotalReturnInr <= 0)
                ) {
                    setError("Total Return (₹) must be greater than 0.");
                    return;
                }
            }
        }

        const targetAgentId = session.role === "AGENT" ? session.agentId : agentId;
        const targetCell = session.role === "ADMIN" ? cellCode : session.cellCode;

        const res = createImmutableCustomer(state, {
            fullName,
            aadhaarRaw,
            email,
            address: `${streetAddress}, ${city}, ${stateName} - ${pincode}`,
            streetAddress,
            city,
            stateName,
            pincode,
            cellCode: targetCell,
            rmName,
            allocatedAgentId: targetAgentId,
            facePhotoDataUrl: facePhoto,
            idPhotoDataUrl: idPhoto,
            witness: includeWitness
                ? {
                      fullName: witnessName,
                      mobile: witnessMobile,
                      aadhaarRaw: witnessAadhaar,
                      address: witnessAddress,
                      photoDataUrl: witnessPhoto,
                      idPhotoDataUrl: witnessIdPhoto,
                  }
                : undefined,
            parentCustomerId: voidTargetId,
            initialLoan:
                principalInr > 0 && !voidTargetId
                    ? {
                          principalInr,
                          annualRatePct: schedulePreview?.impliedAnnualRatePct ?? annualRatePct,
                          tenureCount:
                              schedulePreview?.totalInstallments ??
                              computeInstallmentCountFromDays(
                                  durationDays,
                                  frequency,
                                  repaymentEveryDays
                              ),
                          durationDays,
                          repaymentEveryDays,
                          fixedTotalReturnInr:
                              model === "FIXED_RETURN" ? fixedTotalReturnInr : undefined,
                          frequency,
                          model,
                      }
                    : undefined,
        });

        if (!res.ok) {
            setError(res.error);
            return;
        }

        setState(res.state);
        setFullName("");
        setAadhaarRaw("");
        setEmail("");
        setStreetAddress("");
        setCity("");
        setStateName("");
        setPincode("");
        setFacePhoto(undefined);
        setIdPhoto(undefined);
        // Replace history so the Add Customer screen is removed once created
        router.replace(
            `/automation/cashflow/daily?customer=${encodeURIComponent(res.customer.customerId)}`
        );
    };

    const cardCls = isDark
        ? "border-white/10 bg-[#18191c]/85 backdrop-blur-xl"
        : "border-black/[0.08] bg-white/90 backdrop-blur-xl";
    const inputCls = isDark
        ? "border-white/10 bg-white/[0.05] text-[#e8eaed] placeholder:text-[#9aa0a6]"
        : "border-black/10 bg-white text-[#202124] placeholder:text-[#5f6368]";
    const mutedCls = isDark ? "text-[#9aa0a6]" : "text-[#5f6368]";

    return (
        <CashflowShell session={session} onUpdateSession={updateSession} activeTab="customers">
            <div className="mx-auto max-w-2xl">
                <div className="mb-5 flex items-center gap-3">
                    <Link
                        href="/automation/cashflow/customers"
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
                            isDark
                                ? "border-white/10 bg-white/[0.05] hover:bg-white/[0.1]"
                                : "border-black/10 bg-white hover:bg-black/[0.04]"
                        }`}
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </Link>
                    <div>
                        <h1 className="text-xl font-semibold">
                            {voidTargetId ? t.reissueIdBtn : t.addCustomer}
                        </h1>
                        <p className={`text-xs ${mutedCls}`}>{t.customersSubtitle}</p>
                    </div>
                </div>

                {error && (
                    <div
                        className={`mb-4 flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-medium ${
                            isDark
                                ? "bg-[#f28b82]/15 text-[#f28b82]"
                                : "bg-[#fce8e6] text-[#c5221f]"
                        }`}
                    >
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                <form
                    onSubmit={handleSubmit}
                    className={`space-y-4 rounded-3xl border p-5 shadow-sm sm:p-6 ${cardCls}`}
                >
                    <div className="flex items-center gap-2">
                        <UserPlus className="h-5 w-5 text-[#1a73e8]" />
                        <h2 className="text-base font-semibold">{t.kycDetails}</h2>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <input
                            type="text"
                            placeholder={t.fullName}
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                            required
                        />
                        <input
                            type="text"
                            placeholder={t.aadhaar}
                            maxLength={14}
                            value={aadhaarRaw}
                            onChange={(e) => setAadhaarRaw(e.target.value)}
                            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                            required
                        />
                    </div>

                    <input
                        type="email"
                        placeholder={t.email}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                        required
                    />

                    {/* Structured Address */}
                    <div className="space-y-2.5">
                        <input
                            type="text"
                            placeholder={t.streetAddress}
                            value={streetAddress}
                            onChange={(e) => setStreetAddress(e.target.value)}
                            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                            required
                        />
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                            <input
                                type="text"
                                placeholder={t.cityLabel}
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                required
                            />
                            <input
                                type="text"
                                placeholder={t.stateLabel}
                                value={stateName}
                                onChange={(e) => setStateName(e.target.value)}
                                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                required
                            />
                            <input
                                type="text"
                                placeholder={t.pincodeLabel}
                                maxLength={6}
                                value={pincode}
                                onChange={(e) => setPincode(e.target.value)}
                                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                required
                            />
                        </div>
                    </div>

                    {session.role !== "AGENT" && (
                        <div className="grid gap-3 sm:grid-cols-2">
                            {session.role === "ADMIN" && (
                                <CashflowSelect
                                    value={cellCode}
                                    onChange={setCellCode}
                                    isDark={isDark}
                                    options={state.cells.map((c) => ({
                                        value: c.code,
                                        label: c.code,
                                        sublabel: c.name,
                                    }))}
                                />
                            )}
                            <CashflowSelect
                                value={agentId}
                                onChange={setAgentId}
                                isDark={isDark}
                                options={state.agents
                                    .filter(
                                        (a) =>
                                            session.role === "ADMIN" ||
                                            a.cellCode === session.cellCode
                                    )
                                    .map((a) => ({
                                        value: a.id,
                                        label: a.name,
                                        sublabel: a.cellCode,
                                    }))}
                            />
                        </div>
                    )}

                    {/* Photos */}
                    <div className="grid gap-3 sm:grid-cols-2">
                        <PhotoCaptureInput
                            label={t.customerFacePhoto}
                            value={facePhoto}
                            onChange={setFacePhoto}
                            captureMode="user"
                            isDark={isDark}
                            clickLabel={t.takePhoto}
                            uploadLabel={t.uploadPhoto}
                        />
                        <PhotoCaptureInput
                            label={t.aadhaarIdPhoto}
                            value={idPhoto}
                            onChange={setIdPhoto}
                            captureMode="environment"
                            isDark={isDark}
                            clickLabel={t.takePhoto}
                            uploadLabel={t.uploadPhoto}
                        />
                    </div>

                    {/* Witness / Guarantor Section */}
                    <div
                        className={`space-y-3 rounded-2xl border p-4 ${
                            isDark
                                ? "border-white/10 bg-white/[0.03]"
                                : "border-black/10 bg-[#f8f9fa]"
                        }`}
                    >
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <UserCheck className="h-4 w-4 text-[#1a73e8]" />
                                <h3 className="text-xs font-semibold uppercase tracking-wide">
                                    {t.witnessSectionTitle}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIncludeWitness((v) => !v)}
                                className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                                    includeWitness
                                        ? "bg-[#1a73e8] text-white"
                                        : isDark
                                          ? "border border-white/15 bg-white/5 text-[#e8eaed]"
                                          : "border border-black/15 bg-white text-[#202124]"
                                }`}
                            >
                                {includeWitness ? "Witness Added ✓" : `+ ${t.addWitnessToggle}`}
                            </button>
                        </div>

                        {includeWitness && (
                            <div className="space-y-3 pt-1">
                                <div className="grid gap-2.5 sm:grid-cols-2">
                                    <input
                                        type="text"
                                        placeholder={t.witnessFullName}
                                        value={witnessName}
                                        onChange={(e) => setWitnessName(e.target.value)}
                                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                        required={includeWitness}
                                    />
                                    <input
                                        type="tel"
                                        placeholder={t.witnessMobile}
                                        maxLength={15}
                                        value={witnessMobile}
                                        onChange={(e) => setWitnessMobile(e.target.value)}
                                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                        required={includeWitness}
                                    />
                                </div>

                                <div className="grid gap-2.5 sm:grid-cols-2">
                                    <input
                                        type="text"
                                        placeholder={t.witnessAadhaar}
                                        maxLength={14}
                                        value={witnessAadhaar}
                                        onChange={(e) => setWitnessAadhaar(e.target.value)}
                                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                        required={includeWitness}
                                    />
                                    <input
                                        type="text"
                                        placeholder={t.witnessAddress}
                                        value={witnessAddress}
                                        onChange={(e) => setWitnessAddress(e.target.value)}
                                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                        required={includeWitness}
                                    />
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <PhotoCaptureInput
                                        label={t.witnessPhoto}
                                        value={witnessPhoto}
                                        onChange={setWitnessPhoto}
                                        captureMode="user"
                                        isDark={isDark}
                                        clickLabel={t.takePhoto}
                                        uploadLabel={t.uploadPhoto}
                                    />
                                    <PhotoCaptureInput
                                        label={t.witnessIdPhoto}
                                        value={witnessIdPhoto}
                                        onChange={setWitnessIdPhoto}
                                        captureMode="environment"
                                        isDark={isDark}
                                        clickLabel={t.takePhoto}
                                        uploadLabel={t.uploadPhoto}
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Loan & EMI */}
                    {!voidTargetId && (
                        <div
                            className={`space-y-3 rounded-2xl border p-4 ${
                                isDark
                                    ? "border-white/10 bg-white/[0.03]"
                                    : "border-black/10 bg-[#f8f9fa]"
                            }`}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Calculator className="h-4 w-4 text-[#1a73e8]" />
                                    <h3 className="text-xs font-semibold uppercase tracking-wide">
                                        {t.loanDetailsTitle}
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPrincipalStr("10000");
                                        setDurationDaysStr("100");
                                        setRepaymentEveryDaysStr("1");
                                        setFixedTotalReturnStr("12000");
                                        setFrequency("DAILY");
                                        setModel("FIXED_RETURN");
                                    }}
                                    className="text-[11px] font-medium text-[#1a73e8]"
                                >
                                    ₹10,000 → ₹12,000 / 100 Days
                                </button>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {(
                                    [
                                        { id: "FIXED_RETURN", label: "Fixed Return (₹)" },
                                        { id: "FLAT", label: "Flat Rate (%)" },
                                        { id: "REDUCING", label: "Reducing EMI" },
                                    ] as Array<{ id: InterestModel; label: string }>
                                ).map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setModel(m.id)}
                                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                                            model === m.id
                                                ? "border-[#1a73e8] bg-[#1a73e8]/10 text-[#1a73e8]"
                                                : isDark
                                                  ? "border-white/10 text-[#9aa0a6]"
                                                  : "border-black/10 text-[#5f6368]"
                                        }`}
                                    >
                                        {m.label}
                                    </button>
                                ))}
                            </div>

                            <div className="grid gap-2.5 sm:grid-cols-4">
                                <div>
                                    <label className={`mb-1 block text-[11px] ${mutedCls}`}>
                                        {t.principal}
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        step="any"
                                        value={principalStr}
                                        onChange={(e) => setPrincipalStr(e.target.value)}
                                        className={`w-full rounded-xl border px-3 py-2 text-sm ${inputCls}`}
                                    />
                                </div>
                                <div>
                                    <label className={`mb-1 block text-[11px] ${mutedCls}`}>
                                        Duration (Days)
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={durationDaysStr}
                                        onChange={(e) => setDurationDaysStr(e.target.value)}
                                        className={`w-full rounded-xl border px-3 py-2 text-sm ${inputCls}`}
                                    />
                                </div>
                                {model === "FIXED_RETURN" ? (
                                    <div>
                                        <label className={`mb-1 block text-[11px] ${mutedCls}`}>
                                            Total Return (₹)
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            step="any"
                                            value={fixedTotalReturnStr}
                                            onChange={(e) => setFixedTotalReturnStr(e.target.value)}
                                            className={`w-full rounded-xl border px-3 py-2 text-sm ${inputCls}`}
                                        />
                                    </div>
                                ) : (
                                    <div>
                                        <label className={`mb-1 block text-[11px] ${mutedCls}`}>
                                            {t.interestRate}
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            value={annualRateStr}
                                            onChange={(e) => setAnnualRateStr(e.target.value)}
                                            className={`w-full rounded-xl border px-3 py-2 text-sm ${inputCls}`}
                                        />
                                    </div>
                                )}
                                <div>
                                    <label className={`mb-1 block text-[11px] ${mutedCls}`}>
                                        Repay Every (Days)
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={repaymentEveryDaysStr}
                                        onChange={(e) => {
                                            const v = e.target.value;
                                            setRepaymentEveryDaysStr(v);
                                            const num = Math.round(Number(v) || 1);
                                            setFrequency(
                                                num >= 28 ? "MONTHLY" : num === 7 ? "WEEKLY" : "DAILY"
                                            );
                                        }}
                                        className={`w-full rounded-xl border px-3 py-2 text-sm ${inputCls}`}
                                    />
                                </div>
                            </div>

                            {schedulePreview && (
                                <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                                    <div>
                                        <span className={mutedCls}>{t.emiPerPeriod}: </span>
                                        <strong>
                                            {formatInrFromPaise(schedulePreview.installmentPaise)}
                                        </strong>
                                    </div>
                                    <div>
                                        <span className={mutedCls}>{t.totalInterest}: </span>
                                        <strong>
                                            {formatInrFromPaise(schedulePreview.totalInterestPaise)}
                                        </strong>
                                    </div>
                                    <div>
                                        <span className={mutedCls}>{t.totalPayable}: </span>
                                        <strong>
                                            {formatInrFromPaise(schedulePreview.totalPayablePaise)}
                                        </strong>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1a73e8] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#1765cc]"
                    >
                        <Lock className="h-4 w-4" />
                        {voidTargetId ? t.reissueIdBtn : t.createIdBtn}
                    </button>
                </form>
            </div>
        </CashflowShell>
    );
}

export default function NewCustomerPage() {
    return (
        <Suspense fallback={null}>
            <NewCustomerContent />
        </Suspense>
    );
}
