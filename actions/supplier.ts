"use server";

import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { supplierSchema } from "@/lib/supplier-schema";

export interface FormState {
  errors?: Record<string, string>;
  message?: string;
  values?: Record<string, string>;
}

export async function createSupplier(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireRole(["FIELD_AGENT", "ADMIN"]);

  const values = Object.fromEntries(
    [...formData.entries()].filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;

  const parsed = supplierSchema.safeParse(values);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      errors[key] ??= issue.message;
    }
    return { errors, message: "Please fix the highlighted fields.", values };
  }
  const d = parsed.data;

  const dupes = await db.supplier.findMany({
    where: { OR: [{ gstin: d.gstin }, { pan: d.pan }, { cin: d.cin }] },
    select: { gstin: true, pan: true, cin: true, name: true },
  });
  if (dupes.length) {
    const errors: Record<string, string> = {};
    for (const x of dupes) {
      if (x.gstin === d.gstin) errors.gstin = `GSTIN already registered to "${x.name}"`;
      if (x.pan === d.pan) errors.pan = `PAN already registered to "${x.name}"`;
      if (x.cin === d.cin) errors.cin = `CIN already registered to "${x.name}"`;
    }
    return { errors, message: "This supplier appears to be registered already.", values };
  }

  let id: string;
  try {
    const supplier = await db.supplier.create({
      data: { ...d, status: "DRAFT", createdById: user.id },
    });
    id = supplier.id;
    await writeAudit({
      actorId: user.id,
      supplierId: id,
      action: "SUPPLIER_CREATED",
      details: { name: d.name, gstin: d.gstin, category: d.category },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return { message: "A supplier with this GSTIN, PAN or CIN already exists.", values };
    throw e;
  }
  redirect(`/suppliers/${id}/documents`);
}
