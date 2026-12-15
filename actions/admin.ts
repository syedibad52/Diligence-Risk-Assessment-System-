"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { DOC_TYPES } from "@/lib/doc-types";
import { CATEGORIES } from "@/lib/supplier-schema";

export interface AdminFormState { ok?: boolean; message?: string }

const WEIGHT_KEYS = ["quality", "delivery", "financial", "regulatory", "environmental"] as const;

export async function saveRiskPolicy(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const user = await requireRole(["ADMIN"]);
  const num = (k: string) => Number(fd.get(k));
  const schema = z.object({
    weights: z.object(Object.fromEntries(WEIGHT_KEYS.map((k) => [k, z.number().int().min(0).max(100)])) as Record<(typeof WEIGHT_KEYS)[number], z.ZodNumber>),
    thresholds: z.object({ low: z.number().int().min(1).max(99), medium: z.number().int().min(2).max(100) }),
    expiryWarnDays: z.number().int().min(1).max(365),
  });
  const parsed = schema.safeParse({
    weights: Object.fromEntries(WEIGHT_KEYS.map((k) => [k, num(`w_${k}`)])),
    thresholds: { low: num("t_low"), medium: num("t_medium") },
    expiryWarnDays: num("expiryWarnDays"),
  });
  if (!parsed.success) return { message: "Invalid numbers: " + parsed.error.issues[0].message };
  const { weights, thresholds, expiryWarnDays } = parsed.data;
  const total = WEIGHT_KEYS.reduce((a, k) => a + weights[k], 0);
  if (total !== 100) return { message: `Weights must total 100 (currently ${total}).` };
  if (thresholds.low >= thresholds.medium) return { message: "Low threshold must be below the medium threshold." };

  const mandatoryDocs = Object.fromEntries(
    CATEGORIES.map((c) => [c, fd.getAll(`doc_${c}`).filter((d): d is string => typeof d === "string" && (DOC_TYPES as readonly string[]).includes(d))]),
  );
  const before = await db.riskConfig.findUnique({ where: { id: "default" } });
  const data = { weights, thresholds, mandatoryDocs, expiryWarnDays } as unknown as Prisma.InputJsonObject;
  await db.riskConfig.upsert({
    where: { id: "default" },
    update: { weights: data.weights!, thresholds: data.thresholds!, mandatoryDocs: data.mandatoryDocs!, expiryWarnDays },
    create: { id: "default", weights: data.weights!, thresholds: data.thresholds!, mandatoryDocs: data.mandatoryDocs!, expiryWarnDays },
  });
  await writeAudit({ actorId: user.id, action: "RISK_POLICY_UPDATED", details: { before: before ? { weights: before.weights, thresholds: before.thresholds, expiryWarnDays: before.expiryWarnDays } : null, after: { weights, thresholds, expiryWarnDays } } as Prisma.InputJsonValue });
  revalidatePath("/admin/risk-policy");
  return { ok: true, message: "Risk policy saved. It applies to the next assessment." };
}

export async function changeUserRole(userId: string, fd: FormData): Promise<void> {
  const admin = await requireRole(["ADMIN"]);
  const role = z.enum(["ADMIN", "MANAGER", "FIELD_AGENT"]).parse(fd.get("role"));
  if (userId === admin.id) return; // never change your own role
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target || target.role === role) return;
  await db.user.update({ where: { id: userId }, data: { role } });
  await writeAudit({ actorId: admin.id, action: "USER_ROLE_CHANGED", details: { userId, email: target.email, from: target.role, to: role } });
  revalidatePath("/admin/users");
}
