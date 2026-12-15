import { db } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const label = (a: string) => a.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export async function AuditTimeline({ supplierId }: { supplierId: string }) {
  const logs = await db.auditLog.findMany({
    where: { supplierId }, orderBy: { createdAt: "desc" }, take: 50,
    include: { actor: { select: { name: true, role: true } } },
  });
  return (
    <Card>
      <CardHeader><CardTitle>Audit timeline</CardTitle></CardHeader>
      <CardContent>
        {logs.length === 0 ? <p className="text-sm text-muted-foreground">No activity yet.</p> : (
          <ol className="space-y-3 border-l pl-4">
            {logs.map((l) => {
              const d = (l.details ?? {}) as Record<string, unknown>;
              const comment = typeof d.comment === "string" ? d.comment : null;
              const move = d.fromStatus && d.toStatus ? `${d.fromStatus} → ${d.toStatus}` : null;
              return (
                <li key={l.id} className="text-sm">
                  <p className="font-medium">{label(l.action)}</p>
                  <p className="text-xs text-muted-foreground">{l.actor.name} ({l.actor.role.toLowerCase().replace("_", " ")}) · {l.createdAt.toLocaleString("en-IN")}</p>
                  {move && <p className="text-xs">{move}</p>}
                  {comment && <p className="mt-0.5 text-muted-foreground">“{comment}”</p>}
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
