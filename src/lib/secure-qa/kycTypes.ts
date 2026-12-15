/** Banking Information (KYC) entry fields, in on-screen order (column 1 → 3). */
export type KycFieldKey =
    // Column 1
    | "recordNo"
    | "kycNumber"
    | "name"
    | "guardianName"
    | "gender"
    | "maritalStatus"
    | "dob"
    | "address"
    // Column 2
    | "landmark"
    | "city"
    | "zip"
    | "cityOfBirth"
    | "nationality"
    | "photoAttachment"
    | "residentialStatus"
    | "occupation"
    | "accountType"
    // Column 3
    | "annualIncome"
    | "relatedPersonName"
    | "relatedPersonRelation"
    | "relatedPersonAddress"
    | "anyPolicy"
    | "passport"
    | "passportExpiryDate"
    | "remark";

/** Every field except Remark comes from the source image; Remark is derived. */
export type KycSourceKey = Exclude<KycFieldKey, "remark">;

export type KycRuleKind =
    | "exact"
    | "upper"
    | "proper"
    | "name"
    | "address"
    | "zip"
    | "currency"
    | "dob"
    | "remark";

export interface KycFieldDefinition {
    key: KycFieldKey;
    column: 1 | 2 | 3;
    label: string;
    rule: KycRuleKind;
    /** Short rule label shown beside the field. */
    ruleHint: string;
}

export type KycEntryValues = Record<KycFieldKey, string>;

/** One encrypted source image in the batch, with its raw (unformatted) extracts. */
export interface KycSourceImage {
    imageName: string;
    raw: Record<KycSourceKey, string>;
}

export interface KycSummaryRow {
    id: string;
    imageName: string;
    recordNo: string;
    values: KycEntryValues | null; // null when the image was deleted/skipped
    typosCaught: number;
    entryMode: "Manual" | "Auto-Assist";
    status: "100% Verified" | "Deleted";
    timestamp: string;
}
