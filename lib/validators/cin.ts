import type { ValidationResult } from "./pan";

/** L/U (listed/unlisted) + 5-digit industry code + 2-letter state + 4-digit year + 3-letter ownership + 6-digit serial */
const CIN_RE = /^([LU])(\d{5})([A-Z]{2})(\d{4})([A-Z]{3})(\d{6})$/;

export function validateCin(input: string, now = new Date()): ValidationResult {
  const cin = input.trim().toUpperCase();
  if (cin.length !== 21) return { valid: false, error: "CIN must be 21 characters (e.g. U29100MH2010PTC123456)" };
  const m = CIN_RE.exec(cin);
  if (!m) return { valid: false, error: "CIN format is L/U + 5 digits + 2-letter state + 4-digit year + 3 letters + 6 digits" };
  const year = Number(m[4]);
  if (year < 1850 || year > now.getFullYear()) return { valid: false, error: `CIN incorporation year ${year} is not plausible` };
  return { valid: true };
}
