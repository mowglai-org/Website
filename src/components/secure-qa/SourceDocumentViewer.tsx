"use client";

import { useState } from "react";
import { Eye, EyeOff, FileText, Link2, Lock, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { MortgageFieldKey, MortgageRecord } from "@/lib/secure-qa/types";

interface SourceDocumentViewerProps {
    activeRecord: MortgageRecord;
    focusedField: MortgageFieldKey;
}

export function SourceDocumentViewer({
    activeRecord,
    focusedField,
}: SourceDocumentViewerProps) {
    const [zoom, setZoom] = useState<number>(100);
    const [showHints, setShowHints] = useState<boolean>(false);

    const spotlightCls = (key: MortgageFieldKey) =>
        focusedField === key
            ? "rounded border border-[#10B981] bg-[#10B981]/15 px-1.5 py-0.5 ring-2 ring-[#F59E0B]/50 transition-all"
            : "rounded border border-transparent px-1.5 py-0.5 transition-all";

    return (
        <section className="flex h-full flex-col overflow-hidden rounded-xl border border-[#1E293B] bg-[#111827] shadow-xl">
            {/* Header Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] bg-[#0B0F17]/70 px-4 py-2.5">
                <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#10B981]" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                        Encrypted Source Record Viewer
                    </span>
                </div>

                <span className="inline-flex items-center gap-1 rounded-full border border-[#1E293B] bg-[#0B0F17] px-2.5 py-0.5 font-mono text-[10px] text-[#10B981]">
                    <Link2 className="h-3 w-3" />
                    Zero Code Injection • External Side-by-Side Overlay
                </span>
            </div>

            {/* Zoom & Ground-Truth Hint Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] px-4 py-2">
                <div className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#0B0F17] p-0.5 text-xs text-slate-300">
                    <button
                        type="button"
                        onClick={() => setZoom((z) => Math.max(75, z - 15))}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-white/5 hover:text-white"
                        title="Zoom Out (-)"
                    >
                        <ZoomOut className="h-3.5 w-3.5" />
                        <span>-</span>
                    </button>
                    <span className="w-11 text-center font-mono text-[11px]">{zoom}%</span>
                    <button
                        type="button"
                        onClick={() => setZoom((z) => Math.min(135, z + 15))}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-white/5 hover:text-white"
                        title="Zoom In (+)"
                    >
                        <ZoomIn className="h-3.5 w-3.5" />
                        <span>+</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setZoom(100)}
                        className="inline-flex items-center gap-1 border-l border-[#1E293B] px-2 py-1 text-[11px] text-slate-400 hover:text-white"
                    >
                        <RotateCcw className="h-3 w-3" />
                        Reset
                    </button>
                </div>

                <button
                    type="button"
                    onClick={() => setShowHints((h) => !h)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        showHints
                            ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981]"
                            : "border-[#1E293B] bg-[#0B0F17] text-slate-300 hover:text-white"
                    }`}
                >
                    {showHints ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    Show Ground-Truth Hints
                </button>
            </div>

            {/* Active Ground-Truth Hint Banner (when toggled on) */}
            {showHints && (
                <div className="border-b border-[#10B981]/30 bg-[#10B981]/10 px-4 py-2 font-mono text-xs text-[#10B981]">
                    Expected for focused field:{" "}
                    <strong className="rounded bg-[#0B0F17] px-2 py-0.5 text-white">
                        {activeRecord.fields[focusedField]}
                    </strong>
                </div>
            )}

            {/* Document Canvas */}
            <div className="flex-1 overflow-auto bg-[#0B0F17] p-4">
                <div
                    className="mx-auto origin-top transition-transform duration-150"
                    style={{
                        transform: `scale(${zoom / 100})`,
                        width: zoom > 100 ? `${Math.round((100 / zoom) * 100)}%` : "100%",
                    }}
                >
                    <div className="relative select-none rounded-sm border border-stone-300 bg-[#f7f4ec] p-5 text-stone-900 shadow-lg">
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.04]">
                            <span className="-rotate-12 font-mono text-3xl font-black tracking-widest text-stone-900">
                                DECRYPTED _ENC.JPG • ANTI-DLP
                            </span>
                        </div>

                        {/* Header + Barcode */}
                        <div className="relative flex flex-wrap items-start justify-between gap-3 border-b-2 border-stone-800 pb-3">
                            <div>
                                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-stone-500">
                                    UNIFORM RESIDENTIAL MORTGAGE INTAKE (FORM 1003)
                                </p>
                                <h3 className="mt-0.5 font-serif text-base font-bold text-stone-900">
                                    {activeRecord.lenderName}
                                </h3>
                                <p className="font-mono text-[11px] text-stone-600">
                                    Record #{activeRecord.recordId} • {activeRecord.scannedAt}
                                </p>
                            </div>
                            <div className="flex flex-col items-end">
                                <svg
                                    width="96"
                                    height="24"
                                    viewBox="0 0 96 24"
                                    className="text-stone-800"
                                    aria-label="Barcode"
                                >
                                    <rect x="0" y="0" width="3" height="22" fill="currentColor" />
                                    <rect x="5" y="0" width="1" height="22" fill="currentColor" />
                                    <rect x="9" y="0" width="4" height="22" fill="currentColor" />
                                    <rect x="16" y="0" width="2" height="22" fill="currentColor" />
                                    <rect x="21" y="0" width="5" height="22" fill="currentColor" />
                                    <rect x="29" y="0" width="2" height="22" fill="currentColor" />
                                    <rect x="34" y="0" width="3" height="22" fill="currentColor" />
                                    <rect x="40" y="0" width="1" height="22" fill="currentColor" />
                                    <rect x="44" y="0" width="4" height="22" fill="currentColor" />
                                    <rect x="51" y="0" width="2" height="22" fill="currentColor" />
                                    <rect x="56" y="0" width="3" height="22" fill="currentColor" />
                                    <rect x="62" y="0" width="5" height="22" fill="currentColor" />
                                    <rect x="70" y="0" width="2" height="22" fill="currentColor" />
                                    <rect x="75" y="0" width="3" height="22" fill="currentColor" />
                                    <rect x="81" y="0" width="1" height="22" fill="currentColor" />
                                    <rect x="85" y="0" width="4" height="22" fill="currentColor" />
                                    <rect x="92" y="0" width="3" height="22" fill="currentColor" />
                                </svg>
                                <span className="font-mono text-[9px] text-stone-600">
                                    {activeRecord.documentCode}
                                </span>
                            </div>
                        </div>

                        {/* Section 1: Personal */}
                        <div className="mt-3">
                            <div className="bg-stone-800 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-stone-100">
                                Tab 1 — Personal Information
                            </div>
                            <div className="grid gap-2 border border-t-0 border-stone-400 p-2.5 sm:grid-cols-2">
                                <div className={spotlightCls("fullName")}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        Full Legal Name
                                    </p>
                                    <p className="font-mono text-xs font-bold">
                                        {activeRecord.fields.fullName}
                                    </p>
                                </div>
                                <div className={spotlightCls("ssnSuffix")}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        SSN Last 4 / Applicant ID
                                    </p>
                                    <p className="font-mono text-xs font-bold">
                                        {activeRecord.fields.ssnSuffix}
                                    </p>
                                </div>
                                <div className={spotlightCls("dob")}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        Date of Birth (MM/DD/YYYY)
                                    </p>
                                    <p className="font-mono text-xs font-bold">
                                        {activeRecord.fields.dob}
                                    </p>
                                </div>
                                <div className={spotlightCls("applicantEmail")}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        Applicant Email
                                    </p>
                                    <p className="break-all font-mono text-xs font-bold">
                                        {activeRecord.fields.applicantEmail}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Section 2: Asset */}
                        <div className="mt-3">
                            <div className="bg-stone-800 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-stone-100">
                                Tab 2 — Asset Information
                            </div>
                            <div className="grid gap-2 border border-t-0 border-stone-400 p-2.5 sm:grid-cols-2">
                                <div className={`sm:col-span-2 ${spotlightCls("propertyAddress")}`}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        Property Street Address
                                    </p>
                                    <p className="font-mono text-xs font-bold">
                                        {activeRecord.fields.propertyAddress}
                                    </p>
                                </div>
                                <div className={spotlightCls("valuationAmount")}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        Appraised Valuation ($)
                                    </p>
                                    <p className="font-mono text-xs font-bold">
                                        {activeRecord.fields.valuationAmount}
                                    </p>
                                </div>
                                <div className={spotlightCls("loanType")}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        Loan Program Type
                                    </p>
                                    <p className="font-mono text-xs font-bold">
                                        {activeRecord.fields.loanType}
                                    </p>
                                </div>
                                <div className={`sm:col-span-2 ${spotlightCls("parcelNumber")}`}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        County Parcel Number
                                    </p>
                                    <p className="font-mono text-xs font-bold">
                                        {activeRecord.fields.parcelNumber}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Section 3: Official */}
                        <div className="mt-3">
                            <div className="bg-stone-800 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-stone-100">
                                Tab 3 — Official Information
                            </div>
                            <div className="grid gap-2 border border-t-0 border-stone-400 p-2.5 sm:grid-cols-2">
                                <div className={spotlightCls("underwriterCode")}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        Underwriter Code
                                    </p>
                                    <p className="font-mono text-xs font-bold">
                                        {activeRecord.fields.underwriterCode}
                                    </p>
                                </div>
                                <div className={spotlightCls("filingDate")}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        Filing Date (MM/DD/YYYY)
                                    </p>
                                    <p className="font-mono text-xs font-bold">
                                        {activeRecord.fields.filingDate}
                                    </p>
                                </div>
                                <div className={spotlightCls("jurisdiction")}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        Recording Jurisdiction
                                    </p>
                                    <p className="font-mono text-xs font-bold">
                                        {activeRecord.fields.jurisdiction}
                                    </p>
                                </div>
                                <div className={spotlightCls("verificationStatus")}>
                                    <p className="font-mono text-[9px] uppercase text-stone-500">
                                        Compliance Status Code
                                    </p>
                                    <p className="font-mono text-xs font-bold text-emerald-800">
                                        {activeRecord.fields.verificationStatus}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-stone-300 pt-2 font-mono text-[9px] text-stone-500">
                            <span className="inline-flex items-center gap-1">
                                <Lock className="h-3 w-3" />
                                WDA_EXCLUDEFROMCAPTURE • CLIPBOARD ISOLATED
                            </span>
                            <span>LEGACY US PORTAL SYNC</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
