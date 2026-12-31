import {
    InterestModel,
    RepaymentFrequency,
    calculateLoanSchedule,
    computeLoanBalanceStatus,
    computeLoanReminderStatus,
} from "./math";

export type UserRole = "ADMIN" | "SUB_ADMIN" | "AGENT";
export type ClientStatus = "ACTIVE" | "OVERDUE" | "SETTLED" | "PAUSED" | "SUPERSEDED";
export type TxType = "DISBURSEMENT" | "COLLECTION";

export interface AccountLifecycleEvent {
    id: string;
    action: "CREATED" | "PAUSED" | "STOPPED" | "REJOINED";
    note: string;
    actorName: string;
    at: string;
}

export interface MasterCell {
    id: string;
    code: string;
    name: string;
    subAdminName: string;
}

export interface AgentProfile {
    id: string;
    name: string;
    cellCode: string;
    rmName: string;
}

export interface WitnessDetails {
    fullName: string;
    mobile: string;
    aadhaarMasked: string;
    aadhaarDigits?: string;
    address: string;
    photoDataUrl?: string;
    idPhotoDataUrl?: string;
}

export interface CashflowCustomer {
    customerId: string; // Immutable: ML-YYYY-CELL-SEQ
    fullName: string; // Immutable
    aadhaarMasked: string; // Immutable: XXXX-XXXX-1234
    aadhaarDigits?: string; // Searchable 12-digit Aadhaar
    aadhaarDigitsHash: string; // Immutable duplicate guard
    email: string; // Immutable
    address: string; // Immutable full formatted address
    streetAddress?: string;
    city?: string;
    stateName?: string;
    pincode?: string;
    facePhotoDataUrl?: string; // Customer live photo / face image
    idPhotoDataUrl?: string; // Aadhaar / Govt ID image
    witness?: WitnessDetails; // Optional witness / guarantor KYC details
    cellCode: string;
    rmName: string;
    allocatedAgentId: string;
    clientStatus: ClientStatus;
    pausedAt?: string;
    rejoinedAt?: string;
    lifecycleHistory?: AccountLifecycleEvent[];
    supersededById?: string;
    parentCustomerId?: string;
    createdAt: string;
}

export interface UserAccount {
    id: string;
    username: string;
    passwordHash: string;
    fullName: string;
    role: UserRole;
    cellCode: string;
    agentId?: string;
    active: boolean;
    createdAt: string;
    createdBy: string;
}

export interface OwnerNotification {
    id: string;
    kind: "COLLECTION_RECEIPT" | "NEW_CUSTOMER" | "NEW_LOAN" | "NEW_AGENT";
    title: string;
    detail: string;
    amountPaise?: number;
    customerId?: string;
    cellCode: string;
    actorName: string;
    createdAt: string;
    read: boolean;
}

export interface CashflowLoan {
    id: string;
    customerId: string;
    principalPaise: number;
    annualRatePct: number;
    interestModel: InterestModel;
    frequency: RepaymentFrequency;
    repaymentEveryDays?: number;
    durationDays?: number;
    totalInstallments: number;
    totalInterestPaise: number;
    totalPayablePaise: number;
    installmentPaise: number;
    collectedPaise: number;
    status: "ACTIVE" | "CLOSED" | "OVERDUE";
    createdAt: string;
}

export interface CashTransaction {
    id: string;
    loanId: string;
    customerId: string;
    agentId: string;
    agentName: string;
    cellCode: string;
    txType: TxType;
    amountPaise: number;
    note: string;
    recordedAt: string;
}

export interface CashflowState {
    cells: MasterCell[];
    agents: AgentProfile[];
    users: UserAccount[];
    customers: CashflowCustomer[];
    loans: CashflowLoan[];
    transactions: CashTransaction[];
    notifications: OwnerNotification[];
    seqCounter: number;
    pendingSyncCount: number;
    lastSyncedAt: string;
}

const STORAGE_KEY = "cashflow_db_clean_v2";
const LEGACY_STORAGE_KEY = "mowglai_micro_lending_cashflow_v1";
const CHANNEL_NAME = "cashflow_realtime_sync_v2";

