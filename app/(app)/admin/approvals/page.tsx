import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { CATEGORY_LABEL } from "@/lib/supplier-schema";
import { RiskBadge } from "@/components/supplier/badges";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { L2Form } from "./l2-form";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requireRole(["ADMIN"]);
  const list = await db.supplier.findMany({
    where: { status: "PENDING_L2" },
    orderBy: { updatedAt: "asc" },
    include: { decisions: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">L2 approvals</h1>
      {list.length === 0 && <p className="text-sm text-muted-foreground">Nothing awaiting L2 approval.</p>}
      {list.map((s) => {
        const d = s.decisions[0];
        return (
          <Card key={s.id}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                <Link href={`/suppliers/${s.id}`} className="hover:underline">{s.name}</Link>
                <RiskBadge level={s.riskLevel} />
                <span className="text-sm font-normal text-muted-foreground">{CATEGORY_LABEL[s.category]} · {s.criticality?.toLowerCase()} · score {s.riskScore ?? "—"}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {d && <p className="text-sm">Manager said <strong>{d.type.replaceAll("_", " ").toLowerCase()}</strong>: {d.comment}{d.conditions && <> · Conditions: {d.conditions}</>}</p>}
              <L2Form supplierId={s.id} />
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
