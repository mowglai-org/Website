"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MonitorOff } from "lucide-react";
import {
    Group,
    Panel,
    Separator,
    useGroupRef,
} from "react-resizable-panels";
import { FIELD_DEFINITIONS, MOCK_MORTGAGE_RECORDS } from "@/data/mockRecords";
import { useSoundAlert } from "@/hooks/useSoundAlert";
import {
    enforceClipboardGuard,
    isTauriRuntime,
    listenTauriEvent,
    SecurityViolationEvent,
    setKioskLockdown,
    setScreenCaptureProtection,
    startProcessWatchdog,
} from "@/lib/secure-qa/tauriBridge";
import {
    AuditLogEntry,
    IntakeTabKey,
    MasterSummaryRow,
    MortgageFieldKey,
    MortgageRecordFields,
} from "@/lib/secure-qa/types";
import { validateCharacterByCharacter } from "@/lib/secure-qa/validator";
import { DataEntryForm } from "./DataEntryForm";
import { LockdownModal } from "./LockdownModal";
import { MasterSummaryGrid } from "./MasterSummaryGrid";
import { SecurityMonitorPanel } from "./SecurityMonitorPanel";
import { SourceDocumentViewer } from "./SourceDocumentViewer";
import { TopBar } from "./TopBar";

const EMPTY_FIELDS: MortgageRecordFields = {
    fullName: "",
    ssnSuffix: "",
    dob: "",
    applicantEmail: "",
    propertyAddress: "",
    valuationAmount: "",
    loanType: "",
    parcelNumber: "",
    underwriterCode: "",
    filingDate: "",
    jurisdiction: "",
    verificationStatus: "",
};

const WORKSTATION_ID = "WS-MUM-042";

