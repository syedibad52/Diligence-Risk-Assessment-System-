import { z } from "zod";
import { CREDIT_RATINGS } from "./types";

const num = (min: number, max: number) => z.number().min(min).max(max).nullable();
const count = z.number().int().min(0).max(1000);

export const assessmentSchema = z.object({
  quality: z.object({
    rating: z.number().int().min(1).max(5).nullable(),
    defectPpm: num(0, 1_000_000),
    complaints12m: count,
    majorComplaints12m: count,
    stopShips12m: count,
    ppapReady: z.boolean(),
    fieldReturns: z.boolean(),
  }),
  capacity: z.object({
    monthlyCapacity: num(0, 1e12),
    requiredVolume: num(0, 1e12),
    bcpInPlace: z.boolean(),
    singleSite: z.boolean(),
  }),
  logistics: z.object({
    onTimePct: num(0, 100),
    leadTimeDays: num(0, 1000),
    requiredLeadTimeDays: num(0, 1000),
    premiumFreightIncidents: count,
    region: z.string().max(80),
  }),
  financial: z.object({
    health: z.enum(["STRONG", "STABLE", "WEAK", "DISTRESSED"]),
    creditRating: z.enum(CREDIT_RATINGS),
    pendingLitigation: z.boolean(),
    insolvency: z.boolean(),
  }),
  compliance: z.object({
    labourCompliant: z.boolean(),
    childForcedLabour: z.boolean(),
    environmentalCompliant: z.boolean(),
    co2Target: z.boolean(),
    conflictMineralsDeclared: z.boolean(),
    blacklisted: z.boolean(),
  }),
  siteNotes: z.string().max(5000).default(""),
  visitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date").nullable().default(null),
});

export type AssessmentInput = z.infer<typeof assessmentSchema>;

export const EMPTY_ASSESSMENT: AssessmentInput = {
  quality: { rating: null, defectPpm: null, complaints12m: 0, majorComplaints12m: 0, stopShips12m: 0, ppapReady: false, fieldReturns: false },
  capacity: { monthlyCapacity: null, requiredVolume: null, bcpInPlace: false, singleSite: false },
  logistics: { onTimePct: null, leadTimeDays: null, requiredLeadTimeDays: null, premiumFreightIncidents: 0, region: "" },
  financial: { health: "STABLE", creditRating: "NONE", pendingLitigation: false, insolvency: false },
  compliance: { labourCompliant: true, childForcedLabour: false, environmentalCompliant: true, co2Target: false, conflictMineralsDeclared: false, blacklisted: false },
  siteNotes: "",
  visitDate: null,
};
