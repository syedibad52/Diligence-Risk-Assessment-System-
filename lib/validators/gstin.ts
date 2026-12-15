import { validatePan, type ValidationResult } from "./pan";

const CHARSET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** GST state code -> state / UT name. */
export const GST_STATE_CODES: Record<string, string> = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh",
  "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh",
  "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur",
  "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal",
  "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
  "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra", "29": "Karnataka",
  "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
  "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
};

export const INDIAN_STATES = Object.values(GST_STATE_CODES).sort();

/** Mod-36 check character for the first 14 characters of a GSTIN. */
export function gstinCheckChar(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CHARSET.indexOf(first14[i]);
    if (v < 0) throw new Error(`Invalid GSTIN character "${first14[i]}"`);
    const prod = v * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(prod / 36) + (prod % 36);
  }
  return CHARSET[(36 - (sum % 36)) % 36];
}

export interface GstinContext {
  /** Supplier's state name; if given, must match the GSTIN state code. */
  state?: string;
  /** Supplier's PAN; if given, must equal the PAN embedded in the GSTIN. */
  pan?: string;
}

export function validateGstin(input: string, ctx: GstinContext = {}): ValidationResult {
  const g = input.trim().toUpperCase();
  if (g.length !== 15) return { valid: false, error: "GSTIN must be 15 characters (e.g. 27AAPFU0939F1ZV)" };
  if (!GSTIN_RE.test(g)) return { valid: false, error: "GSTIN format is invalid (2 digits, PAN, entity digit, Z, checksum)" };
  const stateName = GST_STATE_CODES[g.slice(0, 2)];
  if (!stateName) return { valid: false, error: `GSTIN state code ${g.slice(0, 2)} does not exist` };
  if (gstinCheckChar(g.slice(0, 14)) !== g[14]) return { valid: false, error: "GSTIN checksum is wrong — please re-check the number" };
  const embeddedPan = g.slice(2, 12);
  const panCheck = validatePan(embeddedPan);
  if (!panCheck.valid) return { valid: false, error: `PAN embedded in GSTIN is invalid: ${panCheck.error}` };
  if (ctx.state && ctx.state.trim().toLowerCase() !== stateName.toLowerCase())
    return { valid: false, error: `GSTIN is registered in ${stateName}, but the supplier state is ${ctx.state}` };
  if (ctx.pan && ctx.pan.trim().toUpperCase() !== embeddedPan)
    return { valid: false, error: `PAN in GSTIN (${embeddedPan}) does not match the PAN entered (${ctx.pan.trim().toUpperCase()})` };
  return { valid: true };
}

/** Test/seed helper: builds a valid GSTIN from parts. */
export function buildGstin(stateCode: string, pan: string, entity = "1"): string {
  const first14 = `${stateCode}${pan}${entity}Z`;
  return first14 + gstinCheckChar(first14);
}
