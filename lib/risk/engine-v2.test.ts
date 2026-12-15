import { describe, expect, it } from "vitest";
import { assessFull } from "./engine";
import { DEFAULT_RISK_CONFIG as cfg } from "./defaults";
import { EMPTY_ASSESSMENT } from "./assessment-schema";
import { buildGstin } from "../validators/gstin";
import { DOC_TYPES, type DocType } from "../doc-types";
import type { AssessInputV2, AssessmentData, DocInput } from "./types";

const now = new Date("2026-06-01T00:00:00Z");
const future = new Date("2027-06-01T00:00:00Z");
const gstin = buildGstin("27", "AABCA1234F");

const docs = (over: Partial<Record<DocType, Partial<DocInput>>> = {}): DocInput[] =>
  DOC_TYPES.map((type) => ({ type, submitted: true, expiryDate: future, verified: true, ...over[type] }));

const clean: AssessmentData = {
  quality: { rating: 5, defectPpm: 20, complaints12m: 0, majorComplaints12m: 0, stopShips12m: 0, ppapReady: true, fieldReturns: false },
  capacity: { monthlyCapacity: 10000, requiredVolume: 6000, bcpInPlace: true, singleSite: false },
  logistics: { onTimePct: 99, leadTimeDays: 14, requiredLeadTimeDays: 21, premiumFreightIncidents: 0, region: "Pune" },
  financial: { health: "STRONG", creditRating: "AA", pendingLitigation: false, insolvency: false },
  compliance: { labourCompliant: true, childForcedLabour: false, environmentalCompliant: true, co2Target: true, conflictMineralsDeclared: true, blacklisted: false },
  siteNotes: "Well-run plant.",
  visitDate: "2026-05-20",
};

function input(over: { assessment?: Partial<AssessmentData>; documents?: DocInput[]; category?: "SPARE_PARTS" | "SERVICES"; singleSource?: boolean; spend?: number } = {}): AssessInputV2 {
  return {
    supplier: { category: over.category ?? "SPARE_PARTS", gstin, state: "Maharashtra", pan: "AABCA1234F", singleSource: over.singleSource ?? false, plannedAnnualSpend: over.spend ?? 0 },
    documents: over.documents ?? docs(),
    assessment: { ...clean, ...over.assessment },
  };
}

