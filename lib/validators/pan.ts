export type ValidationResult = { valid: true } | { valid: false; error: string };

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
/** 4th character = holder type: P person, C company, H HUF, F firm, A AOP, T trust, B BOI, L local authority, J juridical person, G government */
const PAN_HOLDER = "PCHFATBLJG";

export function validatePan(input: string): ValidationResult {
  const pan = input.trim().toUpperCase();
  if (pan.length !== 10) return { valid: false, error: "PAN must be 10 characters (e.g. ABCDE1234F)" };
  if (!PAN_RE.test(pan)) return { valid: false, error: "PAN format is 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F)" };
  if (!PAN_HOLDER.includes(pan[3])) return { valid: false, error: `PAN 4th character "${pan[3]}" is not a valid holder type` };
  return { valid: true };
}
