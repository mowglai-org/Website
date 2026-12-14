"use client";

import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Eraser,
    Keyboard,
    Play,
    Sparkles,
    Square,
} from "lucide-react";
import { FIELD_DEFINITIONS } from "@/lib/secure-qa/records";
import {
    IntakeTabKey,
    MortgageFieldKey,
    MortgageRecord,
    MortgageRecordFields,
} from "@/lib/secure-qa/types";
import { CharValidationResult } from "@/lib/secure-qa/validator";
import { VirtualKeyboard } from "./VirtualKeyboard";

const TABS: Array<{ key: IntakeTabKey; label: string }> = [
    { key: "personal", label: "Personal Information" },
    { key: "asset", label: "Asset Information" },
    { key: "official", label: "Official Information" },
];

interface DataEntryFormProps {
    activeRecord: MortgageRecord;
    activeTab: IntakeTabKey;
    onSelectTab: (tab: IntakeTabKey) => void;
    entryMode: "manual" | "assist";
    onChangeEntryMode: (mode: "manual" | "assist") => void;
    showKeyboard: boolean;
    onToggleKeyboard: () => void;
    autoTyping: boolean;
    onToggleAutoTypeCurrentTab: () => void;
    onClearTab: () => void;
    onQuickFillRemaining: () => void;
    formValues: MortgageRecordFields;
    fieldStatuses: Record<MortgageFieldKey, CharValidationResult>;
    focusedField: MortgageFieldKey;
    onFocusField: (field: MortgageFieldKey) => void;
    onFieldChange: (field: MortgageFieldKey, value: string) => void;
    lastKey: string | null;
    lastKeyMismatch: boolean;
    onVirtualKeyPress: (key: string) => void;
    verifiedCount: number;
    typosCaughtInRecord: number;
    onCommitRecord: () => void;
}

