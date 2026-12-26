"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, EyeOff, Link2, ShieldAlert, X } from "lucide-react";
import {
    Group,
    Panel,
    Separator,
    useGroupRef,
} from "react-resizable-panels";
import { KYC_IMAGE_BATCH } from "@/data/kycRecords";
import { useSecurityLockdown } from "@/hooks/useSecurityLockdown";
import { useSoundAlert } from "@/hooks/useSoundAlert";
import {
    createAuditEvent,
    exportSessionCsv,
    SecurityAuditEvent,
    SecurityEventInput,
} from "@/lib/secure-qa/auditLog";
import { emptyKycValues, KYC_FIELDS } from "@/lib/secure-qa/kycSchema";
import {
    checkKycField,
    expectedValues,
    KycFieldCheck,
    normalizeKycRecord,
} from "@/lib/secure-qa/kycNormalizer";
import { KycEntryValues, KycFieldKey, KycSummaryRow } from "@/lib/secure-qa/kycTypes";
import { PROCESS_BLACKLIST } from "@/lib/secure-qa/securityPolicy";
import {
    enforceClipboardGuard,
    ExternalFieldMismatchEvent,
    isTauriRuntime,
    listenTauriEvent,
    ProcessBlockedEvent,
    setProcessBlacklist,
    setScreenCaptureProtection,
    setWindowMode,
    startProcessWatchdog,
    syncRecordToExternalWindow,
    triggerWinformsSaveAndDismissModal,
    WindowMode,
    WindowModeAdaptedEvent,
} from "@/lib/secure-qa/tauriBridge";
import { ExtractedKeyframe } from "@/utils/videoFrameExtractor";
import { DataEntryForm } from "./DataEntryForm";
import { FloatingActionPill } from "./FloatingActionPill";
import { LockdownModal } from "./LockdownModal";
import { MasterSummaryGrid } from "./MasterSummaryGrid";
import { ScreenCaptureGuard } from "./ScreenCaptureGuard";
import { SecurityMonitorPanel } from "./SecurityMonitorPanel";
import { SimulatedClientWindow } from "./SimulatedClientWindow";
import { SourceDocumentViewer } from "./SourceDocumentViewer";
import { TopBar } from "./TopBar";
import { VideoIngestModal } from "./VideoIngestModal";

