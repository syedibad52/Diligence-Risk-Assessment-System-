"use server";

import { generateExplanation, saveAiToRiskResult } from "@/lib/ai/gemini";
import type { Prisma } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { assessFull } from "@/lib/risk/engine";
import { loadRiskConfig } from "@/lib/risk/load-config";
import { assessmentSchema } from "@/lib/risk/assessment-schema";

export type SubmitAssessmentResult =
  | { ok: true; riskResultId: string; assessmentId: string; siteNotes: string }
  | { ok: false; message: string; errors?: Record<string, string> };

/** Runs engine v2, stores Assessment + RiskResult, updates the supplier and moves it to PENDING_REVIEW. */
export async function submitAssessment(supplierId: string, input: unknown): Promise<SubmitAssessmentResult> {
  const user = await requireRole(["FIELD_AGENT", "ADMIN"]);

  const parsed = assessmentSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[i.path.join(".")] ??= i.message;
    return { ok: false, message: "Please fix the highlighted fields.", errors };
  }
  const data = parsed.data;

  const supplier = await db.supplier.findUnique({ where: { id: supplierId }, include: { documents: true } });
  if (!supplier || (user.role === "FIELD_AGENT" && supplier.createdById !== user.id))
    return { ok: false, message: "Supplier not found." };
  if (supplier.status !== "DRAFT" && supplier.status !== "DOCS_REQUESTED")
    return { ok: false, message: "This supplier is not open for assessment (only drafts and document requests can be submitted)." };

  const config = await loadRiskConfig();
  const now = new Date();
  const result = assessFull(
    {
      supplier: {
        category: supplier.category, gstin: supplier.gstin, state: supplier.state, pan: supplier.pan,
        singleSource: supplier.singleSource, plannedAnnualSpend: supplier.plannedAnnualSpend,
      },
      documents: supplier.documents.map((d) => ({ type: d.type, submitted: d.submitted, expiryDate: d.expiryDate, verified: d.verified })),
      assessment: data,
    },
    config,
    now,
  );

  const [assessment, riskResult] = await db.$transaction(async (tx) => {
    const a = await tx.assessment.create({
      data: {
        supplierId,
        authorId: user.id,
        data: data as unknown as Prisma.InputJsonValue,
        siteNotes: data.siteNotes || null,
        visitDate: data.visitDate ? new Date(data.visitDate) : null,
      },
    });
    const r = await tx.riskResult.create({
      data: {
        supplierId,
        level: result.level,
        score: result.score,
        knockOuts: result.knockOuts as unknown as Prisma.InputJsonValue,
        factors: result.factors as unknown as Prisma.InputJsonValue,
        missingDocs: result.missingDocs,
        expiringDocs: result.expiringDocs as unknown as Prisma.InputJsonValue,
        categoryScores: result.categoryScores as unknown as Prisma.InputJsonValue,
        criticality: result.criticality,
        confidence: result.confidence,
        nextReviewDate: result.nextReviewDate,
        recommendedAction: result.recommendedAction,
        assessmentId: a.id,
      },
    });
    await tx.supplier.update({
      where: { id: supplierId },
      data: {
        riskScore: result.score,
        riskLevel: result.level,
        criticality: result.criticality,
        nextReviewDate: result.nextReviewDate,
        status: "PENDING_REVIEW",
      },
    });
    return [a, r] as const;
  });

  // AI layer: explanation + note flags only; never changes score/level. Never throws (falls back to template).
  try {
    const out = await generateExplanation({
      supplierName: supplier.name,
      category: supplier.category,
      level: result.level,
      score: result.score,
      knockOuts: result.knockOuts,
      factors: result.factors,
      missingDocs: result.missingDocs as string[],
      recommendedAction: result.recommendedAction,
      siteNotes: data.siteNotes,
    });
    await saveAiToRiskResult(riskResult.id, out);
  } catch (e) {
    console.error("AI explanation failed", e);
  }

  await writeAudit({
    actorId: user.id,
    supplierId,
    action: supplier.status === "DOCS_REQUESTED" ? "ASSESSMENT_RESUBMITTED" : "ASSESSMENT_SUBMITTED",
    details: {
      assessmentId: assessment.id,
      riskResultId: riskResult.id,
      score: result.score,
      level: result.level,
      criticality: result.criticality,
      confidence: result.confidence,
      recommendedAction: result.recommendedAction,
      knockOuts: result.knockOuts.map((k) => k.code),
    },
  });

  return { ok: true, riskResultId: riskResult.id, assessmentId: assessment.id, siteNotes: data.siteNotes };
}