export function SecureQAWorkstation() {
    const [activeRecordId, setActiveRecordId] = useState<string>(
        MOCK_MORTGAGE_RECORDS[0].recordId
    );
    const [activeTab, setActiveTab] = useState<IntakeTabKey>("personal");
    const [entryMode, setEntryMode] = useState<"manual" | "assist">("manual");
    const [showKeyboard, setShowKeyboard] = useState<boolean>(false);

    const { muted, toggleMute, playErrorBeep, playDoubleWarning, playSuccessChime } =
        useSoundAlert();

    // Tauri Win32 OS-Lockdown state
    const [isTauri, setIsTauri] = useState<boolean>(false);
    const [screenBlackout, setScreenBlackout] = useState<boolean>(true);
    const [watchdogActive, setWatchdogActive] = useState<boolean>(true);
    const [kioskPin, setKioskPin] = useState<boolean>(false);
    const [clipboardGuard] = useState<boolean>(true);

    const [formValues, setFormValues] = useState<MortgageRecordFields>({ ...EMPTY_FIELDS });
    const [focusedField, setFocusedField] = useState<MortgageFieldKey>("fullName");
    const [lastKey, setLastKey] = useState<string | null>(null);
    const [lastKeyMismatch, setLastKeyMismatch] = useState<boolean>(false);

    const [totalKeystrokes, setTotalKeystrokes] = useState<number>(0);
    const [totalTypos, setTotalTypos] = useState<number>(0);
    const [recordTypoCount, setRecordTypoCount] = useState<number>(0);
    const [usedAssistOnRecord, setUsedAssistOnRecord] = useState<boolean>(false);

    const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
    const [summaryGrid, setSummaryGrid] = useState<MasterSummaryRow[]>([]);

    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [lockdownOpen, setLockdownOpen] = useState<boolean>(false);
    const [incidentId, setIncidentId] = useState<string>("");
    const [blockedProcessName, setBlockedProcessName] = useState<string>("SnippingTool.exe");
    const [lockdownTimestamp, setLockdownTimestamp] = useState<string>("");

    const [autoTyping, setAutoTyping] = useState<boolean>(false);
    const autoTypeTimerRef = useRef<number | null>(null);

    // Resizable panel group refs (double-click any separator to reset to default proportions)
    const verticalGroupRef = useGroupRef();
    const workspaceGroupRef = useGroupRef();
    const dockGroupRef = useGroupRef();

    const activeRecord = useMemo(
        () =>
            MOCK_MORTGAGE_RECORDS.find((r) => r.recordId === activeRecordId) ||
            MOCK_MORTGAGE_RECORDS[0],
        [activeRecordId]
    );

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

    const appendAuditLog = useCallback(
        (entry: Omit<AuditLogEntry, "id" | "timestamp" | "operatorId">) => {
            const timestamp = new Date().toLocaleTimeString("en-US", {
                hour12: false,
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
            });
            setAuditLogs((prev) =>
                [
                    {
                        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        timestamp,
                        operatorId: "OP-402",
                        ...entry,
                    },
                    ...prev,
                ].slice(0, 60)
            );
        },
        []
    );

    const triggerLockdown = useCallback(
        (processName: string, pid?: number, customTs?: string) => {
            stopAutoType();
            playDoubleWarning();
            const nowStr =
                customTs || new Date().toLocaleTimeString("en-US", { hour12: false });
            const inc = `INC-${String(Math.floor(1000 + Math.random() * 9000))}`;
            setIncidentId(inc);
            setBlockedProcessName(processName);
            setLockdownTimestamp(nowStr);
            setLockdownOpen(true);
            appendAuditLog({
                recordId: activeRecord.recordId,
                tabName: "WATCHDOG",
                columnName: processName,
                expectedValue: "Whitelisted Only",
                enteredValue: pid ? `${processName} (PID ${pid})` : processName,
                discrepancyIndex: 0,
                kind: "SECURITY",
                detail: `Workstation Locked (${inc}): Restricted process ${processName}${
                    pid ? ` [PID ${pid}]` : ""
                }`,
            });
        },
        [activeRecord.recordId, appendAuditLog, playDoubleWarning, stopAutoType]
    );

    // Initialize Tauri Win32 hooks & event listeners on mount
    useEffect(() => {
        let unlistenViolation: (() => void) | null = null;
        let unlistenKioskExit: (() => void) | null = null;

        const initTauri = async () => {
            const native = isTauriRuntime();
            setIsTauri(native);

            if (native) {
                await setScreenCaptureProtection(true);
                await startProcessWatchdog(true);
                await enforceClipboardGuard(true, false);

                unlistenViolation = await listenTauriEvent<SecurityViolationEvent>(
                    "security-violation",
                    (payload) => {
                        triggerLockdown(
                            payload.process_name,
                            payload.pid,
                            payload.timestamp
                        );
                    }
                );

                unlistenKioskExit = await listenTauriEvent<unknown>(
                    "kiosk-emergency-exit",
                    () => {
                        setKioskPin(false);
                        showToast("Emergency Exit (Ctrl+Shift+U): Kiosk Pin released");
                    }
                );
            }
        };

        void initTauri();

        return () => {
            if (unlistenViolation) unlistenViolation();
            if (unlistenKioskExit) unlistenKioskExit();
        };
    }, [showToast, triggerLockdown]);

    const handleToggleScreenBlackout = useCallback(async () => {
        const next = !screenBlackout;
        setScreenBlackout(next);
        const res = await setScreenCaptureProtection(next);
        showToast(res.message);
        appendAuditLog({
            recordId: activeRecord.recordId,
            tabName: "DLP-SHIELD",
            columnName: "DisplayAffinity",
            expectedValue: "WDA_EXCLUDEFROMCAPTURE",
            enteredValue: next ? "ENABLED" : "DISABLED",
            discrepancyIndex: 0,
            kind: "SECURITY",
            detail: res.message,
        });
    }, [activeRecord.recordId, appendAuditLog, screenBlackout, showToast]);

    const handleToggleWatchdog = useCallback(async () => {
        const next = !watchdogActive;
        setWatchdogActive(next);
        const res = await startProcessWatchdog(next);
        showToast(res.message);
        appendAuditLog({
            recordId: activeRecord.recordId,
            tabName: "WATCHDOG",
            columnName: "ProcessScanner",
            expectedValue: "ACTIVE",
            enteredValue: next ? "ACTIVE" : "PAUSED",
            discrepancyIndex: 0,
            kind: "SECURITY",
            detail: res.message,
        });
    }, [activeRecord.recordId, appendAuditLog, showToast, watchdogActive]);

    const handleToggleKioskPin = useCallback(async () => {
        const next = !kioskPin;
        setKioskPin(next);
        const res = await setKioskLockdown(next);
        showToast(res.message);
        appendAuditLog({
            recordId: activeRecord.recordId,
            tabName: "KIOSK-LOCK",
            columnName: "AlwaysOnTop",
            expectedValue: "PINNED",
            enteredValue: next ? "ENABLED" : "DISABLED",
            discrepancyIndex: 0,
            kind: "SECURITY",
            detail: res.message,
        });
    }, [activeRecord.recordId, appendAuditLog, kioskPin, showToast]);

    const handleClipboardOrPrintScreenBlocked = useCallback(
        async (shortcutLabel: string) => {
            playErrorBeep();
            await enforceClipboardGuard(true, true);
            const msg = `${shortcutLabel} intercepted — Clipboard cleared by DLP Guard`;
            showToast(msg);
            appendAuditLog({
                recordId: activeRecord.recordId,
                tabName: "CLIPBOARD-DLP",
                columnName: shortcutLabel,
                expectedValue: "Protected",
                enteredValue: "Blocked",
                discrepancyIndex: 0,
                kind: "SECURITY",
                detail: msg,
            });
        },
        [activeRecord.recordId, appendAuditLog, playErrorBeep, showToast]
    );

    // Intercept PrintScreen, Ctrl+C, Ctrl+X, and Ctrl+Shift+U
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "PrintScreen") {
                e.preventDefault();
                void handleClipboardOrPrintScreenBlocked("PrintScreen");
                return;
            }
            if (clipboardGuard && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
                const k = e.key.toLowerCase();
                if (k === "c" || k === "x") {
                    e.preventDefault();
                    void handleClipboardOrPrintScreenBlocked(
                        k === "c" ? "Ctrl+C (Copy)" : "Ctrl+X (Cut)"
                    );
                    return;
                }
            }
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "u") {
                if (kioskPin) {
                    e.preventDefault();
                    void handleToggleKioskPin();
                }
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [clipboardGuard, handleClipboardOrPrintScreenBlocked, handleToggleKioskPin, kioskPin]);

    useEffect(() => {
        return () => stopAutoType();
    }, [stopAutoType]);

    const handleSelectRecord = (recordId: string) => {
        stopAutoType();
        setActiveRecordId(recordId);
        setFormValues({ ...EMPTY_FIELDS });
        setRecordTypoCount(0);
        setUsedAssistOnRecord(false);
        setActiveTab("personal");
        setFocusedField("fullName");
        setLastKey(null);
        setLastKeyMismatch(false);
    };

    const handleFieldChange = useCallback(
        (fieldKey: MortgageFieldKey, nextValue: string) => {
            const def = FIELD_DEFINITIONS.find((d) => d.key === fieldKey);
            const expected = activeRecord.fields[fieldKey];
            const prevValue = formValues[fieldKey];
            const prevCheck = validateCharacterByCharacter(prevValue, expected);
            const nextCheck = validateCharacterByCharacter(nextValue, expected);

            setFormValues((prev) => ({ ...prev, [fieldKey]: nextValue }));

            const isTypingForward = nextValue.length > prevValue.length;
            if (isTypingForward) {
                setTotalKeystrokes((k) => k + 1);
                setLastKey(nextValue[nextValue.length - 1]);
            }

            if (isTypingForward && nextCheck.mismatchCount > prevCheck.mismatchCount) {
                setLastKeyMismatch(true);
                playErrorBeep();
                setTotalTypos((c) => c + 1);
                setRecordTypoCount((c) => c + 1);
                const pos = nextCheck.mismatchIndex + 1;
                const typedChar = nextCheck.typedChar;
                const expChar = nextCheck.expectedChar;
                appendAuditLog({
                    recordId: activeRecord.recordId,
                    tabName: def?.tab.toUpperCase() || activeTab.toUpperCase(),
                    columnName: def?.label || fieldKey,
                    expectedValue: expected,
                    enteredValue: nextValue,
                    discrepancyIndex: pos,
                    kind: "TYPO",
                    detail: `${def?.label || fieldKey} | Pos ${pos}: '${typedChar}' != '${expChar}'`,
                });
            } else {
                setLastKeyMismatch(false);
            }
        },
        [activeRecord, activeTab, appendAuditLog, formValues, playErrorBeep]
    );

    const handleVirtualKeyPress = (key: string) => {
        setUsedAssistOnRecord(true);
        const current = formValues[focusedField];
        if (key === "BACK") {
            handleFieldChange(focusedField, current.slice(0, -1));
            return;
        }
        const charToAdd = key === "SPACE" ? " " : key;
        const expected = activeRecord.fields[focusedField];
        const expectedChar = expected[current.length];
        const resolvedChar =
            expectedChar && expectedChar.toLowerCase() === charToAdd.toLowerCase()
                ? expectedChar
                : charToAdd;
        handleFieldChange(focusedField, current + resolvedChar);
    };

    const handleToggleAutoTypeCurrentTab = () => {
        if (autoTyping) {
            stopAutoType();
            return;
        }
        stopAutoType();
        setShowKeyboard(true);
        setEntryMode("assist");
        setUsedAssistOnRecord(true);
        setAutoTyping(true);

        const tabDefs = FIELD_DEFINITIONS.filter((d) => d.tab === activeTab);
        let idx = 0;
        let charIdx = 0;
        let working = { ...formValues };

        const step = () => {
            if (idx >= tabDefs.length) {
                setAutoTyping(false);
                autoTypeTimerRef.current = null;
                return;
            }
            const item = tabDefs[idx];
            const target = activeRecord.fields[item.key];
            setFocusedField(item.key);

            if (charIdx < target.length) {
                const updatedVal = target.slice(0, charIdx + 1);
                working = { ...working, [item.key]: updatedVal };
                setFormValues(working);
                setLastKey(target[charIdx]);
                setLastKeyMismatch(false);
                setTotalKeystrokes((k) => k + 1);
                charIdx += 1;
                autoTypeTimerRef.current = window.setTimeout(step, 45);
            } else {
                idx += 1;
                charIdx = 0;
                autoTypeTimerRef.current = window.setTimeout(step, 120);
            }
        };

        autoTypeTimerRef.current = window.setTimeout(step, 90);
    };

    const handleClearTab = () => {
        stopAutoType();
        const tabKeys = FIELD_DEFINITIONS.filter((d) => d.tab === activeTab).map((d) => d.key);
        setFormValues((prev) => {
            const next = { ...prev };
            for (const k of tabKeys) next[k] = "";
            return next;
        });
    };

    const handleQuickFillRemaining = () => {
        stopAutoType();
        setUsedAssistOnRecord(true);
        setFormValues({ ...activeRecord.fields });
        setLastKey(null);
        setLastKeyMismatch(false);
    };

    const fieldStatuses = useMemo(() => {
        const map = {} as Record<MortgageFieldKey, ReturnType<typeof validateCharacterByCharacter>>;
        for (const def of FIELD_DEFINITIONS) {
            map[def.key] = validateCharacterByCharacter(
                formValues[def.key],
                activeRecord.fields[def.key]
            );
        }
        return map;
    }, [activeRecord, formValues]);

    const verifiedCount = FIELD_DEFINITIONS.filter(
        (d) => fieldStatuses[d.key].status === "verified"
    ).length;

    const handleCommitRecord = () => {
        if (verifiedCount !== FIELD_DEFINITIONS.length) return;
        playSuccessChime();
        const nowStr = new Date().toLocaleTimeString("en-US", { hour12: false });
        setSummaryGrid((prev) => [
            {
                id: `sum-${Date.now()}`,
                recordId: activeRecord.recordId,
                applicantName: activeRecord.fields.fullName,
                loanValuation: activeRecord.fields.valuationAmount,
                typosCaught: recordTypoCount,
                entryMode: usedAssistOnRecord || entryMode === "assist" ? "Auto-Assist" : "Manual",
                status: "100% Verified",
                timestamp: nowStr,
            },
            ...prev,
        ]);
        appendAuditLog({
            recordId: activeRecord.recordId,
            tabName: "MASTER-GRID",
            columnName: "All 12 Fields",
            expectedValue: "100% Exact Match",
            enteredValue: "100% Exact Match",
            discrepancyIndex: -1,
            kind: "VERIFIED",
            detail: `Committed #${activeRecord.recordId} (${activeRecord.fields.fullName})`,
        });

        const curIdx = MOCK_MORTGAGE_RECORDS.findIndex((r) => r.recordId === activeRecordId);
        const nextRec = MOCK_MORTGAGE_RECORDS[(curIdx + 1) % MOCK_MORTGAGE_RECORDS.length];
        handleSelectRecord(nextRec.recordId);
    };

    const accuracyPct =
        totalKeystrokes === 0
            ? "100.0"
            : Math.max(0, ((totalKeystrokes - totalTypos) / totalKeystrokes) * 100).toFixed(1);

    const workspaceContent = (
        <DataEntryForm
            activeRecord={activeRecord}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            entryMode={entryMode}
            onChangeEntryMode={(mode) => {
                stopAutoType();
                setEntryMode(mode);
                if (mode === "assist") setShowKeyboard(true);
            }}
            showKeyboard={showKeyboard}
            onToggleKeyboard={() => setShowKeyboard((k) => !k)}
            autoTyping={autoTyping}
            onToggleAutoTypeCurrentTab={handleToggleAutoTypeCurrentTab}
            onClearTab={handleClearTab}
            onQuickFillRemaining={handleQuickFillRemaining}
            formValues={formValues}
            fieldStatuses={fieldStatuses}
            focusedField={focusedField}
            onFocusField={setFocusedField}
            onFieldChange={handleFieldChange}
            lastKey={lastKey}
            lastKeyMismatch={lastKeyMismatch}
            onVirtualKeyPress={handleVirtualKeyPress}
            verifiedCount={verifiedCount}
            typosCaughtInRecord={recordTypoCount}
            onCommitRecord={handleCommitRecord}
        />
    );

    const telemetryContent = (
        <SecurityMonitorPanel
            auditLogs={auditLogs}
            onClearLogs={() => setAuditLogs([])}
            onTestLockdown={() => triggerLockdown("SnippingTool.exe")}
            screenBlackout={screenBlackout}
            watchdogActive={watchdogActive}
            clipboardGuard={clipboardGuard}
            kioskPin={kioskPin}
            lockdownOpen={lockdownOpen}
        />
    );

    return (
        <div className="flex min-h-screen w-full flex-col bg-[#F8FAFC] text-slate-900 lg:h-screen lg:overflow-hidden">
            {/* 44px Top Utility Bar */}
            <TopBar
                records={MOCK_MORTGAGE_RECORDS}
                activeRecordId={activeRecordId}
                onSelectRecord={handleSelectRecord}
                accuracyPct={accuracyPct}
                isTauri={isTauri}
                screenBlackout={screenBlackout}
                onToggleScreenBlackout={() => void handleToggleScreenBlackout()}
                watchdogActive={watchdogActive}
                onToggleWatchdog={() => void handleToggleWatchdog()}
                kioskPin={kioskPin}
                onToggleKioskPin={() => void handleToggleKioskPin()}
                muted={muted}
                onToggleMute={toggleMute}
                lockdownOpen={lockdownOpen}
            />

            {/* DLP / Tauri Toast */}
            {toastMsg && (
                <div className="fixed right-4 top-14 z-40 flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2 font-mono text-xs text-amber-900 shadow-lg">
                    <MonitorOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                    <span>{toastMsg}</span>
                </div>
            )}

            {/* Desktop IDE-style Resizable Split Panes */}
            <div className="hidden flex-1 overflow-hidden lg:flex">
                <Group
                    groupRef={verticalGroupRef}
                    orientation="vertical"
                    className="h-full w-full"
                >
                    {/* Top Main Workspace */}
                    <Panel id="main-workspace" defaultSize="78%" minSize="45%">
                        <Group
                            groupRef={workspaceGroupRef}
                            orientation="horizontal"
                            className="h-full w-full"
                        >
                            <Panel
                                id="source-viewer"
                                defaultSize="44%"
                                minSize="25%"
                                maxSize="70%"
                            >
                                <SourceDocumentViewer
                                    activeRecord={activeRecord}
                                    focusedField={focusedField}
                                />
                            </Panel>

                            <Separator
                                onDoubleClick={() =>
                                    workspaceGroupRef.current?.setLayout({
                                        "source-viewer": 44,
                                        "intake-engine": 56,
                                    })
                                }
                                title="Drag to resize • Double-click to reset (44% / 56%)"
                                className="group relative flex w-1.5 cursor-col-resize items-center justify-center bg-[#E2E8F0] transition-colors hover:bg-[#2563EB]/40 active:bg-[#2563EB]"
                            >
                                <span className="h-8 w-0.5 rounded-full bg-slate-400/70 transition-colors group-hover:bg-white" />
                            </Separator>

                            <Panel id="intake-engine" defaultSize="56%" minSize="30%">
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
                        title="Drag to resize • Double-click to reset (78% / 22%)"
                        className="group relative flex h-1.5 cursor-row-resize items-center justify-center bg-[#E2E8F0] transition-colors hover:bg-[#2563EB]/40 active:bg-[#2563EB]"
                    >
                        <span className="h-0.5 w-10 rounded-full bg-slate-400/70 transition-colors group-hover:bg-white" />
                    </Separator>

                    {/* Bottom Dock */}
                    <Panel
                        id="bottom-dock"
                        defaultSize="22%"
                        minSize="14%"
                        maxSize="45%"
                    >
                        <Group
                            groupRef={dockGroupRef}
                            orientation="horizontal"
                            className="h-full w-full"
                        >
                            <Panel id="master-grid" defaultSize="65%" minSize="30%">
                                <MasterSummaryGrid rows={summaryGrid} />
                            </Panel>

                            <Separator
                                onDoubleClick={() =>
                                    dockGroupRef.current?.setLayout({
                                        "master-grid": 65,
                                        "security-telemetry": 35,
                                    })
                                }
                                title="Drag to resize • Double-click to reset (65% / 35%)"
                                className="group relative flex w-1.5 cursor-col-resize items-center justify-center bg-[#E2E8F0] transition-colors hover:bg-[#2563EB]/40 active:bg-[#2563EB]"
                            >
                                <span className="h-6 w-0.5 rounded-full bg-slate-400/70 transition-colors group-hover:bg-white" />
                            </Separator>

                            <Panel id="security-telemetry" defaultSize="35%" minSize="22%">
                                {telemetryContent}
                            </Panel>
                        </Group>
                    </Panel>
                </Group>
            </div>

            {/* Mobile / Tablet Stacked Fallback */}
            <div className="flex flex-1 flex-col divide-y divide-[#E2E8F0] lg:hidden">
                <SourceDocumentViewer
                    activeRecord={activeRecord}
                    focusedField={focusedField}
                />
                {workspaceContent}
                <MasterSummaryGrid rows={summaryGrid} />
                {telemetryContent}
            </div>

            <LockdownModal
                open={lockdownOpen}
                incidentId={incidentId}
                processName={blockedProcessName}
                timestamp={lockdownTimestamp}
                workstationId={WORKSTATION_ID}
                onUnlock={() => setLockdownOpen(false)}
            />
        </div>
    );
}
