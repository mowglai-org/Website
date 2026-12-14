"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EyeOff } from "lucide-react";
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
    ProcessBlockedEvent,
    setScreenCaptureProtection,
    startProcessWatchdog,
} from "@/lib/secure-qa/tauriBridge";
import {
    IntakeTabKey,
    MasterSummaryRow,
    MortgageFieldKey,
    MortgageRecordFields,
} from "@/lib/secure-qa/types";
import { validateCharacterByCharacter } from "@/lib/secure-qa/validator";
import { DataEntryForm } from "./DataEntryForm";
import { LockdownModal } from "./LockdownModal";
import { MasterSummaryGrid } from "./MasterSummaryGrid";
import { BlockedAppEntry, SecurityMonitorPanel } from "./SecurityMonitorPanel";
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

export function SecureQAWorkstation() {
    const [activeRecordId, setActiveRecordId] = useState<string>(
        MOCK_MORTGAGE_RECORDS[0].recordId
    );
    const [activeTab, setActiveTab] = useState<IntakeTabKey>("personal");
    const [entryMode, setEntryMode] = useState<"manual" | "assist">("manual");

    const { muted, toggleMute, playErrorBeep, playDoubleWarning, playSuccessChime } =
        useSoundAlert();

    // Win32 / Session Isolation state
    const [screenBlackout, setScreenBlackout] = useState<boolean>(false);
    const [sessionLockActive, setSessionLockActive] = useState<boolean>(true);
    const [blockedEvents, setBlockedEvents] = useState<BlockedAppEntry[]>([]);

    const [formValues, setFormValues] = useState<MortgageRecordFields>({ ...EMPTY_FIELDS });
    const [focusedField, setFocusedField] = useState<MortgageFieldKey>("fullName");
    const [lastKey, setLastKey] = useState<string | null>(null);
    const [lastKeyMismatch, setLastKeyMismatch] = useState<boolean>(false);

    const [recordTypoCount, setRecordTypoCount] = useState<number>(0);
    const [usedAssistOnRecord, setUsedAssistOnRecord] = useState<boolean>(false);
    const [summaryGrid, setSummaryGrid] = useState<MasterSummaryRow[]>([]);

    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [lockdownOpen, setLockdownOpen] = useState<boolean>(false);
    const [blockedProcessName, setBlockedProcessName] = useState<string>("SnippingTool.exe");
    const [blockedActionStatus, setBlockedActionStatus] =
        useState<string>("Process Terminated");

    const [autoTyping, setAutoTyping] = useState<boolean>(false);
    const autoTypeTimerRef = useRef<number | null>(null);

    // Resizable panel group refs (double-click any separator to reset)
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

    const triggerBlockedAppIntervention = useCallback(
        (appName: string, actionStatus = "Process Terminated", customTime?: string) => {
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
            setBlockedEvents((prev) =>
                [
                    {
                        id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        appName,
                        timestamp: timeLabel,
                    },
                    ...prev,
                ].slice(0, 20)
            );
        },
        [playDoubleWarning, stopAutoType]
    );

    // Initialize Tauri Win32 hooks & process-blocked event listener on mount
    useEffect(() => {
        let unlistenBlocked: (() => void) | null = null;

        const initTauri = async () => {
            if (isTauriRuntime()) {
                await startProcessWatchdog(true);
                await enforceClipboardGuard(true, false);

                unlistenBlocked = await listenTauriEvent<ProcessBlockedEvent>(
                    "process-blocked",
                    (payload) => {
                        triggerBlockedAppIntervention(
                            payload.appName,
                            payload.action,
                            payload.timestamp
                        );
                    }
                );
            }
        };

        void initTauri();

        return () => {
            if (unlistenBlocked) unlistenBlocked();
        };
    }, [triggerBlockedAppIntervention]);

    const handleToggleScreenBlackout = useCallback(async () => {
        const next = !screenBlackout;
        setScreenBlackout(next);
        const res = await setScreenCaptureProtection(next);
        showToast(res.message);
    }, [screenBlackout, showToast]);

    const handleToggleSessionLock = useCallback(async () => {
        const next = !sessionLockActive;
        setSessionLockActive(next);
        const res = await startProcessWatchdog(next);
        showToast(res.message);
    }, [sessionLockActive, showToast]);

    // Intercept PrintScreen, Ctrl+C, Ctrl+X when Session Lock is active
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (!sessionLockActive) return;

            if (e.key === "PrintScreen") {
                e.preventDefault();
                playErrorBeep();
                void enforceClipboardGuard(true, true);
                showToast("Screen capture blocked — active borrower data protected");
                return;
            }
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey) {
                const k = e.key.toLowerCase();
                if (k === "c" || k === "x") {
                    e.preventDefault();
                    playErrorBeep();
                    void enforceClipboardGuard(true, true);
                    showToast("Copy & Cut disabled while borrower record is open");
                }
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [playErrorBeep, sessionLockActive, showToast]);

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
            const expected = activeRecord.fields[fieldKey];
            const prevValue = formValues[fieldKey];
            const prevCheck = validateCharacterByCharacter(prevValue, expected);
            const nextCheck = validateCharacterByCharacter(nextValue, expected);

            setFormValues((prev) => ({ ...prev, [fieldKey]: nextValue }));

            const isTypingForward = nextValue.length > prevValue.length;
            if (isTypingForward) {
                setLastKey(nextValue[nextValue.length - 1]);
            }

            if (isTypingForward && nextCheck.mismatchCount > prevCheck.mismatchCount) {
                setLastKeyMismatch(true);
                playErrorBeep();
                setRecordTypoCount((c) => c + 1);
            } else {
                setLastKeyMismatch(false);
            }
        },
        [activeRecord, formValues, playErrorBeep]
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
        const nowStr = new Date().toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
        });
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

        const curIdx = MOCK_MORTGAGE_RECORDS.findIndex((r) => r.recordId === activeRecordId);
        const nextRec = MOCK_MORTGAGE_RECORDS[(curIdx + 1) % MOCK_MORTGAGE_RECORDS.length];
        handleSelectRecord(nextRec.recordId);
    };

    const workspaceContent = (
        <DataEntryForm
            activeRecord={activeRecord}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            entryMode={entryMode}
            onChangeEntryMode={(mode) => {
                stopAutoType();
                setEntryMode(mode);
            }}
            autoTyping={autoTyping}
            onToggleAutoTypeCurrentTab={handleToggleAutoTypeCurrentTab}
            onClearTab={handleClearTab}
            formValues={formValues}
            fieldStatuses={fieldStatuses}
            focusedField={focusedField}
            onFocusField={setFocusedField}
            onFieldChange={handleFieldChange}
            lastKey={lastKey}
            lastKeyMismatch={lastKeyMismatch}
            onVirtualKeyPress={handleVirtualKeyPress}
            verifiedCount={verifiedCount}
            onCommitRecord={handleCommitRecord}
        />
    );

    const processGuardContent = (
        <SecurityMonitorPanel
            sessionLockActive={sessionLockActive}
            blockedEvents={blockedEvents}
            onTestExternalAppBlock={() =>
                triggerBlockedAppIntervention("SnippingTool.exe", "Process Terminated")
            }
        />
    );

    return (
        <div className="flex min-h-screen w-full flex-col bg-[#F8FAFC] text-slate-900 lg:h-screen lg:overflow-hidden">
            {/* 48px Streamlined Top Bar */}
            <TopBar
                records={MOCK_MORTGAGE_RECORDS}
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
            />

            {/* Clean Privacy / Clipboard Toast */}
            {toastMsg && (
                <div className="fixed right-4 top-14 z-40 flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 shadow-lg">
                    <EyeOff className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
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
                                <SourceDocumentViewer
                                    activeRecord={activeRecord}
                                    focusedField={focusedField}
                                />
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
                                <MasterSummaryGrid rows={summaryGrid} />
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

            {/* Mobile / Tablet Stacked Fallback */}
            <div className="flex flex-1 flex-col divide-y divide-[#E2E8F0] lg:hidden">
                <SourceDocumentViewer
                    activeRecord={activeRecord}
                    focusedField={focusedField}
                />
                {workspaceContent}
                <MasterSummaryGrid rows={summaryGrid} />
                {processGuardContent}
            </div>

            <LockdownModal
                open={lockdownOpen}
                processName={blockedProcessName}
                recordId={activeRecord.recordId}
                actionStatus={blockedActionStatus}
                onResume={() => setLockdownOpen(false)}
            />
        </div>
    );
}
