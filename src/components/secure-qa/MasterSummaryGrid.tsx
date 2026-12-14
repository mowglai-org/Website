"use client";

import { Download, FileJson, Table2 } from "lucide-react";
import { MasterSummaryRow } from "@/lib/secure-qa/types";

interface MasterSummaryGridProps {
    rows: MasterSummaryRow[];
}

export function MasterSummaryGrid({ rows }: MasterSummaryGridProps) {
    const handleExportCsv = () => {
        const headers = [
            "Record ID",
            "Applicant Name",
            "Loan Valuation",
            "Typos Caught & Fixed",
            "Entry Mode",
            "Verification Status",
            "Timestamp",
        ];
        const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
        const lines = rows.map((r) =>
            [
                `#${r.recordId}`,
                r.applicantName,
                r.loanValuation,
                r.typosCaught,
                r.entryMode,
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

    const handleExportJson = () => {
        const blob = new Blob([JSON.stringify(rows, null, 2)], {
            type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `secureqa-payload-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <section className="overflow-hidden rounded-xl border border-[#1E293B] bg-[#111827] shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] bg-[#0B0F17]/70 px-4 py-3">
                <div className="flex items-center gap-2">
                    <Table2 className="h-4 w-4 text-[#10B981]" />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                        Master Summary Grid ({rows.length} Verified)
                    </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        disabled={rows.length === 0}
                        onClick={handleExportCsv}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-[#10B981]/50 disabled:opacity-40"
                    >
                        <Download className="h-3.5 w-3.5 text-[#10B981]" />
                        Export Verified Batch (.CSV)
                    </button>
                    <button
                        type="button"
                        disabled={rows.length === 0}
                        onClick={handleExportJson}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-[#10B981]/50 disabled:opacity-40"
                    >
                        <FileJson className="h-3.5 w-3.5 text-[#10B981]" />
                        Export JSON Payload
                    </button>
                </div>
            </div>

            {rows.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                    Verify all 3 tabs (or click &ldquo;Demo Quick-Fill Remaining&rdquo;) and click
                    &ldquo;Verify &amp; Commit Record&rdquo; to populate the Master Summary Grid.
                </p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#1E293B] bg-[#0B0F17]/50 text-[11px] uppercase text-slate-400">
                            <tr>
                                <th className="px-4 py-2.5">Record ID</th>
                                <th className="px-4 py-2.5">Applicant Name</th>
                                <th className="px-4 py-2.5">Loan Valuation</th>
                                <th className="px-4 py-2.5">Typos Caught &amp; Fixed</th>
                                <th className="px-4 py-2.5">Entry Mode</th>
                                <th className="px-4 py-2.5">Verification Status</th>
                                <th className="px-4 py-2.5">Timestamp</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1E293B] font-mono">
                            {rows.map((row) => (
                                <tr key={row.id} className="hover:bg-white/[0.02]">
                                    <td className="px-4 py-2.5 font-bold text-[#10B981]">
                                        #{row.recordId}
                                    </td>
                                    <td className="px-4 py-2.5 font-sans font-medium text-white">
                                        {row.applicantName}
                                    </td>
                                    <td className="px-4 py-2.5 text-slate-200">
                                        {row.loanValuation}
                                    </td>
                                    <td className="px-4 py-2.5 text-[#F59E0B]">
                                        {row.typosCaught}
                                    </td>
                                    <td className="px-4 py-2.5 font-sans text-slate-300">
                                        {row.entryMode}
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <span className="rounded-full bg-[#10B981]/15 px-2 py-0.5 text-[10px] font-semibold text-[#10B981]">
                                            {row.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-2.5 text-slate-400">{row.timestamp}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
