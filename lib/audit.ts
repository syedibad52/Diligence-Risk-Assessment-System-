import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export interface AuditInput {
  actorId: string;
  supplierId?: string | null;
  action: string;
  details?: Prisma.InputJsonValue;
}

/** Every mutation calls this. */
export async function writeAudit({ actorId, supplierId, action, details }: AuditInput) {
  return db.auditLog.create({ data: { actorId, supplierId: supplierId ?? null, action, details } });
}