function simpleHash(val: string): string {
    let h = 2166136261;
    for (let i = 0; i < val.length; i++) {
        h ^= val.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
}

export function hashPassword(password: string): string {
    return simpleHash(`mowglai_cf_salt_v1::${password}`);
}

export function hashAadhaarDigits(raw: string): string {
    return simpleHash(raw.replace(/\D/g, ""));
}

const DEFAULT_AGENTS: AgentProfile[] = [
    {
        id: "agent-demo-1",
        name: "Demo Field Agent",
        cellCode: "MAIN-01",
        rmName: "Owner Admin",
    },
];

const DEFAULT_USERS: UserAccount[] = [
    {
        id: "usr-admin-owner",
        username: "owner.cashflow",
        passwordHash: hashPassword("CashFlow@2026"),
        fullName: "Owner Admin",
        role: "ADMIN",
        cellCode: "MAIN-01",
        active: true,
        createdAt: "2026-01-01T09:00:00.000Z",
        createdBy: "SYSTEM",
    },
    {
        id: "usr-agent-demo",
        username: "demo.agent",
        passwordHash: hashPassword("Agent@2026"),
        fullName: "Demo Field Agent",
        role: "AGENT",
        cellCode: "MAIN-01",
        agentId: "agent-demo-1",
        active: true,
        createdAt: "2026-01-01T09:00:00.000Z",
        createdBy: "SYSTEM",
    },
];

export function maskAadhaar(raw: string): string {
    const digits = raw.replace(/\D/g, "");
    if (digits.length !== 12) return raw;
    return `XXXX-XXXX-${digits.slice(8)}`;
}

export function validateAadhaar(raw: string): boolean {
    return /^\d{12}$/.test(raw.replace(/\D/g, ""));
}

const DEFAULT_STATE: CashflowState = (() => {
    const now = new Date().toISOString();
    return {
        cells: [
            { id: "cell-1", code: "MAIN-01", name: "Main Branch", subAdminName: "Owner Admin" },
        ],
        agents: DEFAULT_AGENTS,
        customers: [],
        loans: [],
        transactions: [],
        users: DEFAULT_USERS,
        notifications: [],
        seqCounter: 0,
        pendingSyncCount: 0,
        lastSyncedAt: now,
    };
})();

export function loadCashflowState(): CashflowState {
    if (typeof window === "undefined") return DEFAULT_STATE;
    try {
        // Purge any previous demo dataset on first load of clean v2 DB
        if (localStorage.getItem(LEGACY_STORAGE_KEY)) {
            localStorage.removeItem(LEGACY_STORAGE_KEY);
        }
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_STATE));
            return DEFAULT_STATE;
        }
        const parsed = JSON.parse(raw) as Partial<CashflowState>;
        const existingUsers = parsed.users && parsed.users.length > 0 ? [...parsed.users] : [];
        const existingAgents = parsed.agents ? [...parsed.agents] : [];

        // Ensure the new default Owner Admin and Demo Agent accounts exist
        let mutated = false;
        for (const defUser of DEFAULT_USERS) {
            if (!existingUsers.some((u) => u.username.toLowerCase() === defUser.username.toLowerCase())) {
                existingUsers.push(defUser);
                mutated = true;
            }
        }
        for (const defAgent of DEFAULT_AGENTS) {
            if (!existingAgents.some((a) => a.id === defAgent.id)) {
                existingAgents.push(defAgent);
                mutated = true;
            }
        }

        const merged: CashflowState = {
            ...DEFAULT_STATE,
            ...parsed,
            agents: existingAgents,
            users: existingUsers,
            notifications: parsed.notifications ?? [],
            pendingSyncCount: parsed.pendingSyncCount ?? 0,
            lastSyncedAt: parsed.lastSyncedAt ?? new Date().toISOString(),
        };
        if (mutated) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        }
        return merged;
    } catch {
        return DEFAULT_STATE;
    }
}

function isBrowserOffline(): boolean {
    return typeof navigator !== "undefined" && navigator.onLine === false;
}

export function flushOfflineSync(state: CashflowState): CashflowState {
    if (state.pendingSyncCount === 0) return state;
    const next: CashflowState = {
        ...state,
        pendingSyncCount: 0,
        lastSyncedAt: new Date().toISOString(),
    };
    saveCashflowState(next);
    return next;
}

export function authenticateAccount(
    state: CashflowState,
    username: string,
    password: string
): { ok: true; account: UserAccount } | { ok: false; error: string } {
    const clean = username.trim().toLowerCase();
    const account = state.users.find((u) => u.username.toLowerCase() === clean);
    if (!account) {
        return { ok: false, error: "Invalid login ID or password." };
    }
    if (!account.active) {
        return { ok: false, error: "This account has been disabled by Admin / Sub-Admin." };
    }
    if (account.passwordHash !== hashPassword(password)) {
        return { ok: false, error: "Invalid login ID or password." };
    }
    return { ok: true, account };
}

