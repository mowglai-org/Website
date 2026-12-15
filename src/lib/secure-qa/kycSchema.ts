import { KycFieldDefinition, KycFieldKey } from "./kycTypes";

export const KYC_FIELDS: readonly KycFieldDefinition[] = [
    // Column 1
    { key: "recordNo", column: 1, label: "Record No.", rule: "exact", ruleHint: "Exact" },
    { key: "kycNumber", column: 1, label: "KYC Number", rule: "exact", ruleHint: "Exact" },
    { key: "name", column: 1, label: "Name", rule: "name", ruleHint: "Proper • Name rules" },
    { key: "guardianName", column: 1, label: "Guardian Name", rule: "name", ruleHint: "Proper • Name rules" },
    { key: "gender", column: 1, label: "Gender", rule: "upper", ruleHint: "CAPS" },
    { key: "maritalStatus", column: 1, label: "Marital Status", rule: "upper", ruleHint: "CAPS" },
    { key: "dob", column: 1, label: "DOB", rule: "dob", ruleHint: "DAY, MM/DD/YYYY" },
    { key: "address", column: 1, label: "Address", rule: "address", ruleHint: "Proper • Address rules" },
    // Column 2
    { key: "landmark", column: 2, label: "Landmark", rule: "upper", ruleHint: "CAPS • N.A" },
    { key: "city", column: 2, label: "City", rule: "upper", ruleHint: "CAPS" },
    { key: "zip", column: 2, label: "Zip", rule: "zip", ruleHint: "ZIP rules" },
    { key: "cityOfBirth", column: 2, label: "City of Birth", rule: "upper", ruleHint: "CAPS" },
    { key: "nationality", column: 2, label: "Nationality", rule: "upper", ruleHint: "CAPS" },
    { key: "photoAttachment", column: 2, label: "Photo Attachment", rule: "proper", ruleHint: "Proper" },
    { key: "residentialStatus", column: 2, label: "Residential Status", rule: "exact", ruleHint: "Exact" },
    { key: "occupation", column: 2, label: "Occupation", rule: "proper", ruleHint: "Proper" },
    { key: "accountType", column: 2, label: "Account Type", rule: "upper", ruleHint: "CAPS" },
    // Column 3
    { key: "annualIncome", column: 3, label: "Annual Income", rule: "currency", ruleHint: "$#,###.##" },
    { key: "relatedPersonName", column: 3, label: "Related Person Name", rule: "name", ruleHint: "Proper • Name rules" },
    { key: "relatedPersonRelation", column: 3, label: "Related Person Relation", rule: "upper", ruleHint: "CAPS" },
    { key: "relatedPersonAddress", column: 3, label: "Related Person Address", rule: "proper", ruleHint: "Proper" },
    { key: "anyPolicy", column: 3, label: "Any Policy", rule: "upper", ruleHint: "CAPS • N.A" },
    { key: "passport", column: 3, label: "Passport", rule: "upper", ruleHint: "YES / NO" },
    { key: "passportExpiryDate", column: 3, label: "Passport Expiry Date", rule: "exact", ruleHint: "M/YYYY" },
    { key: "remark", column: 3, label: "Remark", rule: "remark", ruleHint: "Proper • Auto" },
];

export const KYC_FIELD_KEYS: readonly KycFieldKey[] = KYC_FIELDS.map((f) => f.key);

export function getKycField(key: KycFieldKey): KycFieldDefinition {
    const def = KYC_FIELDS.find((f) => f.key === key);
    if (!def) throw new Error(`Unknown KYC field: ${key}`);
    return def;
}

export function emptyKycValues(): Record<KycFieldKey, string> {
    return Object.fromEntries(KYC_FIELD_KEYS.map((k) => [k, ""])) as Record<KycFieldKey, string>;
}
