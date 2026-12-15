import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { CATEGORY_LABEL } from "@/lib/supplier-schema";
import { buildSupplierWhere, type SupplierSearchParams } from "@/lib/supplier-filters";

function cell(v: string | number | null | undefined): string {
  let s = v == null ? "" : String(v);
  // Neutralise spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });
  const user = session.user;
  if (user.role !== "MANAGER" && user.role !== "ADMIN") return new Response("Forbidden", { status: 403 });

  const sp: SupplierSearchParams = Object.fromEntries(new URL(req.url).searchParams);
  const suppliers = await db.supplier.findMany({
    where: buildSupplierWhere(sp, user),
    orderBy: { createdAt: "desc" },
  });

  const header = ["Name", "Category", "City", "State", "GSTIN", "Status", "Risk level", "Risk score", "Criticality", "Next review date", "Created at"];
  const rows = suppliers.map((s) => [
    s.name, CATEGORY_LABEL[s.category], s.city, s.state, s.gstin, s.status, s.riskLevel, s.riskScore, s.criticality,
    day(s.nextReviewDate), s.createdAt.toISOString(),
  ]);
  const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

  await writeAudit({ actorId: user.id, action: "EXPORT_CSV", details: { filters: sp, rows: suppliers.length } });

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="suppliers-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
