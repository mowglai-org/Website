/**
 * Banking Information (KYC) normalizer & validator.
 *
 * Turns the raw, unformatted extracts from a source image into the exact value the
 * operator must enter for each field, and explains mismatches with rule-specific
 * guidance ("Expected 'Mr.' with period", "Remove extra trailing space", ...).
 *
 * Everything here is pure and deterministic, so it is safe to run on every keystroke.
 */
import { KYC_FIELDS } from "./kycSchema";
import {
    KycEntryValues,
    KycFieldKey,
    KycRuleKind,
    KycSourceImage,
    KycSourceKey,
} from "./kycTypes";

export const MISSING_VALUE = "N.A";

const MISSING_TOKENS = new Set([
    "",
    "n.a.",
    "n.a",
    "na",
    "n/a",
    "none",
    "not available",
    "not apply",
    "not applicable",
]);

const SALUTATIONS: Record<string, string> = {
    col: "Col.",
    dr: "Dr.",
    mr: "Mr.",
    maj: "Maj.",
    miss: "Miss.",
    mrs: "Mrs.",
    ms: "Ms.",
};
const NAME_SUFFIXES: Record<string, string> = { sr: "Sr.", jr: "Jr." };
const STREET_SUFFIXES: Record<string, string> = { st: "St.", rd: "Rd.", ct: "Ct." };

const WEEKDAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

export interface NormalizedField {
    raw: string;
    expected: string;
    missing: boolean;
    /** Human-readable list of the rules that changed the raw value. */
    applied: string[];
    /** Problems in the source itself (e.g. an invalid standalone '#'). */
    warnings: string[];
}

export type NormalizedRecord = Record<KycFieldKey, NormalizedField>;

/* ------------------------------------------------------------------ helpers */

export function stitchMidWordLineWraps(s: string): string {
    return s.replace(/(\p{L})\r?\n(\p{Ll})/gu, "$1$2");
}

export function collapseWhitespace(s: string): string {
    return stitchMidWordLineWraps(s).replace(/\s+/g, " ").trim();
}

export function isMissingValue(raw: string, key?: KycSourceKey): boolean {
    const norm = collapseWhitespace(raw).toLowerCase();
    if (key === "photoAttachment" && norm === "no") return true;
    return MISSING_TOKENS.has(norm);
}

