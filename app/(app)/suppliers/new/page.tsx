import { requireRole } from "@/lib/auth";
import { SupplierForm } from "./supplier-form";

export default async function Page() {
  await requireRole(["FIELD_AGENT", "ADMIN"]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Register supplier</h1>
        <p className="mt-1 text-muted-foreground">Step 1 of the assessment: company &amp; identity.</p>
      </div>
      <SupplierForm />
    </div>
  );
}
