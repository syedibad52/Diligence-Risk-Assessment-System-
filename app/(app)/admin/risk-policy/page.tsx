import { requireRole } from "@/lib/auth";
import { loadRiskConfig } from "@/lib/risk/load-config";
import { PolicyForm } from "./policy-form";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requireRole(["ADMIN"]);
  const config = await loadRiskConfig();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Risk policy</h1>
      <p className="text-sm text-muted-foreground">Changes apply to the next assessment; past results are not rescored.</p>
      <PolicyForm config={config} />
    </div>
  );
}
