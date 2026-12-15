import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Risk = "LOW" | "MEDIUM" | "HIGH";
type Crit = "STRATEGIC" | "IMPORTANT" | "ROUTINE";

const RISKS: Risk[] = ["LOW", "MEDIUM", "HIGH"];
const CRITS: Crit[] = ["STRATEGIC", "IMPORTANT", "ROUTINE"];
const label = (s: string) => s[0] + s.slice(1).toLowerCase();

const TINT: Record<Risk, string> = {
  LOW: "bg-green-100 text-green-900 hover:bg-green-200",
  MEDIUM: "bg-amber-100 text-amber-900 hover:bg-amber-200",
  HIGH: "bg-red-100 text-red-900 hover:bg-red-200",
};

export function RiskHeatmap({ data }: { data: { riskLevel: Risk | null; criticality: Crit | null; count: number }[] }) {
  const count = (r: Risk, c: Crit) => data.find((d) => d.riskLevel === r && d.criticality === c)?.count ?? 0;
  return (
    <Card>
      <CardHeader><CardTitle>Risk × Criticality</CardTitle></CardHeader>
      <CardContent>
        <div className="grid grid-cols-[auto_repeat(3,1fr)] gap-2 text-sm">
          <div />
          {RISKS.map((r) => (
            <div key={r} className="text-center text-xs font-medium text-muted-foreground">{label(r)} risk</div>
          ))}
          {CRITS.map((c) => (
            <div key={c} className="contents">
              <div className="flex items-center pr-2 text-xs font-medium text-muted-foreground">{label(c)}</div>
              {RISKS.map((r) => {
                const n = count(r, c);
                const hot = c === "STRATEGIC" && r === "HIGH";
                return (
                  <Link
                    key={r}
                    href={`/suppliers?risk=${r}&criticality=${c}`}
                    aria-label={`${n} ${label(c)} suppliers with ${label(r)} risk`}
                    className={`flex h-16 items-center justify-center rounded-md text-2xl font-semibold transition-colors ${TINT[r]} ${n === 0 ? "opacity-50" : ""} ${hot ? "bg-red-300 text-red-950 ring-2 ring-red-600 hover:bg-red-400" : ""}`}
                  >
                    {n}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
