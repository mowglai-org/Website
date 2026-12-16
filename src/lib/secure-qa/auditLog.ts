import { KYC_FIELDS } from "./kycSchema";
import { KycSummaryRow } from "./kycTypes";

export type SecurityEventType =
    | "SCREEN_CAPTURE_BLOCKED"
    | "FOCUS_LOST_MASKED"
    | "PROCESS_TERMINATED"
    | "PROCESS_TERMINATION_FAILED"
    | "CLIPBOARD_BLOCKED"
    | "NAVIGATION_BLOCKED"
    | "CONTEXT_MENU_BLOCKED"
    | "HARDWARE_INPUT_BLOCKED"
    | "SUPERVISOR_OVERRIDE"
    | "SUPERVISOR_PIN_REJECTED"
    | "POLICY_CHANGED"
    | "CLIENT_SYNC"
    | "EXTERNAL_ENTRY_MISMATCH";

export interface SecurityAuditEvent {
    readonly id: string;
    readonly timestamp: string; // ISO-8601
    readonly type: SecurityEventType;
    readonly target: string;
    readonly detail: string;
    readonly recordId: string;
}

export type SecurityEventInput = Pick<SecurityAuditEvent, "type" | "target" | "detail">;

let seq = 0;

export function createAuditEvent(input: SecurityEventInput, recordId: string): SecurityAuditEvent {
    seq += 1;
    return Object.freeze({
        id: `aud-${Date.now()}-${seq}`,
        timestamp: new Date().toISOString(),
        recordId,
        ...input,
    });
}

export function formatAuditTime(iso: string): string {
    return new Date(iso).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
    });
}

/** CSV-escape a cell and neutralise spreadsheet formula injection. */
function esc(v: string | number): string {
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
}

export function buildSessionCsv(
    rows: readonly KycSummaryRow[],
    audit: readonly SecurityAuditEvent[]
): string {
    const lines: string[] = [];

    lines.push(esc("VERIFICATION SUMMARY"));
    lines.push(
        ["Image Name", ...KYC_FIELDS.map((f) => f.label), "Typos Caught", "Entry Mode", "Status", "Time"]
            .map(esc)
            .join(",")
    );
    // Chronological order.
    for (const r of [...rows].reverse()) {
        lines.push(
            [
                r.imageName,
                ...KYC_FIELDS.map((f) => r.values?.[f.key] ?? ""),
                r.typosCaught,
                r.entryMode,
                r.status,
                r.timestamp,
            ]
                .map(esc)
                .join(",")
        );
    }

    lines.push("");
    lines.push(esc("SECURITY AUDIT LOG"));
    lines.push(["Timestamp", "Event Type", "Blocked Target", "Record ID", "Detail"].map(esc).join(","));
    // Chronological order for auditors.
    for (const e of [...audit].reverse()) {
        lines.push(
            [e.timestamp, e.type, e.target, `#${e.recordId}`, e.detail].map(esc).join(",")
        );
    }

    return lines.join("\n");
}

export function downloadCsv(filename: string, csv: string): void {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

export function exportSessionCsv(
    rows: readonly KycSummaryRow[],
    audit: readonly SecurityAuditEvent[]
): void {
    downloadCsv(
        `secureqa-kyc-session-${new Date().toISOString().slice(0, 10)}.csv`,
        buildSessionCsv(rows, audit)
    );
}
