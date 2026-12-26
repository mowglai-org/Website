"use client";

import { useState } from "react";
import { CheckCircle2, FileLock2, Trash2 } from "lucide-react";
import { KYC_FIELDS } from "@/lib/secure-qa/kycSchema";
import { KycFieldKey, KycSourceImage, KycSourceKey } from "@/lib/secure-qa/kycTypes";
import { isPiiField } from "@/lib/secure-qa/securityPolicy";
import { SecureEnclaveShield } from "./SecureEnclaveShield";

export interface SourceDocumentViewerProps {
    batch: readonly KycSourceImage[];
    activeImage: KycSourceImage;
    /** imageName → outcome, for the batch strip. */
    processed: ReadonlyMap<string, "saved" | "deleted">;
    onSelectImage: (imageName: string) => void;
    focusedField: KycFieldKey;
    masked?: boolean;
}

const SOURCE_FIELDS = KYC_FIELDS.filter((f) => f.key !== "remark");

export function SourceDocumentViewer({
    batch,
    activeImage,
    processed,
    onSelectImage,
    focusedField,
    masked = false,
}: SourceDocumentViewerProps) {
    const [zoom, setZoom] = useState<number>(100);
    const focusedLabel = KYC_FIELDS.find((f) => f.key === focusedField)?.label ?? "";
    const focusedRaw =
        focusedField === "remark" ? null : activeImage.raw[focusedField as KycSourceKey];

    return (
        <section className="relative flex h-full flex-col overflow-hidden bg-[#F1F5F9]">
            <SecureEnclaveShield visible={masked} />

            {/* Toolbar */}
            <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F1F5F9] px-3">
                <span className="flex min-w-0 items-center gap-1.5 truncate font-mono text-[11px] font-medium text-slate-600">
                    <FileLock2 className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                    Source: <strong className="truncate text-slate-900">{activeImage.imageName}</strong>
                </span>

                <div className="inline-flex items-center rounded border border-[#E2E8F0] bg-white font-mono text-[11px] text-slate-700">
                    <button type="button" onClick={() => setZoom((z) => Math.max(80, z - 10))} className="px-2 py-0.5 hover:bg-slate-50" title="Zoom Out">
                        -
                    </button>
                    <button type="button" onClick={() => setZoom(100)} className="border-x border-[#E2E8F0] px-2 py-0.5 hover:bg-slate-50" title="Reset Zoom">
                        {zoom}%
                    </button>
                    <button type="button" onClick={() => setZoom((z) => Math.min(160, z + 10))} className="px-2 py-0.5 hover:bg-slate-50" title="Zoom In">
                        +
                    </button>
                </div>
            </div>

            {/* Batch strip */}
            <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-[#E2E8F0] bg-white px-3 py-1.5">
                {batch.map((img, i) => {
                    const state = processed.get(img.imageName);
                    const active = img.imageName === activeImage.imageName;
                    return (
                        <button
                            key={img.imageName}
                            type="button"
                            onClick={() => onSelectImage(img.imageName)}
                            className={`flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] transition ${
                                active
                                    ? "border-[#2563EB] bg-blue-50 text-[#1D4ED8]"
                                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                            }`}
                            title={img.imageName}
                        >
                            {state === "saved" && <CheckCircle2 className="h-3 w-3 text-[#059669]" />}
                            {state === "deleted" && <Trash2 className="h-3 w-3 text-red-500" />}
                            AA{i + 1}
                        </button>
                    );
                })}
                <span className="ml-auto self-center whitespace-nowrap font-mono text-[10px] text-slate-400">
                    {processed.size}/{batch.length} done
                </span>
            </div>

            {/* "Decrypted" scan */}
            <div className="flex-1 overflow-auto p-4">
                <div
                    className="mx-auto origin-top transition-transform duration-150"
                    style={{ transform: `scale(${zoom / 100})`, width: zoom > 100 ? `${Math.round((100 / zoom) * 100)}%` : "100%" }}
                >
                    <div
                        className="relative -rotate-[0.4deg] select-none border border-stone-300 p-4 shadow-md"
                        style={{
                            backgroundColor: "#FBF9F3",
                            backgroundImage:
                                "repeating-linear-gradient(0deg, rgba(120,113,108,0.06) 0, rgba(120,113,108,0.06) 1px, transparent 1px, transparent 22px)",
                        }}
                    >
                        <div className="mb-2 flex items-center justify-between border-b border-dashed border-stone-300 pb-1.5 font-mono text-[9px] uppercase tracking-widest text-stone-500">
                            <span>{activeImage.imageName}</span>
                            <span>AES-256 • decrypted in protected memory</span>
                        </div>

                        <p className="font-mono text-[13px] leading-[22px] text-stone-800 [word-spacing:0.15em]">
                            {SOURCE_FIELDS.map((f) => {
                                const raw = activeImage.raw[f.key as KycSourceKey];
                                const focused = f.key === focusedField;
                                const blur = masked && isPiiField(f.key);
                                return (
                                    <span key={f.key}>
                                        <span
                                            title={f.label}
                                            className={`${focused ? "rounded-sm bg-yellow-200/80 outline outline-1 outline-amber-500" : ""} ${
                                                blur ? "blur-[16px]" : ""
                                            }`}
                                        >
                                            {raw}
                                        </span>{" "}
                                    </span>
                                );
                            })}
                        </p>
                    </div>
                </div>
            </div>

            {/* Focused raw value caption */}
            <div className="shrink-0 border-t border-[#E2E8F0] bg-white px-3 py-1.5 font-mono text-[10px] text-slate-500">
                <span className="text-slate-400">Raw {focusedLabel}: </span>
                {focusedRaw === null ? (
                    <span className="italic">derived from missing fields</span>
                ) : (
                    <span className={`text-slate-800 ${masked && isPiiField(focusedField) ? "blur-[16px]" : ""}`}>
                        {focusedRaw.trim() === "" ? "(blank)" : `"${focusedRaw}"`}
                    </span>
                )}
            </div>
        </section>
    );
}
