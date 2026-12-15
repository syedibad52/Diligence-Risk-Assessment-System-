import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { CATEGORY_LABEL } from "@/lib/supplier-schema";
import { RiskBadge, StatusBadge } from "@/components/supplier/badges";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const sel = "h-9 rounded-md border bg-background px-2 text-sm";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await requireRole(["MANAGER", "ADMIN", "FIELD_AGENT"]);
  const suppliers = await db.supplier.findMany({
    where: {
      ...(user.role === "FIELD_AGENT" ? { createdById: user.id } : {}),
      ...(sp.q ? { OR: [
        { name: { contains: sp.q, mode: "insensitive" as const } },
        { gstin: { contains: sp.q, mode: "insensitive" as const } },
        { cin: { contains: sp.q, mode: "insensitive" as const } },
      ] } : {}),
      ...(sp.category && sp.category in CATEGORY_LABEL ? { category: sp.category as keyof typeof CATEGORY_LABEL } : {}),
      ...(sp.risk === "NONE" ? { riskLevel: null } : ["LOW", "MEDIUM", "HIGH"].includes(sp.risk ?? "") ? { riskLevel: sp.risk as "LOW" | "MEDIUM" | "HIGH" } : {}),
      ...(sp.status && ["DRAFT", "PENDING_REVIEW", "DOCS_REQUESTED", "PENDING_L2", "APPROVED", "CONDITIONAL", "REJECTED"].includes(sp.status) ? { status: sp.status as "DRAFT" } : {}),
      ...(sp.criticality && ["STRATEGIC", "IMPORTANT", "ROUTINE"].includes(sp.criticality) ? { criticality: sp.criticality as "STRATEGIC" } : {}),
    },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Suppliers</h1>
      <form className="flex flex-wrap items-end gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Search name / GSTIN / CIN" className="h-9 w-64 rounded-md border bg-background px-3 text-sm" />
        <select name="category" defaultValue={sp.category ?? ""} className={sel}>
          <option value="">All categories</option>
          {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="risk" defaultValue={sp.risk ?? ""} className={sel}>
          <option value="">All risk levels</option>
          <option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="NONE">Not assessed</option>
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className={sel}>
          <option value="">All statuses</option>
          {["DRAFT", "PENDING_REVIEW", "DOCS_REQUESTED", "PENDING_L2", "APPROVED", "CONDITIONAL", "REJECTED"].map((v) => <option key={v} value={v}>{v.replaceAll("_", " ").toLowerCase()}</option>)}
        </select>
        <select name="criticality" defaultValue={sp.criticality ?? ""} className={sel}>
          <option value="">All criticality</option>
          <option value="STRATEGIC">Strategic</option><option value="IMPORTANT">Important</option><option value="ROUTINE">Routine</option>
        </select>
        <button className="h-9 rounded-md bg-primary px-3 text-sm text-primary-foreground">Filter</button>
        <Link href="/suppliers" className="text-sm underline">Reset</Link>
      </form>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Location</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Risk</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {suppliers.length === 0 && (
            <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No suppliers yet.</TableCell></TableRow>
          )}
          {suppliers.map((s) => (
            <TableRow key={s.id}>
              <TableCell><Link href={`/suppliers/${s.id}`} className="font-medium hover:underline">{s.name}</Link></TableCell>
              <TableCell>{CATEGORY_LABEL[s.category]}</TableCell>
              <TableCell>{s.city}, {s.state}</TableCell>
              <TableCell><StatusBadge status={s.status} /></TableCell>
              <TableCell><RiskBadge level={s.riskLevel} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