export function SecureQAWorkstation() {
    // Active image in the encrypted KYC batch (keyed by image name).
    const [activeRecordId, setActiveRecordId] = useState<string>(KYC_IMAGE_BATCH[0].imageName);
    const [view, setView] = useState<"entry" | "summary">("entry");
    const [entryMode, setEntryMode] = useState<"manual" | "assist">("manual");

    const {
        muted,
        toggleMute,
        playErrorBeep,
        playDoubleWarning,
        playSuccessChime,
        playSecurityAlarm,
    } = useSoundAlert();

    // Win32 / Session Isolation state
    const [screenBlackout, setScreenBlackout] = useState<boolean>(false);
    const [sessionLockActive, setSessionLockActive] = useState<boolean>(true);
    const [nativeRuntime, setNativeRuntime] = useState<boolean>(false);
    // Append-only security audit log (newest first; entries are frozen).
    const [auditLog, setAuditLog] = useState<readonly SecurityAuditEvent[]>([]);
    const [violationCount, setViolationCount] = useState<number>(0);

    const [formValues, setFormValues] = useState<KycEntryValues>(emptyKycValues);
    const [focusedField, setFocusedField] = useState<KycFieldKey>("recordNo");
    const [lastKey, setLastKey] = useState<string | null>(null);
    const [lastKeyMismatch, setLastKeyMismatch] = useState<boolean>(false);

    const [recordTypoCount, setRecordTypoCount] = useState<number>(0);
    const [usedAssistOnRecord, setUsedAssistOnRecord] = useState<boolean>(false);
    const [summaryGrid, setSummaryGrid] = useState<KycSummaryRow[]>([]);

    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [lockdownOpen, setLockdownOpen] = useState<boolean>(false);
    const [blockedProcessName, setBlockedProcessName] = useState<string>("SnippingTool.exe");
    const [blockedActionStatus, setBlockedActionStatus] =
        useState<string>("Process Terminated");

    const [autoTyping, setAutoTyping] = useState<boolean>(false);
    const autoTypeTimerRef = useRef<number | null>(null);

    // Video ingestion & Client Software bidirectional sync state
    const [videoIngestOpen, setVideoIngestOpen] = useState<boolean>(false);
    const [clientMirrorOpen, setClientMirrorOpen] = useState<boolean>(true);
    const [clientSyncState, setClientSyncState] = useState<"ACTIVE" | "MIRRORED" | "SYNCING">(
        "ACTIVE"
    );
    const [syncedMirrorFeed, setSyncedMirrorFeed] = useState<string[]>([]);
    const [externalMismatch, setExternalMismatch] = useState<ExternalFieldMismatchEvent | null>(
        null
    );
    const [windowMode, setWindowModeState] = useState<WindowMode>("overlay");
    const [clientValues, setClientValues] = useState<KycEntryValues>(emptyKycValues);
    const [clientFillProgress, setClientFillProgress] = useState<{
        current: number;
        total: number;
    } | null>(null);
    const [clientActiveField, setClientActiveField] = useState<KycFieldKey | null>(null);
    const [clientInvalidField, setClientInvalidField] = useState<KycFieldKey | null>(null);
    const [clientSaveModalOpen, setClientSaveModalOpen] = useState<boolean>(false);

    // Resizable panel group refs (double-click any separator to reset)
    const verticalGroupRef = useGroupRef();
    const workspaceGroupRef = useGroupRef();
    const dockGroupRef = useGroupRef();

    const activeImage = useMemo(
        () => KYC_IMAGE_BATCH.find((r) => r.imageName === activeRecordId) ?? KYC_IMAGE_BATCH[0],
        [activeRecordId]
    );
    // Expected value for every field, derived from the raw image extracts.
    const normalized = useMemo(() => normalizeKycRecord(activeImage), [activeImage]);

    const processed = useMemo(() => {
        const map = new Map<string, "saved" | "deleted">();
        for (const r of summaryGrid) {
            if (!map.has(r.imageName)) map.set(r.imageName, r.status === "Deleted" ? "deleted" : "saved");
        }
        return map;
    }, [summaryGrid]);
    const processedSet = useMemo(() => new Set(processed.keys()), [processed]);

    const activeRecordIdRef = useRef(activeRecordId);
    useEffect(() => {
        activeRecordIdRef.current = activeRecordId;
    }, [activeRecordId]);

    const logSecurityEvent = useCallback((input: SecurityEventInput) => {
        const entry = createAuditEvent(input, activeRecordIdRef.current);
        setAuditLog((prev) => Object.freeze([entry, ...prev]));
    }, []);

    const showToast = useCallback((msg: string) => {
        setToastMsg(msg);
        window.setTimeout(() => setToastMsg(null), 3500);
    }, []);

    const stopAutoType = useCallback(() => {
        if (autoTypeTimerRef.current !== null) {
            window.clearTimeout(autoTypeTimerRef.current);
            autoTypeTimerRef.current = null;
        }
        setAutoTyping(false);
    }, []);

    const triggerBlockedAppIntervention = useCallback(
        (
            appName: string,
            actionStatus = "Process Terminated",
            customTime?: string,
            terminated = true
        ) => {
            stopAutoType();
            playDoubleWarning();
            const timeLabel =
                customTime ||
                new Date().toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                });
            setBlockedProcessName(appName);
            setBlockedActionStatus(actionStatus);
            setLockdownOpen(true);
            setViolationCount((n) => n + 1);
            logSecurityEvent({
                type: terminated ? "PROCESS_TERMINATED" : "PROCESS_TERMINATION_FAILED",
                target: appName,
                detail: `${actionStatus} at ${timeLabel}; UI locked pending Supervisor PIN`,
            });
        },
        [logSecurityEvent, playDoubleWarning, stopAutoType]
    );

    const triggerExternalMismatch = useCallback(
        (evt: ExternalFieldMismatchEvent) => {
            playErrorBeep();
            setExternalMismatch(evt);
            logSecurityEvent({
                type: "EXTERNAL_ENTRY_MISMATCH",
                target: evt.fieldLabel,
                detail: `Client app entered "${evt.enteredValue}" (expected "${evt.expectedValue}") — ${evt.ruleMessage}`,
            });
        },
        [logSecurityEvent, playErrorBeep]
    );

    const handleSimulateExternalTypo = useCallback(() => {
        const samples: Array<{ key: KycFieldKey; wrongValue: string }> = [
            { key: "gender", wrongValue: "male" },
            { key: "annualIncome", wrongValue: "607720.8" },
            { key: "name", wrongValue: "Mr Reinkemeyer" },
            { key: "landmark", wrongValue: "Not Available" },
        ];
        const pick = samples[Math.floor(Math.random() * samples.length)];
        const def = KYC_FIELDS.find((f) => f.key === pick.key) ?? KYC_FIELDS[0];
        const check = checkKycField(def.rule, pick.wrongValue, normalized[pick.key]);
        triggerExternalMismatch({
            fieldKey: def.key,
            fieldLabel: def.label,
            enteredValue: pick.wrongValue,
            expectedValue: normalized[pick.key].expected,
            ruleMessage: check.message ?? def.ruleHint,
            timestamp: new Date().toLocaleTimeString("en-US", { hour12: true }),
        });
    }, [normalized, triggerExternalMismatch]);

    const runAnimatedFrameFill = useCallback(
        (frame: ExtractedKeyframe, onDone?: () => void) => {
            stopAutoType();
            setView("entry");
            setActiveRecordId(frame.sourceImage.imageName);
            setFormValues(emptyKycValues());
            setEntryMode("assist");
            setUsedAssistOnRecord(true);
            setAutoTyping(true);
            setClientSyncState("SYNCING");
            setSyncedMirrorFeed([]);

            let idx = 0;
            const step = () => {
                if (idx >= KYC_FIELDS.length) {
                    setAutoTyping(false);
                    autoTypeTimerRef.current = null;
                    setClientSyncState("MIRRORED");
                    void syncRecordToExternalWindow(
                        frame.normalizedValues,
                        "BANKING INFORMATION"
                    ).then((res) => {
                        logSecurityEvent({
                            type: "CLIENT_SYNC",
                            target: frame.sourceImage.imageName,
                            detail: res.message,
                        });
                        showToast(res.message);
                    });
                    onDone?.();
                    return;
                }
                const def = KYC_FIELDS[idx];
                const val = frame.normalizedValues[def.key];
                setFocusedField(def.key);
                setClientActiveField(def.key);
                setClientFillProgress({ current: idx + 1, total: KYC_FIELDS.length });
                setFormValues((prev) => ({ ...prev, [def.key]: val }));
                setClientValues((prev) => ({ ...prev, [def.key]: val }));
                setSyncedMirrorFeed((prev) =>
                    [`[SYNCED → Client App] ${def.label}: ${val}`, ...prev].slice(0, 8)
                );
                idx += 1;
                autoTypeTimerRef.current = window.setTimeout(step, 60);
            };

            autoTypeTimerRef.current = window.setTimeout(step, 60);
        },
        [logSecurityEvent, showToast, stopAutoType]
    );

    const handleClientWindowSave = useCallback(() => {
        setClientSaveModalOpen(true);
        window.setTimeout(() => {
            void triggerWinformsSaveAndDismissModal("BANKING INFORMATION").then((res) => {
                setClientSaveModalOpen(false);
                setClientValues(emptyKycValues());
                setFormValues(emptyKycValues());
                setClientInvalidField(null);
                setExternalMismatch(null);
                logSecurityEvent({
                    type: "CLIENT_SYNC",
                    target: activeImage.imageName,
                    detail: res.message,
                });
                showToast(res.message);
            });
        }, 900);
    }, [activeImage.imageName, logSecurityEvent, showToast]);

    const handleChangeWindowMode = useCallback(
        async (mode: WindowMode) => {
            setWindowModeState(mode);
            const res = await setWindowMode(mode, "BANKING INFORMATION");
            showToast(res.message);
        },
        [showToast]
    );

    const handleClientWindowFieldEdit = useCallback(
        (key: KycFieldKey, nextVal: string) => {
            setClientValues((prev) => ({ ...prev, [key]: nextVal }));
            const def = KYC_FIELDS.find((f) => f.key === key) ?? KYC_FIELDS[0];
            const check = checkKycField(def.rule, nextVal, normalized[key]);
            if (check.status === "mismatch") {
                setClientInvalidField(key);
                triggerExternalMismatch({
                    fieldKey: def.key,
                    fieldLabel: def.label,
                    enteredValue: nextVal,
                    expectedValue: normalized[key].expected,
                    ruleMessage: check.message ?? def.ruleHint,
                    timestamp: new Date().toLocaleTimeString("en-US", { hour12: true }),
                });
            } else {
                setClientInvalidField(null);
                if (externalMismatch?.fieldKey === key) {
                    setExternalMismatch(null);
                }
            }
        },
        [externalMismatch?.fieldKey, normalized, triggerExternalMismatch]
    );

    const handlePillAutoFill = useCallback(
        (frame?: ExtractedKeyframe) => {
            const targetVals = frame ? frame.normalizedValues : expectedValues(normalized);
            const targetImage = frame ? frame.sourceImage : activeImage;
            if (frame) {
                setActiveRecordId(frame.sourceImage.imageName);
            }
            stopAutoType();
            setClientValues(emptyKycValues());
            setFormValues(emptyKycValues());
            setClientInvalidField(null);
            setExternalMismatch(null);
            setAutoTyping(true);
            setClientSyncState("SYNCING");

            let idx = 0;
            const step = () => {
                if (idx >= KYC_FIELDS.length) {
                    setAutoTyping(false);
                    setClientFillProgress(null);
                    setClientActiveField(null);
                    setClientSyncState("MIRRORED");
                    autoTypeTimerRef.current = null;
                    void syncRecordToExternalWindow(targetVals, "BANKING INFORMATION").then(
                        (res) => {
                            logSecurityEvent({
                                type: "CLIENT_SYNC",
                                target: targetImage.imageName,
                                detail: res.message,
                            });
                            showToast(res.message);
                        }
                    );
                    return;
                }
                const def = KYC_FIELDS[idx];
                const val = targetVals[def.key];
                setClientActiveField(def.key);
                setClientFillProgress({ current: idx + 1, total: KYC_FIELDS.length });
                setClientValues((prev) => ({ ...prev, [def.key]: val }));
                setFormValues((prev) => ({ ...prev, [def.key]: val }));
                setSyncedMirrorFeed((prev) =>
                    [`[SYNCED → Client App] ${def.label}: ${val}`, ...prev].slice(0, 8)
                );
                idx += 1;
                autoTypeTimerRef.current = window.setTimeout(step, 60);
            };
            autoTypeTimerRef.current = window.setTimeout(step, 60);
        },
        [activeImage, logSecurityEvent, normalized, showToast, stopAutoType]
    );

    const handleRunBatchAutoFill = useCallback(
        (frames: ExtractedKeyframe[]) => {
            if (frames.length === 0) return;
            let cursor = 0;
            const nextFrame = () => {
                if (cursor >= frames.length) return;
                const current = frames[cursor];
                cursor += 1;
                runAnimatedFrameFill(current, () => {
                    if (cursor < frames.length) {
                        autoTypeTimerRef.current = window.setTimeout(nextFrame, 350);
                    }
                });
            };
            nextFrame();
        },
        [runAnimatedFrameFill]
    );

    // Initialize Tauri Win32 hooks & process-blocked / external-mismatch / window-mode-adapted listeners
    useEffect(() => {
        let unlistenBlocked: (() => void) | null = null;
        let unlistenMismatch: (() => void) | null = null;
        let unlistenAdapted: (() => void) | null = null;

        const initTauri = async () => {
            if (isTauriRuntime()) {
                setNativeRuntime(true);
                await setProcessBlacklist(PROCESS_BLACKLIST);
                await startProcessWatchdog(true);
                await enforceClipboardGuard(true, true);
                const cap = await setScreenCaptureProtection(true);
                setScreenBlackout(cap.ok);

                unlistenBlocked = await listenTauriEvent<ProcessBlockedEvent>(
                    "process-blocked",
                    (payload) => {
                        triggerBlockedAppIntervention(
                            `${payload.appName} (pid ${payload.pid})`,
                            payload.action,
                            payload.timestamp,
                            payload.terminated
                        );
                    }
                );

                unlistenMismatch = await listenTauriEvent<ExternalFieldMismatchEvent>(
                    "external-field-mismatch",
                    (payload) => {
                        triggerExternalMismatch(payload);
                    }
                );

                unlistenAdapted = await listenTauriEvent<WindowModeAdaptedEvent>(
                    "window-mode-adapted",
                    (payload) => {
                        setWindowModeState(payload.mode);
                        showToast(payload.reason);
                    }
                );
            }
        };

        void initTauri();

        return () => {
            if (unlistenBlocked) unlistenBlocked();
            if (unlistenMismatch) unlistenMismatch();
            if (unlistenAdapted) unlistenAdapted();
        };
    }, [showToast, triggerBlockedAppIntervention, triggerExternalMismatch]);

    const handleToggleScreenBlackout = useCallback(async () => {
        const next = !screenBlackout;
        setScreenBlackout(next);
        const res = await setScreenCaptureProtection(next);
        logSecurityEvent({
            type: "POLICY_CHANGED",
            target: "Screen capture protection",
            detail: `${next ? "Enabled" : "Disabled"}: ${res.message}`,
        });
        showToast(res.message);
    }, [logSecurityEvent, screenBlackout, showToast]);

    const handleToggleSessionLock = useCallback(async () => {
        const next = !sessionLockActive;
        setSessionLockActive(next);
        const res = await startProcessWatchdog(next);
        logSecurityEvent({
            type: "POLICY_CHANGED",
            target: "Session lock",
            detail: `${next ? "Enabled" : "Disabled"}: ${res.message}`,
        });
        showToast(res.message);
    }, [logSecurityEvent, sessionLockActive, showToast]);

    // Global capture / clipboard / navigation guard (masking + audit)
    const handleMask = useCallback(() => {
        stopAutoType();
        playSecurityAlarm();
    }, [playSecurityAlarm, stopAutoType]);

    const captureGuard = useSecurityLockdown({
        enabled: sessionLockActive,
        onEvent: logSecurityEvent,
        onMask: handleMask,
    });

    const handleHardwareInputBlocked = useCallback(
        (field: KycFieldKey, key: string) => {
            playErrorBeep();
            logSecurityEvent({
                type: "HARDWARE_INPUT_BLOCKED",
                target: field,
                detail: `Hardware key "${key.length === 1 ? "•" : key}" rejected on PII field; virtual keyboard required`,
            });
            showToast("Hardware keyboard disabled for PII — use the virtual keyboard");
        },
        [logSecurityEvent, playErrorBeep, showToast]
    );

    useEffect(() => {
        return () => stopAutoType();
    }, [stopAutoType]);

    const resetForm = useCallback(() => {
        stopAutoType();
        setFormValues(emptyKycValues());
        setRecordTypoCount(0);
        setUsedAssistOnRecord(false);
        setFocusedField("recordNo");
        setLastKey(null);
        setLastKeyMismatch(false);
    }, [stopAutoType]);

    const handleSelectRecord = (imageName: string) => {
        resetForm();
        setActiveRecordId(imageName);
        setView("entry");
    };

    const fieldChecks = useMemo(() => {
        const map = {} as Record<KycFieldKey, KycFieldCheck>;
        for (const def of KYC_FIELDS) {
            map[def.key] = checkKycField(def.rule, formValues[def.key], normalized[def.key]);
        }
        return map;
    }, [formValues, normalized]);

    const handleFieldChange = useCallback(
        (fieldKey: KycFieldKey, nextValue: string) => {
            const def = KYC_FIELDS.find((d) => d.key === fieldKey)!;
            const prevValue = formValues[fieldKey];
            const prevCheck = checkKycField(def.rule, prevValue, normalized[fieldKey]);
            const nextCheck = checkKycField(def.rule, nextValue, normalized[fieldKey]);

            setFormValues((prev) => ({ ...prev, [fieldKey]: nextValue }));

            const isTypingForward = nextValue.length > prevValue.length;
            if (isTypingForward) setLastKey(nextValue[nextValue.length - 1]);

            if (isTypingForward && nextCheck.status === "mismatch") {
                setLastKeyMismatch(true);
                playErrorBeep();
                // Count a typo once per new error, not on every keystroke after it.
                if (prevCheck.status !== "mismatch") setRecordTypoCount((c) => c + 1);
            } else {
                setLastKeyMismatch(false);
            }
        },
        [formValues, normalized, playErrorBeep]
    );

    const handleVirtualKeyPress = (key: string) => {
        if (entryMode === "assist") setUsedAssistOnRecord(true);
        const current = formValues[focusedField];
        if (key === "BACK") {
            handleFieldChange(focusedField, current.slice(0, -1));
            return;
        }
        // Auto-Assist resolves letter casing to the normalised target; Manual types literally.
        const expectedChar = normalized[focusedField].expected[current.length];
        const resolved =
            entryMode === "assist" && expectedChar && expectedChar.toLowerCase() === key.toLowerCase()
                ? expectedChar
                : key;
        handleFieldChange(focusedField, current + resolved);
    };

    const handleToggleAutoFill = () => {
        if (autoTyping) {
            stopAutoType();
            return;
        }
        stopAutoType();
        setEntryMode("assist");
        setUsedAssistOnRecord(true);
        setAutoTyping(true);

        // Fill every field that is not yet verified, starting from the focused one.
        const startIdx = Math.max(0, KYC_FIELDS.findIndex((d) => d.key === focusedField));
        const order = [...KYC_FIELDS.slice(startIdx), ...KYC_FIELDS.slice(0, startIdx)].filter(
            (d) => fieldChecks[d.key].status !== "verified"
        );
        let idx = 0;
        let charIdx = 0;
        let working = { ...formValues };

        const step = () => {
            if (idx >= order.length) {
                setAutoTyping(false);
                autoTypeTimerRef.current = null;
                return;
            }
            const item = order[idx];
            const target = normalized[item.key].expected;
            if (charIdx === 0) {
                working = { ...working, [item.key]: "" };
                setFocusedField(item.key);
            }
            if (charIdx < target.length) {
                working = { ...working, [item.key]: target.slice(0, charIdx + 1) };
                setFormValues(working);
                setLastKey(target[charIdx]);
                setLastKeyMismatch(false);
                charIdx += 1;
                autoTypeTimerRef.current = window.setTimeout(step, 18);
            } else {
                idx += 1;
                charIdx = 0;
                autoTypeTimerRef.current = window.setTimeout(step, 60);
            }
        };

        autoTypeTimerRef.current = window.setTimeout(step, 60);
    };

    const verifiedCount = KYC_FIELDS.filter((d) => fieldChecks[d.key].status === "verified").length;

    const advanceToNextImage = (justDone: string) => {
        const done = new Set(processedSet).add(justDone);
        const curIdx = KYC_IMAGE_BATCH.findIndex((r) => r.imageName === justDone);
        for (let step = 1; step <= KYC_IMAGE_BATCH.length; step++) {
            const next = KYC_IMAGE_BATCH[(curIdx + step) % KYC_IMAGE_BATCH.length];
            if (!done.has(next.imageName)) {
                handleSelectRecord(next.imageName);
                return;
            }
        }
        resetForm();
        setView("summary");
        showToast("Batch complete — all images processed");
    };

    const nowLabel = () =>
        new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

    const handleSave = () => {
        if (verifiedCount !== KYC_FIELDS.length) return;
        playSuccessChime();
        setSummaryGrid((prev) => [
            {
                id: `sum-${Date.now()}`,
                imageName: activeImage.imageName,
                recordNo: formValues.recordNo,
                values: { ...formValues },
                typosCaught: recordTypoCount,
                entryMode: usedAssistOnRecord || entryMode === "assist" ? "Auto-Assist" : "Manual",
                status: "100% Verified",
                timestamp: nowLabel(),
            },
            ...prev.filter((r) => r.imageName !== activeImage.imageName),
        ]);
        advanceToNextImage(activeImage.imageName);
    };

    const handleDelete = () => {
        setSummaryGrid((prev) => [
            {
                id: `sum-${Date.now()}`,
                imageName: activeImage.imageName,
                recordNo: normalized.recordNo.expected,
                values: null,
                typosCaught: recordTypoCount,
                entryMode: "Manual",
                status: "Deleted",
                timestamp: nowLabel(),
            },
            ...prev.filter((r) => r.imageName !== activeImage.imageName),
        ]);
        showToast(`${activeImage.imageName} discarded from batch`);
        advanceToNextImage(activeImage.imageName);
    };

    const formActions = {
        onNew: resetForm,
        onSave: handleSave,
        onDelete: handleDelete,
        onCancel: () => {
            stopAutoType();
            setFormValues((prev) => ({ ...prev, [focusedField]: "" }));
            setLastKeyMismatch(false);
        },
        onClose: () => {
            stopAutoType();
            setView("summary");
        },
        onBackup: () => {
            exportSessionCsv(summaryGrid, auditLog);
            showToast("Backup CSV downloaded (summary + audit log)");
        },
    };

    const workspaceContent = (
        <DataEntryForm
            image={activeImage}
            normalized={normalized}
            view={view}
            onChangeView={setView}
            entryMode={entryMode}
            onChangeEntryMode={(mode) => {
                stopAutoType();
                setEntryMode(mode);
            }}
            autoTyping={autoTyping}
            onToggleAutoFill={handleToggleAutoFill}
            formValues={formValues}
            fieldChecks={fieldChecks}
            focusedField={focusedField}
            onFocusField={setFocusedField}
            onFieldChange={handleFieldChange}
            lastKey={lastKey}
            lastKeyMismatch={lastKeyMismatch}
            onVirtualKeyPress={handleVirtualKeyPress}
            verifiedCount={verifiedCount}
            summaryRows={summaryGrid}
            actions={formActions}
            masked={captureGuard.masked}
            hardwareInputLocked={sessionLockActive}
            onHardwareInputBlocked={handleHardwareInputBlocked}
        />
    );

    const sourceViewer = (
        <SourceDocumentViewer
            batch={KYC_IMAGE_BATCH}
            activeImage={activeImage}
            processed={processed}
            onSelectImage={handleSelectRecord}
            focusedField={focusedField}
            masked={captureGuard.masked}
        />
    );

    const processGuardContent = (
        <SecurityMonitorPanel
            sessionLockActive={sessionLockActive}
            nativeRuntime={nativeRuntime}
            captureProtectionNative={nativeRuntime && screenBlackout}
            processViolationActive={lockdownOpen}
            captureMaskActive={captureGuard.masked}
            auditLog={auditLog}
            onTestExternalAppBlock={() =>
                triggerBlockedAppIntervention("SnippingTool.exe", "Process Terminated")
            }
        />
    );

    return (
        <div className="flex min-h-screen w-full flex-col bg-[#F8FAFC] text-slate-900 lg:h-screen lg:overflow-hidden">
            {/* 48px Streamlined Top Bar */}
            <TopBar
                records={KYC_IMAGE_BATCH}
                processedImages={processedSet}
                activeRecordId={activeRecordId}
                onSelectRecord={handleSelectRecord}
                muted={muted}
                onToggleMute={toggleMute}
                screenBlackout={screenBlackout}
                onToggleScreenBlackout={() => void handleToggleScreenBlackout()}
                sessionLockActive={sessionLockActive}
                onToggleSessionLock={() => void handleToggleSessionLock()}
                onSimulateBlockedApp={() =>
                    triggerBlockedAppIntervention("SnippingTool.exe", "Process Terminated")
                }
                lockdownOpen={lockdownOpen}
                onOpenVideoIngest={() => setVideoIngestOpen(true)}
                clientSyncState={clientSyncState}
                onToggleClientMirror={() => setClientMirrorOpen((v) => !v)}
                windowMode={windowMode}
                onChangeWindowMode={(m) => void handleChangeWindowMode(m)}
            />

            {/* External Entry Mismatch Detected Banner (Client Software -> SecureQA Beep Guard) */}
            {externalMismatch && (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-red-300 bg-red-600 px-4 py-2 text-xs text-white">
                    <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span className="font-bold uppercase tracking-wide">
                            EXTERNAL ENTRY MISMATCH DETECTED
                        </span>
                        <span className="font-mono">
                            Field: <strong>{externalMismatch.fieldLabel}</strong> • Client entered{" "}
                            <code className="rounded bg-red-800 px-1.5 py-0.5">
                                {externalMismatch.enteredValue}
                            </code>{" "}
                            • Expected{" "}
                            <code className="rounded bg-emerald-700 px-1.5 py-0.5">
                                {externalMismatch.expectedValue}
                            </code>{" "}
                            ({externalMismatch.ruleMessage})
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setExternalMismatch(null)}
                        className="rounded p-0.5 hover:bg-red-700"
                        aria-label="Dismiss mismatch alert"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                </div>
            )}

            {/* Client Software Mirror Feed Strip */}
            {clientMirrorOpen && (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-1.5 text-[11px]">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-slate-700">
                            <Link2 className="h-3.5 w-3.5 text-[#059669]" />
                            Client Software Mirror Feed ({nativeRuntime ? "Tauri Win32" : "Web Demo"}):
                        </span>
                        <span className="truncate font-mono text-slate-600">
                            {syncedMirrorFeed[0] ||
                                'Connected to "BANKING INFORMATION" — ready for outbound sync & inbound beep guard'}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleSimulateExternalTypo}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-red-300 bg-red-50 px-2.5 py-0.5 text-[11px] font-medium text-red-700 transition hover:bg-red-100"
                    >
                        <ShieldAlert className="h-3 w-3" />
                        Simulate External Typo in Client App
                    </button>
                </div>
            )}

            {/* Clean Privacy / Clipboard Toast */}
            {toastMsg && (
                <div className="fixed right-4 top-14 z-40 flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 shadow-lg">
                    <EyeOff className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                    <span>{toastMsg}</span>
                </div>
            )}

            {/* Mode C: Floating Action Pill over Simulated Client Banking Information Window */}
            {windowMode === "pill" && (
                <div className="relative flex-1 overflow-hidden p-3">
                    <SimulatedClientWindow
                        imageName={activeImage.imageName}
                        values={clientValues}
                        activeFieldKey={clientActiveField}
                        invalidFieldKey={clientInvalidField}
                        onFieldEdit={handleClientWindowFieldEdit}
                        onSaveRecord={handleClientWindowSave}
                        saveModalOpen={clientSaveModalOpen}
                        onDismissSaveModal={() => setClientSaveModalOpen(false)}
                    />
                    <FloatingActionPill
                        activeImageName={activeImage.imageName}
                        fillingProgress={clientFillProgress}
                        guardActive={sessionLockActive}
                        externalMismatch={externalMismatch}
                        onDismissMismatch={() => {
                            setExternalMismatch(null);
                            setClientInvalidField(null);
                        }}
                        onAutoFillClientForm={handlePillAutoFill}
                        onExpandWorkstation={() => void handleChangeWindowMode("overlay")}
                    />
                </div>
            )}

            {/* Mode B: Docked Split-Screen (55% Client Software / 45% SecureQA) */}
            {windowMode === "split" && (
                <div className="flex flex-1 flex-col gap-2 overflow-hidden p-2 lg:flex-row">
                    <div className="h-[50vh] w-full lg:h-full lg:w-[55%]">
                        <SimulatedClientWindow
                            imageName={activeImage.imageName}
                            values={formValues}
                            activeFieldKey={focusedField}
                            invalidFieldKey={clientInvalidField}
                            onFieldEdit={handleClientWindowFieldEdit}
                            compact
                        />
                    </div>
                    <div className="flex h-[50vh] w-full flex-col overflow-hidden rounded border border-[#E2E8F0] bg-white lg:h-full lg:w-[45%]">
                        {workspaceContent}
                    </div>
                </div>
            )}

            {/* Mode A: Desktop IDE-style Resizable Split Panes */}
            {windowMode === "overlay" && (
            <div className="hidden flex-1 overflow-hidden lg:flex">
                <Group
                    groupRef={verticalGroupRef}
                    orientation="vertical"
                    className="h-full w-full"
                >
                    {/* Top Main Workspace (45% / 55%) */}
                    <Panel id="main-workspace" defaultSize="78%" minSize="45%">
                        <Group
                            groupRef={workspaceGroupRef}
                            orientation="horizontal"
                            className="h-full w-full"
                        >
                            <Panel
                                id="source-viewer"
                                defaultSize="45%"
                                minSize="25%"
                                maxSize="70%"
                            >
                                {sourceViewer}
                            </Panel>

                            <Separator
                                onDoubleClick={() =>
                                    workspaceGroupRef.current?.setLayout({
                                        "source-viewer": 45,
                                        "intake-engine": 55,
                                    })
                                }
                                title="Drag to resize • Double-click to reset"
                                className="group relative flex w-1.5 cursor-col-resize items-center justify-center bg-[#E2E8F0] transition-colors hover:bg-[#2563EB]/40 active:bg-[#2563EB]"
                            >
                                <span className="h-8 w-0.5 rounded-full bg-slate-400/70 transition-colors group-hover:bg-white" />
                            </Separator>

                            <Panel id="intake-engine" defaultSize="55%" minSize="30%">
                                {workspaceContent}
                            </Panel>
                        </Group>
                    </Panel>

                    <Separator
                        onDoubleClick={() =>
                            verticalGroupRef.current?.setLayout({
                                "main-workspace": 78,
                                "bottom-dock": 22,
                            })
                        }
                        title="Drag to resize • Double-click to reset"
                        className="group relative flex h-1.5 cursor-row-resize items-center justify-center bg-[#E2E8F0] transition-colors hover:bg-[#2563EB]/40 active:bg-[#2563EB]"
                    >
                        <span className="h-0.5 w-10 rounded-full bg-slate-400/70 transition-colors group-hover:bg-white" />
                    </Separator>

                    {/* Bottom Dock (~170px, 60% / 40%) */}
                    <Panel
                        id="bottom-dock"
                        defaultSize="22%"
                        minSize="15%"
                        maxSize="45%"
                    >
                        <Group
                            groupRef={dockGroupRef}
                            orientation="horizontal"
                            className="h-full w-full"
                        >
                            <Panel id="master-grid" defaultSize="60%" minSize="30%">
                                <MasterSummaryGrid rows={summaryGrid} auditLog={auditLog} />
                            </Panel>

                            <Separator
                                onDoubleClick={() =>
                                    dockGroupRef.current?.setLayout({
                                        "master-grid": 60,
                                        "process-guard": 40,
                                    })
                                }
                                title="Drag to resize • Double-click to reset"
                                className="group relative flex w-1.5 cursor-col-resize items-center justify-center bg-[#E2E8F0] transition-colors hover:bg-[#2563EB]/40 active:bg-[#2563EB]"
                            >
                                <span className="h-6 w-0.5 rounded-full bg-slate-400/70 transition-colors group-hover:bg-white" />
                            </Separator>

                            <Panel id="process-guard" defaultSize="40%" minSize="25%">
                                {processGuardContent}
                            </Panel>
                        </Group>
                    </Panel>
                </Group>
            </div>
            )}

            {/* Mobile / Tablet Stacked Fallback (Mode A only) */}
            {windowMode === "overlay" && (
            <div className="flex flex-1 flex-col divide-y divide-[#E2E8F0] lg:hidden">
                {sourceViewer}
                {workspaceContent}
                <MasterSummaryGrid rows={summaryGrid} auditLog={auditLog} />
                {processGuardContent}
            </div>
            )}

            <LockdownModal
                open={lockdownOpen}
                processName={blockedProcessName}
                recordId={activeImage.imageName}
                actionStatus={blockedActionStatus}
                violationCount={violationCount}
                onResume={() => {
                    logSecurityEvent({
                        type: "SUPERVISOR_OVERRIDE",
                        target: blockedProcessName,
                        detail: `Supervisor PIN accepted; ${violationCount} violation(s) acknowledged`,
                    });
                    setViolationCount(0);
                    setLockdownOpen(false);
                }}
                onPinRejected={() =>
                    logSecurityEvent({
                        type: "SUPERVISOR_PIN_REJECTED",
                        target: blockedProcessName,
                        detail: "Invalid Supervisor PIN entered on lockdown modal",
                    })
                }
            />

            <ScreenCaptureGuard
                masked={captureGuard.masked}
                reason={captureGuard.reason}
                trigger={captureGuard.trigger}
                maskedAt={captureGuard.maskedAt}
                cooldownRemaining={captureGuard.cooldownRemaining}
                windowFocused={captureGuard.windowFocused}
                onDismiss={captureGuard.dismissMask}
            />

            <VideoIngestModal
                open={videoIngestOpen}
                onClose={() => setVideoIngestOpen(false)}
                onAutoFillFrame={(frame) => runAnimatedFrameFill(frame)}
                onRunBatchAutoFill={handleRunBatchAutoFill}
            />
        </div>
    );
}
