"use client";

import { useId } from "react";
import {
    AlertCircle,
    AlertTriangle,
    Archive,
    CheckCircle2,
    FilePlus2,
    Info,
    Keyboard,
    Lock,
    Play,
    Save,
    Square,
    Trash2,
    Undo2,
    X,
} from "lucide-react";
import { KYC_FIELDS } from "@/lib/secure-qa/kycSchema";
import { KycFieldCheck, NormalizedRecord } from "@/lib/secure-qa/kycNormalizer";
import {
    KycEntryValues,
    KycFieldKey,
    KycSourceImage,
    KycSummaryRow,
} from "@/lib/secure-qa/kycTypes";
import { isPiiField } from "@/lib/secure-qa/securityPolicy";
import { KycSummaryTable } from "./KycSummaryTable";
import { VirtualKeyboard } from "./VirtualKeyboard";

export interface KycFormActions {
    onNew: () => void;
    onSave: () => void;
    onDelete: () => void;
    onCancel: () => void;
    onClose: () => void;
    onBackup: () => void;
}

export interface DataEntryFormProps {
    image: KycSourceImage;
    normalized: NormalizedRecord;
    view: "entry" | "summary";
    onChangeView: (view: "entry" | "summary") => void;
    entryMode: "manual" | "assist";
    onChangeEntryMode: (mode: "manual" | "assist") => void;
    autoTyping: boolean;
    onToggleAutoFill: () => void;
    formValues: KycEntryValues;
    fieldChecks: Record<KycFieldKey, KycFieldCheck>;
    focusedField: KycFieldKey;
    onFocusField: (field: KycFieldKey) => void;
    onFieldChange: (field: KycFieldKey, value: string) => void;
    lastKey: string | null;
    lastKeyMismatch: boolean;
    onVirtualKeyPress: (key: string) => void;
    verifiedCount: number;
    summaryRows: readonly KycSummaryRow[];
    actions: KycFormActions;
    /** Blur PII inputs (capture guard engaged). */
    masked?: boolean;
    /** Force PII fields to virtual-keyboard-only input. */
    hardwareInputLocked?: boolean;
    onHardwareInputBlocked?: (field: KycFieldKey, key: string) => void;
}

// Keys that only move focus / navigate and are therefore allowed on locked fields.
const NAV_KEYS = new Set(["Tab", "Shift", "ArrowLeft", "ArrowRight", "Home", "End", "Escape"]);

const COLUMNS = [1, 2, 3] as const;

