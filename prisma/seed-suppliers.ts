// Demo supplier scenarios for prisma/seed.ts. Every supplier is scored by the real engine (assessFull).
import type { DocType } from "../lib/doc-types";
import type { AssessmentData, Category } from "../lib/risk/types";
import type { AssessmentInput } from "../lib/risk/assessment-schema";

export interface Over {
  quality?: Partial<AssessmentData["quality"]>;
  capacity?: Partial<AssessmentData["capacity"]>;
  logistics?: Partial<AssessmentData["logistics"]>;
  financial?: Partial<AssessmentData["financial"]>;
  compliance?: Partial<AssessmentData["compliance"]>;
  siteNotes?: string;
}

export interface DecisionSpec {
  type: "APPROVE" | "APPROVE_WITH_CONDITIONS" | "REJECT" | "REQUEST_DOCS";
  level: 1 | 2;
  comment: string;
  conditions?: string;
  dueInDays?: number;
  docs?: DocType[];
}

export interface SeedSupplier {
  name: string;
  category: Category;
  city: string;
  state: "Maharashtra" | "Tamil Nadu" | "Haryana" | "Karnataka";
  years: number;
  turnoverCr: number; // ₹ crore
  spendCr: number; // planned annual spend, ₹ crore
  singleSource?: boolean;
  /** Final status. DRAFT = registered with partial documents, never assessed. */
  status: "DRAFT" | "PENDING_REVIEW" | "DOCS_REQUESTED" | "PENDING_L2" | "APPROVED" | "CONDITIONAL" | "REJECTED";
  assessment?: Over;
  missing?: DocType[]; // documents not submitted
  expiryDays?: Partial<Record<DocType, number>>; // days from today (negative = expired)
  unverified?: DocType[];
  decisions?: DecisionSpec[];
  /** Hand-written note flags (the Gemini layer would produce these from siteNotes). */
  flags?: { text: string; category: string; severity: "LOW" | "MEDIUM" | "HIGH" }[];
  daysAgo: number; // when the assessment was submitted
}

const STRONG: Over["financial"] = { health: "STRONG", creditRating: "AA" };
const GOOD_Q: Over["quality"] = { rating: 5, defectPpm: 20, ppapReady: true };

