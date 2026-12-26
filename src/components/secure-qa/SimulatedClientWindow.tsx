"use client";

import { Monitor } from "lucide-react";
import { KYC_FIELDS } from "@/lib/secure-qa/kycSchema";
import { KycEntryValues, KycFieldKey } from "@/lib/secure-qa/kycTypes";

interface SimulatedClientWindowProps {
    imageName: string;
    values: KycEntryValues;
    activeFieldKey: KycFieldKey | null;
    invalidFieldKey: KycFieldKey | null;
    onFieldEdit: (key: KycFieldKey, nextVal: string) => void;
    onSaveRecord?: () => void;
    saveModalOpen?: boolean;
    onDismissSaveModal?: () => void;
    compact?: boolean;
}

export function SimulatedClientWindow({
    imageName,
    values,
    activeFieldKey,
    invalidFieldKey,
    onFieldEdit,
    onSaveRecord,
    saveModalOpen = false,
    onDismissSaveModal,
    compact = false,
}: SimulatedClientWindowProps) {
    const col1 = KYC_FIELDS.filter((f) => f.column === 1);
    const col2 = KYC_FIELDS.filter((f) => f.column === 2);
    const col3 = KYC_FIELDS.filter((f) => f.column === 3);

    return (
        <div className="flex h-full flex-col overflow-hidden border border-[#1E3A8A]/30 bg-[#EFF6FF] text-slate-900">
            {/* Classic Blue Legacy Desktop Window Title Bar */}
            <div className="flex h-9 shrink-0 items-center justify-between bg-[#1D4ED8] px-3 text-white">
                <div className="flex items-center gap-2">
                    <Monitor className="h-3.5 w-3.5 text-blue-200" />
                    <span className="font-mono text-xs font-semibold tracking-wide">
                        BANKING INFORMATION — Legacy Client Portal
                    </span>
                </div>
                <span className="rounded bg-blue-900/60 px-2 py-0.5 font-mono text-[10px] text-blue-100">
                    Image: {imageName}
                </span>
            </div>

            {/* 3-Column Banking Information Form */}
            <div className="flex-1 overflow-auto p-3 sm:p-4">
                <div
                    className={`grid gap-3 ${
                        compact ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1 md:grid-cols-3"
                    }`}
                >
                    {[col1, col2, col3].map((cols, colIdx) => (
                        <div
                            key={colIdx}
                            className="space-y-2 rounded border border-blue-200 bg-white p-3 shadow-sm"
                        >
                            {colIdx === 0 && (
                                <div className="space-y-0.5">
                                    <label className="block text-[10px] font-semibold uppercase text-blue-900/70">
                                        Image Name
                                    </label>
                                    <input
                                        type="text"
                                        readOnly
                                        value={imageName}
                                        className="h-7 w-full rounded border border-blue-200 bg-blue-50/70 px-2 font-mono text-[11px] text-blue-950"
                                    />
                                </div>
                            )}

                            {cols.map((field) => {
                                const isActive = activeFieldKey === field.key;
                                const isInvalid = invalidFieldKey === field.key;
                                return (
                                    <div key={field.key} className="space-y-0.5">
                                        <label className="block text-[10px] font-semibold uppercase text-slate-600">
                                            {field.label}
                                        </label>
                                        <input
                                            type="text"
                                            value={values[field.key]}
                                            onChange={(e) => onFieldEdit(field.key, e.target.value)}
                                            className={`h-7 w-full rounded border px-2 font-mono text-[11px] outline-none transition ${
                                                isInvalid
                                                    ? "border-red-600 bg-red-50 text-red-900 ring-2 ring-red-500/30"
                                                    : isActive
                                                      ? "border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500/30"
                                                      : "border-slate-300 bg-white text-slate-900 focus:border-blue-600"
                                            }`}
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>

                {/* Classic WinForms Action Bar (Save / Backup — leaving empty bottom-right margin for Pill) */}
                {onSaveRecord && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-blue-200 bg-white px-3 py-2">
                        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
                            <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-blue-900">
                                ENTRY
                            </span>
                            <span className="rounded px-2 py-0.5 text-slate-500">SUMMARY</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={onSaveRecord}
                                className="rounded bg-[#1D4ED8] px-3 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                            >
                                Save
                            </button>
                            <span className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                                Backup
                            </span>
                        </div>
                    </div>
                )}
            </div>

            {/* WinForms "Data Saved Successfully" Modal */}
            {saveModalOpen && (
                <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
                    <div className="w-72 rounded border border-slate-300 bg-white p-4 shadow-xl">
                        <p className="text-xs font-bold text-slate-900">Banking Information</p>
                        <p className="mt-2 text-xs text-slate-700">Data Saved Successfully</p>
                        <div className="mt-4 flex justify-end">
                            <button
                                type="button"
                                onClick={onDismissSaveModal}
                                className="rounded bg-[#1D4ED8] px-4 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                            >
                                OK
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
