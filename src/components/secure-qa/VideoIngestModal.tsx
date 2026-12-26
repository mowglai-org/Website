"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Film, Play, Sparkles, Upload, X } from "lucide-react";
import { KYC_FIELDS } from "@/lib/secure-qa/kycSchema";
import {
    ExtractedKeyframe,
    extractKeyframesFromVideo,
    generateDemoRecordingKeyframes,
} from "@/utils/videoFrameExtractor";

interface VideoIngestModalProps {
    open: boolean;
    onClose: () => void;
    onAutoFillFrame: (frame: ExtractedKeyframe) => void;
    onRunBatchAutoFill: (frames: ExtractedKeyframe[]) => void;
}

export function VideoIngestModal({
    open,
    onClose,
    onAutoFillFrame,
    onRunBatchAutoFill,
}: VideoIngestModalProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [extracting, setExtracting] = useState(false);
    const [progressPct, setProgressPct] = useState(0);
    const [fileName, setFileName] = useState<string | null>(null);
    const [frames, setFrames] = useState<ExtractedKeyframe[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    if (!open) return null;

    const selectedFrame = frames.find((f) => f.id === selectedId) ?? frames[0] ?? null;

    const handleFile = async (file: File) => {
        setError(null);
        setExtracting(true);
        setProgressPct(0);
        setFileName(file.name);
        try {
            const extracted = await extractKeyframesFromVideo(file, {
                intervalSec: 0.5,
                minDeltaPct: 8,
                onProgress: setProgressPct,
            });
            if (extracted.length === 0) {
                setError("No distinct keyframes found in this recording.");
            } else {
                setFrames(extracted);
                setSelectedId(extracted[0].id);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to extract frames.");
        } finally {
            setExtracting(false);
        }
    };

    const handleLoadSampleRecording = () => {
        setError(null);
        setFileName("kyc_client_screen_recording_sample.mp4");
        const demoFrames = generateDemoRecordingKeyframes();
        setFrames(demoFrames);
        setSelectedId(demoFrames[0]?.id ?? null);
        setProgressPct(100);
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-200 bg-[#0F172A] px-5 py-3 text-white">
                    <div className="flex items-center gap-2.5">
                        <Film className="h-4 w-4 text-emerald-400" />
                        <div>
                            <h2 className="text-sm font-semibold">
                                Screen-Recording Ingestion &amp; Keyframe Extractor
                            </h2>
                            <p className="text-[11px] text-slate-400">
                                Upload .mp4 / .webm / .mov • Deduplicates static frames (&lt;8% delta) • Normalizes 25 KYC fields
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                        aria-label="Close modal"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 space-y-4 overflow-y-auto p-5">
                    {/* Upload & Sample Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-slate-300 bg-slate-50 p-4">
                        <div className="flex items-center gap-3">
                            <Upload className="h-5 w-5 text-slate-500" />
                            <div>
                                <p className="text-xs font-semibold text-slate-800">
                                    {fileName || "Select a client screen recording (.mp4, .webm, .mov)"}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                    Scans every 0.5s via HTML5 Canvas, keeps distinct keyframes, and runs KYC normalization.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                                className="hidden"
                                onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) void handleFile(f);
                                }}
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={extracting}
                                className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0F172A] px-3 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                            >
                                <Upload className="h-3.5 w-3.5" />
                                Choose Video
                            </button>
                            <button
                                type="button"
                                onClick={handleLoadSampleRecording}
                                disabled={extracting}
                                className="inline-flex h-8 items-center gap-1.5 rounded border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                                <Sparkles className="h-3.5 w-3.5 text-[#059669]" />
                                Load Sample Recording
                            </button>
                        </div>
                    </div>

                    {extracting && (
                        <div className="space-y-1.5">
                            <div className="flex justify-between text-xs text-slate-600">
                                <span>Extracting &amp; deduplicating keyframes...</span>
                                <span className="font-mono font-semibold">{progressPct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                                <div
                                    className="h-full bg-[#059669] transition-all"
                                    style={{ width: `${progressPct}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {error && (
                        <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                            {error}
                        </p>
                    )}

                    {/* Extracted Frames Filmstrip */}
                    {frames.length > 0 && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                                    Extracted Frames Strip ({frames.length} Keyframes)
                                </h3>
                                <span className="font-mono text-[11px] text-slate-500">
                                    Click any frame to inspect normalized KYC fields
                                </span>
                            </div>

                            <div className="flex gap-3 overflow-x-auto pb-2">
                                {frames.map((frame) => {
                                    const active = selectedFrame?.id === frame.id;
                                    return (
                                        <button
                                            key={frame.id}
                                            type="button"
                                            onClick={() => setSelectedId(frame.id)}
                                            className={`w-48 shrink-0 overflow-hidden rounded-md border text-left transition ${
                                                active
                                                    ? "border-[#2563EB] ring-2 ring-[#2563EB]/20"
                                                    : "border-slate-200 hover:border-slate-300"
                                            }`}
                                        >
                                            {frame.dataUrl && (
                                                <img
                                                    src={frame.dataUrl}
                                                    alt={`Frame ${frame.timestampLabel}`}
                                                    className="h-24 w-full object-cover"
                                                />
                                            )}
                                            <div className="space-y-1 bg-white p-2">
                                                <div className="flex items-center justify-between font-mono text-[10px]">
                                                    <span className="font-semibold text-slate-900">
                                                        {frame.timestampLabel}
                                                    </span>
                                                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-[#059669]">
                                                        {frame.ocrConfidence}% OCR
                                                    </span>
                                                </div>
                                                <p className="truncate font-mono text-[11px] font-medium text-slate-700">
                                                    #{frame.normalizedValues.recordNo} •{" "}
                                                    {frame.normalizedValues.kycNumber}
                                                </p>
                                                <p className="truncate text-[10px] text-slate-500">
                                                    {frame.normalizedValues.name}
                                                </p>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Selected Frame Normalized Preview */}
                    {selectedFrame && (
                        <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
                            <div className="mb-2 flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                                    Normalized KYC Payload ({selectedFrame.sourceImage.imageName})
                                </span>
                                <span className="font-mono text-[11px] text-slate-500">
                                    Delta: {selectedFrame.deltaPct}%
                                </span>
                            </div>
                            <div className="grid max-h-40 grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto text-[11px] sm:grid-cols-3">
                                {KYC_FIELDS.map((f) => (
                                    <div key={f.key} className="truncate">
                                        <span className="text-slate-500">{f.label}: </span>
                                        <strong className="font-mono text-slate-900">
                                            {selectedFrame.normalizedValues[f.key]}
                                        </strong>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-8 rounded border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                        Cancel
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={!selectedFrame}
                            onClick={() => {
                                if (selectedFrame) {
                                    onAutoFillFrame(selectedFrame);
                                    onClose();
                                }
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-40"
                        >
                            <Play className="h-3.5 w-3.5 text-[#059669]" />
                            Auto-Fill From Frame
                        </button>
                        <button
                            type="button"
                            disabled={frames.length === 0}
                            onClick={() => {
                                if (frames.length > 0) {
                                    onRunBatchAutoFill(frames);
                                    onClose();
                                }
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0F172A] px-3.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40"
                        >
                            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                            Run Batch Auto-Fill ({frames.length})
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
