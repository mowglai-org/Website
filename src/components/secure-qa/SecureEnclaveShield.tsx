"use client";

import { ShieldOff } from "lucide-react";

export interface SecureEnclaveShieldProps {
    visible: boolean;
}

/** High-contrast shield laid over the source document pane while masked. */
export function SecureEnclaveShield({ visible }: SecureEnclaveShieldProps) {
    if (!visible) return null;
    return (
        <div
            aria-live="assertive"
            className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[repeating-linear-gradient(45deg,#0F172A_0,#0F172A_14px,#1E293B_14px,#1E293B_28px)] text-center"
        >
            <ShieldOff className="h-10 w-10 text-[#F87171]" />
            <p className="px-6 font-mono text-sm font-bold uppercase tracking-[0.2em] text-white">
                Secure Enclave • Screen Capture Blocked • Protected Memory
            </p>
            <p className="font-mono text-[11px] text-slate-400">
                Document content withheld until the workstation regains focus
            </p>
        </div>
    );
}
