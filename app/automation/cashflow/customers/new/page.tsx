"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Lock, RotateCcw, UserCheck, UserPlus } from "lucide-react";
import { CashflowSelect } from "@/components/cashflow/CashflowSelect";
import { CashflowShell } from "@/components/cashflow/CashflowShell";
import { LoanCalculatorFields } from "@/components/cashflow/LoanCalculatorFields";
import { EMPTY_LOAN_DRAFT, LoanDraftState, evaluateLoanDraft } from "@/lib/cashflow/loanDraft";
import { PhotoCaptureInput } from "@/components/cashflow/PhotoCaptureInput";
import { COPY } from "@/lib/cashflow/i18n";
import { createImmutableCustomer } from "@/lib/cashflow/store";
import { useCashflowApp } from "@/lib/cashflow/useCashflowApp";

interface NewCustomerDraft {
    fullName: string;
    aadhaarRaw: string;
    email: string;
    streetAddress: string;
    city: string;
    stateName: string;
    pincode: string;
    cellCode: string;
    rmName: string;
    agentId: string;
    facePhoto?: string;
    idPhoto?: string;
    includeWitness: boolean;
    witnessName: string;
    witnessMobile: string;
    witnessAadhaar: string;
    witnessAddress: string;
    witnessPhoto?: string;
    witnessIdPhoto?: string;
    loanDraft: LoanDraftState;
}

const DRAFT_KEY_PREFIX = "cashflow_new_customer_draft_v1";

function NewCustomerContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { state, setState, session, updateSession, ready } = useCashflowApp();

    const voidTargetId = searchParams.get("void") || undefined;
    const draftStorageKey = voidTargetId
        ? `${DRAFT_KEY_PREFIX}::void::${voidTargetId}`
        : DRAFT_KEY_PREFIX;

    const [fullName, setFullName] = useState("");
    const [aadhaarRaw, setAadhaarRaw] = useState("");
    const [email, setEmail] = useState("");
    const [streetAddress, setStreetAddress] = useState("");
    const [city, setCity] = useState("");
    const [stateName, setStateName] = useState("");
    const [pincode, setPincode] = useState("");
    const [cellCode, setCellCode] = useState(session.cellCode || "MAIN-01");
    const [rmName, setRmName] = useState(session.userName || "Owner Admin");
    const [agentId, setAgentId] = useState(session.agentId || "agent-demo-1");
    const [facePhoto, setFacePhoto] = useState<string | undefined>(undefined);
    const [idPhoto, setIdPhoto] = useState<string | undefined>(undefined);

    const [includeWitness, setIncludeWitness] = useState(false);
    const [witnessName, setWitnessName] = useState("");
    const [witnessMobile, setWitnessMobile] = useState("");
    const [witnessAadhaar, setWitnessAadhaar] = useState("");
    const [witnessAddress, setWitnessAddress] = useState("");
    const [witnessPhoto, setWitnessPhoto] = useState<string | undefined>(undefined);
    const [witnessIdPhoto, setWitnessIdPhoto] = useState<string | undefined>(undefined);

    const [loanDraft, setLoanDraft] = useState<LoanDraftState>(EMPTY_LOAN_DRAFT);
    const evaluatedLoan = useMemo(() => evaluateLoanDraft(loanDraft), [loanDraft]);

    const [draftRestored, setDraftRestored] = useState(false);
    const [hasLoadedDraft, setHasLoadedDraft] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const skipClearOnPersistRef = useRef(false);

    const t = COPY[session.lang];
    const isDark = session.theme === "dark";

    const hasAnyDraftData = useMemo(
        () =>
            Boolean(
                fullName ||
                    aadhaarRaw ||
                    email ||
                    streetAddress ||
                    city ||
                    stateName ||
                    pincode ||
                    facePhoto ||
                    idPhoto ||
                    witnessName ||
                    witnessMobile ||
                    witnessAadhaar ||
                    witnessAddress ||
                    witnessPhoto ||
                    witnessIdPhoto ||
                    loanDraft.principalStr ||
                    loanDraft.durationValueStr ||
                    loanDraft.rateStr ||
                    loanDraft.manualRepayStr
            ),
        [
            fullName,
            aadhaarRaw,
            email,
            streetAddress,
            city,
            stateName,
            pincode,
            facePhoto,
            idPhoto,
            witnessName,
            witnessMobile,
            witnessAadhaar,
            witnessAddress,
            witnessPhoto,
            witnessIdPhoto,
            loanDraft,
        ]
    );

    const persistDraftNow = useCallback(() => {
        if (typeof window === "undefined") return;
        const draft: NewCustomerDraft = {
            fullName,
            aadhaarRaw,
            email,
            streetAddress,
            city,
            stateName,
            pincode,
            cellCode,
            rmName,
            agentId,
            facePhoto,
            idPhoto,
            includeWitness,
            witnessName,
            witnessMobile,
            witnessAadhaar,
            witnessAddress,
            witnessPhoto,
            witnessIdPhoto,
            loanDraft,
        };
        try {
            window.localStorage.setItem(draftStorageKey, JSON.stringify(draft));
        } catch {
            // Ignore storage quota errors (e.g. very large photos)
        }
    }, [
        draftStorageKey,
        fullName,
        aadhaarRaw,
        email,
        streetAddress,
        city,
        stateName,
        pincode,
        cellCode,
        rmName,
        agentId,
        facePhoto,
        idPhoto,
        includeWitness,
        witnessName,
        witnessMobile,
        witnessAadhaar,
        witnessAddress,
        witnessPhoto,
        witnessIdPhoto,
        loanDraft,
    ]);

    const clearAllFieldsAndDraft = useCallback(() => {
        skipClearOnPersistRef.current = true;
        setFullName("");
        setAadhaarRaw("");
        setEmail("");
        setStreetAddress("");
        setCity("");
        setStateName("");
        setPincode("");
        setFacePhoto(undefined);
        setIdPhoto(undefined);
        setIncludeWitness(false);
        setWitnessName("");
        setWitnessMobile("");
        setWitnessAadhaar("");
        setWitnessAddress("");
        setWitnessPhoto(undefined);
        setWitnessIdPhoto(undefined);
        setLoanDraft(EMPTY_LOAN_DRAFT);
        setDraftRestored(false);
        setError(null);
        if (typeof window !== "undefined") {
            window.localStorage.removeItem(draftStorageKey);
        }
    }, [draftStorageKey]);

    // 1. Restore saved draft automatically on mount
    useEffect(() => {
        if (typeof window === "undefined") return;
        try {
            const raw = window.localStorage.getItem(draftStorageKey);
            if (raw) {
                const parsed = JSON.parse(raw) as Partial<NewCustomerDraft>;
                if (typeof parsed.fullName === "string") setFullName(parsed.fullName);
                if (typeof parsed.aadhaarRaw === "string") setAadhaarRaw(parsed.aadhaarRaw);
                if (typeof parsed.email === "string") setEmail(parsed.email);
                if (typeof parsed.streetAddress === "string") setStreetAddress(parsed.streetAddress);
                if (typeof parsed.city === "string") setCity(parsed.city);
                if (typeof parsed.stateName === "string") setStateName(parsed.stateName);
                if (typeof parsed.pincode === "string") setPincode(parsed.pincode);
                if (typeof parsed.cellCode === "string") setCellCode(parsed.cellCode);
                if (typeof parsed.rmName === "string") setRmName(parsed.rmName);
                if (typeof parsed.agentId === "string") setAgentId(parsed.agentId);
                if (parsed.facePhoto) setFacePhoto(parsed.facePhoto);
                if (parsed.idPhoto) setIdPhoto(parsed.idPhoto);
                if (typeof parsed.includeWitness === "boolean") setIncludeWitness(parsed.includeWitness);
                if (typeof parsed.witnessName === "string") setWitnessName(parsed.witnessName);
                if (typeof parsed.witnessMobile === "string") setWitnessMobile(parsed.witnessMobile);
                if (typeof parsed.witnessAadhaar === "string") setWitnessAadhaar(parsed.witnessAadhaar);
                if (typeof parsed.witnessAddress === "string") setWitnessAddress(parsed.witnessAddress);
                if (parsed.witnessPhoto) setWitnessPhoto(parsed.witnessPhoto);
                if (parsed.witnessIdPhoto) setWitnessIdPhoto(parsed.witnessIdPhoto);
                if (parsed.loanDraft) setLoanDraft({ ...EMPTY_LOAN_DRAFT, ...parsed.loanDraft });

                const hasContent = Boolean(
                    parsed.fullName ||
                        parsed.aadhaarRaw ||
                        parsed.email ||
                        parsed.streetAddress ||
                        parsed.witnessName ||
                        parsed.loanDraft?.principalStr
                );
                if (hasContent) setDraftRestored(true);
            }
        } catch {
            // Ignore malformed draft
        } finally {
            setHasLoadedDraft(true);
        }
    }, [draftStorageKey]);

    // 2. Auto-save every field change into localStorage so pressing Back never loses data
    useEffect(() => {
        if (!hasLoadedDraft) return;
        if (skipClearOnPersistRef.current) {
            skipClearOnPersistRef.current = false;
            return;
        }
        if (hasAnyDraftData) {
            persistDraftNow();
        }
    }, [hasLoadedDraft, hasAnyDraftData, persistDraftNow]);

    useEffect(() => {
        if (session.role === "AGENT") {
            setAgentId(session.agentId);
            setCellCode(session.cellCode);
        } else if (session.role === "SUB_ADMIN") {
            setCellCode(session.cellCode);
        } else if (state) {
            if (!state.cells.some((c) => c.code === cellCode) && state.cells[0]) {
                setCellCode(state.cells[0].code);
            }
            if (!state.agents.some((a) => a.id === agentId) && state.agents[0]) {
                setAgentId(state.agents[0].id);
            }
        }
    }, [session.role, session.agentId, session.cellCode, state, cellCode, agentId]);

    useEffect(() => {
        if (!state || !voidTargetId || !hasLoadedDraft || draftRestored) return;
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
    }, [
        state,
        voidTargetId,
        hasLoadedDraft,
        draftRestored,
        session.role,
        session.agentId,
        session.cellCode,
        t.notAssignedError,
    ]);

    if (!ready || !state) {
        return (
            <CashflowShell session={session} onUpdateSession={updateSession} activeTab="customers">
                <div className="min-h-[60vh]" />
            </CashflowShell>
        );
    }

    const handleBack = () => {
        if (hasAnyDraftData) {
            persistDraftNow();
        }
        router.push("/automation/cashflow/customers");
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (fullName.trim().length < 2) {
            setError("Please enter customer's full name.");
            return;
        }
        if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            setError("Please enter a valid email address (or leave it blank to skip).");
            return;
        }
        if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) {
            setError("PIN code must be 6 digits (or leave it blank to skip).");
            return;
        }

        const hasAnyLoanField =
            !voidTargetId &&
            (loanDraft.principalStr.trim() !== "" ||
                loanDraft.durationValueStr.trim() !== "" ||
                loanDraft.manualRepayStr.trim() !== "");

        if (hasAnyLoanField && (!evaluatedLoan.valid || !evaluatedLoan.schedule)) {
            setError(
                "Please enter a valid Loan Amount (> 0), Duration (Days or Months ≥ 1), and Repay interval (≥ 1)."
            );
            return;
        }

        const targetAgentId = session.role === "AGENT" ? session.agentId : agentId;
        const targetCell = session.role === "ADMIN" ? cellCode : session.cellCode;

        const addressFallback = [
            streetAddress.trim(),
            city.trim(),
            stateName.trim(),
            pincode.trim() ? `- ${pincode.trim()}` : "",
        ]
            .filter(Boolean)
            .join(", ")
            .replace(", - ", " - ");

        const res = createImmutableCustomer(state, {
            fullName,
            aadhaarRaw,
            email: email.trim(),
            address: addressFallback || "—",
            streetAddress: streetAddress.trim() || undefined,
            city: city.trim() || undefined,
            stateName: stateName.trim() || undefined,
            pincode: pincode.trim() || undefined,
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
                hasAnyLoanField && evaluatedLoan.valid && evaluatedLoan.schedule
                    ? {
                          principalInr: evaluatedLoan.principalInr,
                          annualRatePct: evaluatedLoan.schedule.impliedAnnualRatePct,
                          tenureCount: evaluatedLoan.schedule.totalInstallments,
                          durationDays: evaluatedLoan.durationDays,
                          repaymentEveryDays: evaluatedLoan.repaymentEveryDays,
                          fixedTotalReturnInr:
                              evaluatedLoan.effectiveModel === "FIXED_RETURN"
                                  ? evaluatedLoan.finalTotalPayableInr
                                  : undefined,
                          frequency: evaluatedLoan.frequency,
                          model: evaluatedLoan.effectiveModel,
                      }
                    : undefined,
        });

        if (!res.ok) {
            setError(res.error);
            return;
        }

        setState(res.state);
        clearAllFieldsAndDraft();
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
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={handleBack}
                            title="Go back (your entered data is automatically saved)"
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
                                isDark
                                    ? "border-white/10 bg-white/[0.05] hover:bg-white/[0.1]"
                                    : "border-black/10 bg-white hover:bg-black/[0.04]"
                            }`}
                        >
                            <ArrowLeft className="h-4 w-4" />
                        </button>
                        <div>
                            <h1 className="text-xl font-semibold">
                                {voidTargetId ? t.reissueIdBtn : t.addCustomer}
                            </h1>
                            <p className={`text-xs ${mutedCls}`}>{t.customersSubtitle}</p>
                        </div>
                    </div>

                    {hasAnyDraftData && (
                        <button
                            type="button"
                            onClick={clearAllFieldsAndDraft}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                                isDark
                                    ? "border-white/15 bg-white/5 text-[#9aa0a6] hover:text-white"
                                    : "border-black/15 bg-white text-[#5f6368] hover:text-[#202124]"
                            }`}
                        >
                            <RotateCcw className="h-3 w-3" />
                            Clear Draft
                        </button>
                    )}
                </div>

                {draftRestored && (
                    <div
                        className={`mb-4 flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ${
                            isDark
                                ? "border-[#8ab4f8]/30 bg-[#8ab4f8]/10 text-[#8ab4f8]"
                                : "border-[#1a73e8]/25 bg-[#e8f0fe] text-[#1a73e8]"
                        }`}
                    >
                        <span>Your previously filled details were restored automatically.</span>
                        <button
                            type="button"
                            onClick={() => setDraftRestored(false)}
                            className="font-semibold underline"
                        >
                            OK
                        </button>
                    </div>
                )}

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
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <UserPlus className="h-5 w-5 text-[#1a73e8]" />
                            <h2 className="text-base font-semibold">{t.kycDetails}</h2>
                        </div>
                        {hasAnyDraftData && (
                            <span className={`text-[11px] ${mutedCls}`}>Draft auto-saved</span>
                        )}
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
                        placeholder={`${t.email} (Optional)`}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                    />

                    {/* Structured Address (all optional/skippable) */}
                    <div className="space-y-2.5">
                        <input
                            type="text"
                            placeholder={`${t.streetAddress} (Optional)`}
                            value={streetAddress}
                            onChange={(e) => setStreetAddress(e.target.value)}
                            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                        />
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                            <input
                                type="text"
                                placeholder={`${t.cityLabel} (Optional)`}
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                            />
                            <input
                                type="text"
                                placeholder={`${t.stateLabel} (Optional)`}
                                value={stateName}
                                onChange={(e) => setStateName(e.target.value)}
                                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                            />
                            <input
                                type="text"
                                placeholder={`${t.pincodeLabel} (Optional)`}
                                maxLength={6}
                                value={pincode}
                                onChange={(e) => setPincode(e.target.value)}
                                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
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

                    {/* Photos (Optional) */}
                    <div className="grid gap-3 sm:grid-cols-2">
                        <PhotoCaptureInput
                            label={`${t.customerFacePhoto} (Optional)`}
                            value={facePhoto}
                            onChange={setFacePhoto}
                            captureMode="user"
                            isDark={isDark}
                            clickLabel={t.takePhoto}
                            uploadLabel={t.uploadPhoto}
                        />
                        <PhotoCaptureInput
                            label={`${t.aadhaarIdPhoto} (Optional)`}
                            value={idPhoto}
                            onChange={setIdPhoto}
                            captureMode="environment"
                            isDark={isDark}
                            clickLabel={t.takePhoto}
                            uploadLabel={t.uploadPhoto}
                        />
                    </div>

                    {/* Witness / Guarantor Section — Completely Skippable */}
                    <div
                        className={`space-y-3 rounded-2xl border p-4 ${
                            isDark
                                ? "border-white/10 bg-white/[0.03]"
                                : "border-black/10 bg-[#f8f9fa]"
                        }`}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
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
                                        ? isDark
                                            ? "border border-white/15 bg-white/10 text-[#e8eaed]"
                                            : "border border-black/15 bg-white text-[#202124]"
                                        : isDark
                                          ? "border border-[#8ab4f8]/30 bg-[#8ab4f8]/10 text-[#8ab4f8]"
                                          : "border border-[#1a73e8]/30 bg-[#e8f0fe] text-[#1a73e8]"
                                }`}
                            >
                                {includeWitness ? "Skip Witness" : `+ ${t.addWitnessToggle}`}
                            </button>
                        </div>

                        {includeWitness && (
                            <div className="space-y-3 pt-1">
                                <p className={`text-[11px] ${mutedCls}`}>
                                    Every witness field below is optional — fill only what you have or skip any box.
                                </p>
                                <div className="grid gap-2.5 sm:grid-cols-2">
                                    <input
                                        type="text"
                                        placeholder={`${t.witnessFullName} (Optional)`}
                                        value={witnessName}
                                        onChange={(e) => setWitnessName(e.target.value)}
                                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                    />
                                    <input
                                        type="tel"
                                        placeholder={`${t.witnessMobile} (Optional)`}
                                        maxLength={15}
                                        value={witnessMobile}
                                        onChange={(e) => setWitnessMobile(e.target.value)}
                                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                    />
                                </div>

                                <div className="grid gap-2.5 sm:grid-cols-2">
                                    <input
                                        type="text"
                                        placeholder={`${t.witnessAadhaar} (Optional)`}
                                        maxLength={14}
                                        value={witnessAadhaar}
                                        onChange={(e) => setWitnessAadhaar(e.target.value)}
                                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                    />
                                    <input
                                        type="text"
                                        placeholder={`${t.witnessAddress} (Optional)`}
                                        value={witnessAddress}
                                        onChange={(e) => setWitnessAddress(e.target.value)}
                                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls}`}
                                    />
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <PhotoCaptureInput
                                        label={`${t.witnessPhoto} (Optional)`}
                                        value={witnessPhoto}
                                        onChange={setWitnessPhoto}
                                        captureMode="user"
                                        isDark={isDark}
                                        clickLabel={t.takePhoto}
                                        uploadLabel={t.uploadPhoto}
                                    />
                                    <PhotoCaptureInput
                                        label={`${t.witnessIdPhoto} (Optional)`}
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

                    {/* Loan & Auto-EMI (Optional) */}
                    {!voidTargetId && (
                        <LoanCalculatorFields
                            draft={loanDraft}
                            onChange={setLoanDraft}
                            isDark={isDark}
                            compact
                            title={t.loanDetailsTitle}
                        />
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
