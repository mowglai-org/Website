"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { FIELD_DEFINITIONS } from "@/lib/secure-qa/records";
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
    const [viewMode, setViewMode] = useState<"document" | "schema">("document");
    const [highlightEnabled, setHighlightEnabled] = useState<boolean>(true);

    const spotlightCls = (key: MortgageFieldKey) =>
        highlightEnabled && focusedField === key
            ? "rounded-sm bg-blue-50 ring-1 ring-[#2563EB]/60 px-1.5 py-0.5 transition-all"
            : "px-1.5 py-0.5 transition-all";

    return (
        <section className="flex h-full flex-col overflow-hidden bg-[#F1F5F9]">
            {/* Slim 36px Toolbar */}
            <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F1F5F9] px-3">
                <div className="flex items-center gap-2 truncate">
                    <span className="truncate font-mono text-[11px] font-medium text-slate-600">
                        Source Asset: <strong className="text-slate-900">{activeRecord.documentCode}</strong>
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    {/* Document View | Data Schema */}
                    <div className="inline-flex rounded border border-[#E2E8F0] bg-white p-0.5 text-[11px]">
                        <button
                            type="button"
                            onClick={() => setViewMode("document")}
                            className={`rounded-sm px-2 py-0.5 font-medium transition ${
                                viewMode === "document"
                                    ? "bg-[#0F172A] text-white"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            Document View
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode("schema")}
                            className={`rounded-sm px-2 py-0.5 font-medium transition ${
                                viewMode === "schema"
                                    ? "bg-[#0F172A] text-white"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            Data Schema
                        </button>
                    </div>

                    {/* Compact - 100% + Zoom */}
                    {viewMode === "document" && (
                        <div className="inline-flex items-center rounded border border-[#E2E8F0] bg-white font-mono text-[11px] text-slate-700">
                            <button
                                type="button"
                                onClick={() => setZoom((z) => Math.max(75, z - 10))}
                                className="px-1.5 py-0.5 hover:bg-slate-50"
                                title="Zoom Out"
                            >
                                -
                            </button>
                            <button
                                type="button"
                                onClick={() => setZoom(100)}
                                className="border-x border-[#E2E8F0] px-1.5 py-0.5 hover:bg-slate-50"
                                title="Reset Zoom"
                            >
                                {zoom}%
                            </button>
                            <button
                                type="button"
                                onClick={() => setZoom((z) => Math.min(130, z + 10))}
                                className="px-1.5 py-0.5 hover:bg-slate-50"
                                title="Zoom In"
                            >
                                +
                            </button>
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={() => setHighlightEnabled((h) => !h)}
                        className={`hidden rounded border px-2 py-0.5 text-[11px] font-medium transition sm:inline-block ${
                            highlightEnabled
                                ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                                : "border-[#E2E8F0] bg-white text-slate-600"
                        }`}
                    >
                        Field Highlight: {highlightEnabled ? "On" : "Off"}
                    </button>
                </div>
            </div>

            {/* Document Canvas */}
            <div className="flex-1 overflow-auto p-4">
                {viewMode === "document" ? (
                    <div
                        className="mx-auto origin-top transition-transform duration-150"
                        style={{
                            transform: `scale(${zoom / 100})`,
                            width: zoom > 100 ? `${Math.round((100 / zoom) * 100)}%` : "100%",
                        }}
                    >
                        <div className="relative select-none border border-slate-300 bg-white p-5 text-slate-900 shadow-sm">
                            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.03]">
                                <span className="-rotate-12 font-mono text-3xl font-bold tracking-widest text-slate-900">
                                    CONFIDENTIAL • ENCRYPTED
                                </span>
                            </div>

                            {/* Form Header */}
                            <div className="relative flex items-start justify-between gap-3 border-b border-slate-900 pb-3">
                                <div>
                                    <p className="font-mono text-[9px] font-semibold uppercase tracking-widest text-slate-500">
                                        UNIFORM RESIDENTIAL MORTGAGE RECORD • FORM 1003
                                    </p>
                                    <h3 className="mt-0.5 font-serif text-base font-bold text-slate-900">
                                        {activeRecord.lenderName}
                                    </h3>
                                    <p className="font-mono text-[11px] text-slate-600">
                                        Record #{activeRecord.recordId} • Scanned {activeRecord.scannedAt}
                                    </p>
                                </div>

                                <div className="flex flex-col items-end">
                                    <svg
                                        width="92"
                                        height="22"
                                        viewBox="0 0 92 22"
                                        className="text-slate-900"
                                        aria-label="Barcode"
                                    >
                                        <rect x="0" y="0" width="2" height="20" fill="currentColor" />
                                        <rect x="4" y="0" width="1" height="20" fill="currentColor" />
                                        <rect x="7" y="0" width="4" height="20" fill="currentColor" />
                                        <rect x="14" y="0" width="2" height="20" fill="currentColor" />
                                        <rect x="19" y="0" width="4" height="20" fill="currentColor" />
                                        <rect x="26" y="0" width="2" height="20" fill="currentColor" />
                                        <rect x="31" y="0" width="3" height="20" fill="currentColor" />
                                        <rect x="37" y="0" width="1" height="20" fill="currentColor" />
                                        <rect x="41" y="0" width="4" height="20" fill="currentColor" />
                                        <rect x="48" y="0" width="2" height="20" fill="currentColor" />
                                        <rect x="53" y="0" width="3" height="20" fill="currentColor" />
                                        <rect x="59" y="0" width="4" height="20" fill="currentColor" />
                                        <rect x="66" y="0" width="2" height="20" fill="currentColor" />
                                        <rect x="71" y="0" width="3" height="20" fill="currentColor" />
                                        <rect x="77" y="0" width="1" height="20" fill="currentColor" />
                                        <rect x="81" y="0" width="4" height="20" fill="currentColor" />
                                        <rect x="88" y="0" width="3" height="20" fill="currentColor" />
                                    </svg>
                                    <span className="font-mono text-[9px] text-slate-500">
                                        {activeRecord.documentCode}
                                    </span>
                                </div>
                            </div>

                            {/* Section I */}
                            <div className="mt-3">
                                <div className="border border-slate-300 bg-slate-100 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-700">
                                    Section I — Personal Information
                                </div>
                                <div className="grid grid-cols-2 gap-2 border border-t-0 border-slate-300 p-2.5">
                                    <div className={spotlightCls("fullName")}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            1A. Full Legal Name
                                        </p>
                                        <p className="font-mono text-xs font-semibold">
                                            {activeRecord.fields.fullName}
                                        </p>
                                    </div>
                                    <div className={spotlightCls("ssnSuffix")}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            1B. SSN / Tax ID Suffix
                                        </p>
                                        <p className="font-mono text-xs font-semibold">
                                            {activeRecord.fields.ssnSuffix}
                                        </p>
                                    </div>
                                    <div className={spotlightCls("dob")}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            1C. Date of Birth
                                        </p>
                                        <p className="font-mono text-xs font-semibold">
                                            {activeRecord.fields.dob}
                                        </p>
                                    </div>
                                    <div className={spotlightCls("applicantEmail")}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            1D. Applicant Email
                                        </p>
                                        <p className="break-all font-mono text-xs font-semibold">
                                            {activeRecord.fields.applicantEmail}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Section II */}
                            <div className="mt-2.5">
                                <div className="border border-slate-300 bg-slate-100 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-700">
                                    Section II — Asset Information
                                </div>
                                <div className="grid grid-cols-2 gap-2 border border-t-0 border-slate-300 p-2.5">
                                    <div className={`col-span-2 ${spotlightCls("propertyAddress")}`}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            2A. Property Address
                                        </p>
                                        <p className="font-mono text-xs font-semibold">
                                            {activeRecord.fields.propertyAddress}
                                        </p>
                                    </div>
                                    <div className={spotlightCls("valuationAmount")}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            2B. Appraised Valuation
                                        </p>
                                        <p className="font-mono text-xs font-semibold">
                                            {activeRecord.fields.valuationAmount}
                                        </p>
                                    </div>
                                    <div className={spotlightCls("loanType")}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            2C. Loan Program Type
                                        </p>
                                        <p className="font-mono text-xs font-semibold">
                                            {activeRecord.fields.loanType}
                                        </p>
                                    </div>
                                    <div className={`col-span-2 ${spotlightCls("parcelNumber")}`}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            2D. County Parcel Number
                                        </p>
                                        <p className="font-mono text-xs font-semibold">
                                            {activeRecord.fields.parcelNumber}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Section III */}
                            <div className="mt-2.5">
                                <div className="border border-slate-300 bg-slate-100 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-700">
                                    Section III — Official Information
                                </div>
                                <div className="grid grid-cols-2 gap-2 border border-t-0 border-slate-300 p-2.5">
                                    <div className={spotlightCls("underwriterCode")}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            3A. Underwriter Code
                                        </p>
                                        <p className="font-mono text-xs font-semibold">
                                            {activeRecord.fields.underwriterCode}
                                        </p>
                                    </div>
                                    <div className={spotlightCls("filingDate")}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            3B. Filing Date
                                        </p>
                                        <p className="font-mono text-xs font-semibold">
                                            {activeRecord.fields.filingDate}
                                        </p>
                                    </div>
                                    <div className={spotlightCls("jurisdiction")}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            3C. Recording Jurisdiction
                                        </p>
                                        <p className="font-mono text-xs font-semibold">
                                            {activeRecord.fields.jurisdiction}
                                        </p>
                                    </div>
                                    <div className={spotlightCls("verificationStatus")}>
                                        <p className="font-mono text-[9px] uppercase text-slate-500">
                                            3D. Compliance Status
                                        </p>
                                        <p className="font-mono text-xs font-semibold text-[#059669]">
                                            {activeRecord.fields.verificationStatus}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2 font-mono text-[9px] text-slate-400">
                                <span className="inline-flex items-center gap-1">
                                    <Lock className="h-2.5 w-2.5" />
                                    WDA_EXCLUDEFROMCAPTURE ACTIVE
                                </span>
                                <span>SIDE-BY-SIDE EXTERNAL OVERLAY</span>
                            </div>
                        </div>
                    </div>
                ) : (
                    /* Data Schema Reference View */
                    <div className="overflow-hidden border border-[#E2E8F0] bg-white">
                        <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                            Ground-Truth Reference Schema (#{activeRecord.recordId})
                        </div>
                        <div className="divide-y divide-[#E2E8F0]">
                            {FIELD_DEFINITIONS.map((def) => (
                                <div
                                    key={def.key}
                                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                                >
                                    <span className="font-medium text-slate-700">{def.label}</span>
                                    <code className="rounded bg-[#F1F5F9] px-2 py-0.5 font-mono text-[12px] text-slate-900">
                                        {activeRecord.fields[def.key]}
                                    </code>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
