import { requireRole } from "@/lib/auth";

export default async function Page() {
  await requireRole(["ADMIN"]);
  return (
    <div>
      <h1 className="text-2xl font-semibold">Users</h1>
      <p className="mt-1 text-muted-foreground">Coming in a later slice.</p>
    </div>
  );
}
