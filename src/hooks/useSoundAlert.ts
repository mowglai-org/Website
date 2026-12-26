"use client";

import { useCallback, useRef, useState } from "react";

export function useSoundAlert() {
    const [muted, setMuted] = useState(false);
    const audioCtxRef = useRef<AudioContext | null>(null);

    const getCtx = useCallback((): AudioContext | null => {
        if (typeof window === "undefined") return null;
        const Ctor =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return null;
        if (!audioCtxRef.current) {
            audioCtxRef.current = new Ctor();
        }
        if (audioCtxRef.current.state === "suspended") {
            audioCtxRef.current.resume().catch(() => {});
        }
        return audioCtxRef.current;
    }, []);

    const playErrorBeep = useCallback(() => {
        if (muted) return;
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(440, now + 0.09);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
    }, [getCtx, muted]);

    const playDoubleWarning = useCallback(() => {
        if (muted) return;
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        [0, 0.16].forEach((offset) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(620, now + offset);
            osc.frequency.linearRampToValueAtTime(380, now + offset + 0.11);
            gain.gain.setValueAtTime(0.09, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + offset);
            osc.stop(now + offset + 0.13);
        });
    }, [getCtx, muted]);

    const playSuccessChime = useCallback(() => {
        if (muted) return;
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        [587.33, 880].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + idx * 0.08;
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.07, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.17);
        });
    }, [getCtx, muted]);

    /** Distinct three-pulse descending siren for security interceptions. */
    const playSecurityAlarm = useCallback(() => {
        if (muted) return;
        const ctx = getCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        [0, 0.18, 0.36].forEach((offset) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + offset;
            osc.type = "square";
            osc.frequency.setValueAtTime(1320, start);
            osc.frequency.exponentialRampToValueAtTime(660, start + 0.15);
            gain.gain.setValueAtTime(0.1, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.17);
        });
    }, [getCtx, muted]);

    const toggleMute = useCallback(() => setMuted((m) => !m), []);

    return {
        muted,
        toggleMute,
        playErrorBeep,
        playDoubleWarning,
        playSuccessChime,
        playSecurityAlarm,
    };
}
