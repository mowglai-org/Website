export type CharValidationStatus = "empty" | "matching" | "verified" | "mismatch";

export interface CharDiffCell {
    index: number;
    expected: string;
    actual: string;
    match: boolean;
}

export interface CharValidationResult {
    status: CharValidationStatus;
    mismatchIndex: number; // 0-based first mismatch index, -1 if none
    mismatchCount: number;
    expectedChar: string;
    typedChar: string;
    message: string;
    whitespaceIssue: string | null;
    charDiffs: CharDiffCell[];
}

/**
 * Deterministic character-by-character validation against ground truth.
 * Computes exact per-index diff cells for the live visual diff bar.
 */
export function validateCharacterByCharacter(
    entered: string,
    expected: string
): CharValidationResult {
    if (entered.length === 0) {
        return {
            status: "empty",
            mismatchIndex: -1,
            mismatchCount: 0,
            expectedChar: "",
            typedChar: "",
            message: "",
            whitespaceIssue: null,
            charDiffs: [],
        };
    }

    let whitespaceIssue: string | null = null;
    if (/^\s/.test(entered)) {
        whitespaceIssue = "Hidden leading whitespace detected";
    } else if (/\s{2,}/.test(entered)) {
        whitespaceIssue = "Double consecutive space detected";
    } else if (entered.length === expected.length && /\s$/.test(entered)) {
        whitespaceIssue = "Trailing whitespace detected";
    }

    const charDiffs: CharDiffCell[] = [];
    let firstMismatchIdx = -1;
    let mismatchCount = 0;

    for (let i = 0; i < entered.length; i++) {
        const expChar = i < expected.length ? expected[i] : "";
        const actChar = entered[i];
        const match = i < expected.length && actChar === expChar;
        if (!match) {
            mismatchCount += 1;
            if (firstMismatchIdx === -1) firstMismatchIdx = i;
        }
        charDiffs.push({
            index: i,
            expected: expChar,
            actual: actChar,
            match,
        });
    }

    if (mismatchCount > 0 && firstMismatchIdx !== -1) {
        const expChar = firstMismatchIdx < expected.length ? expected[firstMismatchIdx] : "<end>";
        const typedChar = entered[firstMismatchIdx];
        const expDisplay = expChar === " " ? "<space>" : expChar === "<end>" ? "<end>" : `'${expChar}'`;
        const typedDisplay = typedChar === " " ? "<space>" : `'${typedChar}'`;
        return {
            status: "mismatch",
            mismatchIndex: firstMismatchIdx,
            mismatchCount,
            expectedChar: expChar,
            typedChar,
            message: `Typo at position ${firstMismatchIdx + 1}: typed ${typedDisplay}, expected ${expDisplay}`,
            whitespaceIssue,
            charDiffs,
        };
    }

    if (entered === expected) {
        return {
            status: "verified",
            mismatchIndex: -1,
            mismatchCount: 0,
            expectedChar: "",
            typedChar: "",
            message: "VERIFIED",
            whitespaceIssue: null,
            charDiffs,
        };
    }

    return {
        status: "matching",
        mismatchIndex: -1,
        mismatchCount: 0,
        expectedChar: "",
        typedChar: "",
        message: `${entered.length} / ${expected.length} chars matched`,
        whitespaceIssue,
        charDiffs,
    };
}
