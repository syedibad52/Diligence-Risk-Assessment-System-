"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { SupplierStatus } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { DOC_TYPES } from "@/lib/doc-types";

export interface DecisionFormState { errors?: Record<string, string>; message?: string; ok?: boolean }

const TYPES = ["APPROVE", "APPROVE_WITH_CONDITIONS", "REJECT", "REQUEST_DOCS"] as const;
const comment = z.string().trim().min(5, "A comment is required (min 5 characters)").max(2000);

const base = z.object({ type: z.enum(TYPES), comment, conditions: z.string().trim().max(2000).optional(), dueDate: z.string().optional(), requestedDocs: z.array(z.enum(DOC_TYPES)).default([]) })
  .superRefine((v, ctx) => {
    if (v.type === "APPROVE_WITH_CONDITIONS") {
      if (!v.conditions) ctx.addIssue({ code: "custom", path: ["conditions"], message: "Conditions are required" });
      if (!v.dueDate || Number.isNaN(new Date(v.dueDate).getTime())) ctx.addIssue({ code: "custom", path: ["dueDate"], message: "A valid due date is required" });
      else if (new Date(v.dueDate).getTime() < Date.now() - 86_400_000) ctx.addIssue({ code: "custom", path: ["dueDate"], message: "Due date must be in the future" });
    }
    if (v.type === "REQUEST_DOCS" && v.requestedDocs.length === 0)
      ctx.addIssue({ code: "custom", path: ["requestedDocs"], message: "Pick at least one document" });
  });

function parse(fd: FormData) {
  const r = base.safeParse({
    type: fd.get("type"),
    comment: fd.get("comment") ?? "",
    conditions: (fd.get("conditions") as string | null) || undefined,
    dueDate: (fd.get("dueDate") as string | null) || undefined,
    requestedDocs: fd.getAll("requestedDocs"),
  });
  if (r.success) return { data: r.data };
  const errors: Record<string, string> = {};
  for (const i of r.error.issues) errors[String(i.path[0] ?? "form")] ??= i.message;
  return { errors };
}

function revalidate(supplierId: string) {
  for (const p of [`/suppliers/${supplierId}`, "/suppliers", "/dashboard", "/agent/queue", "/admin/approvals"]) revalidatePath(p);
}

/** Level-1 decision by Manager/Admin on a PENDING_REVIEW supplier. */
export async function decide(supplierId: string, _prev: DecisionFormState, fd: FormData): Promise<DecisionFormState> {
  const user = await requireRole(["MANAGER", "ADMIN"]);
  const p = parse(fd);
  if (!p.data) return { errors: p.errors, message: "Please fix the highlighted fields." };
  const d = p.data;

  const s = await db.supplier.findUnique({ where: { id: supplierId } });
  if (!s) return { message: "Supplier not found." };
  if (s.status !== "PENDING_REVIEW") return { message: "This supplier is not awaiting review." };

  const needsL2 = s.criticality === "STRATEGIC" && (s.riskLevel === "MEDIUM" || s.riskLevel === "HIGH");
  let status: SupplierStatus;
  switch (d.type) {
    case "APPROVE": status = needsL2 ? "PENDING_L2" : "APPROVED"; break;
    case "APPROVE_WITH_CONDITIONS": status = needsL2 ? "PENDING_L2" : "CONDITIONAL"; break;
    case "REJECT": status = "REJECTED"; break;
    case "REQUEST_DOCS": status = "DOCS_REQUESTED"; break;
  }
  const withCond = d.type === "APPROVE_WITH_CONDITIONS";
  const docs = d.type === "REQUEST_DOCS" ? d.requestedDocs : undefined;

  await db.$transaction([
    db.decision.create({
      data: {
        supplierId, deciderId: user.id, type: d.type, comment: d.comment, level: 1,
        conditions: withCond ? d.conditions : null,
        dueDate: withCond ? new Date(d.dueDate!) : null,
        requestedDocs: docs,
      },
    }),
    db.supplier.update({ where: { id: supplierId }, data: { status } }),
  ]);
  await writeAudit({
    actorId: user.id, supplierId, action: `DECISION_${d.type}`,
    details: { level: 1, comment: d.comment, fromStatus: s.status, toStatus: status, escalatedToL2: needsL2 && status === "PENDING_L2", conditions: withCond ? d.conditions ?? null : null, dueDate: withCond ? d.dueDate ?? null : null, requestedDocs: docs ?? null },
  });
  revalidate(supplierId);
  return { ok: true, message: status === "PENDING_L2" ? "Recorded. Escalated for L2 approval (Admin)." : "Decision recorded." };
}

/** Level-2 final decision by Admin on a PENDING_L2 supplier. Used by the S8 approvals page. */
export async function finalizeL2(supplierId: string, _prev: DecisionFormState, fd: FormData): Promise<DecisionFormState> {
  const user = await requireRole(["ADMIN"]);
  const p = parse(fd);
  if (!p.data) return { errors: p.errors, message: "Please fix the highlighted fields." };
  const d = p.data;
  if (d.type === "REQUEST_DOCS") return { errors: { type: "L2 can approve, approve with conditions, or reject." } };

  const s = await db.supplier.findUnique({ where: { id: supplierId } });
  if (!s) return { message: "Supplier not found." };
  if (s.status !== "PENDING_L2") return { message: "This supplier is not awaiting L2 approval." };

  const status: SupplierStatus = d.type === "APPROVE" ? "APPROVED" : d.type === "APPROVE_WITH_CONDITIONS" ? "CONDITIONAL" : "REJECTED";
  const withCond = d.type === "APPROVE_WITH_CONDITIONS";
  await db.$transaction([
    db.decision.create({
      data: {
        supplierId, deciderId: user.id, type: d.type, comment: d.comment, level: 2,
        conditions: withCond ? d.conditions : null,
        dueDate: withCond ? new Date(d.dueDate!) : null,
      },
    }),
    db.supplier.update({ where: { id: supplierId }, data: { status } }),
  ]);
  await writeAudit({
    actorId: user.id, supplierId, action: `DECISION_L2_${d.type}`,
    details: { level: 2, comment: d.comment, fromStatus: s.status, toStatus: status, conditions: withCond ? d.conditions ?? null : null, dueDate: withCond ? d.dueDate ?? null : null },
  });
  revalidate(supplierId);
  return { ok: true, message: "L2 decision recorded." };
}
