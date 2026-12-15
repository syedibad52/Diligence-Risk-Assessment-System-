// PURE: no DB, network or AI calls. Config comes in as an argument.
import { DOC_LABEL, EXPIRING_DOCS, type DocType } from "../doc-types";
import { validateGstin } from "../validators/gstin";
import type {
  AssessInput, AssessInputV2, AssessResult, AssessResultV2, CategoryScores, CriticalityLevel, DocInput, ExpiringDoc,
  Factor, KnockOut, RecommendedAction, RiskConfigData,
} from "./types";

const DAY = 86_400_000;

export function assess(input: AssessInput, config: RiskConfigData, now = new Date()): AssessResult {
  const docs = new Map(input.documents.map((d) => [d.type, d]));
  const has = (t: DocType) => docs.get(t)?.submitted === true;
  const isExpired = (t: DocType) => {
    const e = docs.get(t)?.expiryDate;
    return !!e && has(t) && e.getTime() < now.getTime();
  };

  const knockOuts: KnockOut[] = [];
  const factors: Factor[] = [];
  const ko = (code: string, reason: string, category: string) => {
    knockOuts.push({ code, reason });
    factors.push({ category, factor: code, points: 0, reason });
  };

  // Knock-outs (force HIGH)
  if (!has("GST")) ko("MISSING_GST", "GST registration not submitted", "Regulatory & legal");
  if (!has("CIN_LICENCE")) ko("MISSING_CIN", "CIN / business licence not submitted", "Regulatory & legal");
  const g = validateGstin(input.supplier.gstin, { state: input.supplier.state, pan: input.supplier.pan });
  if (!g.valid) ko("INVALID_GSTIN", `Invalid GSTIN: ${g.error}`, "Regulatory & legal");
  if (!has("ISO_9001")) ko("MISSING_ISO_9001", "ISO 9001 certificate not submitted", "Quality");

  const mandatory = config.mandatoryDocs[input.supplier.category] ?? [];
  for (const t of mandatory) {
    if (isExpired(t)) {
      const days = Math.ceil((now.getTime() - docs.get(t)!.expiryDate!.getTime()) / DAY);
      ko(`EXPIRED_${t}`, `${DOC_LABEL[t]} expired ${days} day${days === 1 ? "" : "s"} ago`, "Regulatory & legal");
    }
  }

  // Non-knock-out gaps
  const koMissing = new Set<DocType>(["GST", "CIN_LICENCE", "ISO_9001"]);
  const missingDocs = mandatory.filter((t) => !has(t));
  for (const t of missingDocs) {
    if (!koMissing.has(t)) factors.push({ category: "Documents", factor: `MISSING_${t}`, points: 0, reason: `${DOC_LABEL[t]} not submitted` });
  }

  const expiringDocs: ExpiringDoc[] = [];
  for (const t of EXPIRING_DOCS) {
    const d = docs.get(t);
    if (!d?.submitted || !d.expiryDate || isExpired(t)) continue;
    const daysLeft = Math.ceil((d.expiryDate.getTime() - now.getTime()) / DAY);
    if (daysLeft <= config.expiryWarnDays) {
      expiringDocs.push({ type: t, daysLeft });
      factors.push({ category: "Documents", factor: `EXPIRING_${t}`, points: 0, reason: `${DOC_LABEL[t]} expires in ${daysLeft} day${daysLeft === 1 ? "" : "s"}` });
    }
  }

  const level = knockOuts.length ? "HIGH" : missingDocs.length || expiringDocs.length ? "MEDIUM" : "LOW";
  return { level, knockOuts, missingDocs, expiringDocs, factors };
}

// ---------- Engine v2 (S4): weighted exposure score on top of the v1 knock-outs ----------

const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));
const MONTHS: Record<"LOW" | "MEDIUM" | "HIGH", number> = { HIGH: 3, MEDIUM: 6, LOW: 12 };
export const LOW_CONFIDENCE_BELOW = 70;
/** Knock-out codes the agent can fix by supplying documents (→ REQUEST_DOCS rather than REJECT). */
const isDocKnockOut = (code: string) => code.startsWith("MISSING_") || code.startsWith("EXPIRED_");

interface Pts { factor: string; points: number; reason: string }

