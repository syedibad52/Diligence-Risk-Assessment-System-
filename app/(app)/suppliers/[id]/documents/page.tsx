import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadRiskConfig } from "@/lib/risk/load-config";
import { DOC_TYPES, type DocType } from "@/lib/doc-types";
import { DocForm, type DocValue } from "./doc-form";

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole(["FIELD_AGENT", "ADMIN"]);
  const { id } = await params;
  const s = await db.supplier.findUnique({ where: { id }, include: { documents: true } });
  if (!s || (user.role === "FIELD_AGENT" && s.createdById !== user.id)) notFound();
  const config = await loadRiskConfig();

  const initial = Object.fromEntries(
    DOC_TYPES.map((t) => {
      const d = s.documents.find((x) => x.type === t);
      const v: DocValue = { submitted: d?.submitted ?? false, number: d?.number ?? "", issue: iso(d?.issueDate ?? null), expiry: iso(d?.expiryDate ?? null), verified: d?.verified ?? false };
      return [t, v];
    }),
  ) as Record<DocType, DocValue>;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">Step 2 of the assessment</p>
        <h1 className="text-2xl font-semibold">Document verification — {s.name}</h1>
        <p className="mt-1 text-muted-foreground">Tick each document received. Certificates need an expiry date.</p>
      </div>
      <DocForm supplierId={id} initial={initial} mandatory={config.mandatoryDocs[s.category]} />
    </div>
  );
}
