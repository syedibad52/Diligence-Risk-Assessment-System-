import type { DocType } from "../doc-types";

export type Category = "RAW_MATERIAL" | "SPARE_PARTS" | "ELECTRONICS" | "PACKAGING" | "LOGISTICS" | "SERVICES";
export type Level = "LOW" | "MEDIUM" | "HIGH";

export interface RiskConfigData {
  weights: { quality: number; delivery: number; financial: number; regulatory: number; environmental: number };
  thresholds: { low: number; medium: number }; // score <= low → LOW, <= medium → MEDIUM, else HIGH
  mandatoryDocs: Record<Category, DocType[]>;
  expiryWarnDays: number;
}

export interface DocInput {
  type: DocType;
  submitted: boolean;
  expiryDate?: Date | null;
  verified?: boolean;
}

export interface AssessInput {
  supplier: { category: Category; gstin: string; state?: string; pan?: string };
  documents: DocInput[];
}

export interface Factor { category: string; factor: string; points: number; reason: string }
export interface KnockOut { code: string; reason: string }
export interface ExpiringDoc { type: DocType; daysLeft: number }

export interface AssessResult {
  level: Level;
  knockOuts: KnockOut[];
  missingDocs: DocType[];
  expiringDocs: ExpiringDoc[];
  factors: Factor[];
}

// ---------- Engine v2 (S4) ----------
export type FinancialHealth = "STRONG" | "STABLE" | "WEAK" | "DISTRESSED";
export const CREDIT_RATINGS = ["AAA", "AA", "A", "BBB", "BB", "B", "C_D", "NONE"] as const;
export type CreditRating = (typeof CREDIT_RATINGS)[number];
export type CriticalityLevel = "STRATEGIC" | "IMPORTANT" | "ROUTINE";
export type RecommendedAction = "APPROVE" | "APPROVE_WITH_CONDITIONS" | "REJECT" | "REQUEST_DOCS";

/** Scoring sections of the assessment. Numbers are null when unknown (lowers confidence, adds no points). */
export interface AssessmentData {
  quality: {
    rating: number | null; // 1-5
    defectPpm: number | null;
    complaints12m: number;
    majorComplaints12m: number;
    stopShips12m: number;
    ppapReady: boolean;
    fieldReturns: boolean;
  };
  capacity: {
    monthlyCapacity: number | null;
    requiredVolume: number | null;
    bcpInPlace: boolean;
    singleSite: boolean;
  };
  logistics: {
    onTimePct: number | null;
    leadTimeDays: number | null;
    requiredLeadTimeDays: number | null;
    premiumFreightIncidents: number;
    region: string;
  };
  financial: {
    health: FinancialHealth;
    creditRating: CreditRating;
    pendingLitigation: boolean;
    insolvency: boolean;
  };
  compliance: {
    labourCompliant: boolean;
    childForcedLabour: boolean;
    environmentalCompliant: boolean;
    co2Target: boolean;
    conflictMineralsDeclared: boolean;
    blacklisted: boolean;
  };
  /** Present in the stored payload; used for confidence only. */
  siteNotes?: string;
  visitDate?: string | null;
}

export interface AssessInputV2 {
  supplier: AssessInput["supplier"] & { singleSource: boolean; plannedAnnualSpend?: number | null };
  documents: DocInput[];
  assessment: AssessmentData;
}

export interface CategoryScores { quality: number; delivery: number; financial: number; regulatory: number; environmental: number }

export interface AssessResultV2 extends AssessResult {
  /** Exposure score 1-100 (higher = riskier). */
  score: number;
  categoryScores: CategoryScores;
  criticality: CriticalityLevel;
  /** 0-100: share of scoring fields filled in and verified. */
  confidence: number;
  lowConfidence: boolean;
  nextReviewDate: Date;
  recommendedAction: RecommendedAction;
  /** true when HIGH comes only from knock-outs (score alone would not be HIGH). */
  highByKnockOutOnly: boolean;
}