function qualityPts(a: AssessInputV2["assessment"]["quality"]): Pts[] {
  const p: Pts[] = [];
  if (a.rating != null && a.rating < 5) p.push({ factor: "QUALITY_RATING", points: ((5 - a.rating) / 4) * 35, reason: `Quality rating ${a.rating}/5` });
  if (a.defectPpm != null) {
    const v = a.defectPpm >= 1000 ? 30 : a.defectPpm >= 500 ? 22 : a.defectPpm >= 200 ? 12 : a.defectPpm >= 50 ? 5 : 0;
    if (v) p.push({ factor: "DEFECT_PPM", points: v, reason: `Defect rate ${a.defectPpm} PPM` });
  }
  if (a.complaints12m > 0) p.push({ factor: "COMPLAINTS", points: Math.min(a.complaints12m * 3, 12), reason: `${a.complaints12m} customer complaint(s) in 12 months` });
  if (a.majorComplaints12m > 0) p.push({ factor: "MAJOR_COMPLAINTS", points: Math.min(a.majorComplaints12m * 6, 18), reason: `${a.majorComplaints12m} major complaint(s) in 12 months` });
  if (a.stopShips12m > 0) p.push({ factor: "STOP_SHIPS", points: 15, reason: `${a.stopShips12m} stop-ship(s) in 12 months` });
  if (!a.ppapReady) p.push({ factor: "PPAP", points: 8, reason: "PPAP not ready" });
  if (a.fieldReturns) p.push({ factor: "FIELD_RETURNS", points: 8, reason: "Field returns / recalls reported" });
  return p;
}

function deliveryPts(c: AssessInputV2["assessment"]["capacity"], l: AssessInputV2["assessment"]["logistics"]): Pts[] {
  const p: Pts[] = [];
  if (l.onTimePct != null) {
    const o = l.onTimePct;
    const v = o >= 98 ? 0 : o >= 95 ? 8 : o >= 90 ? 20 : o >= 85 ? 35 : o >= 80 ? 50 : 65;
    if (v) p.push({ factor: "ON_TIME_DELIVERY", points: v, reason: `On-time delivery ${o}%` });
  }
  if (c.monthlyCapacity != null && c.requiredVolume != null && c.monthlyCapacity > 0) {
    const u = (c.requiredVolume / c.monthlyCapacity) * 100;
    const v = u > 100 ? 25 : u > 95 ? 20 : u > 85 ? 12 : u > 75 ? 5 : 0;
    if (v) p.push({ factor: "CAPACITY_UTILISATION", points: v, reason: `Capacity utilisation ${Math.round(u)}%` });
  }
  if (l.leadTimeDays != null && l.requiredLeadTimeDays != null && l.leadTimeDays > l.requiredLeadTimeDays) {
    const over = l.leadTimeDays - l.requiredLeadTimeDays;
    p.push({ factor: "LEAD_TIME", points: Math.min(20, 5 + over), reason: `Lead time ${l.leadTimeDays}d vs ${l.requiredLeadTimeDays}d required` });
  }
  if (l.premiumFreightIncidents > 0) p.push({ factor: "PREMIUM_FREIGHT", points: Math.min(l.premiumFreightIncidents * 5, 20), reason: `${l.premiumFreightIncidents} premium-freight incident(s)` });
  if (!c.bcpInPlace) p.push({ factor: "NO_BCP", points: 10, reason: "No business continuity plan in place" });
  if (c.singleSite) p.push({ factor: "SINGLE_SITE", points: 5, reason: "Single production site" });
  return p;
}

const CREDIT_PTS: Record<string, number> = { AAA: 0, AA: 0, A: 5, BBB: 15, BB: 30, B: 40, C_D: 50, NONE: 20 };
function financialPts(f: AssessInputV2["assessment"]["financial"]): Pts[] {
  const p: Pts[] = [];
  const h = { STRONG: 0, STABLE: 15, WEAK: 55, DISTRESSED: 100 }[f.health];
  if (h) p.push({ factor: "FINANCIAL_HEALTH", points: h, reason: `Financial health ${f.health}` });
  const c = CREDIT_PTS[f.creditRating];
  if (c) p.push({ factor: "CREDIT_RATING", points: c, reason: f.creditRating === "NONE" ? "No credit rating" : `Credit rating ${f.creditRating.replace("_", "/")}` });
  if (f.pendingLitigation) p.push({ factor: "LITIGATION", points: 15, reason: "Pending litigation" });
  if (f.insolvency) p.push({ factor: "INSOLVENCY", points: 40, reason: "Insolvency proceedings" });
  return p;
}

