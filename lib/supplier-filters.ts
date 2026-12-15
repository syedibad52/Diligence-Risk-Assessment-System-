import type { Prisma } from "@prisma/client";
import { CATEGORY_LABEL } from "@/lib/supplier-schema";
import type { Role } from "@/lib/roles";

export type SupplierSearchParams = Record<string, string | undefined>;

export const STATUS_VALUES = ["DRAFT", "PENDING_REVIEW", "DOCS_REQUESTED", "PENDING_L2", "APPROVED", "CONDITIONAL", "REJECTED"] as const;

/** Builds the Prisma where clause for the supplier list from URL search params. Shared by the list page and the CSV export. */
export function buildSupplierWhere(
  sp: SupplierSearchParams,
  user: { id: string; role: Role },
): Prisma.SupplierWhereInput {
  return {
    ...(user.role === "FIELD_AGENT" ? { createdById: user.id } : {}),
    ...(sp.q ? { OR: [
      { name: { contains: sp.q, mode: "insensitive" as const } },
      { gstin: { contains: sp.q, mode: "insensitive" as const } },
      { cin: { contains: sp.q, mode: "insensitive" as const } },
    ] } : {}),
    ...(sp.category && sp.category in CATEGORY_LABEL ? { category: sp.category as keyof typeof CATEGORY_LABEL } : {}),
    ...(sp.risk === "NONE" ? { riskLevel: null } : ["LOW", "MEDIUM", "HIGH"].includes(sp.risk ?? "") ? { riskLevel: sp.risk as "LOW" | "MEDIUM" | "HIGH" } : {}),
    ...(sp.status && (STATUS_VALUES as readonly string[]).includes(sp.status) ? { status: sp.status as "DRAFT" } : {}),
    ...(sp.criticality && ["STRATEGIC", "IMPORTANT", "ROUTINE"].includes(sp.criticality) ? { criticality: sp.criticality as "STRATEGIC" } : {}),
  };
}
