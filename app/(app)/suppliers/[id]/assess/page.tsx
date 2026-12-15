import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadRiskConfig } from "@/lib/risk/load-config";
import { assessmentSchema, EMPTY_ASSESSMENT } from "@/lib/risk/assessment-schema";
import { DOC_LABEL, type DocType } from "@/lib/doc-types";
import { AssessForm, type PreviewDoc } from "./assess-form";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole(["FIELD_AGENT", "ADMIN"]);
  const { id } = await params;
  const s = await db.supplier.findUnique({
    where: { id },
    include: {
      documents: true,
      assessments: { orderBy: { createdAt: "desc" }, take: 1 },
      decisions: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!s || (user.role === "FIELD_AGENT" && s.createdById !== user.id)) notFound();
  if (s.status !== "DRAFT" && s.status !== "DOCS_REQUESTED") redirect(`/suppliers/${id}`);
  const config = await loadRiskConfig();

  const prev = assessmentSchema.safeParse(s.assessments[0]?.data);
  const initial = prev.success ? prev.data : EMPTY_ASSESSMENT;
  const docs: PreviewDoc[] = s.documents.map((d) => ({
    type: d.type, submitted: d.submitted, verified: d.verified, expiryDate: d.expiryDate?.toISOString() ?? null,
  }));

  const request = s.status === "DOCS_REQUESTED" ? s.decisions[0] : undefined;
  const requested = Array.isArray(request?.requestedDocs) ? (request!.requestedDocs as DocType[]).map((t) => DOC_LABEL[t] ?? t) : [];

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">
          {s.status === "DOCS_REQUESTED" ? "Resubmit assessment" : "Assessment"}
        </p>
        <h1 className="text-2xl font-semibold">Supplier assessment — {s.name}</h1>
      </div>
      {request && (
        <div className="max-w-3xl rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-medium">Manager requested documents / changes</p>
          <p>{request.comment}</p>
          {requested.length > 0 && <p className="mt-1">Requested: {requested.join(", ")}. Update them on the <a className="underline" href={`/suppliers/${id}/documents`}>documents page</a> first.</p>}
        </div>
      )}
      <AssessForm
        supplierId={id}
        initial={initial}
        documents={docs}
        config={config}
        supplier={{
          category: s.category, gstin: s.gstin, state: s.state, pan: s.pan,
          singleSource: s.singleSource, plannedAnnualSpend: s.plannedAnnualSpend,
        }}
        resubmit={s.status === "DOCS_REQUESTED"}
      />
    </div>
  );
}
