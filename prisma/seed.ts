import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { DEFAULT_RISK_CONFIG } from "../lib/risk/defaults";
import { assessFull } from "../lib/risk/engine";
import { fallbackSummary } from "../lib/ai/gemini";
import { DOC_TYPES, EXPIRING_DOCS, type DocType } from "../lib/doc-types";
import { EMPTY_ASSESSMENT } from "../lib/risk/assessment-schema";
import { buildGstin, GST_STATE_CODES } from "../lib/validators/gstin";
import type { AssessmentData } from "../lib/risk/types";
import { SUPPLIERS } from "./seed-suppliers";

const db = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Demo@1234", 10);
  const users = [
    { name: "Aarav Agent", email: "agent@demo.com", role: "FIELD_AGENT" as const },
    { name: "Meera Manager", email: "manager@demo.com", role: "MANAGER" as const },
    { name: "Arjun Admin", email: "admin@demo.com", role: "ADMIN" as const },
  ];
  for (const u of users) {
    await db.user.upsert({ where: { email: u.email }, update: { ...u, passwordHash }, create: { ...u, passwordHash } });
  }
  const c = DEFAULT_RISK_CONFIG;
  await db.riskConfig.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default", weights: c.weights, thresholds: c.thresholds, mandatoryDocs: c.mandatoryDocs, expiryWarnDays: c.expiryWarnDays },
  });
  console.log("Seeded users:", users.map((u) => u.email).join(", "));
  await seedSuppliers();
}

const DAY = 86_400_000;
const SEED_DOMAIN = "seed.suppliershield.in";
const LETTERS = "ABCDEFGHJKLMNPRSTUVW";
const STATE_CODE: Record<string, string> = Object.fromEntries(Object.entries(GST_STATE_CODES).map(([c, n]) => [n, c]));
const STATE_ABBR: Record<string, string> = { Maharashtra: "MH", "Tamil Nadu": "TN", Haryana: "HR", Karnataka: "KA" };

