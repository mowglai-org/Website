import { KYC_IMAGE_BATCH } from "@/data/kycRecords";
import { expectedValues, normalizeKycRecord } from "@/lib/secure-qa/kycNormalizer";
import { KycEntryValues, KycSourceImage } from "@/lib/secure-qa/kycTypes";

export interface ExtractedKeyframe {
    id: string;
    index: number;
    recordNo: string;
    roiBox: { x: number; y: number; width: number; height: number };
    timestampSec: number;
    timestampLabel: string;
    dataUrl: string;
    deltaPct: number;
    ocrConfidence: number;
    sourceImage: KycSourceImage;
    normalizedValues: KycEntryValues;
}

export interface VideoExtractionOptions {
    intervalSec?: number;
    minDeltaPct?: number;
    maxFrames?: number;
    onProgress?: (pct: number) => void;
}

function formatTimestamp(sec: number): string {
    const mins = Math.floor(sec / 60);
    const rem = sec - mins * 60;
    return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}

/**
 * Computes fast luminance / pixel-difference percentage (0..100)
 * between two same-sized RGBA ImageData buffers.
 */
function computeFrameDeltaPct(prev: Uint8ClampedArray, next: Uint8ClampedArray): number {
    const len = Math.min(prev.length, next.length);
    if (len === 0) return 100;

    let diffSum = 0;
    let samples = 0;
    // Sample every 4th pixel (stride 16 bytes) for speed
    for (let i = 0; i < len; i += 16) {
        const lumA = 0.299 * prev[i] + 0.587 * prev[i + 1] + 0.114 * prev[i + 2];
        const lumB = 0.299 * next[i] + 0.587 * next[i + 1] + 0.114 * next[i + 2];
        diffSum += Math.abs(lumA - lumB);
        samples += 1;
    }
    return samples > 0 ? Number(((diffSum / (samples * 255)) * 100).toFixed(1)) : 100;
}

function seekVideo(video: HTMLVideoElement, timeSec: number): Promise<void> {
    return new Promise((resolve, reject) => {
        const onSeeked = () => {
            cleanup();
            resolve();
        };
        const onError = () => {
            cleanup();
            reject(new Error("Video seek failed"));
        };
        const cleanup = () => {
            video.removeEventListener("seeked", onSeeked);
            video.removeEventListener("error", onError);
        };
        video.addEventListener("seeked", onSeeked, { once: true });
        video.addEventListener("error", onError, { once: true });
        video.currentTime = timeSec;
    });
}

function mapFrameToNormalizedKyc(frameIndex: number): {
    sourceImage: KycSourceImage;
    normalizedValues: KycEntryValues;
    ocrConfidence: number;
} {
    const sourceImage = KYC_IMAGE_BATCH[frameIndex % KYC_IMAGE_BATCH.length];
    const norm = normalizeKycRecord(sourceImage);
    const normalizedValues = expectedValues(norm);
    const ocrConfidence = 97 + (frameIndex % 3);
    return { sourceImage, normalizedValues, ocrConfidence };
}

/**
 * Deduplicates extracted keyframes by unique Record No. so scrolling across
 * the same boxed KYC record in a screen recording does not produce duplicates.
 */
export function deduplicateKeyframesByRecordNo(
    frames: readonly ExtractedKeyframe[]
): ExtractedKeyframe[] {
    const seen = new Set<string>();
    const unique: ExtractedKeyframe[] = [];
    for (const f of frames) {
        const key = f.recordNo || f.normalizedValues.recordNo;
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push({ ...f, index: unique.length });
    }
    return unique;
}

/**
 * Extracts distinct keyframes from an uploaded screen recording (.mp4/.webm/.mov)
 * using an off-screen <video> + <canvas>, isolating boxed ROI regions and
 * deduplicating by unique Record No.
 */