describe("assessFull (engine v2)", () => {
  it("default weights sum to 100", () => {
    expect(Object.values(cfg.weights).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("clean supplier → LOW, APPROVE, 12-month review, full confidence", () => {
    const r = assessFull(input(), cfg, now);
    expect(r.knockOuts).toEqual([]);
    expect(r.level).toBe("LOW");
    expect(r.score).toBeLessThanOrEqual(30);
    expect(r.recommendedAction).toBe("APPROVE");
    expect(r.confidence).toBe(100);
    expect(r.nextReviewDate.toISOString().slice(0, 7)).toBe("2027-06");
  });

  it("78% OTD + 900 PPM and weak across the board → HIGH by score (no knock-out)", () => {
    const r = assessFull(
      input({
        assessment: {
          quality: { rating: 2, defectPpm: 900, complaints12m: 6, majorComplaints12m: 2, stopShips12m: 0, ppapReady: false, fieldReturns: true },
          capacity: { monthlyCapacity: 10000, requiredVolume: 9800, bcpInPlace: false, singleSite: true },
          logistics: { onTimePct: 78, leadTimeDays: 40, requiredLeadTimeDays: 21, premiumFreightIncidents: 4, region: "Chennai" },
          financial: { health: "WEAK", creditRating: "BB", pendingLitigation: true, insolvency: false },
          compliance: { labourCompliant: true, childForcedLabour: false, environmentalCompliant: false, co2Target: false, conflictMineralsDeclared: true, blacklisted: false },
        },
      }),
      cfg,
      now,
    );
    expect(r.knockOuts).toEqual([]);
    expect(r.score).toBeGreaterThan(cfg.thresholds.medium);
    expect(r.level).toBe("HIGH");
    expect(r.highByKnockOutOnly).toBe(false);
    expect(r.recommendedAction).toBe("REJECT");
    expect(r.factors[0].points).toBeGreaterThanOrEqual(r.factors[1].points);
  });

  it("great metrics + expired IATF → HIGH by knock-out only, REQUEST_DOCS", () => {
    const r = assessFull(input({ documents: docs({ IATF_16949: { expiryDate: new Date("2026-05-01") } }) }), cfg, now);
    expect(r.level).toBe("HIGH");
    expect(r.highByKnockOutOnly).toBe(true);
    expect(r.knockOuts.map((k) => k.code)).toContain("EXPIRED_IATF_16949");
    expect(r.recommendedAction).toBe("REQUEST_DOCS");
    expect(r.nextReviewDate.toISOString().slice(0, 7)).toBe("2026-09");
  });

  it("borderline supplier → MEDIUM, APPROVE_WITH_CONDITIONS, 6-month review", () => {
    const r = assessFull(
      input({
        assessment: {
          quality: { ...clean.quality, rating: 2, defectPpm: 600, complaints12m: 4, majorComplaints12m: 1, ppapReady: false },
          logistics: { ...clean.logistics, onTimePct: 82, premiumFreightIncidents: 3 },
          financial: { health: "WEAK", creditRating: "BBB", pendingLitigation: false, insolvency: false },
          compliance: { ...clean.compliance, co2Target: false },
        },
      }),
      cfg,
      now,
    );
    expect(r.level).toBe("MEDIUM");
    expect(r.score).toBeGreaterThan(cfg.thresholds.low);
    expect(r.score).toBeLessThanOrEqual(cfg.thresholds.medium);
    expect(r.recommendedAction).toBe("APPROVE_WITH_CONDITIONS");
  });

  it.each([
    ["blacklisted", { compliance: { ...clean.compliance, blacklisted: true } }, "BLACKLISTED"],
    ["insolvency", { financial: { ...clean.financial, insolvency: true } }, "INSOLVENCY"],
    ["distressed", { financial: { ...clean.financial, health: "DISTRESSED" as const } }, "FINANCIAL_DISTRESS"],
    ["3 major complaints", { quality: { ...clean.quality, majorComplaints12m: 3 } }, "MAJOR_COMPLAINTS"],
    ["stop-ship", { quality: { ...clean.quality, stopShips12m: 1 } }, "STOP_SHIP"],
    ["child labour", { compliance: { ...clean.compliance, childForcedLabour: true } }, "CHILD_FORCED_LABOUR"],
  ])("knock-out: %s → HIGH + REJECT", (_n, assessment, code) => {
    const r = assessFull(input({ assessment }), cfg, now);
    expect(r.level).toBe("HIGH");
    expect(r.knockOuts.map((k) => k.code)).toContain(code);
    expect(r.recommendedAction).toBe("REJECT");
  });

  it("2 major complaints is not a knock-out", () => {
    const r = assessFull(input({ assessment: { quality: { ...clean.quality, majorComplaints12m: 2 } } }), cfg, now);
    expect(r.knockOuts).toEqual([]);
  });

  it("low confidence never recommends approval", () => {
    const blank = { ...EMPTY_ASSESSMENT, financial: { ...clean.financial }, compliance: { ...clean.compliance }, quality: { ...clean.quality, rating: null, defectPpm: null } };
    const r = assessFull(input({ assessment: { ...blank, logistics: { ...clean.logistics, onTimePct: null, leadTimeDays: null, requiredLeadTimeDays: null }, capacity: { ...clean.capacity, monthlyCapacity: null, requiredVolume: null }, siteNotes: "", visitDate: null }, documents: docs({ ANTI_BRIBERY: { verified: false }, FACTORY_LICENCE: { verified: false }, PAN: { verified: false } }) }), cfg, now);
    expect(r.confidence).toBeLessThan(70);
    expect(r.lowConfidence).toBe(true);
    expect(r.recommendedAction).toBe("REQUEST_DOCS");
  });

  it("criticality: single-source spare parts with big spend is STRATEGIC; services is ROUTINE; never changes score", () => {
    const strategic = assessFull(input({ singleSource: true, spend: 60_000_000 }), cfg, now);
    const routine = assessFull(input({ category: "SERVICES" }), cfg, now);
    expect(strategic.criticality).toBe("STRATEGIC");
    expect(routine.criticality).toBe("ROUTINE");
    expect(strategic.score).toBe(assessFull(input(), cfg, now).score);
  });

  it("changing a weight changes the score", () => {
    const bad = input({ assessment: { quality: { ...clean.quality, rating: 1, defectPpm: 1500 } } });
    const a = assessFull(bad, cfg, now).score;
    const b = assessFull(bad, { ...cfg, weights: { quality: 45, delivery: 15, financial: 15, regulatory: 10, environmental: 15 } }, now).score;
    expect(b).toBeGreaterThan(a);
  });
});
