import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { CATEGORY_LABEL } from "@/lib/supplier-schema";
import { RiskBadge, StatusBadge } from "@/components/supplier/badges";
import Link from "next/link";
import { DOC_LABEL, DOC_TYPES } from "@/lib/doc-types";
import { Badge } from "@/components/ui/badge";
import { WhyRating } from "@/components/supplier/why-rating";
import { AiCard } from "@/components/supplier/ai-card";
import { DecisionPanel } from "@/components/supplier/decision-panel";
import { AuditTimeline } from "@/components/supplier/audit-timeline";
import { ScoreHistory } from "@/components/supplier/score-history";
import { loadRiskConfig } from "@/lib/risk/load-config";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const inr = (n: number | null) => (n == null ? "—" : `₹${n.toLocaleString("en-IN")}`);

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole(["MANAGER", "ADMIN", "FIELD_AGENT"]);
  const { id } = await params;
  const s = await db.supplier.findUnique({ where: { id }, include: { createdBy: { select: { name: true } }, documents: true, riskResults: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!s || (user.role === "FIELD_AGENT" && s.createdById !== user.id)) notFound();

  const risk = s.riskResults[0];
  const [history, riskConfig] = await Promise.all([
    db.riskResult.findMany({ where: { supplierId: s.id }, orderBy: { createdAt: "asc" }, select: { score: true, level: true, createdAt: true } }),
    loadRiskConfig(),
  ]);
  const scorePoints = history.flatMap((h) => (h.score == null ? [] : [{ date: h.createdAt.toISOString(), score: h.score, level: h.level }]));
  const knockOuts = (risk?.knockOuts ?? []) as { code: string; reason: string }[];
  const canEdit = user.role !== "MANAGER";
  const now = currentTime();

  const rows: [string, string][] = [
    ["Contact person", s.contactPerson],
    ["Email", s.email],
    ["Phone", s.phone],
    ["CIN", s.cin],
    ["GSTIN", s.gstin],
    ["PAN", s.pan],
    ["Udyam", s.udyam ?? "—"],
    ["Location", `${s.city}, ${s.state}, ${s.country}`],
    ["Years in business", String(s.yearsInBusiness)],
    ["Annual turnover", inr(s.annualTurnover)],
    ["Planned annual spend", inr(s.plannedAnnualSpend)],
    ["Single source", s.singleSource ? "Yes" : "No"],
    ["Registered by", s.createdBy.name],
  ];

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{s.name}</h1>
        <StatusBadge status={s.status} />
        <RiskBadge level={s.riskLevel} />
      </div>
      <p className="text-muted-foreground">{CATEGORY_LABEL[s.category]}</p>
      <Card>
        <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="text-sm font-medium break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      {!risk ? (
        <Card>
          <CardHeader><CardTitle>Risk classification</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Not assessed yet.</p>
            {canEdit && ["DRAFT", "DOCS_REQUESTED"].includes(s.status) && <Link href={`/suppliers/${s.id}/assess`} className="text-sm underline">Start assessment</Link>}
          </CardContent>
        </Card>
      ) : (
        <>
          <WhyRating result={risk as never} />
          {scorePoints.length > 0 && <ScoreHistory data={scorePoints} thresholds={riskConfig.thresholds} />}
          <AiCard riskResult={risk} />
        </>
      )}
      {canEdit && ["DRAFT", "DOCS_REQUESTED"].includes(s.status) && risk && (
        <Link href={`/suppliers/${s.id}/assess`} className="text-sm underline">Edit and resubmit assessment</Link>
      )}
      {user.role !== "FIELD_AGENT" && risk && (
        <DecisionPanel supplierId={s.id} status={s.status} riskLevel={s.riskLevel} criticality={s.criticality} recommendedAction={risk.recommendedAction} missingDocs={(risk.missingDocs ?? []) as string[]} />
      )}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Document checklist
            {canEdit && <Link href={`/suppliers/${s.id}/documents`} className="text-sm font-normal underline">Edit documents</Link>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {DOC_TYPES.map((t) => {
              const d = s.documents.find((x) => x.type === t);
              const days = d?.expiryDate ? Math.ceil((d.expiryDate.getTime() - now) / 86_400_000) : null;
              return (
                <li key={t} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>{DOC_LABEL[t]}</span>
                  <span className="flex items-center gap-2">
                    {!d?.submitted ? <Badge variant="outline">Missing</Badge> : (
                      <>
                        {d.verified ? <Badge className="bg-green-100 text-green-800">Verified</Badge> : <Badge variant="secondary">Unverified</Badge>}
                        {days !== null && (days < 0 ? <Badge className="bg-red-100 text-red-800">Expired {-days}d ago</Badge>
                          : days <= 60 ? <Badge className="bg-amber-100 text-amber-800">Expires in {days}d</Badge>
                          : <span className="text-xs text-muted-foreground">Valid to {d.expiryDate!.toLocaleDateString("en-IN")}</span>)}
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
      <AuditTimeline supplierId={s.id} />
    </div>
  );
}

// Request-time clock, kept outside the component body for react-hooks/purity.
function currentTime() {
  return Date.now();
}