export function createAgentOrSubAdminAccount(
    state: CashflowState,
    input: {
        fullName: string;
        username: string;
        password: string;
        role: "AGENT" | "SUB_ADMIN";
        cellCode: string;
        rmName: string;
        createdBy: string;
        assignCustomerIds?: string[];
    }
): { ok: true; state: CashflowState; account: UserAccount } | { ok: false; error: string } {
    const cleanUsername = input.username.trim().toLowerCase().replace(/\s+/g, "");
    if (cleanUsername.length < 3) {
        return { ok: false, error: "Login ID must be at least 3 characters." };
    }
    if (input.password.length < 4) {
        return { ok: false, error: "Password must be at least 4 characters." };
    }
    const cleanName = input.fullName.trim().toLowerCase();
    if (cleanName.length < 2) {
        return { ok: false, error: "Full name must be at least 2 characters." };
    }
    if (state.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
        return { ok: false, error: `Login ID "${cleanUsername}" already exists.` };
    }
    if (
        state.users.some((u) => u.fullName.trim().toLowerCase() === cleanName) ||
        state.agents.some((a) => a.name.trim().toLowerCase() === cleanName)
    ) {
        return {
            ok: false,
            error: `A team member named "${input.fullName.trim()}" already exists. Use a unique name.`,
        };
    }

    const now = new Date().toISOString();
    const newAgentId = input.role === "AGENT" ? `agent-${Date.now()}` : undefined;
    const account: UserAccount = {
        id: `usr-${Date.now()}`,
        username: cleanUsername,
        passwordHash: hashPassword(input.password),
        fullName: input.fullName.trim(),
        role: input.role,
        cellCode: input.cellCode,
        agentId: newAgentId,
        active: true,
        createdAt: now,
        createdBy: input.createdBy,
    };

    const nextAgents =
        input.role === "AGENT" && newAgentId
            ? [
                  ...state.agents,
                  {
                      id: newAgentId,
                      name: input.fullName.trim(),
                      cellCode: input.cellCode,
                      rmName: input.rmName.trim() || input.createdBy,
                  },
              ]
            : state.agents;

    const assignSet = new Set(input.assignCustomerIds || []);
    const nextCustomers =
        newAgentId && assignSet.size > 0
            ? state.customers.map((c) =>
                  assignSet.has(c.customerId) ? { ...c, allocatedAgentId: newAgentId } : c
              )
            : state.customers;

    const notif: OwnerNotification = {
        id: `ntf-${Date.now()}`,
        kind: "NEW_AGENT",
        title: `New ${input.role === "AGENT" ? "Collection Agent" : "Sub-Admin"}: ${account.fullName}`,
        detail: `Login ID: ${account.username} • Branch: ${account.cellCode}${
            assignSet.size > 0 ? ` • ${assignSet.size} customers assigned` : ""
        }`,
        cellCode: account.cellCode,
        actorName: input.createdBy,
        createdAt: now,
        read: false,
    };

    const nextState: CashflowState = {
        ...state,
        users: [account, ...state.users],
        agents: nextAgents,
        customers: nextCustomers,
        notifications: [notif, ...state.notifications].slice(0, 80),
        pendingSyncCount: isBrowserOffline() ? state.pendingSyncCount + 1 : 0,
        lastSyncedAt: isBrowserOffline() ? state.lastSyncedAt : now,
    };
    saveCashflowState(nextState);
    return { ok: true, state: nextState, account };
}

export function toggleAccountActive(
    state: CashflowState,
    accountId: string,
    actorRole: UserRole = "ADMIN",
    actorCellCode?: string
): CashflowState {
    const next: CashflowState = {
        ...state,
        users: state.users.map((u) => {
            if (u.id !== accountId || u.role === "ADMIN") return u;
            if (actorRole === "SUB_ADMIN") {
                if (u.role !== "AGENT" || (actorCellCode && u.cellCode !== actorCellCode)) {
                    return u;
                }
            }
            if (actorRole === "AGENT") return u;
            return { ...u, active: !u.active };
        }),
    };
    saveCashflowState(next);
    return next;
}

export function changeUserPassword(
    state: CashflowState,
    username: string,
    currentPassword: string,
    newPassword: string
): { ok: true; state: CashflowState } | { ok: false; error: string } {
    if (newPassword.length < 4) {
        return { ok: false, error: "New password must be at least 4 characters." };
    }
    const clean = username.trim().toLowerCase();
    const user = state.users.find((u) => u.username.toLowerCase() === clean);
    if (!user || user.passwordHash !== hashPassword(currentPassword)) {
        return { ok: false, error: "Current password is incorrect." };
    }
    const next: CashflowState = {
        ...state,
        users: state.users.map((u) =>
            u.id === user.id ? { ...u, passwordHash: hashPassword(newPassword) } : u
        ),
    };
    saveCashflowState(next);
    return { ok: true, state: next };
}

export function markNotificationsRead(state: CashflowState): CashflowState {
    const next: CashflowState = {
        ...state,
        notifications: state.notifications.map((n) => ({ ...n, read: true })),
    };
    saveCashflowState(next);
    return next;
}

export function triggerDeviceNotification(title: string, body: string): void {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    try {
        if ("serviceWorker" in navigator) {
            navigator.serviceWorker.getRegistration().then((reg) => {
                if (reg) {
                    reg.showNotification(title, {
                        body,
                        icon: "/cashflow-icon.svg",
                        badge: "/cashflow-icon.svg",
                    }).catch(() => {
                        new Notification(title, { body, icon: "/cashflow-icon.svg" });
                    });
                } else {
                    new Notification(title, { body, icon: "/cashflow-icon.svg" });
                }
            });
        } else {
            new Notification(title, { body, icon: "/cashflow-icon.svg" });
        }
    } catch {
        // Ignore on unsupported mobile browsers
    }
}