export function DataEntryForm({
    activeRecord,
    activeTab,
    onSelectTab,
    entryMode,
    onChangeEntryMode,
    showKeyboard,
    onToggleKeyboard,
    autoTyping,
    onToggleAutoTypeCurrentTab,
    onClearTab,
    onQuickFillRemaining,
    formValues,
    fieldStatuses,
    focusedField,
    onFocusField,
    onFieldChange,
    lastKey,
    lastKeyMismatch,
    onVirtualKeyPress,
    verifiedCount,
    typosCaughtInRecord,
    onCommitRecord,
}: DataEntryFormProps) {
    const activeTabIndex = TABS.findIndex((t) => t.key === activeTab);
    const activeTabDefs = FIELD_DEFINITIONS.filter((d) => d.tab === activeTab);
    const activeFieldDef =
        FIELD_DEFINITIONS.find((d) => d.key === focusedField) || FIELD_DEFINITIONS[0];

    const allVerified = verifiedCount === FIELD_DEFINITIONS.length;

    const tabVerifiedCount = (tab: IntakeTabKey) => {
        const defs = FIELD_DEFINITIONS.filter((d) => d.tab === tab);
        const done = defs.filter((d) => fieldStatuses[d.key].status === "verified").length;
        return `${done}/${defs.length} Verified`;
    };

    return (
        <section className="rounded-xl border border-[#1E293B] bg-[#111827] p-4 shadow-xl sm:p-5">
            {/* Mode & Assist Toolbar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3.5">
                <div className="inline-flex rounded-lg border border-[#1E293B] bg-[#0B0F17] p-1 text-xs">
                    <button
                        type="button"
                        onClick={() => onChangeEntryMode("manual")}
                        className={`rounded-md px-3 py-1.5 font-semibold transition ${
                            entryMode === "manual"
                                ? "bg-[#10B981] text-[#0B0F17]"
                                : "text-slate-400 hover:text-white"
                        }`}
                    >
                        Manual Entry (Live Typo Guard)
                    </button>
                    <button
                        type="button"
                        onClick={() => onChangeEntryMode("assist")}
                        className={`rounded-md px-3 py-1.5 font-semibold transition ${
                            entryMode === "assist"
                                ? "bg-[#10B981] text-[#0B0F17]"
                                : "text-slate-400 hover:text-white"
                        }`}
                    >
                        Auto-Assist / On-Screen Keyboard
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={onToggleAutoTypeCurrentTab}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                            autoTyping
                                ? "bg-[#F59E0B] text-[#0B0F17]"
                                : "border border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/25"
                        }`}
                    >
                        {autoTyping ? (
                            <>
                                <Square className="h-3.5 w-3.5" />
                                Stop Auto-Type
                            </>
                        ) : (
                            <>
                                <Play className="h-3.5 w-3.5" />
                                Auto-Type Current Tab
                            </>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={onClearTab}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
                    >
                        <Eraser className="h-3.5 w-3.5" />
                        Clear Tab
                    </button>

                    <button
                        type="button"
                        onClick={onToggleKeyboard}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
                    >
                        <Keyboard className="h-3.5 w-3.5 text-[#10B981]" />
                        {showKeyboard ? "Hide Keys" : "Keys"}
                    </button>
                </div>
            </div>

            {/* 3 Structured Form Tabs */}
            <div className="mb-4 grid gap-2 sm:grid-cols-3">
                {TABS.map((tab) => {
                    const active = activeTab === tab.key;
                    return (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => onSelectTab(tab.key)}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                                active
                                    ? "border-[#10B981] bg-[#10B981]/15 text-[#10B981]"
                                    : "border-[#1E293B] bg-[#0B0F17] text-slate-400 hover:text-slate-200"
                            }`}
                        >
                            <span className="truncate">{tab.label}</span>
                            <span className="ml-2 shrink-0 rounded bg-[#111827] px-1.5 py-0.5 font-mono text-[10px]">
                                {tabVerifiedCount(tab.key)}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Form Fields with Real-Time Character Diff Bar */}
            <div className="grid gap-4 sm:grid-cols-2">
                {activeTabDefs.map((def) => {
                    const val = formValues[def.key];
                    const expected = activeRecord.fields[def.key];
                    const check = fieldStatuses[def.key];
                    const isFocused = focusedField === def.key;
                    const isMismatch = check.status === "mismatch";
                    const isVerified = check.status === "verified";
                    const isMatching = check.status === "matching";
                    const remainingLen = Math.max(0, expected.length - val.length);

                    return (
                        <div key={def.key} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                                <label className="font-semibold text-slate-200">
                                    {def.label}
                                </label>
                                {isVerified ? (
                                    <span className="rounded bg-[#10B981]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#10B981]">
                                        VERIFIED
                                    </span>
                                ) : (
                                    <span className="font-mono text-[10px] text-slate-500">
                                        {def.ruleHint}
                                    </span>
                                )}
                            </div>

                            <div className="relative">
                                <input
                                    type="text"
                                    value={val}
                                    placeholder={def.placeholder}
                                    onFocus={() => onFocusField(def.key)}
                                    onChange={(e) => onFieldChange(def.key, e.target.value)}
                                    spellCheck={false}
                                    autoComplete="off"
                                    className={`w-full rounded-xl border bg-[#0B0F17] px-3.5 py-2.5 pr-9 font-mono text-sm text-white outline-none transition ${
                                        isMismatch
                                            ? "border-[#EF4444] bg-[#EF44441A] ring-2 ring-[#EF4444]/30"
                                            : isVerified
                                              ? "border-[#10B981] ring-1 ring-[#10B981]/30"
                                              : isMatching
                                                ? "border-[#10B981]/50"
                                                : "border-[#1E293B] focus:border-slate-500"
                                    }`}
                                />
                                {isVerified && (
                                    <CheckCircle2 className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-[#10B981]" />
                                )}
                                {isMismatch && (
                                    <AlertTriangle className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-[#EF4444]" />
                                )}
                            </div>

                            {/* Live Visual Character Diff Bar (always shown on focused or mismatched field) */}
                            {(isFocused || isMismatch) && (
                                <div className="rounded-lg border border-[#1E293B] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs">
                                    <div className="flex flex-wrap items-center gap-0.5 break-all">
                                        {check.charDiffs.map((cell) => (
                                            <span
                                                key={cell.index}
                                                className={
                                                    cell.match
                                                        ? "text-[#10B981]"
                                                        : "rounded bg-[#EF44441A] px-0.5 font-bold text-[#EF4444] underline decoration-[#EF4444] decoration-2"
                                                }
                                            >
                                                {cell.actual === " " ? "\u00A0" : cell.actual}
                                            </span>
                                        ))}
                                        {remainingLen > 0 && (
                                            <span className="text-slate-600">
                                                {"•".repeat(Math.min(18, remainingLen))}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Inline Callout */}
                            <div className="min-h-[16px] font-mono text-[11px]">
                                {isMismatch && (
                                    <p className="font-semibold text-[#EF4444]">{check.message}</p>
                                )}
                                {!isMismatch && check.whitespaceIssue && (
                                    <p className="text-[#F59E0B]">{check.whitespaceIssue}</p>
                                )}
                                {isMatching && !check.whitespaceIssue && (
                                    <p className="text-slate-400">{check.message}</p>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Interactive Virtual Keyboard */}
            {(showKeyboard || entryMode === "assist") && (
                <div className="mt-4">
                    <VirtualKeyboard
                        lastKey={lastKey}
                        lastKeyMismatch={lastKeyMismatch}
                        autoTyping={autoTyping}
                        activeFieldLabel={activeFieldDef.label}
                        onVirtualKeyPress={onVirtualKeyPress}
                    />
                </div>
            )}

            {/* Tab Navigation & Record Commit Bar */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#1E293B] pt-4">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={activeTabIndex <= 0}
                        onClick={() => onSelectTab(TABS[activeTabIndex - 1].key)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#0B0F17] px-3 py-2 text-xs font-medium text-slate-300 disabled:opacity-40"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Previous Tab
                    </button>
                    <button
                        type="button"
                        disabled={activeTabIndex >= TABS.length - 1}
                        onClick={() => onSelectTab(TABS[activeTabIndex + 1].key)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#0B0F17] px-3 py-2 text-xs font-medium text-slate-300 disabled:opacity-40"
                    >
                        Next Tab
                        <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-400">
                        {verifiedCount}/12 • Typos: <strong className="text-[#EF4444]">{typosCaughtInRecord}</strong>
                    </span>

                    {!allVerified && (
                        <button
                            type="button"
                            onClick={onQuickFillRemaining}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs font-semibold text-[#F59E0B] transition hover:bg-[#F59E0B]/20"
                        >
                            <Sparkles className="h-3.5 w-3.5" />
                            Demo Quick-Fill Remaining
                        </button>
                    )}

                    <button
                        type="button"
                        disabled={!allVerified}
                        onClick={onCommitRecord}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                            allVerified
                                ? "bg-[#10B981] text-[#0B0F17] hover:opacity-90"
                                : "cursor-not-allowed border border-[#1E293B] bg-[#0B0F17] text-slate-500"
                        }`}
                    >
                        <CheckCircle2 className="h-4 w-4" />
                        Verify &amp; Commit Record
                    </button>
                </div>
            </div>
        </section>
    );
}
