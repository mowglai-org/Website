"use client";

import { KYC_FIELDS } from "@/lib/secure-qa/kycSchema";
import { KycSummaryRow } from "@/lib/secure-qa/kycTypes";

export interface KycSummaryTableProps {
    rows: readonly KycSummaryRow[];
}

/** Full-width SUMMARY tab: every saved record with all KYC field values. */
export function KycSummaryTable({ rows }: KycSummaryTableProps) {
    if (rows.length === 0) {
        return (
            <div className="flex h-full items-center justify-center p-6 text-center text-xs text-slate-400">
                No records saved yet. Verify every field and click Save to log a record.
            </div>
        );
    }

    return (
        <table className="min-w-max text-left text-[11px]">
            <thead className="sticky top-0 z-10 border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-semibold uppercase text-slate-500">
                <tr>
                    <th className="px-3 py-1.5">Status</th>
                    <th className="px-3 py-1.5">Image Name</th>
                    {KYC_FIELDS.map((f) => (
                        <th key={f.key} className="whitespace-nowrap px-3 py-1.5">
                            {f.label}
                        </th>
                    ))}
                    <th className="px-3 py-1.5">Typos</th>
                    <th className="px-3 py-1.5">Mode</th>
                    <th className="px-3 py-1.5">Time</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] font-mono">
                {rows.map((r) => (
                    <tr key={r.id} className={r.status === "Deleted" ? "bg-red-50/40 text-slate-400" : "hover:bg-slate-50"}>
                        <td className="px-3 py-1">
                            <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                    r.status === "Deleted"
                                        ? "border-red-200 bg-red-50 text-red-700"
                                        : "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                                }`}
                            >
                                {r.status}
                            </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-1">{r.imageName}</td>
                        {KYC_FIELDS.map((f) => (
                            <td key={f.key} className="whitespace-nowrap px-3 py-1 text-slate-800">
                                {r.values?.[f.key] ?? "—"}
                            </td>
                        ))}
                        <td className="px-3 py-1">{r.typosCaught}</td>
                        <td className="whitespace-nowrap px-3 py-1">{r.entryMode}</td>
                        <td className="whitespace-nowrap px-3 py-1 text-slate-500">{r.timestamp}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