function regulatoryPts(base: AssessResult, input: AssessInputV2, c: AssessInputV2["assessment"]["compliance"], mandatory: DocType[]): Pts[] {
  const p: Pts[] = [];
  const kos = base.knockOuts.filter((k) => isDocKnockOut(k.code) || k.code === "INVALID_GSTIN");
  for (const k of kos) p.push({ factor: k.code, points: 25, reason: k.reason });
  const koMissing = new Set<DocType>(["GST", "CIN_LICENCE", "ISO_9001"]);
  for (const t of base.missingDocs) if (!koMissing.has(t)) p.push({ factor: `MISSING_${t}`, points: 10, reason: `${DOC_LABEL[t]} not submitted` });
  for (const e of base.expiringDocs) p.push({ factor: `EXPIRING_${e.type}`, points: 5, reason: `${DOC_LABEL[e.type]} expires in ${e.daysLeft} day${e.daysLeft === 1 ? "" : "s"}` });
  const submitted = new Map(input.documents.map((d) => [d.type, d]));
  const unverified = mandatory.filter((t) => submitted.get(t)?.submitted && !submitted.get(t)?.verified);
  if (unverified.length) p.push({ factor: "UNVERIFIED_DOCS", points: Math.min(unverified.length * 3, 15), reason: `${unverified.length} mandatory document(s) not verified` });
  if (c.blacklisted) p.push({ factor: "BLACKLISTED", points: 60, reason: "Supplier is blacklisted" });
  if (!c.conflictMineralsDeclared) p.push({ factor: "CONFLICT_MINERALS", points: 10, reason: "Conflict-minerals declaration missing" });
  return p;
}

function environmentalPts(c: AssessInputV2["assessment"]["compliance"], docs: Map<DocType, DocInput>): Pts[] {
  const p: Pts[] = [];
  if (!c.labourCompliant) p.push({ factor: "LABOUR_NONCOMPLIANT", points: 30, reason: "Labour-law non-compliance" });
  if (c.childForcedLabour) p.push({ factor: "CHILD_FORCED_LABOUR", points: 100, reason: "Child / forced-labour finding" });
  if (!c.environmentalCompliant) p.push({ factor: "ENV_NONCOMPLIANT", points: 35, reason: "Environmental non-compliance" });
  if (!c.co2Target) p.push({ factor: "NO_CO2_TARGET", points: 15, reason: "No CO₂ reduction target" });
  if (!docs.get("ISO_14001")?.submitted) p.push({ factor: "NO_ISO_14001", points: 15, reason: "ISO 14001 not submitted" });
  if (!docs.get("SUBSTANCES_DECLARATION")?.submitted) p.push({ factor: "NO_SUBSTANCES_DECL", points: 15, reason: "Substances-of-concern declaration not submitted" });
  return p;
}

export function computeCriticality(s: AssessInputV2["supplier"]): CriticalityLevel {
  let pts = 0;
  if (s.category === "ELECTRONICS" || s.category === "SPARE_PARTS") pts += 2;
  else if (s.category === "RAW_MATERIAL" || s.category === "PACKAGING") pts += 1;
  if (s.singleSource) pts += 2;
  const spend = s.plannedAnnualSpend ?? 0;
  if (spend >= 50_000_000) pts += 2;
  else if (spend >= 10_000_000) pts += 1;
  return pts >= 4 ? "STRATEGIC" : pts >= 2 ? "IMPORTANT" : "ROUTINE";
}

export function computeConfidence(input: AssessInputV2, mandatory: DocType[]): number {
  const a = input.assessment;
  const fields = [
    a.quality.rating, a.quality.defectPpm, a.capacity.monthlyCapacity, a.capacity.requiredVolume,
    a.logistics.onTimePct, a.logistics.leadTimeDays, a.logistics.requiredLeadTimeDays,
    a.visitDate || null, a.siteNotes?.trim() || null,
  ];
  const filled = fields.filter((f) => f != null && f !== "").length;
  const docs = new Map(input.documents.map((d) => [d.type, d]));
  const verified = mandatory.filter((t) => docs.get(t)?.submitted && docs.get(t)?.verified).length;
  const total = fields.length + mandatory.length;
  return Math.round(((filled + verified) / total) * 100);
}