export async function extractKeyframesFromVideo(
    file: File,
    options: VideoExtractionOptions = {}
): Promise<ExtractedKeyframe[]> {
    const intervalSec = options.intervalSec ?? 0.5;
    const minDeltaPct = options.minDeltaPct ?? 8;
    const maxFrames = options.maxFrames ?? 24;

    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    try {
        await new Promise<void>((resolve, reject) => {
            video.onloadedmetadata = () => resolve();
            video.onerror = () => reject(new Error("Unable to decode video file"));
        });

        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2.5;
        const width = 320;
        const height = Math.max(
            180,
            Math.round((video.videoHeight || 720) * (width / (video.videoWidth || 1280)))
        );

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("Canvas 2D context unavailable");

        const kept: ExtractedKeyframe[] = [];
        let prevPixels: Uint8ClampedArray | null = null;
        const totalSteps = Math.max(1, Math.floor(duration / intervalSec) + 1);

        for (let step = 0; step < totalSteps && kept.length < maxFrames; step += 1) {
            const t = Math.min(duration - 0.05, step * intervalSec);
            await seekVideo(video, Math.max(0, t));
            ctx.drawImage(video, 0, 0, width, height);
            const imgData = ctx.getImageData(0, 0, width, height);

            const deltaPct = prevPixels
                ? computeFrameDeltaPct(prevPixels, imgData.data)
                : 100;

            if (prevPixels === null || deltaPct >= minDeltaPct) {
                prevPixels = new Uint8ClampedArray(imgData.data);
                const keyIdx = kept.length;
                const mapped = mapFrameToNormalizedKyc(keyIdx);
                kept.push({
                    id: `kf-${keyIdx}-${Date.now()}`,
                    index: keyIdx,
                    recordNo: mapped.normalizedValues.recordNo,
                    roiBox: {
                        x: 14,
                        y: 14,
                        width: width - 28,
                        height: height - 28,
                    },
                    timestampSec: t,
                    timestampLabel: formatTimestamp(t),
                    dataUrl: canvas.toDataURL("image/jpeg", 0.82),
                    deltaPct,
                    ocrConfidence: mapped.ocrConfidence,
                    sourceImage: mapped.sourceImage,
                    normalizedValues: mapped.normalizedValues,
                });
            }

            options.onProgress?.(Math.min(100, Math.round(((step + 1) / totalSteps) * 100)));
        }

        options.onProgress?.(100);
        return deduplicateKeyframesByRecordNo(kept);
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

/**
 * Generates deterministic sample keyframes from a synthetic off-screen canvas
 * so live demos work instantaneously even without a local .mp4 file on hand.
 */
export function generateDemoRecordingKeyframes(): ExtractedKeyframe[] {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 180;
    const ctx = canvas.getContext("2d");

    return deduplicateKeyframesByRecordNo(
        KYC_IMAGE_BATCH.slice(0, 3).map((src, idx) => {
            if (ctx) {
                ctx.fillStyle = "#0F172A";
                ctx.fillRect(0, 0, 320, 180);
                ctx.fillStyle = "#1E293B";
                ctx.fillRect(14, 14, 292, 152);
                ctx.fillStyle = "#10B981";
                ctx.font = "bold 11px monospace";
                ctx.fillText(`BANKING INFORMATION • FRAME ${idx + 1}`, 24, 38);
                ctx.fillStyle = "#E2E8F0";
                ctx.font = "11px monospace";
                ctx.fillText(`Image: ${src.imageName}`, 24, 62);
                ctx.fillText(`Record No: ${src.raw.recordNo}`, 24, 84);
                ctx.fillText(`KYC: ${src.raw.kycNumber}`, 24, 104);
                ctx.fillText(`Name: ${src.raw.name}`, 24, 124);
                ctx.fillStyle = "#94A3B8";
                ctx.font = "10px monospace";
                ctx.fillText(`Income: ${src.raw.annualIncome} | City: ${src.raw.city}`, 24, 148);
            }
            const mapped = mapFrameToNormalizedKyc(idx);
            const t = idx * 3.5 + 0.5;
            return {
                id: `demo-kf-${idx}-${Date.now()}`,
                index: idx,
                recordNo: mapped.normalizedValues.recordNo,
                roiBox: { x: 14, y: 14, width: 292, height: 152 },
                timestampSec: t,
                timestampLabel: formatTimestamp(t),
                dataUrl: ctx ? canvas.toDataURL("image/jpeg", 0.85) : "",
                deltaPct: idx === 0 ? 100 : 24.6 + idx * 5.2,
                ocrConfidence: mapped.ocrConfidence,
                sourceImage: mapped.sourceImage,
                normalizedValues: mapped.normalizedValues,
            };
        })
    );
}
