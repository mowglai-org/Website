"use client";

import {
    CheckCircle2,
    Keyboard,
    Play,
    RotateCcw,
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

const TABS: Array<{ key: IntakeTabKey; num: string; label: string }> = [
    { key: "personal", num: "1", label: "Personal Information" },
    { key: "asset", num: "2", label: "Asset Information" },
    { key: "official", num: "3", label: "Official Information" },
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
    const progressPct = Math.round((verifiedCount / FIELD_DEFINITIONS.length) * 100);

    const tabCount = (tab: IntakeTabKey) => {
        const defs = FIELD_DEFINITIONS.filter((d) => d.tab === tab);
        const done = defs.filter((d) => fieldStatuses[d.key].status === "verified").length;
        return `${done}/${defs.length}`;
    };

    const focusedCheck = fieldStatuses[focusedField];
    const focusedVal = formValues[focusedField];
    const focusedExpected = activeRecord.fields[focusedField];
    const focusedRemaining = Math.max(0, focusedExpected.length - focusedVal.length);

    return (
        <section className="flex h-full flex-col overflow-hidden bg-white">
            {/* Slim 40px Action Toolbar */}
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F1F5F9] px-4">
                <div className="inline-flex rounded border border-[#E2E8F0] bg-white p-0.5 text-[11px]">
                    <button
                        type="button"
                        onClick={() => onChangeEntryMode("manual")}
                        className={`rounded-sm px-2.5 py-1 font-medium transition ${
                            entryMode === "manual"
                                ? "bg-[#0F172A] text-white"
                                : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        Manual Entry
                    </button>
                    <button
                        type="button"
                        onClick={() => onChangeEntryMode("assist")}
                        className={`rounded-sm px-2.5 py-1 font-medium transition ${
                            entryMode === "assist"
                                ? "bg-[#0F172A] text-white"
                                : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        Auto-Assist &amp; Virtual Keyboard
                    </button>
                </div>

                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={onToggleAutoTypeCurrentTab}
                        className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium transition ${
                            autoTyping
                                ? "border-amber-300 bg-amber-50 text-amber-800"
                                : "border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                        {autoTyping ? (
                            <>
                                <Square className="h-3 w-3" />
                                Stop
                            </>
                        ) : (
                            <>
                                <Play className="h-3 w-3" />
                                Auto-Fill Tab
                            </>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={onToggleKeyboard}
                        className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium transition ${
                            showKeyboard
                                ? "border-[#0F172A] bg-[#0F172A] text-white"
                                : "border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                        <Keyboard className="h-3 w-3" />
                        <span className="hidden sm:inline">Toggle Keyboard</span>
                    </button>

                    <button
                        type="button"
                        onClick={onClearTab}
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        title="Reset Tab"
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>

            {/* Clean Underline Sub-Tabs (36px) */}
            <div className="flex h-9 shrink-0 items-center gap-6 border-b border-[#E2E8F0] bg-white px-4">
                {TABS.map((tab) => {
                    const active = activeTab === tab.key;
                    return (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => onSelectTab(tab.key)}
                            className={`flex h-full items-center gap-1.5 border-b-2 text-xs font-medium tracking-[-0.01em] transition ${
                                active
                                    ? "border-[#0F172A] text-[#0F172A]"
                                    : "border-transparent text-slate-500 hover:text-slate-800"
                            }`}
                        >
                            <span>
                                {tab.num}. {tab.label}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">
                                ({tabCount(tab.key)})
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Scrollable 2x2 Form Grid + Live Diff Bar */}
            <div className="flex-1 overflow-y-auto p-4">
                <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                    {activeTabDefs.map((def) => {
                        const val = formValues[def.key];
                        const check = fieldStatuses[def.key];
                        const isMismatch = check.status === "mismatch";
                        const isVerified = check.status === "verified";

                        return (
                            <div key={def.key} className="space-y-1">
                                <div className="flex items-center justify-between">
                                    <label className="text-[12px] font-medium tracking-[-0.01em] text-[#334155]">
                                        {def.label}
                                    </label>
                                    {isVerified ? (
                                        <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#059669]">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            Verified
                                        </span>
                                    ) : (
                                        <span className="font-mono text-[10px] text-slate-400">
                                            {def.ruleHint}
                                        </span>
                                    )}
                                </div>

                                <input
                                    type="text"
                                    value={val}
                                    placeholder={def.placeholder}
                                    onFocus={() => onFocusField(def.key)}
                                    onChange={(e) => onFieldChange(def.key, e.target.value)}
                                    spellCheck={false}
                                    autoComplete="off"
                                    className={`h-9 w-full rounded-md border bg-white px-3 font-mono text-[13px] text-slate-900 outline-none transition placeholder:text-slate-400 ${
                                        isMismatch
                                            ? "border-[#DC2626] bg-[#FEF2F2] focus:ring-2 focus:ring-[#DC2626]/20"
                                            : isVerified
                                              ? "border-[#059669] bg-[#ECFDF5]/40 focus:ring-2 focus:ring-[#059669]/20"
                                              : "border-slate-300 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                                    }`}
                                />
                            </div>
                        );
                    })}
                </div>

                {/* Live Character-by-Character QA Diff Strip (28px height below focused input) */}
                <div className="mt-4">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                            Live Keystroke Inspector:{" "}
                            <strong className="text-slate-700">{activeFieldDef.label}</strong>
                        </span>
                        {focusedCheck.status === "mismatch" && (
                            <span className="font-mono font-semibold text-[#DC2626]">
                                {focusedCheck.message}
                            </span>
                        )}
                        {focusedCheck.status !== "mismatch" && focusedCheck.whitespaceIssue && (
                            <span className="font-mono font-medium text-amber-700">
                                {focusedCheck.whitespaceIssue}
                            </span>
                        )}
                    </div>

                    <div
                        className={`flex min-h-[28px] items-center overflow-x-auto rounded-md border px-2.5 py-1 font-mono text-[13px] ${
                            focusedCheck.status === "mismatch"
                                ? "border-[#FCA5A5] bg-[#FEF2F2]"
                                : focusedCheck.status === "verified" ||
                                    focusedCheck.status === "matching"
                                  ? "border-[#A7F3D0] bg-[#ECFDF5]"
                                  : "border-[#E2E8F0] bg-[#F8FAFC]"
                        }`}
                    >
                        {focusedCheck.charDiffs.length === 0 ? (
                            <span className="text-xs text-slate-400">
                                Ready for character-by-character verification...
                            </span>
                        ) : (
                            <div className="flex flex-wrap items-center">
                                {focusedCheck.charDiffs.map((cell) => (
                                    <span
                                        key={cell.index}
                                        className={
                                            cell.match
                                                ? "text-[#059669]"
                                                : "rounded-sm bg-[#FEE2E2] px-0.5 font-bold text-[#DC2626] underline decoration-[#DC2626]"
                                        }
                                    >
                                        {cell.actual === " " ? "\u00A0" : cell.actual}
                                    </span>
                                ))}
                                {focusedRemaining > 0 && (
                                    <span className="ml-0.5 text-slate-400">
                                        {"·".repeat(Math.min(20, focusedRemaining))}
                                    </span>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Collapsible Virtual On-Screen Keyboard */}
            {(showKeyboard || entryMode === "assist") && (
                <VirtualKeyboard
                    lastKey={lastKey}
                    lastKeyMismatch={lastKeyMismatch}
                    autoTyping={autoTyping}
                    activeFieldLabel={activeFieldDef.label}
                    onVirtualKeyPress={onVirtualKeyPress}
                />
            )}

            {/* Form Footer Bar (44px) */}
            <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4">
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                            <div
                                className="h-full bg-[#059669] transition-all"
                                style={{ width: `${progressPct}%` }}
                            />
                        </div>
                        <span className="font-mono text-[11px] font-medium text-slate-600">
                            {verifiedCount} / 12 Verified
                        </span>
                    </div>
                    <span className="hidden font-mono text-[11px] text-slate-500 sm:inline">
                        Typos Intercepted:{" "}
                        <strong className={typosCaughtInRecord > 0 ? "text-[#DC2626]" : "text-slate-700"}>
                            {typosCaughtInRecord}
                        </strong>
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={activeTabIndex <= 0}
                        onClick={() => onSelectTab(TABS[activeTabIndex - 1].key)}
                        className="h-7 rounded border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                        Previous
                    </button>
                    <button
                        type="button"
                        disabled={activeTabIndex >= TABS.length - 1}
                        onClick={() => onSelectTab(TABS[activeTabIndex + 1].key)}
                        className="h-7 rounded border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                        Next
                    </button>

                    {!allVerified && (
                        <button
                            type="button"
                            onClick={onQuickFillRemaining}
                            className="hidden h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
                        >
                            <Sparkles className="h-3 w-3 text-amber-600" />
                            Quick-Fill
                        </button>
                    )}

                    <button
                        type="button"
                        disabled={!allVerified}
                        onClick={onCommitRecord}
                        className="h-7 rounded bg-[#0F172A] px-3 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                        Verify &amp; Commit Record
                    </button>
                </div>
            </div>
        </section>
    );
}
