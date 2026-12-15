import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const dynamic = "force-dynamic";
const sel = "h-9 rounded-md border bg-background px-2 text-sm";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireRole(["ADMIN"]);
  const sp = await searchParams;
  const [actions, actors] = await Promise.all([
    db.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    db.user.findMany({ select: { id: true, name: true } }),
  ]);
  const from = sp.from ? new Date(sp.from) : null;
  const to = sp.to ? new Date(new Date(sp.to).getTime() + 86_400_000) : null;
  const logs = await db.auditLog.findMany({
    where: {
      ...(sp.action ? { action: sp.action } : {}),
      ...(sp.actor ? { actorId: sp.actor } : {}),
      ...(sp.q ? { supplier: { name: { contains: sp.q, mode: "insensitive" as const } } } : {}),
      ...((from && !isNaN(+from)) || (to && !isNaN(+to)) ? { createdAt: { ...(from && !isNaN(+from) ? { gte: from } : {}), ...(to && !isNaN(+to) ? { lt: to } : {}) } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { actor: { select: { name: true } }, supplier: { select: { id: true, name: true } } },
  });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <form className="flex flex-wrap items-end gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Supplier name" className="h-9 w-48 rounded-md border bg-background px-3 text-sm" />
        <select name="action" defaultValue={sp.action ?? ""} className={sel}><option value="">All actions</option>{actions.map((a) => <option key={a.action} value={a.action}>{a.action}</option>)}</select>
        <select name="actor" defaultValue={sp.actor ?? ""} className={sel}><option value="">All users</option>{actors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <input name="from" type="date" defaultValue={sp.from} className={sel} />
        <input name="to" type="date" defaultValue={sp.to} className={sel} />
        <button className="h-9 rounded-md bg-primary px-3 text-sm text-primary-foreground">Filter</button>
        <Link href="/admin/audit" className="text-sm underline">Reset</Link>
      </form>
      <p className="text-xs text-muted-foreground">Showing the latest {logs.length} (max 200).</p>
      <Table>
        <TableHeader><TableRow><TableHead>When</TableHead><TableHead>User</TableHead><TableHead>Action</TableHead><TableHead>Supplier</TableHead><TableHead>Details</TableHead></TableRow></TableHeader>
        <TableBody>
          {logs.map((l) => (
            <TableRow key={l.id}>
              <TableCell className="whitespace-nowrap text-xs">{l.createdAt.toLocaleString("en-IN")}</TableCell>
              <TableCell>{l.actor.name}</TableCell>
              <TableCell className="text-xs">{l.action}</TableCell>
              <TableCell>{l.supplier ? <Link href={`/suppliers/${l.supplier.id}`} className="hover:underline">{l.supplier.name}</Link> : "—"}</TableCell>
              <TableCell className="max-w-xs truncate text-xs text-muted-foreground" title={JSON.stringify(l.details)}>{l.details ? JSON.stringify(l.details) : ""}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
