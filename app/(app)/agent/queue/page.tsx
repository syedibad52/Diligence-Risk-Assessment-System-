import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { DOC_LABEL, type DocType } from "@/lib/doc-types";
import { StatusBadge } from "@/components/supplier/badges";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function Page() {
  const user = await requireRole(["FIELD_AGENT", "ADMIN"]);
  const suppliers = await db.supplier.findMany({
    where: { status: { in: ["DRAFT", "DOCS_REQUESTED"] }, ...(user.role === "FIELD_AGENT" ? { createdById: user.id } : {}) },
    orderBy: { updatedAt: "desc" },
    include: { decisions: { where: { type: "REQUEST_DOCS" }, orderBy: { createdAt: "desc" }, take: 1 } },
  });
  const requested = suppliers.filter((s) => s.status === "DOCS_REQUESTED");
  const drafts = suppliers.filter((s) => s.status === "DRAFT");

  const list = (items: typeof suppliers, empty: string) =>
    items.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : (
      <ul className="space-y-3">
        {items.map((s) => {
          const d = s.decisions[0];
          const docs = ((d?.requestedDocs ?? []) as DocType[]);
          return (
            <li key={s.id} className="rounded-md border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/suppliers/${s.id}`} className="font-medium underline">{s.name}</Link>
                <StatusBadge status={s.status} />
              </div>
              {s.status === "DOCS_REQUESTED" && d && (
                <div className="mt-2 space-y-1 text-sm">
                  <p><span className="text-muted-foreground">Manager&apos;s comment:</span> “{d.comment}”</p>
                  {docs.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {docs.map((t) => <Badge key={t} className="bg-amber-100 text-amber-800">{DOC_LABEL[t] ?? t}</Badge>)}
                    </div>
                  )}
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-4 text-sm">
                <Link href={`/suppliers/${s.id}/assess`} className="underline">{s.status === "DRAFT" ? "Continue assessment" : "Edit and resubmit"}</Link>
                <Link href={`/suppliers/${s.id}/documents`} className="underline">Update documents</Link>
              </div>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">My queue</h1>
      <Card>
        <CardHeader><CardTitle>Documents requested ({requested.length})</CardTitle></CardHeader>
        <CardContent>{list(requested, "Nothing waiting on you.")}</CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Drafts ({drafts.length})</CardTitle></CardHeader>
        <CardContent>{list(drafts, "No drafts.")}</CardContent>
      </Card>
    </div>
  );
}
