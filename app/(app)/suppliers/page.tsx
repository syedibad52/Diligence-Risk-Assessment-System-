import { requireRole } from "@/lib/auth";

export default async function Page() {
  await requireRole(["MANAGER", "ADMIN", "FIELD_AGENT"]);
  return (
    <div>
      <h1 className="text-2xl font-semibold">Suppliers</h1>
      <p className="mt-1 text-muted-foreground">Coming in a later slice.</p>
    </div>
  );
}