/** Proper Case: first letter of every word (also after - ' . / ( #) upper, rest lower. */
export function toProperCase(s: string): string {
    return s.toLowerCase().replace(/(?<=^|[\s\-'./(#])\p{Ll}/gu, (c) => c.toUpperCase());
}

/* ---------------------------------------------------------------- rule impl */

function normalizeName(raw: string, applied: string[]): string {
    const stripped = raw.replace(/[^\p{L}\p{N}\s.']/gu, "");
    if (stripped !== raw) {
        const removed = [...new Set(raw.replace(/[\p{L}\p{N}\s.']/gu, ""))].join(" ");
        applied.push(`Removed symbols ${removed} (names keep only . and ')`);
    }
    const words = toProperCase(collapseWhitespace(stripped)).split(" ");
    const out = words.map((w, i) => {
        const bare = w.replace(/\.$/, "").toLowerCase();
        if (SALUTATIONS[bare]) {
            if (w !== SALUTATIONS[bare]) applied.push(`Salutation '${w}' → '${SALUTATIONS[bare]}'`);
            return SALUTATIONS[bare];
        }
        if (i === words.length - 1 && i > 0 && NAME_SUFFIXES[bare]) {
            if (w !== NAME_SUFFIXES[bare]) applied.push(`Suffix '${w}' → '${NAME_SUFFIXES[bare]}'`);
            return NAME_SUFFIXES[bare];
        }
        return w;
    });
    return out.join(" ");
}

function normalizeAddress(raw: string, applied: string[], warnings: string[]): string {
    const src = collapseWhitespace(raw);
    let stripped = false;
    const hashed = src.replace(/#/g, (_m, offset: number) => {
        const before = src.slice(0, offset);
        const after = src.slice(offset + 1);
        // "Floor #2" / "#Floor 2" keep the hash — checked first so it wins over the digit rule.
        if (/floor\s*$/i.test(before) || /^\s*floor\b/i.test(after)) return "#";
        if (/^\d/.test(after)) {
            stripped = true;
            return "";
        }
        warnings.push(`Invalid standalone '#' at char ${offset + 1} — not before a number or "Floor"`);
        return "";
    });
    if (stripped) applied.push("Stripped '#' before house/unit number");

    const words = toProperCase(collapseWhitespace(hashed)).split(" ");
    return words
        .map((w) => {
            const m = /^([A-Za-z]+)\.?([,;]?)$/.exec(w);
            const fixed = m && STREET_SUFFIXES[m[1].toLowerCase()];
            if (!fixed) return w;
            const next = fixed + m[2];
            if (next !== w) applied.push(`Street suffix '${w}' → '${next}'`);
            return next;
        })
        .join(" ");
}

function normalizeZip(raw: string, applied: string[]): string {
    const out = raw
        .replace(/[^0-9A-Za-z\-\s]/g, "")
        .trim()
        .replace(/\s*-\s*/g, "-")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-");
    if (out !== raw.trim()) applied.push(`ZIP sanitised '${raw.trim()}' → '${out}'`);
    return out;
}

function normalizeCurrency(raw: string, applied: string[]): string | null {
    const n = Number.parseFloat(raw.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(n)) return null;
    const out =
        "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (out !== raw.trim()) applied.push(`Income formatted '${raw.trim()}' → '${out}'`);
    return out;
}

function normalizeDob(raw: string, warnings: string[]): string {
    const out = collapseWhitespace(raw).toUpperCase();
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(out)) {
        return out;
    }
    const m = /^([A-Z]+),\s*(\d{2})\/(\d{2})\/(\d{4})$/.exec(out);
    if (!m) {
        warnings.push("DOB on image is not in DAY, MM/DD/YYYY or MM/DD/YYYY form");
        return out;
    }
    const date = new Date(Number(m[4]), Number(m[2]) - 1, Number(m[3]));
    if (WEEKDAYS[date.getDay()] !== m[1]) {
        warnings.push(`Weekday on image (${m[1]}) does not match ${m[2]}/${m[3]}/${m[4]} — enter as given`);
    }
    return out;
}

function applyRule(rule: KycRuleKind, raw: string, applied: string[], warnings: string[]): string {
    switch (rule) {
        case "exact":
            return collapseWhitespace(raw);
        case "upper":
            return collapseWhitespace(raw).toUpperCase();
        case "proper":
            return toProperCase(collapseWhitespace(raw));
        case "name":
            return normalizeName(raw, applied);
        case "address":
            return normalizeAddress(raw, applied, warnings);
        case "zip":
            return normalizeZip(raw, applied);
        case "dob":
            return normalizeDob(raw, warnings);
        case "currency":
            return normalizeCurrency(raw, applied) ?? MISSING_VALUE;
        case "remark":
            return "";
    }
}

/** "Landmark And Any Policy Are Missing." — Proper Case, ends with a period. */
export function buildRemark(missingLabels: readonly string[]): string {
    if (missingLabels.length === 0) return MISSING_VALUE;
    const list =
        missingLabels.length === 1
            ? missingLabels[0]
            : `${missingLabels.slice(0, -1).join(", ")} And ${missingLabels[missingLabels.length - 1]}`;
    return toProperCase(`${list} ${missingLabels.length === 1 ? "is" : "are"} missing.`);
}

/* ------------------------------------------------------------------- public */

export function normalizeKycRecord(image: KycSourceImage): NormalizedRecord {
    const result = {} as NormalizedRecord;
    const missingLabels: string[] = [];

    for (const def of KYC_FIELDS) {
        if (def.key === "remark") continue;
        const key = def.key as KycSourceKey;
        const raw = image.raw[key] ?? "";
        const applied: string[] = [];
        const warnings: string[] = [];

        let expected: string;
        const missing = isMissingValue(raw, key);
        if (missing) {
            expected = MISSING_VALUE;
            applied.push(`'${raw.trim() || "(blank)"}' → N.A (missing value)`);
            missingLabels.push(def.label);
        } else {
            expected = applyRule(def.rule, raw, applied, warnings);
            if (def.rule === "upper" && expected !== collapseWhitespace(raw)) applied.push("ALL CAPS");
            if (def.rule === "proper" && expected !== collapseWhitespace(raw)) applied.push("Proper Case");
        }
        result[key] = { raw, expected, missing, applied, warnings };
    }

    const remark = buildRemark(missingLabels);
    result.remark = {
        raw: "",
        expected: remark,
        missing: false,
        applied: [
            missingLabels.length
                ? `Auto-remark for missing: ${missingLabels.join(", ")}`
                : "No missing fields → N.A",
        ],
        warnings: [],
    };
    return result;
}

export function expectedValues(norm: NormalizedRecord): KycEntryValues {
    return Object.fromEntries(
        Object.entries(norm).map(([k, v]) => [k, v.expected])
    ) as KycEntryValues;
}

/* --------------------------------------------------------------- validation */

export type KycCheckStatus = "empty" | "matching" | "verified" | "mismatch";

export interface KycFieldCheck {
    status: KycCheckStatus;
    mismatchIndex: number;
    typedChar: string;
    expectedChar: string;
    /** Rule-specific operator guidance; empty when nothing is wrong. */
    message: string;
}

const show = (c: string | undefined) =>
    c === undefined || c === "" ? "<end>" : c === " " ? "<space>" : `'${c}'`;

function wordAt(s: string, index: number): string {
    const start = s.lastIndexOf(" ", index - 1) + 1;
    const end = s.indexOf(" ", index);
    return s.slice(start, end === -1 ? s.length : end);
}

function mismatch(i: number, typed: string, expected: string, message: string): KycFieldCheck {
    return {
        status: "mismatch",
        mismatchIndex: i,
        typedChar: typed[i] ?? "",
        expectedChar: expected[i] ?? "",
        message,
    };
}

export function checkKycField(
    rule: KycRuleKind,
    typed: string,
    field: NormalizedField
): KycFieldCheck {
    const expected = field.expected;
    if (typed.length === 0) {
        return { status: "empty", mismatchIndex: -1, typedChar: "", expectedChar: "", message: "" };
    }

    // 1. Whitespace errors take priority — they are invisible on screen.
    if (/^\s/.test(typed) && !/^\s/.test(expected)) {
        return mismatch(0, typed, expected, "Remove leading space");
    }
    const dbl = /\s{2,}/.exec(typed);
    if (dbl && expected.slice(dbl.index, dbl.index + dbl[0].length) !== dbl[0]) {
        return mismatch(dbl.index + 1, typed, expected, `Remove extra space at char ${dbl.index + 2}`);
    }
    if (
        /\s$/.test(typed) &&
        expected[typed.length - 1] !== typed[typed.length - 1] &&
        expected[typed.length - 1] !== "." // missing period gets the more specific message below
    ) {
        return mismatch(typed.length - 1, typed, expected, "Remove extra trailing space");
    }

    // 2. First character difference.
    let i = 0;
    while (i < typed.length && i < expected.length && typed[i] === expected[i]) i += 1;

    if (i === typed.length) {
        return typed.length === expected.length
            ? { status: "verified", mismatchIndex: -1, typedChar: "", expectedChar: "", message: "" }
            : { status: "matching", mismatchIndex: -1, typedChar: "", expectedChar: "", message: "" };
    }
    if (i === expected.length && field.missing) {
        return mismatch(i, typed, expected, "Enter exactly N.A — single dot, no trailing dot");
    }
    if (i === expected.length) {
        return mismatch(i, typed, expected, `Extra characters — value ends at char ${expected.length}: "${expected}"`);
    }

    const got = typed[i];
    const exp = expected[i];

    if (field.missing) {
        return mismatch(i, typed, expected, `Missing on image ("${field.raw.trim() || "blank"}") — enter exactly N.A`);
    }
    if (rule === "remark") {
        return mismatch(i, typed, expected, `Remark must read "${expected}"`);
    }
    if (rule === "currency") {
        return mismatch(i, typed, expected, `Format income as ${expected}`);
    }
    if (rule === "zip") {
        return mismatch(i, typed, expected, `ZIP: digits and single hyphens only — expected ${expected}`);
    }

    if (exp === "." || got === ".") {
        const word = wordAt(expected, i);
        const bare = word.replace(/[.,;]+$/, "").toLowerCase();
        if (SALUTATIONS[bare]) return mismatch(i, typed, expected, `Expected '${word}' with period`);
        if (NAME_SUFFIXES[bare]) return mismatch(i, typed, expected, `Expected '${word}' with trailing period`);
        if (STREET_SUFFIXES[bare]) return mismatch(i, typed, expected, `Street suffix needs period: '${word}'`);
    }

    if (rule === "name" && /[^\p{L}\p{N}\s.']/u.test(got)) {
        return mismatch(i, typed, expected, `Remove ${show(got)} — names allow only period and apostrophe`);
    }
    if (rule === "address" && got === "#") {
        return mismatch(
            i,
            typed,
            expected,
            "Remove '#' — keep it only before \"Floor\"; strip it before house numbers"
        );
    }

    if (got.toLowerCase() === exp.toLowerCase()) {
        const word = wordAt(expected, i);
        const label =
            rule === "upper" || rule === "dob"
                ? "ALL CAPS required"
                : rule === "exact"
                  ? "Enter exactly as given"
                  : "Proper Case required";
        return mismatch(i, typed, expected, `${label}: expected '${word}' (char ${i + 1} ${show(exp)})`);
    }

    return mismatch(
        i,
        typed,
        expected,
        `Wrong letter at char ${i + 1}: typed ${show(got)}, expected ${show(exp)}`
    );
}