async function seedSuppliers() {
  const agent = await db.user.findUniqueOrThrow({ where: { email: "agent@demo.com" } });
  const manager = await db.user.findUniqueOrThrow({ where: { email: "manager@demo.com" } });
  const admin = await db.user.findUniqueOrThrow({ where: { email: "admin@demo.com" } });
  const cfgRow = await db.riskConfig.findUniqueOrThrow({ where: { id: "default" } });
  const config = {
    weights: cfgRow.weights, thresholds: cfgRow.thresholds, mandatoryDocs: cfgRow.mandatoryDocs, expiryWarnDays: cfgRow.expiryWarnDays,
  } as unknown as typeof DEFAULT_RISK_CONFIG;

  // Idempotent: wipe previous seeded suppliers (and their audit rows, which only SetNull on delete).
  const old = await db.supplier.findMany({ where: { email: { endsWith: `.${SEED_DOMAIN}` } }, select: { id: true } });
  if (old.length) {
    await db.auditLog.deleteMany({ where: { supplierId: { in: old.map((o) => o.id) } } });
    await db.supplier.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  }

  const now = new Date();
  const rows: string[] = [];
  for (const [i, s] of SUPPLIERS.entries()) {
    const at = (offsetHours = 0) => new Date(now.getTime() - s.daysAgo * DAY + offsetHours * 3_600_000);
    const pan = `${LETTERS[i % 20]}${LETTERS[(i * 3 + 1) % 20]}${LETTERS[(i * 7 + 2) % 20]}C${s.name[0].toUpperCase()}${String(1000 + i * 37).padStart(4, "0")}${LETTERS[(i * 5 + 3) % 20]}`;
    const gstin = buildGstin(STATE_CODE[s.state], pan);
    const cin = `U${29100 + i}${STATE_ABBR[s.state]}${2024 - s.years}PTC${String(100000 + i * 17)}`;
    const slug = s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");

    const supplier = await db.supplier.create({
      data: {
        name: s.name, contactPerson: "Procurement Desk", email: `procurement@${slug}.${SEED_DOMAIN}`,
        phone: `+91 98${String(10000000 + i * 123457).slice(0, 8)}`, cin, gstin, pan,
        udyam: `UDYAM-${STATE_ABBR[s.state]}-26-${String(1000000 + i * 91)}`,
        category: s.category, city: s.city, state: s.state, yearsInBusiness: s.years,
        annualTurnover: s.turnoverCr * 1e7, plannedAnnualSpend: s.spendCr * 1e7, singleSource: !!s.singleSource,
        status: "DRAFT", createdById: agent.id, createdAt: at(),
      },
    });
    const audit = (actorId: string, action: string, offsetHours: number, details: Prisma.InputJsonValue) =>
      db.auditLog.create({ data: { actorId, supplierId: supplier.id, action, details, createdAt: at(offsetHours) } });
    await audit(agent.id, "SUPPLIER_CREATED", -2, { name: s.name, gstin, category: s.category });

    const docs = DOC_TYPES.map((type: DocType) => {
      const submitted = !s.missing?.includes(type);
      const exp = s.expiryDays?.[type] ?? (EXPIRING_DOCS.includes(type) ? 300 : null);
      return {
        supplierId: supplier.id, type, submitted,
        number: submitted ? `${type.slice(0, 4)}-${1000 + i}` : null,
        issueDate: submitted ? new Date(now.getTime() - 200 * DAY) : null,
        expiryDate: submitted && exp != null ? new Date(now.getTime() + exp * DAY) : null,
        verified: submitted && !s.unverified?.includes(type) && s.status !== "DRAFT",
      };
    });
    await db.document.createMany({ data: docs });

    if (s.status === "DRAFT") {
      await audit(agent.id, "DOCUMENTS_SAVED", -1, { submitted: docs.filter((d) => d.submitted).length });
      rows.push(`${s.name.padEnd(36)} DRAFT`);
      continue;
    }

    // Assessment scored by the real engine
    const a = EMPTY_ASSESSMENT;
    const o = s.assessment ?? {};
    const data: AssessmentData = {
      quality: { ...a.quality, rating: 4, defectPpm: 60, ppapReady: true, ...o.quality },
      capacity: { ...a.capacity, monthlyCapacity: 10000, requiredVolume: 6000, bcpInPlace: true, singleSite: false, ...o.capacity },
      logistics: { ...a.logistics, onTimePct: 97, leadTimeDays: 14, requiredLeadTimeDays: 21, premiumFreightIncidents: 0, region: s.city, ...o.logistics },
      financial: { ...a.financial, ...o.financial },
      compliance: { ...a.compliance, co2Target: true, conflictMineralsDeclared: true, ...o.compliance },
      siteNotes: o.siteNotes ?? "Site visit completed; no issues noted.",
      visitDate: at(-5).toISOString().slice(0, 10),
    };
    const result = assessFull(
      {
        supplier: { category: s.category, gstin, state: s.state, pan, singleSource: !!s.singleSource, plannedAnnualSpend: s.spendCr * 1e7 },
        documents: docs.map((d) => ({ type: d.type, submitted: d.submitted, expiryDate: d.expiryDate, verified: d.verified })),
        assessment: data,
      },
      config, at(),
    );
    const assessment = await db.assessment.create({
      data: { supplierId: supplier.id, authorId: agent.id, data: data as unknown as Prisma.InputJsonValue, siteNotes: data.siteNotes, visitDate: new Date(data.visitDate!), createdAt: at() },
    });
    const ai = fallbackSummary({
      supplierName: s.name, category: s.category, level: result.level, score: result.score, knockOuts: result.knockOuts, factors: result.factors,
      missingDocs: result.missingDocs as string[], recommendedAction: result.recommendedAction, siteNotes: data.siteNotes,
    });
    const rr = await db.riskResult.create({
      data: {
        supplierId: supplier.id, level: result.level, score: result.score,
        knockOuts: result.knockOuts as unknown as Prisma.InputJsonValue, factors: result.factors as unknown as Prisma.InputJsonValue,
        missingDocs: result.missingDocs, expiringDocs: result.expiringDocs as unknown as Prisma.InputJsonValue,
        categoryScores: result.categoryScores as unknown as Prisma.InputJsonValue, criticality: result.criticality, confidence: result.confidence,
        nextReviewDate: result.nextReviewDate, recommendedAction: result.recommendedAction, assessmentId: assessment.id,
        aiSummary: ai.summary, aiRecommendation: ai.recommendation, aiConditions: ai.conditions,
        aiFlags: [...ai.noteFlags, ...(s.flags ?? [])], aiSource: ai.source, createdAt: at(),
      },
    });
    await db.supplier.update({
      where: { id: supplier.id },
      data: { riskScore: result.score, riskLevel: result.level, criticality: result.criticality, nextReviewDate: result.nextReviewDate, status: "PENDING_REVIEW" },
    });
    await audit(agent.id, "ASSESSMENT_SUBMITTED", 0, {
      assessmentId: assessment.id, riskResultId: rr.id, score: result.score, level: result.level, criticality: result.criticality,
      confidence: result.confidence, recommendedAction: result.recommendedAction, knockOuts: result.knockOuts.map((k) => k.code),
    });

    // Decision chain, ending in the declared final status
    let status: string = "PENDING_REVIEW";
    for (const [k, d] of (s.decisions ?? []).entries()) {
      const from = status;
      const needsL2 = d.level === 1 && result.criticality === "STRATEGIC" && result.level !== "LOW";
      status = d.level === 2 ? (d.type === "APPROVE" ? "APPROVED" : d.type === "REJECT" ? "REJECTED" : "CONDITIONAL")
        : d.type === "REJECT" ? "REJECTED" : d.type === "REQUEST_DOCS" ? "DOCS_REQUESTED"
        : needsL2 ? "PENDING_L2" : d.type === "APPROVE" ? "APPROVED" : "CONDITIONAL";
      const dueDate = d.dueInDays ? new Date(now.getTime() + d.dueInDays * DAY) : null;
      await db.decision.create({
        data: {
          supplierId: supplier.id, deciderId: d.level === 2 ? admin.id : manager.id, type: d.type, comment: d.comment, level: d.level,
          conditions: d.conditions ?? null, dueDate, requestedDocs: d.docs, createdAt: at(24 * (k + 1)),
        },
      });
      await audit(d.level === 2 ? admin.id : manager.id, d.level === 2 ? `DECISION_L2_${d.type}` : `DECISION_${d.type}`, 24 * (k + 1), {
        level: d.level, comment: d.comment, fromStatus: from, toStatus: status, escalatedToL2: status === "PENDING_L2",
        conditions: d.conditions ?? null, dueDate: dueDate?.toISOString() ?? null, requestedDocs: d.docs ?? null,
      });
    }
    if (status !== s.status) console.warn(`  ! ${s.name}: expected ${s.status} but decisions yield ${status}`);
    await db.supplier.update({ where: { id: supplier.id }, data: { status: s.status } });
    rows.push(`${s.name.padEnd(36)} ${result.level.padEnd(6)} score ${String(result.score).padStart(3)}  ${result.criticality.padEnd(9)} ${s.status}${result.knockOuts.length ? "  KO:" + result.knockOuts.map((k) => k.code).join(",") : ""}`);
  }
  console.log(`Seeded ${SUPPLIERS.length} suppliers:\n  ` + rows.join("\n  "));
}

main().finally(() => db.$disconnect());
