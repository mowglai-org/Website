"use client";

import { Download } from "lucide-react";
import { MasterSummaryRow } from "@/lib/secure-qa/types";

interface MasterSummaryGridProps {
    rows: MasterSummaryRow[];
}

export function MasterSummaryGrid({ rows }: MasterSummaryGridProps) {
    const handleExportCsv = () => {
        const headers = [
            "Record ID",
            "Applicant Name",
            "Valuation",
            "Typos Caught",
            "Status",
            "Time",
        ];
        const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
        const lines = rows.map((r) =>
            [
                `#${r.recordId}`,
                r.applicantName,
                r.loanValuation,
                r.typosCaught,
                r.status,
                r.timestamp,
            ]
                .map(esc)
                .join(",")
        );
        const blob = new Blob([[headers.join(","), ...lines].join("\n")], {
            type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `secureqa-verified-batch-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <section className="flex h-full flex-col overflow-hidden bg-white">
            <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4">
                <span className="text-xs font-semibold tracking-[-0.01em] text-slate-800">
                    Master Summary Grid{" "}
                    <span className="font-mono text-[11px] font-normal text-slate-500">
                        ({rows.length})
                    </span>
                </span>

                <button
                    type="button"
                    disabled={rows.length === 0}
                    onClick={handleExportCsv}
                    className="inline-flex h-6 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                    <Download className="h-3 w-3" />
                    Export CSV
                </button>
            </div>

            <div className="flex-1 overflow-auto">
                {rows.length === 0 ? (
                    <div className="flex h-full items-center justify-center p-4 text-center text-xs text-slate-400">
                        Complete all 3 tabs and click &ldquo;Verify &amp; Save Record&rdquo; to record a verified mortgage entry.
                    </div>
                ) : (
                    <table className="w-full text-left text-[12px]">
                        <thead className="sticky top-0 border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-medium text-slate-500">
                            <tr>
                                <th className="px-4 py-1.5">Record ID</th>
                                <th className="px-4 py-1.5">Applicant Name</th>
                                <th className="px-4 py-1.5">Valuation</th>
                                <th className="px-4 py-1.5">Typos Caught</th>
                                <th className="px-4 py-1.5">Status</th>
                                <th className="px-4 py-1.5 text-right">Time</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0]">
                            {rows.map((row) => (
                                <tr key={row.id} className="hover:bg-slate-50/70">
                                    <td className="px-4 py-1.5 font-mono font-medium text-slate-900">
                                        #{row.recordId}
                                    </td>
                                    <td className="px-4 py-1.5 text-slate-800">
                                        {row.applicantName}
                                    </td>
                                    <td className="px-4 py-1.5 font-mono text-slate-700">
                                        {row.loanValuation}
                                    </td>
                                    <td className="px-4 py-1.5 font-mono">
                                        <span
                                            className={
                                                row.typosCaught > 0
                                                    ? "font-semibold text-amber-700"
                                                    : "text-slate-500"
                                            }
                                        >
                                            {row.typosCaught}
                                        </span>
                                    </td>
                                    <td className="px-4 py-1.5">
                                        <span className="inline-flex items-center rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-semibold text-[#059669]">
                                            {row.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-1.5 text-right font-mono text-slate-500">
                                        {row.timestamp}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </section>
    );
}