export function exportCashflowBackupJson(state: CashflowState): void {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cashflow-local-db-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

export function saveCashflowState(state: CashflowState): void {
    if (typeof window === "undefined") return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    try {
        const ch = new BroadcastChannel(CHANNEL_NAME);
        ch.postMessage({ type: "STATE_UPDATED", at: Date.now() });
        ch.close();
    } catch {
        // BroadcastChannel unsupported fallback handled by storage event
    }
}

export function subscribeCashflowSync(onUpdate: (state: CashflowState) => void): () => void {
    if (typeof window === "undefined") return () => {};
    let ch: BroadcastChannel | null = null;
    try {
        ch = new BroadcastChannel(CHANNEL_NAME);
        ch.onmessage = () => onUpdate(loadCashflowState());
    } catch {
        // Ignore
    }
    const onStorage = (e: StorageEvent) => {
        if (e.key === STORAGE_KEY) onUpdate(loadCashflowState());
    };
    window.addEventListener("storage", onStorage);
    return () => {
        if (ch) ch.close();
        window.removeEventListener("storage", onStorage);
    };
}

export function createImmutableCustomer(
    state: CashflowState,
    input: {
        fullName: string;
        aadhaarRaw: string;
        email: string;
        address: string;
        streetAddress?: string;
        city?: string;
        stateName?: string;
        pincode?: string;
        cellCode: string;
        rmName: string;
        allocatedAgentId: string;
        facePhotoDataUrl?: string;
        idPhotoDataUrl?: string;
        witness?: {
            fullName: string;
            mobile: string;
            aadhaarRaw: string;
            address: string;
            photoDataUrl?: string;
            idPhotoDataUrl?: string;
        };
        parentCustomerId?: string;
        initialLoan?: {
            principalInr: number;
            annualRatePct: number;
            tenureCount: number;
            durationDays?: number;
            repaymentEveryDays?: number;
            fixedTotalReturnInr?: number;
            frequency: RepaymentFrequency;
            model: InterestModel;
        };
    }
): { ok: true; state: CashflowState; customer: CashflowCustomer } | { ok: false; error: string } {
    const digits = input.aadhaarRaw.replace(/\D/g, "");
    if (!validateAadhaar(digits)) {
        return { ok: false, error: "Aadhaar must be exactly 12 digits." };
    }
    const hash = simpleHash(digits);
    const activeCustomers = state.customers.filter(
        (c) => c.clientStatus !== "SUPERSEDED" && c.customerId !== input.parentCustomerId
    );
    const dupAadhaar = activeCustomers.find((c) => c.aadhaarDigitsHash === hash);
    if (dupAadhaar) {
        return {
            ok: false,
            error: `Active Customer ID ${dupAadhaar.customerId} already exists for this Aadhaar.`,
        };
    }

    const normName = input.fullName.trim().toLowerCase();
    const dupName = activeCustomers.find((c) => c.fullName.trim().toLowerCase() === normName);
    if (dupName) {
        return {
            ok: false,
            error: `Customer "${input.fullName.trim()}" (${dupName.customerId}) already exists. Use a unique full name.`,
        };
    }

    const normEmail = input.email.trim().toLowerCase();
    if (normEmail) {
        const dupEmail = activeCustomers.find(
            (c) => c.email.trim().toLowerCase() === normEmail
        );
        if (dupEmail) {
            return {
                ok: false,
                error: `Email "${input.email.trim()}" is already registered to ${dupEmail.customerId}.`,
            };
        }
    }

    const nextSeq = state.seqCounter + 1;
    const cellShort = input.cellCode.split("-")[0] || "GEN";
    const customerId = `ML-${new Date().getFullYear()}-${cellShort}-${String(nextSeq).padStart(4, "0")}`;

    const now = new Date().toISOString();
    const formattedAddress =
        input.streetAddress || input.city || input.stateName || input.pincode
            ? [
                  input.streetAddress?.trim(),
                  input.city?.trim(),
                  input.stateName?.trim(),
                  input.pincode?.trim() ? `- ${input.pincode.trim()}` : "",
              ]
                  .filter(Boolean)
                  .join(", ")
                  .replace(", - ", " - ")
            : input.address.trim();

    let witnessDetails: WitnessDetails | undefined;
    if (input.witness) {
        const wName = input.witness.fullName.trim();
        const wMobileRaw = input.witness.mobile.trim();
        const wAadhaarRaw = input.witness.aadhaarRaw.trim();
        const wAddress = input.witness.address.trim();
        const hasAnyWitness = Boolean(
            wName ||
                wMobileRaw ||
                wAadhaarRaw ||
                wAddress ||
                input.witness.photoDataUrl ||
                input.witness.idPhotoDataUrl
        );

        if (hasAnyWitness) {
            const wDigits = wAadhaarRaw.replace(/\D/g, "");
            if (wDigits.length > 0 && !validateAadhaar(wDigits)) {
                return {
                    ok: false,
                    error: "Witness Aadhaar must be 12 digits (or leave it blank to skip).",
                };
            }
            const wMobileDigits = wMobileRaw.replace(/\D/g, "");
            if (wMobileDigits.length > 0 && wMobileDigits.length < 10) {
                return {
                    ok: false,
                    error: "Witness mobile number must be at least 10 digits (or leave it blank to skip).",
                };
            }
            witnessDetails = {
                fullName: wName || "—",
                mobile: wMobileRaw || "—",
                aadhaarMasked: wDigits ? maskAadhaar(wDigits) : "—",
                aadhaarDigits: wDigits || undefined,
                address: wAddress || "—",
                photoDataUrl: input.witness.photoDataUrl,
                idPhotoDataUrl: input.witness.idPhotoDataUrl,
            };
        }
    }

    const resolvedAgentId =
        state.agents.find((a) => a.id === input.allocatedAgentId)?.id ||
        state.agents.find((a) => a.cellCode === input.cellCode)?.id ||
        state.agents[0]?.id ||
        "agent-demo-1";

    const newCustomer: CashflowCustomer = {
        customerId,
        fullName: input.fullName.trim(),
        aadhaarMasked: maskAadhaar(digits),
        aadhaarDigits: digits,
        aadhaarDigitsHash: hash,
        email: input.email.trim(),
        address: formattedAddress,
        streetAddress: input.streetAddress?.trim(),
        city: input.city?.trim(),
        stateName: input.stateName?.trim(),
        pincode: input.pincode?.trim(),
        facePhotoDataUrl: input.facePhotoDataUrl,
        idPhotoDataUrl: input.idPhotoDataUrl,
        witness: witnessDetails,
        cellCode: input.cellCode || state.cells[0]?.code || "MAIN-01",
        rmName: input.rmName.trim() || "Owner Admin",
        allocatedAgentId: resolvedAgentId,
        clientStatus: "ACTIVE",
        parentCustomerId: input.parentCustomerId,
        createdAt: now,
    };

    const updatedCustomers = input.parentCustomerId
        ? state.customers.map((c) =>
              c.customerId === input.parentCustomerId
                  ? { ...c, clientStatus: "SUPERSEDED" as ClientStatus, supersededById: customerId }
                  : c
          )
        : state.customers;

    const agentName =
        state.agents.find((a) => a.id === input.allocatedAgentId)?.name || "Field Agent";

    let nextLoans = state.loans;
    let nextTransactions = state.transactions;
    let loanSummary = "";

    if (
        input.initialLoan &&
        input.initialLoan.principalInr > 0 &&
        (input.initialLoan.tenureCount > 0 || (input.initialLoan.durationDays ?? 0) > 0)
    ) {
        const calc = calculateLoanSchedule(input.initialLoan);
        const loanId = `loan-${Date.now()}`;
        const loan: CashflowLoan = {
            id: loanId,
            customerId,
            principalPaise: calc.principalPaise,
            annualRatePct: calc.impliedAnnualRatePct,
            interestModel: input.initialLoan.model,
            frequency: input.initialLoan.frequency,
            repaymentEveryDays: input.initialLoan.repaymentEveryDays,
            durationDays: calc.effectiveDays,
            totalInstallments: calc.totalInstallments,
            totalInterestPaise: calc.totalInterestPaise,
            totalPayablePaise: calc.totalPayablePaise,
            installmentPaise: calc.installmentPaise,
            collectedPaise: 0,
            status: "ACTIVE",
            createdAt: now,
        };
        const tx: CashTransaction = {
            id: `tx-${Date.now()}`,
            loanId,
            customerId,
            agentId: input.allocatedAgentId,
            agentName,
            cellCode: newCustomer.cellCode,
            txType: "DISBURSEMENT",
            amountPaise: calc.principalPaise,
            note: `Onboarded & Disbursed ₹${input.initialLoan.principalInr} @ ${input.initialLoan.annualRatePct}% (${input.initialLoan.frequency} × ${input.initialLoan.tenureCount})`,
            recordedAt: now,
        };
        nextLoans = [loan, ...state.loans];
        nextTransactions = [tx, ...state.transactions];
        loanSummary = ` • Loan ₹${input.initialLoan.principalInr} @ ${input.initialLoan.annualRatePct}% (${input.initialLoan.frequency})`;
    }

    const notif: OwnerNotification = {
        id: `ntf-${Date.now()}`,
        kind: "NEW_CUSTOMER",
        title: `New Customer Report: ${newCustomer.fullName}`,
        detail: `ID ${customerId} • Aadhaar ${newCustomer.aadhaarMasked} • ${newCustomer.city || newCustomer.cellCode}${loanSummary} • By ${agentName}`,
        customerId,
        cellCode: newCustomer.cellCode,
        actorName: agentName,
        createdAt: now,
        read: false,
    };

    const nextState: CashflowState = {
        ...state,
        customers: [newCustomer, ...updatedCustomers],
        loans: nextLoans,
        transactions: nextTransactions,
        notifications: [notif, ...state.notifications].slice(0, 80),
        seqCounter: nextSeq,
        pendingSyncCount: isBrowserOffline() ? state.pendingSyncCount + 1 : 0,
        lastSyncedAt: isBrowserOffline() ? state.lastSyncedAt : now,
    };
    saveCashflowState(nextState);
    triggerDeviceNotification(notif.title, notif.detail);
    return { ok: true, state: nextState, customer: newCustomer };
}

export function createLoanAndDisburse(
    state: CashflowState,
    input: {
        customerId: string;
        principalInr: number;
        annualRatePct: number;
        tenureCount: number;
        durationDays?: number;
        repaymentEveryDays?: number;
        fixedTotalReturnInr?: number;
        frequency: RepaymentFrequency;
        model: InterestModel;
        agentId: string;
    }
): CashflowState {
    const calc = calculateLoanSchedule(input);
    const customer = state.customers.find((c) => c.customerId === input.customerId);
    const agent = state.agents.find((a) => a.id === input.agentId);
    const now = new Date().toISOString();
    const loanId = `loan-${Date.now()}`;

    const loan: CashflowLoan = {
        id: loanId,
        customerId: input.customerId,
        principalPaise: calc.principalPaise,
        annualRatePct: calc.impliedAnnualRatePct,
        interestModel: input.model,
        frequency: input.frequency,
        repaymentEveryDays: input.repaymentEveryDays,
        durationDays: calc.effectiveDays,
        totalInstallments: calc.totalInstallments,
        totalInterestPaise: calc.totalInterestPaise,
        totalPayablePaise: calc.totalPayablePaise,
        installmentPaise: calc.installmentPaise,
        collectedPaise: 0,
        status: "ACTIVE",
        createdAt: now,
    };

    const tx: CashTransaction = {
        id: `tx-${Date.now()}`,
        loanId,
        customerId: input.customerId,
        agentId: input.agentId,
        agentName: agent?.name || "Agent",
        cellCode: customer?.cellCode || state.cells[0]?.code || "MAIN-01",
        txType: "DISBURSEMENT",
        amountPaise: calc.principalPaise,
        note: `Disbursed ₹${input.principalInr} (${input.frequency} x ${input.tenureCount})`,
        recordedAt: now,
    };

    const notif: OwnerNotification = {
        id: `ntf-${Date.now()}`,
        kind: "NEW_LOAN",
        title: `Loan Disbursed: ${customer?.fullName || input.customerId}`,
        detail: `₹${input.principalInr} (${input.frequency} × ${input.tenureCount}) by ${agent?.name || "Agent"}`,
        amountPaise: calc.principalPaise,
        customerId: input.customerId,
        cellCode: customer?.cellCode || state.cells[0]?.code || "MAIN-01",
        actorName: agent?.name || "Agent",
        createdAt: now,
        read: false,
    };

    const nextState: CashflowState = {
        ...state,
        customers: state.customers.map((c) =>
            c.customerId === input.customerId && (c.clientStatus === "PAUSED" || c.clientStatus === "SETTLED")
                ? {
                      ...c,
                      clientStatus: "ACTIVE" as ClientStatus,
                      rejoinedAt: now,
                      lifecycleHistory: [
                          {
                              id: `lc-${Date.now()}`,
                              action: "REJOINED" as const,
                              note: `Rejoined with new loan ₹${input.principalInr}`,
                              actorName: agent?.name || "Admin",
                              at: now,
                          },
                          ...(c.lifecycleHistory ?? []),
                      ],
                  }
                : c
        ),
        loans: [loan, ...state.loans],
        transactions: [tx, ...state.transactions],
        notifications: [notif, ...state.notifications].slice(0, 80),
        pendingSyncCount: isBrowserOffline() ? state.pendingSyncCount + 1 : 0,
        lastSyncedAt: isBrowserOffline() ? state.lastSyncedAt : now,
    };
    saveCashflowState(nextState);
    return nextState;
}

/**
 * Pauses or stops a customer's account (e.g. after full repayment) while
 * preserving 100% of their KYC details, witness details, loans, and payment logs
 * so they remain searchable forever and can rejoin anytime later.
 */
export function pauseOrStopCustomerAccount(
    state: CashflowState,
    input: {
        customerId: string;
        actorName: string;
        reason?: string;
    }
): CashflowState {
    const customer = state.customers.find((c) => c.customerId === input.customerId);
    if (!customer || customer.clientStatus === "SUPERSEDED") return state;

    const now = new Date().toISOString();
    const hasOpenLoan = state.loans.some(
        (l) => l.customerId === input.customerId && l.status !== "CLOSED"
    );
    const action: "PAUSED" | "STOPPED" = hasOpenLoan ? "PAUSED" : "STOPPED";
    const note =
        input.reason?.trim() ||
        (hasOpenLoan
            ? "Account paused — history & details preserved"
            : "Loan completed & account stopped — details & history archived for future rejoin");

    const event: AccountLifecycleEvent = {
        id: `lc-${Date.now()}`,
        action,
        note,
        actorName: input.actorName,
        at: now,
    };

    const nextState: CashflowState = {
        ...state,
        customers: state.customers.map((c) =>
            c.customerId === input.customerId
                ? {
                      ...c,
                      clientStatus: "PAUSED" as ClientStatus,
                      pausedAt: now,
                      lifecycleHistory: [event, ...(c.lifecycleHistory ?? [])],
                  }
                : c
        ),
        pendingSyncCount: isBrowserOffline() ? state.pendingSyncCount + 1 : 0,
        lastSyncedAt: isBrowserOffline() ? state.lastSyncedAt : now,
    };
    saveCashflowState(nextState);
    return nextState;
}

/**
 * Reactivates a previously paused or settled customer account (e.g. returning after a year)
 * under their same permanent Customer ID, keeping all prior loans and payment history intact.
 */
export function rejoinCustomerAccount(
    state: CashflowState,
    input: {
        customerId: string;
        actorName: string;
        note?: string;
    }
): CashflowState {
    const customer = state.customers.find((c) => c.customerId === input.customerId);
    if (!customer || customer.clientStatus === "SUPERSEDED") return state;

    const now = new Date().toISOString();
    const event: AccountLifecycleEvent = {
        id: `lc-${Date.now()}`,
        action: "REJOINED",
        note: input.note?.trim() || "Customer rejoined — account reactivated with full history",
        actorName: input.actorName,
        at: now,
    };

    const nextState: CashflowState = {
        ...state,
        customers: state.customers.map((c) =>
            c.customerId === input.customerId
                ? {
                      ...c,
                      clientStatus: "ACTIVE" as ClientStatus,
                      rejoinedAt: now,
                      lifecycleHistory: [event, ...(c.lifecycleHistory ?? [])],
                  }
                : c
        ),
        pendingSyncCount: isBrowserOffline() ? state.pendingSyncCount + 1 : 0,
        lastSyncedAt: isBrowserOffline() ? state.lastSyncedAt : now,
    };
    saveCashflowState(nextState);
    return nextState;
}

export function recordCashCollection(
    state: CashflowState,
    input: {
        loanId: string;
        amountInr: number;
        agentId: string;
        note?: string;
    }
): CashflowState {
    const rawAmountPaise = Math.max(0, Math.round(input.amountInr * 100));
    const loan = state.loans.find((l) => l.id === input.loanId);
    if (!loan || loan.status === "CLOSED" || rawAmountPaise <= 0) return state;

    const remainingDebtPaise = Math.max(0, loan.totalPayablePaise - loan.collectedPaise);
    const amountPaise = Math.min(rawAmountPaise, remainingDebtPaise);
    if (amountPaise <= 0) return state;

    const customer = state.customers.find((c) => c.customerId === loan.customerId);
    const agent = state.agents.find((a) => a.id === input.agentId);
    const newCollected = loan.collectedPaise + amountPaise;
    const isSettled = newCollected >= loan.totalPayablePaise;

    const now = new Date().toISOString();
    const tx: CashTransaction = {
        id: `tx-${Date.now()}`,
        loanId: loan.id,
        customerId: loan.customerId,
        agentId: input.agentId,
        agentName: agent?.name || "Agent",
        cellCode: customer?.cellCode || state.cells[0]?.code || "MAIN-01",
        txType: "COLLECTION",
        amountPaise,
        note: input.note?.trim() || "Manual cash collection",
        recordedAt: now,
    };

    const notif: OwnerNotification = {
        id: `ntf-${Date.now()}`,
        kind: "COLLECTION_RECEIPT",
        title: `Receipt: ₹${(amountPaise / 100).toFixed(2)} from ${customer?.fullName || loan.customerId}`,
        detail: `Collected by ${agent?.name || "Agent"} • ${tx.note}`,
        amountPaise,
        customerId: loan.customerId,
        cellCode: customer?.cellCode || state.cells[0]?.code || "MAIN-01",
        actorName: agent?.name || "Agent",
        createdAt: now,
        read: false,
    };

    const nextLoans = state.loans.map((l) =>
        l.id === loan.id
            ? { ...l, collectedPaise: newCollected, status: isSettled ? ("CLOSED" as const) : ("ACTIVE" as const) }
            : l
    );

    const nextState: CashflowState = {
        ...state,
        loans: nextLoans,
        customers: state.customers.map((c) => {
            if (c.customerId !== loan.customerId) return c;
            if (isSettled) return { ...c, clientStatus: "SETTLED" as ClientStatus };
            if (c.clientStatus === "OVERDUE") return { ...c, clientStatus: "ACTIVE" as ClientStatus };
            return c;
        }),
        transactions: [tx, ...state.transactions],
        notifications: [notif, ...state.notifications].slice(0, 80),
        pendingSyncCount: isBrowserOffline() ? state.pendingSyncCount + 1 : 0,
        lastSyncedAt: isBrowserOffline() ? state.lastSyncedAt : now,
    };
    saveCashflowState(nextState);
    triggerDeviceNotification(notif.title, notif.detail);
    return nextState;
}

export function exportCashflowExcelCsv(state: CashflowState): void {
    const headers = [
        "Tx ID",
        "Date",
        "Customer ID",
        "Customer Name",
        "Cell",
        "RM",
        "Agent",
        "Type",
        "Amount (INR)",
        "Note",
    ];
    const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = state.transactions.map((t) => {
        const cust = state.customers.find((c) => c.customerId === t.customerId);
        return [
            t.id,
            t.recordedAt,
            t.customerId,
            cust?.fullName || "",
            t.cellCode,
            cust?.rmName || "",
            t.agentName,
            t.txType,
            (t.amountPaise / 100).toFixed(2),
            t.note,
        ]
            .map(esc)
            .join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cashflow-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function xmlEscape(v: string | number): string {
    return String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function buildExcelRow(cells: Array<{ value: string | number; type?: "String" | "Number" }>, styleId?: string): string {
    const cellXml = cells
        .map((c) => {
            const t = c.type ?? "String";
            const styleAttr = styleId ? ` ss:StyleID="${styleId}"` : "";
            return `<Cell${styleAttr}><Data ss:Type="${t}">${xmlEscape(c.value)}</Data></Cell>`;
        })
        .join("");
    return `<Row>${cellXml}</Row>`;
}

/**
 * Exports all customers' complete cash, loan, balance, reminder, and witness details
 * (plus all cash transactions on Sheet 2) as a multi-sheet Microsoft Excel (.xls) workbook.
 */
export function exportCustomersLoanExcel(
    state: CashflowState,
    scopedCustomers?: CashflowCustomer[]
): void {
    const customers = scopedCustomers ?? state.customers;
    const customerIdSet = new Set(customers.map((c) => c.customerId));

    const summaryHeaders = [
        "Customer ID",
        "Customer Name",
        "Aadhaar",
        "Email",
        "Address",
        "Branch / Cell",
        "RM Name",
        "Assigned Agent",
        "Client Status",
        "Witness Name",
        "Witness Mobile",
        "Witness Aadhaar",
        "Witness Address",
        "Loan Principal (INR)",
        "Total Interest (INR)",
        "Total Payable (INR)",
        "Installment / EMI (INR)",
        "Frequency",
        "Duration (Days)",
        "Total Collected (INR)",
        "Remaining Debt (INR)",
        "Advance Credit (INR)",
        "Pending Shortfall (INR)",
        "Next Due Amount (INR)",
        "Next Due Date",
        "Missed Installments",
        "Reminder Status",
        "Created Date",
    ];

    const summaryRows: string[] = [
        buildExcelRow(
            summaryHeaders.map((h) => ({ value: h, type: "String" })),
            "Header"
        ),
    ];

    for (const c of customers) {
        const agentName = state.agents.find((a) => a.id === c.allocatedAgentId)?.name || "—";
        const custLoans = state.loans.filter((l) => l.customerId === c.customerId);
        const rowsToEmit = custLoans.length > 0 ? custLoans : [null];

        for (const loan of rowsToEmit) {
            const bal = loan ? computeLoanBalanceStatus(loan, state.transactions) : null;
            const rem = loan ? computeLoanReminderStatus(loan, state.transactions) : null;

            summaryRows.push(
                buildExcelRow([
                    { value: c.customerId },
                    { value: c.fullName },
                    { value: c.aadhaarMasked },
                    { value: c.email },
                    { value: c.address },
                    { value: c.cellCode },
                    { value: c.rmName },
                    { value: agentName },
                    { value: c.clientStatus },
                    { value: c.witness?.fullName || "—" },
                    { value: c.witness?.mobile || "—" },
                    { value: c.witness?.aadhaarMasked || "—" },
                    { value: c.witness?.address || "—" },
                    { value: loan ? Number((loan.principalPaise / 100).toFixed(2)) : 0, type: "Number" },
                    { value: loan ? Number((loan.totalInterestPaise / 100).toFixed(2)) : 0, type: "Number" },
                    { value: loan ? Number((loan.totalPayablePaise / 100).toFixed(2)) : 0, type: "Number" },
                    { value: loan ? Number((loan.installmentPaise / 100).toFixed(2)) : 0, type: "Number" },
                    {
                        value: loan
                            ? loan.repaymentEveryDays
                                ? `Every ${loan.repaymentEveryDays}d (${loan.frequency})`
                                : loan.frequency
                            : "NO LOAN",
                    },
                    { value: loan?.durationDays ?? 0, type: "Number" },
                    { value: loan ? Number((loan.collectedPaise / 100).toFixed(2)) : 0, type: "Number" },
                    { value: bal ? Number((bal.remainingDebtPaise / 100).toFixed(2)) : 0, type: "Number" },
                    { value: bal ? Number((bal.advancePaise / 100).toFixed(2)) : 0, type: "Number" },
                    { value: bal ? Number((bal.carryForwardDuePaise / 100).toFixed(2)) : 0, type: "Number" },
                    { value: bal ? Number((bal.nextInstallmentDuePaise / 100).toFixed(2)) : 0, type: "Number" },
                    { value: rem?.nextDueDateIso || "—" },
                    { value: rem?.missedCount ?? 0, type: "Number" },
                    { value: rem?.label || (loan ? loan.status : "NO LOAN") },
                    { value: c.createdAt.slice(0, 10) },
                ])
            );
        }
    }

    const txHeaders = [
        "Tx ID",
        "Date & Time",
        "Customer ID",
        "Customer Name",
        "Branch / Cell",
        "Agent",
        "Type",
        "Amount (INR)",
        "Note",
    ];
    const txRows: string[] = [
        buildExcelRow(
            txHeaders.map((h) => ({ value: h, type: "String" })),
            "Header"
        ),
    ];

    for (const tx of state.transactions) {
        if (!customerIdSet.has(tx.customerId)) continue;
        const cust = customers.find((c) => c.customerId === tx.customerId);
        txRows.push(
            buildExcelRow([
                { value: tx.id },
                { value: new Date(tx.recordedAt).toLocaleString("en-IN") },
                { value: tx.customerId },
                { value: cust?.fullName || "" },
                { value: tx.cellCode },
                { value: tx.agentName },
                { value: tx.txType },
                { value: Number((tx.amountPaise / 100).toFixed(2)), type: "Number" },
                { value: tx.note },
            ])
        );
    }

    const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Font ss:FontName="Calibri" ss:Size="11"/>
  </Style>
  <Style ss:ID="Header">
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1A73E8" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Customers &amp; Loans">
  <Table>
   ${summaryRows.join("\n   ")}
  </Table>
 </Worksheet>
 <Worksheet ss:Name="Cash Transactions">
  <Table>
   ${txRows.join("\n   ")}
  </Table>
 </Worksheet>
</Workbook>`;

    const blob = new Blob([workbookXml], {
        type: "application/vnd.ms-excel;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cashflow-customers-loans-${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
