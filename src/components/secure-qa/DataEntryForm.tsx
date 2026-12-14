"use client";

import {
    AlertCircle,
    CheckCircle2,
    Play,
    RotateCcw,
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
    { key: "personal", num: "1", label: "Personal Info" },
    { key: "asset", num: "2", label: "Asset Info" },
    { key: "official", num: "3", label: "Official Info" },
];

interface DataEntryFormProps {
    activeTab: IntakeTabKey;
    onSelectTab: (tab: IntakeTabKey) => void;
    entryMode: "manual" | "assist";
    onChangeEntryMode: (mode: "manual" | "assist") => void;
    autoTyping: boolean;
    onToggleAutoTypeCurrentTab: () => void;
    onClearTab: () => void;
    formValues: MortgageRecordFields;
    fieldStatuses: Record<MortgageFieldKey, CharValidationResult>;
    focusedField: MortgageFieldKey;
    onFocusField: (field: MortgageFieldKey) => void;
    onFieldChange: (field: MortgageFieldKey, value: string) => void;
    lastKey: string | null;
    lastKeyMismatch: boolean;
    onVirtualKeyPress: (key: string) => void;
    verifiedCount: number;
    onCommitRecord: () => void;
    activeRecord?: MortgageRecord;
}

export function DataEntryForm({
    activeTab,
    onSelectTab,
    entryMode,
    onChangeEntryMode,
    autoTyping,
    onToggleAutoTypeCurrentTab,
    onClearTab,
    formValues,
    fieldStatuses,
    focusedField,
    onFocusField,
    onFieldChange,
    lastKey,
    lastKeyMismatch,
    onVirtualKeyPress,
    verifiedCount,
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
                        onClick={onClearTab}
                        className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                        title="Reset Tab"
                    >
                        <RotateCcw className="h-3 w-3" />
                        <span>Reset</span>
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

            {/* Clean, Spacious 2x2 Form Grid with Smart Inline Typo Callouts */}
            <div className="flex-1 overflow-y-auto p-5">
                <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    {activeTabDefs.map((def) => {
                        const val = formValues[def.key];
                        const check = fieldStatuses[def.key];
                        const isMismatch = check.status === "mismatch";
                        const isVerified = check.status === "verified";

                        return (
                            <div key={def.key} className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <label className="text-[12px] font-medium tracking-[-0.01em] text-[#334155]">
                                        {def.label}
                                    </label>
                                    {isVerified && (
                                        <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#059669]">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            Verified
                                        </span>
                                    )}
                                </div>

                                <input
                                    type="text"
                                    value={val}
                                    onFocus={() => onFocusField(def.key)}
                                    onChange={(e) => onFieldChange(def.key, e.target.value)}
                                    spellCheck={false}
                                    autoComplete="off"
                                    className={`h-9 w-full rounded-md border px-3 font-mono text-[13px] text-slate-900 outline-none transition ${
                                        isMismatch
                                            ? "border-red-600 bg-red-50/40 focus:ring-2 focus:ring-red-600/20"
                                            : isVerified
                                              ? "border-[#059669] bg-[#ECFDF5]/40 focus:ring-2 focus:ring-[#059669]/20"
                                              : "border-slate-300 bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                                    }`}
                                />

                                {/* Smart Inline Typo Callout — only shown when a wrong letter or whitespace issue occurs */}
                                {isMismatch && (
                                    <div className="flex items-center gap-1.5 rounded border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700">
                                        <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                                        <span className="font-mono">
                                            Wrong letter at char {check.mismatchIndex + 1}: typed{" "}
                                            <strong>&lsquo;{check.typedChar}&rsquo;</strong>, expected{" "}
                                            <strong>&lsquo;{check.expectedChar}&rsquo;</strong>
                                        </span>
                                    </div>
                                )}

                                {!isMismatch && check.whitespaceIssue && (
                                    <div className="flex items-center gap-1.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">
                                        <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                                        <span>{check.whitespaceIssue}</span>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Virtual On-Screen Keyboard — automatically shown in Auto-Assist mode */}
            {entryMode === "assist" && (
                <VirtualKeyboard
                    lastKey={lastKey}
                    lastKeyMismatch={lastKeyMismatch}
                    autoTyping={autoTyping}
                    activeFieldLabel={activeFieldDef.label}
                    onVirtualKeyPress={onVirtualKeyPress}
                />
            )}

            {/* Bottom Action Bar (44px) */}
            <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4">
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
                    <button
                        type="button"
                        disabled={!allVerified}
                        onClick={onCommitRecord}
                        className="h-7 rounded bg-[#0F172A] px-3 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                        Verify &amp; Save Record
                    </button>
                </div>
            </div>
        </section>
    );
}
