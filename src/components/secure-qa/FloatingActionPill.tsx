"use client";

import { useRef, useState } from "react";
import {
    AlertTriangle,
    Film,
    GripVertical,
    Maximize2,
    Shield,
    Sparkles,
    Upload,
    X,
    Zap,
} from "lucide-react";
import { ExternalFieldMismatchEvent } from "@/lib/secure-qa/tauriBridge";
import {
    ExtractedKeyframe,
    extractKeyframesFromVideo,
    generateDemoRecordingKeyframes,
} from "@/utils/videoFrameExtractor";

interface FloatingActionPillProps {
    activeImageName: string;
    fillingProgress: { current: number; total: number } | null;
    guardActive: boolean;
    externalMismatch: ExternalFieldMismatchEvent | null;
    onDismissMismatch: () => void;
    onAutoFillClientForm: (frame?: ExtractedKeyframe) => void;
    onExpandWorkstation: () => void;
}

export function FloatingActionPill({
    activeImageName,
    fillingProgress,
    guardActive,
    externalMismatch,
    onDismissMismatch,
    onAutoFillClientForm,
    onExpandWorkstation,
}: FloatingActionPillProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [frames, setFrames] = useState<ExtractedKeyframe[]>([]);
    const [nextQueueIdx, setNextQueueIdx] = useState<number>(0);
    const [extracting, setExtracting] = useState(false);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const dragStartRef = useRef<{ mx: number; my: number; ox: number; oy: number } | null>(null);

    const handlePointerDown = (e: React.PointerEvent) => {
        if ((e.target as HTMLElement).closest("button")) return;
        dragStartRef.current = {
            mx: e.clientX,
            my: e.clientY,
            ox: offset.x,
            oy: offset.y,
        };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent) => {
        if (!dragStartRef.current) return;
        setOffset({
            x: dragStartRef.current.ox + (e.clientX - dragStartRef.current.mx),
            y: dragStartRef.current.oy + (e.clientY - dragStartRef.current.my),
        });
    };

    const handlePointerUp = () => {
        dragStartRef.current = null;
    };

    const handleVideoUpload = async (file: File) => {
        setExtracting(true);
        try {
            const extracted = await extractKeyframesFromVideo(file, {
                intervalSec: 0.5,
                minDeltaPct: 8,
            });
            setFrames(extracted);
        } finally {
            setExtracting(false);
        }
    };

    return (
        <div
            style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
            className="fixed bottom-5 right-5 z-50 flex flex-col-reverse items-end gap-2 select-none"
        >
            {/* Compact 56px Floating Action Pill */}
            <div
                data-tauri-drag-region
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className="flex h-14 cursor-grab items-center gap-1.5 rounded-full border border-slate-700 bg-[#0F172A]/95 px-3 text-white shadow-2xl backdrop-blur-md active:cursor-grabbing"
            >
                <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-500" />

                {/* 1. Screen Rec Ingest Button */}
                <button
                    type="button"
                    onClick={() => setPickerOpen((o) => !o)}
                    title="Screen Recording Frame Picker"
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition ${
                        pickerOpen
                            ? "border-emerald-500 bg-emerald-500/20 text-emerald-200"
                            : "border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-800"
                    }`}
                >
                    <Film className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Screen Rec</span>
                </button>

                {/* 2. Auto-Fill Into Her App Button */}
                <button
                    type="button"
                    onClick={() => onAutoFillClientForm()}
                    disabled={fillingProgress !== null}
                    title={`Auto-Fill ${activeImageName} into Banking Information`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#059669] px-3 text-[11px] font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-75"
                >
                    <Zap className="h-3.5 w-3.5" />
                    <span>
                        {fillingProgress
                            ? `Filling ${fillingProgress.current}/${fillingProgress.total}...`
                            : "Auto-Fill Client Form"}
                    </span>
                </button>

                {/* 3. Live Guard & Beep Status Indicator */}
                <div
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium ${
                        externalMismatch
                            ? "border-red-500/70 bg-red-950/80 text-red-200"
                            : guardActive
                              ? "border-emerald-700/70 bg-emerald-950/60 text-emerald-200"
                              : "border-slate-700 bg-slate-800 text-slate-400"
                    }`}
                    title="Live Beep & Rule Guard Status"
                >
                    <span
                        className={`h-2 w-2 rounded-full ${
                            externalMismatch
                                ? "animate-ping bg-red-400"
                                : guardActive
                                  ? "animate-pulse bg-emerald-400"
                                  : "bg-slate-500"
                        }`}
                    />
                    <Shield className="h-3 w-3" />
                    <span className="hidden sm:inline">
                        {externalMismatch ? "Mismatch!" : "Guard Active"}
                    </span>
                </div>

                {/* 4. Expand Full Workstation Button */}
                <button
                    type="button"
                    onClick={onExpandWorkstation}
                    title="Expand Full SecureQA Workstation"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-800/80 text-slate-200 transition hover:bg-slate-700 hover:text-white"
                >
                    <Maximize2 className="h-3.5 w-3.5" />
                </button>
            </div>

            {/* Compact Toast Alert next to Pill on External Mismatch */}
            {externalMismatch && (
                <div className="flex w-80 items-start justify-between gap-2 rounded-lg border border-red-300 bg-red-600 p-3 text-xs text-white shadow-xl">
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-bold">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>{externalMismatch.fieldLabel} — Rule Violation</span>
                        </div>
                        <p className="font-mono text-[11px] text-red-100">
                            Entered: <strong>{externalMismatch.enteredValue}</strong> → Expected:{" "}
                            <strong>{externalMismatch.expectedValue}</strong>
                        </p>
                        <p className="text-[11px] text-red-100">{externalMismatch.ruleMessage}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onDismissMismatch}
                        className="rounded p-0.5 hover:bg-red-700"
                        aria-label="Dismiss"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                </div>
            )}

            {/* Compact Screen-Recording Frame Picker Popover */}
            {pickerOpen && (
                <div className="w-80 rounded-lg border border-slate-200 bg-white p-3 text-slate-900 shadow-2xl">
                    <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                        <span className="text-xs font-semibold text-slate-800">
                            Screen Recording Frames
                        </span>
                        <button
                            type="button"
                            onClick={() => setPickerOpen(false)}
                            className="rounded p-0.5 text-slate-400 hover:text-slate-700"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    <div className="flex gap-1.5">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                            className="hidden"
                            onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleVideoUpload(f);
                            }}
                        />
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={extracting}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded bg-[#0F172A] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-slate-800"
                        >
                            <Upload className="h-3 w-3" />
                            {extracting ? "Extracting..." : "Upload Video"}
                        </button>
                        <button
                            type="button"
                            onClick={() => setFrames(generateDemoRecordingKeyframes())}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                            <Sparkles className="h-3 w-3 text-[#059669]" />
                            Sample
                        </button>
                    </div>

                    {frames.length > 0 && (
                        <div className="mt-2.5 space-y-2">
                            <button
                                type="button"
                                onClick={() => {
                                    const target = frames[nextQueueIdx % frames.length];
                                    onAutoFillClientForm(target);
                                    setNextQueueIdx((i) => (i + 1) % frames.length);
                                    setPickerOpen(false);
                                }}
                                className="flex w-full items-center justify-center gap-1.5 rounded bg-[#059669] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-600"
                            >
                                <Zap className="h-3.5 w-3.5" />
                                Auto-Fill Next Record (#
                                {frames[nextQueueIdx % frames.length]?.recordNo})
                            </button>

                            <div className="max-h-44 space-y-1.5 overflow-y-auto">
                                {frames.map((frame, idx) => (
                                    <button
                                        key={frame.id}
                                        type="button"
                                        onClick={() => {
                                            onAutoFillClientForm(frame);
                                            setNextQueueIdx((idx + 1) % frames.length);
                                            setPickerOpen(false);
                                        }}
                                        className="flex w-full items-center gap-2.5 rounded border border-slate-200 p-1.5 text-left transition hover:border-[#059669] hover:bg-emerald-50/40"
                                    >
                                        {frame.dataUrl && (
                                            <img
                                                src={frame.dataUrl}
                                                alt={frame.timestampLabel}
                                                className="h-10 w-16 shrink-0 rounded object-cover"
                                            />
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-mono text-[11px] font-semibold text-slate-800">
                                                {frame.timestampLabel} • #{frame.recordNo}
                                            </p>
                                            <p className="truncate text-[10px] text-slate-500">
                                                {frame.normalizedValues.name}
                                            </p>
                                        </div>
                                        <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#059669]">
                                            Fill
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
