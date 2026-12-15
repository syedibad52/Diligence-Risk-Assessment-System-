"use server";

import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { DOC_TYPES, EXPIRING_DOCS } from "@/lib/doc-types";
import { assess } from "@/lib/risk/engine";
import { loadRiskConfig } from "@/lib/risk/load-config";

export interface DocFormState { errors?: Record<string, string>; message?: string }

const parseDate = (v: FormDataEntryValue | null) => {
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

export async function saveDocuments(supplierId: string, _prev: DocFormState, fd: FormData): Promise<DocFormState> {
  const user = await requireRole(["FIELD_AGENT", "ADMIN"]);
  const supplier = await db.supplier.findUnique({ where: { id: supplierId } });
  if (!supplier || (user.role === "FIELD_AGENT" && supplier.createdById !== user.id))
    return { message: "Supplier not found." };

  const errors: Record<string, string> = {};
  const rows = DOC_TYPES.map((type) => {
    const submitted = fd.get(`${type}_submitted`) === "on";
    const issueDate = parseDate(fd.get(`${type}_issue`));
    const expiryDate = parseDate(fd.get(`${type}_expiry`));
    const number = String(fd.get(`${type}_number`) ?? "").trim() || null;
    if (issueDate === undefined) errors[`${type}_issue`] = "Invalid date";
    if (expiryDate === undefined) errors[`${type}_expiry`] = "Invalid date";
    if (issueDate && expiryDate && expiryDate < issueDate) errors[`${type}_expiry`] = "Expiry is before issue date";
    if (submitted && EXPIRING_DOCS.includes(type) && type !== "UDYAM" && expiryDate === null)
      errors[`${type}_expiry`] = "Expiry date required for certificates";
    return {
      type, submitted, number,
      issueDate: issueDate ?? null, expiryDate: expiryDate ?? null,
      verified: submitted && fd.get(`${type}_verified`) === "on",
    };
  });
  if (Object.keys(errors).length) return { errors, message: "Please fix the highlighted fields." };

  const config = await loadRiskConfig();
  const result = assess(
    {
      supplier: { category: supplier.category, gstin: supplier.gstin, state: supplier.state, pan: supplier.pan },
      documents: rows,
    },
    config,
  );

  await db.$transaction([
    db.document.deleteMany({ where: { supplierId } }),
    db.document.createMany({ data: rows.map((r) => ({ ...r, supplierId })) }),
    db.riskResult.create({
      data: {
        supplierId,
        level: result.level,
        knockOuts: result.knockOuts as unknown as Prisma.InputJsonValue,
        factors: result.factors as unknown as Prisma.InputJsonValue,
        missingDocs: result.missingDocs,
        expiringDocs: result.expiringDocs as unknown as Prisma.InputJsonValue,
      },
    }),
    db.supplier.update({ where: { id: supplierId }, data: { riskLevel: result.level } }),
  ]);
  await writeAudit({
    actorId: user.id,
    supplierId,
    action: "DOCUMENTS_SAVED",
    details: { level: result.level, knockOuts: result.knockOuts.map((k) => k.code), submitted: rows.filter((r) => r.submitted).length },
  });
  redirect(`/suppliers/${supplierId}`);
}