export function DataEntryForm({
    image,
    normalized,
    view,
    onChangeView,
    entryMode,
    onChangeEntryMode,
    autoTyping,
    onToggleAutoFill,
    formValues,
    fieldChecks,
    focusedField,
    onFocusField,
    onFieldChange,
    lastKey,
    lastKeyMismatch,
    onVirtualKeyPress,
    verifiedCount,
    summaryRows,
    actions,
    masked = false,
    hardwareInputLocked = false,
    onHardwareInputBlocked,
}: DataEntryFormProps) {
    const uid = useId();
    const total = KYC_FIELDS.length;
    const allVerified = verifiedCount === total;
    const progressPct = Math.round((verifiedCount / total) * 100);

    const focusedDef = KYC_FIELDS.find((d) => d.key === focusedField) ?? KYC_FIELDS[0];
    const focusedCheck = fieldChecks[focusedField];
    const focusedNorm = normalized[focusedField];
    const focusedIsLocked = hardwareInputLocked && isPiiField(focusedField);
    const showKeyboard = view === "entry" && (entryMode === "assist" || focusedIsLocked);

    const renderField = (key: KycFieldKey) => {
        const def = KYC_FIELDS.find((d) => d.key === key)!;
        const check = fieldChecks[key];
        const isMismatch = check.status === "mismatch";
        const isVerified = check.status === "verified";
        const pii = isPiiField(key);
        const locked = hardwareInputLocked && pii;
        const focused = focusedField === key;

        return (
            <div key={key} className="min-w-0">
                <label
                    htmlFor={`${uid}-${key}`}
                    className="mb-0.5 flex items-baseline justify-between gap-2 text-[11px] leading-tight text-[#334155]"
                    title={def.ruleHint}
                >
                    <span className="flex min-w-0 items-center gap-1 truncate font-medium">
                        {def.label}
                        {locked && <Keyboard className="h-2.5 w-2.5 shrink-0 text-slate-400" />}
                    </span>
                    <span className="shrink-0 font-mono text-[9px] text-slate-400">{def.ruleHint}</span>
                </label>
                <div className="min-w-0">
                    <div className="relative">
                        <input
                            id={`${uid}-${key}`}
                            data-field={key}
                            type="text"
                            value={formValues[key]}
                            readOnly={locked}
                            inputMode={locked ? "none" : undefined}
                            onFocus={() => onFocusField(key)}
                            onChange={(e) => {
                                if (!locked) onFieldChange(key, e.target.value);
                            }}
                            onKeyDown={(e) => {
                                if (!locked || NAV_KEYS.has(e.key)) return;
                                if (e.metaKey || e.ctrlKey) return; // handled by global guard
                                e.preventDefault();
                                onHardwareInputBlocked?.(key, e.key);
                            }}
                            spellCheck={false}
                            autoComplete="off"
                            className={`h-7 w-full rounded border px-2 pr-6 font-mono text-[12px] text-slate-900 outline-none transition ${
                                masked && pii ? "blur-[16px] " : ""
                            }${locked ? "cursor-default caret-transparent " : ""}${
                                isMismatch
                                    ? "border-red-600 bg-red-50/50 focus:ring-2 focus:ring-red-600/20"
                                    : isVerified
                                      ? "border-[#059669] bg-[#ECFDF5]/50 focus:ring-2 focus:ring-[#059669]/20"
                                      : focused
                                        ? "border-[#2563EB] bg-white ring-2 ring-[#2563EB]/20"
                                        : "border-slate-300 bg-white"
                            }`}
                        />
                        {isVerified && (
                            <CheckCircle2 className="pointer-events-none absolute right-1.5 top-1.5 h-3.5 w-3.5 text-[#059669]" />
                        )}
                        {isMismatch && (
                            <AlertCircle className="pointer-events-none absolute right-1.5 top-1.5 h-3.5 w-3.5 text-red-600" />
                        )}
                    </div>
                    {isMismatch && (
                        <p className="mt-0.5 truncate font-mono text-[10px] font-medium text-red-700" title={check.message}>
                            {check.message}
                        </p>
                    )}
                </div>
            </div>
        );
    };

    return (
        <section className="flex h-full flex-col overflow-hidden bg-white">
            {/* Title + view tabs + mode toggle */}
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F1F5F9] px-3">
                <div className="flex h-full items-center gap-4">
                    {(["entry", "summary"] as const).map((v) => (
                        <button
                            key={v}
                            type="button"
                            onClick={() => onChangeView(v)}
                            className={`flex h-full items-center border-b-2 text-[11px] font-semibold uppercase tracking-wide transition ${
                                view === v
                                    ? "border-[#0F172A] text-[#0F172A]"
                                    : "border-transparent text-slate-500 hover:text-slate-800"
                            }`}
                        >
                            {v === "entry" ? "Banking Information" : `Summary (${summaryRows.length})`}
                        </button>
                    ))}
                </div>

                {view === "entry" && (
                    <div className="flex items-center gap-1.5">
                        <div className="inline-flex rounded border border-[#E2E8F0] bg-white p-0.5 text-[11px]">
                            {(["manual", "assist"] as const).map((m) => (
                                <button
                                    key={m}
                                    type="button"
                                    onClick={() => onChangeEntryMode(m)}
                                    className={`rounded-sm px-2 py-0.5 font-medium transition ${
                                        entryMode === m
                                            ? "bg-[#0F172A] text-white"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}
                                >
                                    {m === "manual" ? "Manual" : "Auto-Assist & Virtual Keyboard"}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            onClick={onToggleAutoFill}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition ${
                                autoTyping
                                    ? "border-amber-300 bg-amber-50 text-amber-800"
                                    : "border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                        >
                            {autoTyping ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                            {autoTyping ? "Stop" : "Auto-Fill"}
                        </button>
                    </div>
                )}
            </div>

            {view === "summary" ? (
                <div className="flex-1 overflow-auto">
                    <KycSummaryTable rows={summaryRows} />
                </div>
            ) : (
                <>
                    {/* 3-column Banking Information grid */}
                    <div className="flex-1 overflow-y-auto px-4 py-3">
                        <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
                            {COLUMNS.map((col) => (
                                <div key={col} className="min-w-0 space-y-2">
                                    {col === 1 && (
                                        <div className="min-w-0">
                                            <span className="mb-0.5 block text-[11px] font-medium leading-tight text-[#334155]">
                                                Image Name
                                            </span>
                                            <div className="flex h-7 items-center gap-1.5 rounded border border-slate-200 bg-slate-100 px-2 font-mono text-[11px] text-slate-600">
                                                <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                                                <span className="truncate">{image.imageName}</span>
                                            </div>
                                        </div>
                                    )}
                                    {KYC_FIELDS.filter((d) => d.column === col).map((d) => renderField(d.key))}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Guidance banner for the focused field */}
                    <div className="shrink-0 space-y-1 border-t border-[#E2E8F0] px-4 py-1.5">
                        {focusedCheck.status === "mismatch" ? (
                            <div className="flex items-center gap-1.5 rounded border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700">
                                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                                <span className="font-mono">
                                    {focusedDef.label}: {focusedCheck.message}
                                </span>
                            </div>
                        ) : (
                            <div className="flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
                                <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="truncate">
                                    <strong className="text-slate-800">{focusedDef.label}</strong> —{" "}
                                    {focusedDef.ruleHint}
                                    {entryMode === "assist" && focusedNorm.applied.length > 0 && (
                                        <> • {focusedNorm.applied.join(" • ")}</>
                                    )}
                                    {entryMode === "assist" && (
                                        <>
                                            {" "}
                                            • Target:{" "}
                                            <code
                                                className={`rounded bg-white px-1 font-mono text-slate-900 ${
                                                    masked && isPiiField(focusedField) ? "blur-[16px]" : ""
                                                }`}
                                            >
                                                {focusedNorm.expected}
                                            </code>
                                        </>
                                    )}
                                </span>
                            </div>
                        )}
                        {focusedNorm.warnings.map((w) => (
                            <div
                                key={w}
                                className="flex items-center gap-1.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800"
                            >
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                                <span>Source issue: {w}</span>
                            </div>
                        ))}
                    </div>

                    {showKeyboard && (
                        <VirtualKeyboard
                            lastKey={lastKey}
                            lastKeyMismatch={lastKeyMismatch}
                            autoTyping={autoTyping}
                            activeFieldLabel={focusedDef.label}
                            caseAssist={entryMode === "assist"}
                            onVirtualKeyPress={onVirtualKeyPress}
                        />
                    )}
                </>
            )}

            {/* Desktop action bar: New / Save / Delete / Cancel / Close / Backup */}
            <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-3">
                <div className="flex items-center gap-2">
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full bg-[#059669] transition-all" style={{ width: `${progressPct}%` }} />
                    </div>
                    <span className="font-mono text-[11px] font-medium text-slate-600">
                        {verifiedCount}/{total}
                    </span>
                </div>

                <div className="flex items-center gap-1">
                    <ActionButton icon={FilePlus2} label="New" onClick={actions.onNew} title="Clear the form for this image" />
                    <ActionButton
                        icon={Save}
                        label="Save"
                        onClick={actions.onSave}
                        disabled={!allVerified || view !== "entry"}
                        primary
                        title={allVerified ? "Save verified record and load next image" : "All fields must be verified"}
                    />
                    <ActionButton icon={Trash2} label="Delete" onClick={actions.onDelete} danger title="Discard this image and load the next one" />
                    <ActionButton icon={Undo2} label="Cancel" onClick={actions.onCancel} title="Clear the focused field" />
                    <ActionButton icon={X} label="Close" onClick={actions.onClose} title="Close entry and show summary" />
                    <ActionButton icon={Archive} label="Backup" onClick={actions.onBackup} title="Download summary + audit CSV" />
                </div>
            </div>
        </section>
    );
}

interface ActionButtonProps {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    onClick: () => void;
    disabled?: boolean;
    primary?: boolean;
    danger?: boolean;
    title?: string;
}

function ActionButton({ icon: Icon, label, onClick, disabled, primary, danger, title }: ActionButtonProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            title={title}
            className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                primary
                    ? "border-[#0F172A] bg-[#0F172A] text-white hover:bg-slate-800"
                    : danger
                      ? "border-red-200 bg-white text-red-700 hover:bg-red-50"
                      : "border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50"
            }`}
        >
            <Icon className="h-3 w-3" />
            {label}
        </button>
    );
}