export const SUPPLIERS: SeedSupplier[] = [
  // ---- Clean LOW, strategic electronics → APPROVED ----
  {
    name: "Sahyadri Electronics Pvt Ltd", category: "ELECTRONICS", city: "Pune", state: "Maharashtra", years: 18, turnoverCr: 420, spendCr: 9, singleSource: true,
    status: "APPROVED", daysAgo: 40,
    assessment: { financial: STRONG, quality: GOOD_Q, siteNotes: "Audited 4 lines; SMT and ICT well controlled. Dual power feeds, in-house tool room." },
    decisions: [{ type: "APPROVE", level: 1, comment: "Clean audit, all certificates valid. Approved as strategic electronics source." }],
  },
  {
    name: "Kaveri Auto Controls Ltd", category: "ELECTRONICS", city: "Bengaluru", state: "Karnataka", years: 22, turnoverCr: 780, spendCr: 7, singleSource: true,
    status: "APPROVED", daysAgo: 55,
    assessment: { financial: STRONG, quality: { ...GOOD_Q, defectPpm: 12 }, logistics: { onTimePct: 99.5 }, siteNotes: "Tier-1 to two global OEMs. TISAX AL3 label held." },
    decisions: [{ type: "APPROVE", level: 1, comment: "Best-in-class metrics. Approved." }],
  },
  {
    name: "Deccan Wiring Harness Co", category: "ELECTRONICS", city: "Pune", state: "Maharashtra", years: 14, turnoverCr: 260, spendCr: 6, singleSource: true,
    status: "APPROVED", daysAgo: 30,
    assessment: { financial: STRONG, quality: GOOD_Q, siteNotes: "Harness assembly with 100% continuity testing." },
    decisions: [{ type: "APPROVE", level: 1, comment: "Meets all criteria." }],
  },
  // ---- ISO 9001 without IATF → CONDITIONAL (development plan) ----
  {
    name: "Hosur Precision Components", category: "SPARE_PARTS", city: "Hosur", state: "Tamil Nadu", years: 11, turnoverCr: 95, spendCr: 1.5,
    status: "CONDITIONAL", daysAgo: 35, missing: ["IATF_16949"],
    assessment: { financial: { health: "STABLE", creditRating: "BBB" }, quality: { rating: 3, defectPpm: 260, complaints12m: 3, ppapReady: true }, logistics: { onTimePct: 88, premiumFreightIncidents: 2 }, capacity: { bcpInPlace: false, singleSite: true }, siteNotes: "ISO 9001 certified; IATF audit scheduled for next quarter. Delivery slipping on two part families." },
    decisions: [{ type: "APPROVE_WITH_CONDITIONS", level: 1, comment: "Good plant, IATF certification pending.", conditions: "Achieve IATF 16949 certification (development plan agreed).", dueInDays: 150 }],
  },
  {
    name: "Gurugram Gasket Works", category: "SPARE_PARTS", city: "Gurugram", state: "Haryana", years: 9, turnoverCr: 60, spendCr: 1.2,
    status: "CONDITIONAL", daysAgo: 28, missing: ["IATF_16949"],
    assessment: { financial: { health: "STABLE", creditRating: "BBB" }, quality: { rating: 3, defectPpm: 300, complaints12m: 3, ppapReady: true }, logistics: { onTimePct: 87, premiumFreightIncidents: 2 }, capacity: { bcpInPlace: false }, siteNotes: "Strong tooling, IATF gap analysis in progress. Late deliveries during Q3." },
    decisions: [{ type: "APPROVE_WITH_CONDITIONS", level: 1, comment: "Approve subject to IATF roadmap.", conditions: "Submit IATF 16949 gap-closure plan; quarterly progress review.", dueInDays: 120 }],
  },
  // ---- HIGH by score (78% OTD, 900 PPM, 4 premium-freight incidents) ----
  {
    name: "Chennai Forge & Castings", category: "RAW_MATERIAL", city: "Chennai", state: "Tamil Nadu", years: 16, turnoverCr: 140, spendCr: 3,
    status: "PENDING_REVIEW", daysAgo: 3,
    assessment: {
      quality: { rating: 2, defectPpm: 900, complaints12m: 6, majorComplaints12m: 2, ppapReady: false, fieldReturns: true },
      capacity: { monthlyCapacity: 8000, requiredVolume: 7900, bcpInPlace: false, singleSite: true },
      logistics: { onTimePct: 78, leadTimeDays: 35, requiredLeadTimeDays: 21, premiumFreightIncidents: 4 },
      financial: { health: "WEAK", creditRating: "BB", pendingLitigation: true },
      siteNotes: "Furnace 2 down for repairs. Management reluctant to share defect data.",
    },
    flags: [
      { text: "Furnace 2 down for repairs: capacity risk", category: "Delivery", severity: "MEDIUM" },
      { text: "Management reluctant to share defect data: transparency concern", category: "Quality", severity: "HIGH" },
    ],
  },
  {
    name: "Bengaluru Polymer Moulders", category: "RAW_MATERIAL", city: "Bengaluru", state: "Karnataka", years: 7, turnoverCr: 38, spendCr: 0.8,
    status: "REJECTED", daysAgo: 45,
    assessment: {
      quality: { rating: 2, defectPpm: 1200, complaints12m: 7, majorComplaints12m: 1, ppapReady: false },
      capacity: { monthlyCapacity: 5000, requiredVolume: 5200, bcpInPlace: false, singleSite: true },
      logistics: { onTimePct: 76, leadTimeDays: 40, requiredLeadTimeDays: 25, premiumFreightIncidents: 5 },
      financial: { health: "WEAK", creditRating: "B", pendingLitigation: true },
      compliance: { environmentalCompliant: false },
      siteNotes: "Poor housekeeping, effluent treatment plant not operating.",
    },
    decisions: [{ type: "REJECT", level: 1, comment: "Persistent delivery and quality failures plus environmental non-compliance. Rejected." }],
  },
  // ---- HIGH by knock-out only (great metrics, expired IATF) ----
  {
    name: "Pune Brake Linings Pvt Ltd", category: "SPARE_PARTS", city: "Pune", state: "Maharashtra", years: 20, turnoverCr: 210, spendCr: 1.5,
    status: "PENDING_REVIEW", daysAgo: 2, expiryDays: { IATF_16949: -20 },
    assessment: { financial: STRONG, quality: GOOD_Q, siteNotes: "Excellent plant. IATF renewal audit delayed by certification body." },
    flags: [{ text: "IATF renewal delayed by certification body: confirm re-audit date", category: "Compliance", severity: "MEDIUM" }],
  },
  {
    name: "Manesar Fasteners Ltd", category: "SPARE_PARTS", city: "Gurugram", state: "Haryana", years: 25, turnoverCr: 330, spendCr: 1.5,
    status: "DOCS_REQUESTED", daysAgo: 12, expiryDays: { IATF_16949: -45 },
    assessment: { financial: STRONG, quality: GOOD_Q, siteNotes: "Strong operations; certificate lapse is administrative." },
    decisions: [{ type: "REQUEST_DOCS", level: 1, comment: "Strong metrics, but IATF 16949 has lapsed. Please upload the renewed certificate.", docs: ["IATF_16949"] }],
  },
  {
    name: "Ambattur Stampings", category: "RAW_MATERIAL", city: "Chennai", state: "Tamil Nadu", years: 12, turnoverCr: 72, spendCr: 1.8,
    status: "DOCS_REQUESTED", daysAgo: 9, missing: ["FACTORY_LICENCE", "ANTI_BRIBERY"],
    assessment: { financial: { health: "STABLE", creditRating: "A" }, quality: { rating: 4, defectPpm: 90, ppapReady: true }, siteNotes: "Site visit good; paperwork incomplete." },
    decisions: [{ type: "REQUEST_DOCS", level: 1, comment: "Operations look sound. We need the factory licence and anti-bribery declaration before approval.", docs: ["FACTORY_LICENCE", "ANTI_BRIBERY"] }],
  },
  // ---- PENDING_L2: strategic + MEDIUM/HIGH ----
  {
    name: "Chakan Castings Pvt Ltd", category: "SPARE_PARTS", city: "Pune", state: "Maharashtra", years: 13, turnoverCr: 180, spendCr: 6, singleSource: true,
    status: "PENDING_L2", daysAgo: 8,
    assessment: { financial: { health: "STABLE", creditRating: "BBB" }, quality: { rating: 3, defectPpm: 320, complaints12m: 3, ppapReady: true }, logistics: { onTimePct: 88, premiumFreightIncidents: 2 }, capacity: { bcpInPlace: false, singleSite: true }, siteNotes: "Sole source for housing castings. No BCP, single foundry." },
    flags: [{ text: "Sole source with no BCP and single foundry: concentration risk", category: "Supply continuity", severity: "HIGH" }],
    decisions: [{ type: "APPROVE", level: 1, comment: "Strategic part, acceptable performance. Escalating to L2 because of single-source exposure." }],
  },
  {
    name: "Sriperumbudur Sensors Pvt Ltd", category: "ELECTRONICS", city: "Chennai", state: "Tamil Nadu", years: 10, turnoverCr: 150, spendCr: 7, singleSource: true,
    status: "PENDING_L2", daysAgo: 6,
    assessment: { financial: { health: "STABLE", creditRating: "BBB" }, quality: { rating: 3, defectPpm: 280, complaints12m: 3, ppapReady: true }, logistics: { onTimePct: 87, premiumFreightIncidents: 2 }, capacity: { monthlyCapacity: 10000, requiredVolume: 9800, bcpInPlace: false, singleSite: true }, siteNotes: "Sensor calibration lab is excellent; capacity nearly fully utilised." },
    decisions: [{ type: "APPROVE_WITH_CONDITIONS", level: 1, comment: "Technically strong; asking L2 to confirm conditions.", conditions: "Provide BCP within 60 days.", dueInDays: 60 }],
  },
  // ---- Certificates expiring within 30 days ----
  {
    name: "Oragadam Pressings", category: "RAW_MATERIAL", city: "Chennai", state: "Tamil Nadu", years: 15, turnoverCr: 110, spendCr: 1.5,
    status: "APPROVED", daysAgo: 60, expiryDays: { ISO_9001: 12 },
    assessment: { financial: STRONG, quality: GOOD_Q, siteNotes: "ISO 9001 recertification audit booked." },
    decisions: [{ type: "APPROVE", level: 1, comment: "Approved; chase ISO 9001 renewal." }],
  },
  {
    name: "Whitefield Circuits Pvt Ltd", category: "ELECTRONICS", city: "Bengaluru", state: "Karnataka", years: 8, turnoverCr: 85, spendCr: 2.5,
    status: "APPROVED", daysAgo: 50, expiryDays: { IATF_16949: 25 },
    assessment: { financial: { health: "STABLE", creditRating: "A" }, quality: { rating: 5, defectPpm: 30, ppapReady: true } },
    decisions: [{ type: "APPROVE", level: 1, comment: "Approved. IATF renewal due shortly." }],
  },
  {
    name: "Hosur Packaging Solutions", category: "PACKAGING", city: "Hosur", state: "Tamil Nadu", years: 6, turnoverCr: 28, spendCr: 0.6,
    status: "APPROVED", daysAgo: 70, expiryDays: { ISO_14001: 28 },
    assessment: { financial: { health: "STABLE", creditRating: "BBB" }, quality: { rating: 4, defectPpm: 60, ppapReady: true } },
    decisions: [{ type: "APPROVE", level: 1, comment: "Routine packaging supplier, approved." }],
  },
  {
    name: "Ranipet Rubber Gaskets", category: "SPARE_PARTS", city: "Hosur", state: "Tamil Nadu", years: 17, turnoverCr: 90, spendCr: 1.2,
    status: "APPROVED", daysAgo: 65, expiryDays: { FACTORY_LICENCE: 18 },
    assessment: { financial: { health: "STABLE", creditRating: "A" }, quality: { rating: 4, defectPpm: 70, ppapReady: true } },
    decisions: [{ type: "APPROVE", level: 1, comment: "Approved." }],
  },
  // ---- Routine LOW suppliers → APPROVED ----
  {
    name: "Gurugram Cargo Movers", category: "LOGISTICS", city: "Gurugram", state: "Haryana", years: 12, turnoverCr: 55, spendCr: 0.9,
    status: "APPROVED", daysAgo: 80,
    assessment: { financial: { health: "STABLE", creditRating: "A" }, quality: GOOD_Q, logistics: { onTimePct: 98.5 } },
    decisions: [{ type: "APPROVE", level: 1, comment: "Reliable inbound logistics partner." }],
  },
  {
    name: "Pune Facility Services LLP", category: "SERVICES", city: "Pune", state: "Maharashtra", years: 10, turnoverCr: 22, spendCr: 0.4,
    status: "APPROVED", daysAgo: 90,
    assessment: { financial: { health: "STABLE", creditRating: "A" }, quality: GOOD_Q },
    decisions: [{ type: "APPROVE", level: 1, comment: "Approved." }],
  },
  {
    name: "Bengaluru Digital Services Pvt Ltd", category: "SERVICES", city: "Bengaluru", state: "Karnataka", years: 9, turnoverCr: 48, spendCr: 0.5,
    status: "APPROVED", daysAgo: 75,
    assessment: { financial: STRONG, quality: GOOD_Q, siteNotes: "ISO 27001 certified; SOC in place." },
    decisions: [{ type: "APPROVE", level: 1, comment: "Approved for IT services." }],
  },
  {
    name: "Bommasandra Rubber Products", category: "RAW_MATERIAL", city: "Bengaluru", state: "Karnataka", years: 19, turnoverCr: 130, spendCr: 1.5,
    status: "APPROVED", daysAgo: 85,
    assessment: { financial: STRONG, quality: GOOD_Q, compliance: { co2Target: true } },
    decisions: [{ type: "APPROVE", level: 1, comment: "Approved." }],
  },
  // ---- MEDIUM / borderline ----
  {
    name: "Chennai Corrugated Packs", category: "PACKAGING", city: "Chennai", state: "Tamil Nadu", years: 8, turnoverCr: 35, spendCr: 0.7,
    status: "CONDITIONAL", daysAgo: 22,
    assessment: { financial: { health: "STABLE", creditRating: "BBB" }, quality: { rating: 3, defectPpm: 340, complaints12m: 4, ppapReady: true }, logistics: { onTimePct: 84, premiumFreightIncidents: 3 }, capacity: { bcpInPlace: false }, siteNotes: "Delivery slippage in monsoon months." },
    decisions: [{ type: "APPROVE_WITH_CONDITIONS", level: 1, comment: "Acceptable with delivery improvement plan.", conditions: "Raise on-time delivery to 95% within two quarters.", dueInDays: 120 }],
  },
  {
    name: "Talegaon Machined Parts", category: "SPARE_PARTS", city: "Pune", state: "Maharashtra", years: 6, turnoverCr: 44, spendCr: 1.0,
    status: "PENDING_REVIEW", daysAgo: 4,
    assessment: { financial: { health: "STABLE", creditRating: "BBB" }, quality: { rating: 3, defectPpm: 520, complaints12m: 4, ppapReady: true }, logistics: { onTimePct: 88, premiumFreightIncidents: 2 }, capacity: { bcpInPlace: false, singleSite: true }, siteNotes: "Young company, rapid expansion; second shift being added." },
    flags: [{ text: "Rapid expansion with a new second shift: watch quality drift", category: "Quality", severity: "LOW" }],
  },
  // ---- Other knock-outs ----
  {
    name: "Hosur Cable & Wire Industries", category: "RAW_MATERIAL", city: "Hosur", state: "Tamil Nadu", years: 21, turnoverCr: 60, spendCr: 1.0,
    status: "REJECTED", daysAgo: 38,
    assessment: {
      quality: { rating: 3, defectPpm: 400, ppapReady: true }, financial: { health: "DISTRESSED", creditRating: "C_D", pendingLitigation: true },
      logistics: { onTimePct: 82 }, siteNotes: "Salary delays reported by staff; creditors visiting the site.",
    },
    flags: [{ text: "Salary delays and creditor visits: possible insolvency", category: "Financial", severity: "HIGH" }],
    decisions: [{ type: "REJECT", level: 1, comment: "Financially distressed with litigation. Not approvable." }],
  },
  {
    name: "Gurugram Auto Electricals", category: "ELECTRONICS", city: "Gurugram", state: "Haryana", years: 14, turnoverCr: 120, spendCr: 1.5,
    status: "PENDING_REVIEW", daysAgo: 1,
    assessment: {
      financial: { health: "STABLE", creditRating: "A" }, quality: { rating: 3, defectPpm: 350, complaints12m: 4, majorComplaints12m: 1, stopShips12m: 1, ppapReady: true },
      siteNotes: "Stop-ship last quarter due to relay failures at a customer plant.",
    },
    flags: [{ text: "Stop-ship from relay failures at a customer plant", category: "Quality", severity: "HIGH" }],
  },
  // ---- Drafts (registered, partial documents, not assessed) ----
  {
    name: "Ranjangaon Tooling Pvt Ltd", category: "SPARE_PARTS", city: "Pune", state: "Maharashtra", years: 5, turnoverCr: 18, spendCr: 0.5,
    status: "DRAFT", daysAgo: 1, missing: ["ISO_9001", "IATF_16949", "FACTORY_LICENCE", "ANTI_BRIBERY", "BCP", "ISO_14001"],
  },
  {
    name: "Guindy Lubricants", category: "RAW_MATERIAL", city: "Chennai", state: "Tamil Nadu", years: 4, turnoverCr: 12, spendCr: 0.3,
    status: "DRAFT", daysAgo: 1, missing: ["ISO_9001", "FACTORY_LICENCE", "ANTI_BRIBERY", "SUBSTANCES_DECLARATION"],
  },
];

/** Fills sensible defaults, then applies the supplier's overrides. Shared by the seed and the score preview. */
export function buildAssessment(s: SeedSupplier, city: string, a: AssessmentInput, visitDate: string): AssessmentData {
  const o = s.assessment ?? {};
  return {
    quality: { ...a.quality, rating: 4, defectPpm: 60, ppapReady: true, ...o.quality },
    capacity: { ...a.capacity, monthlyCapacity: 10000, requiredVolume: 6000, bcpInPlace: true, singleSite: false, ...o.capacity },
    logistics: { ...a.logistics, onTimePct: 97, leadTimeDays: 14, requiredLeadTimeDays: 21, premiumFreightIncidents: 0, region: city, ...o.logistics },
    financial: { ...a.financial, ...o.financial },
    compliance: { ...a.compliance, co2Target: true, conflictMineralsDeclared: true, ...o.compliance },
    siteNotes: o.siteNotes ?? "Site visit completed; no issues noted.",
    visitDate,
  };
}