function addMonths(d: Date, m: number) {
  const r = new Date(d);
  r.setMonth(r.getMonth() + m);
  return r;
}

export function assessFull(input: AssessInputV2, config: RiskConfigData, now = new Date()): AssessResultV2 {
  const base = assess({ supplier: input.supplier, documents: input.documents }, config, now);
  const a = input.assessment;
  const mandatory = config.mandatoryDocs[input.supplier.category] ?? [];
  const docs = new Map(input.documents.map((d) => [d.type, d]));

  // Additional knock-outs
  const knockOuts = [...base.knockOuts];
  const addKo = (code: string, reason: string) => knockOuts.push({ code, reason });
  if (a.compliance.blacklisted) addKo("BLACKLISTED", "Supplier is blacklisted");
  if (a.financial.insolvency) addKo("INSOLVENCY", "Insolvency proceedings against supplier");
  if (a.financial.health === "DISTRESSED") addKo("FINANCIAL_DISTRESS", "Financial health is DISTRESSED");
  if (a.quality.majorComplaints12m >= 3) addKo("MAJOR_COMPLAINTS", `${a.quality.majorComplaints12m} major complaints in the last 12 months`);
  if (a.quality.stopShips12m >= 1) addKo("STOP_SHIP", `${a.quality.stopShips12m} stop-ship(s) in the last 12 months`);
  if (a.compliance.childForcedLabour) addKo("CHILD_FORCED_LABOUR", "Child / forced-labour finding");

  const groups: Record<keyof CategoryScores, { label: string; pts: Pts[] }> = {
    quality: { label: "Quality", pts: qualityPts(a.quality) },
    delivery: { label: "Delivery capability", pts: deliveryPts(a.capacity, a.logistics) },
    financial: { label: "Financial stability", pts: financialPts(a.financial) },
    regulatory: { label: "Regulatory & legal", pts: regulatoryPts(base, input, a.compliance, mandatory) },
    environmental: { label: "Environmental & social", pts: environmentalPts(a.compliance, docs) },
  };

  const categoryScores = {} as CategoryScores;
  const factors: Factor[] = [];
  let weighted = 0;
  for (const key of Object.keys(groups) as (keyof CategoryScores)[]) {
    const g = groups[key];
    const raw = g.pts.reduce((s, x) => s + x.points, 0);
    const cat = clamp(raw);
    categoryScores[key] = Math.round(cat);
    weighted += (cat * config.weights[key]) / 100;
    // Scale factor points so they sum to the category's weighted contribution (handles the 100 cap).
    const scale = raw > 0 ? cat / raw : 0;
    for (const x of g.pts) {
      const points = Math.round(((x.points * scale * config.weights[key]) / 100) * 10) / 10;
      if (points > 0) factors.push({ category: g.label, factor: x.factor, points, reason: x.reason });
    }
  }
  factors.sort((x, y) => y.points - x.points);

  const score = Math.round(clamp(weighted, 1, 100));
  const scoreLevel = score <= config.thresholds.low ? "LOW" : score <= config.thresholds.medium ? "MEDIUM" : "HIGH";
  const level = knockOuts.length ? "HIGH" : scoreLevel;
  const confidence = computeConfidence(input, mandatory);
  const lowConfidence = confidence < LOW_CONFIDENCE_BELOW;

  let recommendedAction: RecommendedAction;
  if (knockOuts.length) recommendedAction = knockOuts.every((k) => isDocKnockOut(k.code)) ? "REQUEST_DOCS" : "REJECT";
  else if (level === "HIGH") recommendedAction = "REJECT";
  else if (level === "MEDIUM") recommendedAction = base.missingDocs.length ? "REQUEST_DOCS" : "APPROVE_WITH_CONDITIONS";
  else recommendedAction = "APPROVE";
  if (lowConfidence && (recommendedAction === "APPROVE" || recommendedAction === "APPROVE_WITH_CONDITIONS")) recommendedAction = "REQUEST_DOCS";

  return {
    level,
    knockOuts,
    missingDocs: base.missingDocs,
    expiringDocs: base.expiringDocs,
    factors,
    score,
    categoryScores,
    criticality: computeCriticality(input.supplier),
    confidence,
    lowConfidence,
    nextReviewDate: addMonths(now, MONTHS[level]),
    recommendedAction,
    highByKnockOutOnly: knockOuts.length > 0 && scoreLevel !== "HIGH",
  };
}
