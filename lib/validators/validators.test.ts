import { describe, expect, it } from "vitest";
import { buildGstin, gstinCheckChar, validateGstin } from "./gstin";
import { validatePan } from "./pan";
import { validateCin } from "./cin";

describe("PAN", () => {
  it("accepts a valid company PAN", () => expect(validatePan("AABCA1234F").valid).toBe(true));
  it("accepts lowercase / padded input", () => expect(validatePan(" aabca1234f ").valid).toBe(true));
  it("rejects wrong length", () => expect(validatePan("AABCA123").valid).toBe(false));
  it("rejects bad pattern", () => expect(validatePan("1ABCA1234F").valid).toBe(false));
  it("rejects bad holder type", () => expect(validatePan("AABXA1234F").valid).toBe(false));
});

describe("CIN", () => {
  it("accepts a valid CIN", () => expect(validateCin("U29100MH2010PTC123456").valid).toBe(true));
  it("rejects wrong length", () => expect(validateCin("U29100MH2010PTC1234").valid).toBe(false));
  it("rejects bad prefix", () => expect(validateCin("X29100MH2010PTC123456").valid).toBe(false));
  it("rejects future year", () => expect(validateCin("U29100MH2999PTC123456").valid).toBe(false));
});

describe("GSTIN", () => {
  const valid = buildGstin("27", "AABCA1234F");
  it("accepts a valid GSTIN (known-good government sample)", () => {
    expect(validateGstin("27AAPFU0939F1ZV").valid).toBe(true);
  });
  it("accepts a built GSTIN", () => expect(validateGstin(valid).valid).toBe(true));
  it("check char is stable", () => expect(gstinCheckChar("27AAPFU0939F1Z")).toBe("V"));
  it("rejects wrong length", () => expect(validateGstin("27AABCA1234F1Z").valid).toBe(false));
  it("rejects a mistyped checksum with a clear message", () => {
    const bad = valid.slice(0, 14) + (valid[14] === "A" ? "B" : "A");
    const r = validateGstin(bad);
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.error).toMatch(/checksum/i);
  });
  it("rejects unknown state code", () => {
    expect(validateGstin(buildGstin("99", "AABCA1234F")).valid).toBe(false);
  });
  it("rejects state mismatch", () => {
    const r = validateGstin(valid, { state: "Tamil Nadu" });
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.error).toMatch(/Maharashtra/);
  });
  it("accepts matching state", () => expect(validateGstin(valid, { state: "maharashtra" }).valid).toBe(true));
  it("rejects PAN mismatch", () => {
    expect(validateGstin(valid, { pan: "AABCB1234F" }).valid).toBe(false);
  });
  it("accepts matching PAN", () => expect(validateGstin(valid, { pan: "aabca1234f" }).valid).toBe(true));
});
