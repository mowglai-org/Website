"use client";

import { Ban, CheckCircle2, Lock, ShieldCheck } from "lucide-react";

export interface BlockedAppEntry {
    id: string;
    appName: string;
    timestamp: string;
}

interface SecurityMonitorPanelProps {
    sessionLockActive: boolean;
    blockedEvents: BlockedAppEntry[];
    onTestExternalAppBlock: () => void;
}

const ISOLATION_RULES = [
    {
        label: "External Browsers & Chat Apps (Chrome, Discord, Telegram)",
        badge: "BLOCKED / SUSPENDED",
        icon: Ban,
        tone: "red",
    },
    {
        label: "Screen Capture & Snipping Tools (SnippingTool, OBS)",
        badge: "BLOCKED",
        icon: Ban,
        tone: "red",
    },
    {
        label: "Copy / Paste & External Clipboard",
        badge: "DISABLED",
        icon: Lock,
        tone: "amber",
    },
    {
        label: "Legacy US Portal Connection",
        badge: "ISOLATED (NO CODE CHANGES)",
        icon: CheckCircle2,
        tone: "emerald",
    },
] as const;

export function SecurityMonitorPanel({
    sessionLockActive,
    blockedEvents,
    onTestExternalAppBlock,
}: SecurityMonitorPanelProps) {
    return (
        <section className="flex h-full flex-col overflow-hidden bg-white">
            {/* Header */}
            <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-3">
                <div className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
                    <span className="text-xs font-semibold tracking-[-0.01em] text-slate-800">
                        System Isolation &amp; Process Guard
                    </span>
                </div>
                <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        sessionLockActive
                            ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                            : "border-slate-200 bg-slate-100 text-slate-500"
                    }`}
                >
                    {sessionLockActive ? "ENFORCED" : "PAUSED"}
                </span>
            </div>

            {/* Active Rules List + Recent Blocked Events */}
            <div className="flex-1 overflow-auto px-3 py-2">
                <div className="divide-y divide-slate-100">
                    {ISOLATION_RULES.map((rule) => {
                        const Icon = rule.icon;
                        const badgeCls =
                            rule.tone === "emerald"
                                ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                                : rule.tone === "amber"
                                  ? "border-amber-200 bg-amber-50 text-amber-800"
                                  : "border-red-200 bg-red-50 text-[#DC2626]";
                        const iconCls =
                            rule.tone === "emerald"
                                ? "text-[#059669]"
                                : rule.tone === "amber"
                                  ? "text-amber-600"
                                  : "text-[#DC2626]";

                        return (
                            <div
                                key={rule.label}
                                className="flex items-center justify-between gap-2 py-1 text-[11px]"
                            >
                                <span className="flex min-w-0 items-center gap-1.5 text-slate-700">
                                    <Icon className={`h-3 w-3 shrink-0 ${iconCls}`} />
                                    <span className="truncate">{rule.label}</span>
                                </span>
                                <span
                                    className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${badgeCls}`}
                                >
                                    {rule.badge}
                                </span>
                            </div>
                        );
                    })}
                </div>

                {blockedEvents.length > 0 && (
                    <div className="mt-2 space-y-1 border-t border-slate-200 pt-1.5">
                        {blockedEvents.slice(0, 3).map((ev) => (
                            <div
                                key={ev.id}
                                className="flex items-center justify-between rounded bg-red-50/70 px-2 py-1 text-[11px] text-red-800"
                            >
                                <span className="truncate font-medium">
                                    Blocked {ev.appName} at {ev.timestamp} — Session Protected
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Footer Action */}
            <div className="flex h-7 shrink-0 items-center justify-end border-t border-[#E2E8F0] bg-[#F8FAFC] px-3">
                <button
                    type="button"
                    onClick={onTestExternalAppBlock}
                    className="text-[11px] font-medium text-slate-600 underline decoration-slate-300 underline-offset-2 transition hover:text-[#DC2626] hover:decoration-[#DC2626]"
                >
                    Test External App Block
                </button>
            </div>
        </section>
    );
}
