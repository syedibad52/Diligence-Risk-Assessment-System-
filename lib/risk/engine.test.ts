import { describe, expect, it } from "vitest";
import { assess } from "./engine";
import { DEFAULT_RISK_CONFIG as cfg } from "./defaults";
import { buildGstin } from "../validators/gstin";
import { DOC_TYPES, type DocType } from "../doc-types";
import type { AssessInput, DocInput } from "./types";

const now = new Date("2026-06-01T00:00:00Z");
const future = new Date("2027-06-01T00:00:00Z");
const gstin = buildGstin("27", "AABCA1234F");

function docs(over: Partial<Record<DocType, Partial<DocInput>>> = {}): DocInput[] {
  return DOC_TYPES.map((type) => ({ type, submitted: true, expiryDate: future, verified: true, ...over[type] }));
}
const supplier = (category: AssessInput["supplier"]["category"] = "SPARE_PARTS") => ({ category, gstin, state: "Maharashtra", pan: "AABCA1234F" });

describe("assess v1", () => {
  it("complete docs → LOW, no knock-out", () => {
    const r = assess({ supplier: supplier(), documents: docs() }, cfg, now);
    expect(r.knockOuts).toEqual([]);
    expect(r.level).toBe("LOW");
  });
  it("missing ISO 9001 → HIGH with readable reason", () => {
    const r = assess({ supplier: supplier(), documents: docs({ ISO_9001: { submitted: false } }) }, cfg, now);
    expect(r.level).toBe("HIGH");
    expect(r.knockOuts.map((k) => k.code)).toContain("MISSING_ISO_9001");
  });
  it("expired IATF on SPARE_PARTS → HIGH", () => {
    const r = assess({ supplier: supplier("SPARE_PARTS"), documents: docs({ IATF_16949: { expiryDate: new Date("2026-05-01") } }) }, cfg, now);
    expect(r.level).toBe("HIGH");
    expect(r.knockOuts[0].reason).toMatch(/IATF 16949 expired 31 days ago/);
  });
  it("expired IATF is not a knock-out when not mandatory for the category", () => {
    const r = assess({ supplier: supplier("SERVICES"), documents: docs({ IATF_16949: { expiryDate: new Date("2026-05-01") } }) }, cfg, now);
    expect(r.knockOuts).toEqual([]);
  });
  it("missing GST or CIN → HIGH", () => {
    expect(assess({ supplier: supplier(), documents: docs({ GST: { submitted: false } }) }, cfg, now).level).toBe("HIGH");
    expect(assess({ supplier: supplier(), documents: docs({ CIN_LICENCE: { submitted: false } }) }, cfg, now).level).toBe("HIGH");
  });
  it("invalid GSTIN → HIGH", () => {
    const r = assess({ supplier: { ...supplier(), gstin: "27AABCA1234F1ZX" }, documents: docs() }, cfg, now);
    expect(r.knockOuts.map((k) => k.code)).toContain("INVALID_GSTIN");
    expect(r.level).toBe("HIGH");
  });
  it("missing non-knock-out mandatory doc → MEDIUM and listed", () => {
    const r = assess({ supplier: supplier(), documents: docs({ ANTI_BRIBERY: { submitted: false } }) }, cfg, now);
    expect(r.level).toBe("MEDIUM");
    expect(r.missingDocs).toEqual(["ANTI_BRIBERY"]);
  });
  it("cert expiring within 60 days → MEDIUM with daysLeft", () => {
    const r = assess({ supplier: supplier(), documents: docs({ ISO_14001: { expiryDate: new Date("2026-06-21T00:00:00Z") } }) }, cfg, now);
    expect(r.level).toBe("MEDIUM");
    expect(r.expiringDocs).toEqual([{ type: "ISO_14001", daysLeft: 20 }]);
  });
  it("respects config: mandatory list drives knock-outs and expiry window", () => {
    const strict = { ...cfg, expiryWarnDays: 5, mandatoryDocs: { ...cfg.mandatoryDocs, SERVICES: [...cfg.mandatoryDocs.SERVICES, "ISO_14001" as const] } };
    const r = assess({ supplier: supplier("SERVICES"), documents: docs({ ISO_14001: { expiryDate: new Date("2026-05-01") } }) }, strict, now);
    expect(r.level).toBe("HIGH");
    const relaxed = assess({ supplier: supplier(), documents: docs({ ISO_14001: { expiryDate: new Date("2026-06-21T00:00:00Z") } }) }, strict, now);
    expect(relaxed.expiringDocs).toEqual([]);
  });
});
