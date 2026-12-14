"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MonitorOff } from "lucide-react";
import { FIELD_DEFINITIONS, MOCK_MORTGAGE_RECORDS } from "@/data/mockRecords";
import { useSoundAlert } from "@/hooks/useSoundAlert";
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
    const [lockdownTimestamp, setLockdownTimestamp] = useState<string>("");

    const [autoTyping, setAutoTyping] = useState<boolean>(false);
    const autoTypeTimerRef = useRef<number | null>(null);

    const activeRecord = useMemo(
        () =>
            MOCK_MORTGAGE_RECORDS.find((r) => r.recordId === activeRecordId) ||
            MOCK_MORTGAGE_RECORDS[0],
        [activeRecordId]
    );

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

    const handleTestPrintScreen = useCallback(() => {
        playErrorBeep();
        const msg =
            "Screen capture blocked by Win32 WDA_EXCLUDEFROMCAPTURE (PrintScreen intercepted)";
        setToastMsg(msg);
        setTimeout(() => setToastMsg(null), 3500);
        appendAuditLog({
            recordId: activeRecord.recordId,
            tabName: "DLP-SHIELD",
            columnName: "PrintScreen",
            expectedValue: "Protected",
            enteredValue: "Blocked",
            discrepancyIndex: 0,
            kind: "SECURITY",
            detail: msg,
        });
    }, [activeRecord.recordId, appendAuditLog, playErrorBeep]);

    const handleTestRestrictedApp = useCallback(() => {
        stopAutoType();
        playDoubleWarning();
        const nowStr = new Date().toLocaleTimeString("en-US", { hour12: false });
        const inc = `INC-${String(Math.floor(1000 + Math.random() * 9000))}`;
        setIncidentId(inc);
        setLockdownTimestamp(nowStr);
        setLockdownOpen(true);
        appendAuditLog({
            recordId: activeRecord.recordId,
            tabName: "WATCHDOG",
            columnName: "chrome.exe",
            expectedValue: "Whitelisted Only",
            enteredValue: "chrome.exe",
            discrepancyIndex: 0,
            kind: "SECURITY",
            detail: `Workstation Locked (${inc}): Unauthorized process chrome.exe`,
        });
    }, [activeRecord.recordId, appendAuditLog, playDoubleWarning, stopAutoType]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "PrintScreen") {
                e.preventDefault();
                handleTestPrintScreen();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [handleTestPrintScreen]);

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

    return (
        <div className="flex min-h-screen w-full flex-col bg-[#F8FAFC] text-slate-900 lg:h-screen lg:overflow-hidden">
            {/* 44px Top Utility Bar */}
            <TopBar
                records={MOCK_MORTGAGE_RECORDS}
                activeRecordId={activeRecordId}
                onSelectRecord={handleSelectRecord}
                accuracyPct={accuracyPct}
                muted={muted}
                onToggleMute={toggleMute}
                lockdownOpen={lockdownOpen}
                onTestPrintScreen={handleTestPrintScreen}
                onTestRestrictedApp={handleTestRestrictedApp}
            />

            {/* Screen Capture Block Toast */}
            {toastMsg && (
                <div className="fixed right-4 top-14 z-40 flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2 font-mono text-xs text-amber-900 shadow-lg">
                    <MonitorOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                    <span>{toastMsg}</span>
                </div>
            )}

            {/* Main Workspace Split: calc(100vh - 224px) -> 44% Left / 56% Right */}
            <div className="flex flex-1 flex-col divide-y divide-[#E2E8F0] lg:h-[calc(100vh-224px)] lg:flex-row lg:divide-x lg:divide-y-0 lg:overflow-hidden">
                <div className="w-full lg:h-full lg:w-[44%]">
                    <SourceDocumentViewer
                        activeRecord={activeRecord}
                        focusedField={focusedField}
                    />
                </div>

                <div className="w-full lg:h-full lg:w-[56%]">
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
                </div>
            </div>

            {/* Bottom Dock (180px height on desktop): Split 65% / 35% */}
            <div className="flex shrink-0 flex-col divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] bg-white lg:h-[180px] lg:flex-row lg:divide-x lg:divide-y-0">
                <div className="w-full lg:h-full lg:w-[65%]">
                    <MasterSummaryGrid rows={summaryGrid} />
                </div>
                <div className="w-full lg:h-full lg:w-[35%]">
                    <SecurityMonitorPanel
                        auditLogs={auditLogs}
                        onClearLogs={() => setAuditLogs([])}
                        lockdownOpen={lockdownOpen}
                    />
                </div>
            </div>

            <LockdownModal
                open={lockdownOpen}
                incidentId={incidentId}
                processName="chrome.exe"
                timestamp={lockdownTimestamp}
                workstationId={WORKSTATION_ID}
                onUnlock={() => setLockdownOpen(false)}
            />
        </div>
    );
}
