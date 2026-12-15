import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { CATEGORY_LABEL } from "@/lib/supplier-schema";
import { DOC_LABEL, type DocType } from "@/lib/doc-types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RiskHeatmap } from "@/components/risk-heatmap";
import { CategoryBar, RiskDonut } from "@/components/dashboard-charts";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requireRole(["MANAGER", "ADMIN"]);
  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * 86_400_000);

  const [total, approved, pending, high, docsRequested, reviewsDue, byRisk, byCat, byRiskCrit, expiring, activity] = await Promise.all([
    db.supplier.count(),
    db.supplier.count({ where: { status: { in: ["APPROVED", "CONDITIONAL"] } } }),
    db.supplier.count({ where: { status: { in: ["PENDING_REVIEW", "PENDING_L2"] } } }),
    db.supplier.count({ where: { riskLevel: "HIGH" } }),
    db.supplier.count({ where: { status: "DOCS_REQUESTED" } }),
    db.supplier.count({ where: { nextReviewDate: { lte: now } } }),
    db.supplier.groupBy({ by: ["riskLevel"], _count: true }),
    db.supplier.groupBy({ by: ["category"], _count: true }),
    db.supplier.groupBy({ by: ["riskLevel", "criticality"], where: { riskLevel: { not: null }, criticality: { not: null } }, _count: true }),
    db.document.findMany({
      where: { submitted: true, expiryDate: { gte: now, lte: in30 } },
      include: { supplier: { select: { id: true, name: true } } },
      orderBy: { expiryDate: "asc" },
      take: 10,
    }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 10, include: { actor: { select: { name: true } }, supplier: { select: { id: true, name: true } } } }),
  ]);

  const riskData = ["LOW", "MEDIUM", "HIGH", null].map((l) => ({
    name: l ? l[0] + l.slice(1).toLowerCase() : "Not assessed",
    value: byRisk.find((r) => r.riskLevel === l)?._count ?? 0,
  })).filter((d) => d.value > 0);
  const catData = byCat.map((c) => ({ name: CATEGORY_LABEL[c.category], value: c._count }));

  const heatData = byRiskCrit.map((r) => ({ riskLevel: r.riskLevel, criticality: r.criticality, count: r._count }));

  const kpis: [string, number, string?][] = [
    ["Total suppliers", total, "/suppliers"],
    ["Approved suppliers", approved, "/suppliers?status=APPROVED"],
    ["Pending suppliers", pending, "/suppliers?status=PENDING_REVIEW"],
    ["High-risk suppliers", high, "/suppliers?risk=HIGH"],
    ["Docs requested", docsRequested, "/suppliers?status=DOCS_REQUESTED"],
    ["Reviews due", reviewsDue],
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {kpis.map(([label, n, href]) => {
          const card = (
            <Card className="h-full"><CardContent className="pt-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-3xl font-semibold">{n}</p>
            </CardContent></Card>
          );
          return href ? <Link key={label} href={href}>{card}</Link> : <div key={label}>{card}</div>;
        })}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card><CardHeader><CardTitle>Risk distribution</CardTitle></CardHeader><CardContent>{riskData.length ? <RiskDonut data={riskData} /> : <p className="text-sm text-muted-foreground">No suppliers yet.</p>}</CardContent></Card>
        <Card><CardHeader><CardTitle>Suppliers by category</CardTitle></CardHeader><CardContent>{catData.length ? <CategoryBar data={catData} /> : <p className="text-sm text-muted-foreground">No suppliers yet.</p>}</CardContent></Card>
        <RiskHeatmap data={heatData} />
        <Card><CardHeader><CardTitle>Certificates expiring in 30 days</CardTitle></CardHeader><CardContent>
          {expiring.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : (
            <ul className="divide-y text-sm">{expiring.map((d) => (
              <li key={d.id} className="flex justify-between py-2">
                <Link href={`/suppliers/${d.supplier.id}`} className="hover:underline">{d.supplier.name} — {DOC_LABEL[d.type as DocType]}</Link>
                <span className="text-amber-700">{d.expiryDate!.toLocaleDateString("en-IN")}</span>
              </li>))}
            </ul>)}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Recent activity</CardTitle></CardHeader><CardContent>
          {activity.length === 0 ? <p className="text-sm text-muted-foreground">No activity.</p> : (
            <ul className="divide-y text-sm">{activity.map((a) => (
              <li key={a.id} className="py-2">
                <span className="font-medium">{a.actor.name}</span> · {a.action.replaceAll("_", " ").toLowerCase()}
                {a.supplier && <> · <Link href={`/suppliers/${a.supplier.id}`} className="hover:underline">{a.supplier.name}</Link></>}
                <div className="text-xs text-muted-foreground">{a.createdAt.toLocaleString("en-IN")}</div>
              </li>))}
            </ul>)}
        </CardContent></Card>
      </div>
    </div>
  );
}
