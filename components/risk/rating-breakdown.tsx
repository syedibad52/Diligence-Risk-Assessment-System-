import { AlertTriangle } from "lucide-react";

export interface BreakdownData {
  score: number | null;
  level: "LOW" | "MEDIUM" | "HIGH";
  confidence: number | null;
  categoryScores: Record<string, number> | null;
  factors: { category: string; factor: string; points: number; reason: string }[];
  knockOuts: { code: string; reason: string }[];
  recommendedAction?: string | null;
  criticality?: string | null;
  highByKnockOutOnly?: boolean;
}

export const CATEGORY_LABELS: Record<string, string> = {
  quality: "Quality rating",
  delivery: "Delivery capability",
  financial: "Financial stability",
  regulatory: "Regulatory & legal",
  environmental: "Environmental & social",
};
export const ACTION_LABELS: Record<string, string> = {
  APPROVE: "Approve",
  APPROVE_WITH_CONDITIONS: "Approve with conditions",
  REJECT: "Reject",
  REQUEST_DOCS: "Request documents",
};
const LIGHT = { LOW: "bg-green-500", MEDIUM: "bg-amber-500", HIGH: "bg-red-500" } as const;
const barColor = (v: number) => (v <= 30 ? "bg-green-500" : v <= 60 ? "bg-amber-500" : "bg-red-500");

export function RatingBreakdown({ d, thresholds }: { d: BreakdownData; thresholds?: { low: number; medium: number } }) {
  const t = thresholds ?? { low: 30, medium: 60 };
  const score = d.score ?? 0;
  const lowConf = d.confidence != null && d.confidence < 70;
  const stroke = d.level === "LOW" ? "#22c55e" : d.level === "MEDIUM" ? "#f59e0b" : "#ef4444";
  const R = 42, C = 2 * Math.PI * R;
  return (
    <div className="space-y-4">
      {d.knockOuts.length > 0 && (
        <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900" role="alert">
          <p className="flex items-center gap-1.5 font-medium"><AlertTriangle className="h-4 w-4" /> Knock-out: forced HIGH regardless of score{d.highByKnockOutOnly ? " (score alone would not be High)" : ""}</p>
          <ul className="mt-1 list-disc pl-5">{d.knockOuts.map((k) => <li key={k.code}>{k.reason}</li>)}</ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-6">
        <div className="relative h-28 w-28" aria-label={`Exposure score ${score} out of 100`}>
          <svg viewBox="0 0 100 100" className="h-28 w-28 -rotate-90">
            <circle cx="50" cy="50" r={R} fill="none" stroke="#e5e7eb" strokeWidth="10" />
            <circle cx="50" cy="50" r={R} fill="none" stroke={stroke} strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - score / 100)} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold">{d.score ?? "–"}</span>
            <span className="text-[10px] text-muted-foreground">exposure / 100</span>
          </div>
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2" aria-label={`Traffic light ${d.level}`}>
            {(["LOW", "MEDIUM", "HIGH"] as const).map((l) => (
              <span key={l} className={`h-4 w-4 rounded-full ${l === d.level ? LIGHT[l] : "bg-gray-200"}`} />
            ))}
            <span className="font-medium">{d.level === "LOW" ? "Low (Green)" : d.level === "MEDIUM" ? "Medium (Amber)" : "High (Red)"}</span>
          </div>
          <p className="text-xs text-muted-foreground">Bands: Low ≤ {t.low}, Medium ≤ {t.medium}, High above. Higher score = higher risk.</p>
          {d.confidence != null && <p>Confidence: <span className="font-medium">{d.confidence}%</span></p>}
          {lowConf && <p className="flex items-center gap-1 text-amber-700"><AlertTriangle className="h-3.5 w-3.5" /> Low confidence: approval not recommended until data is complete.</p>}
          {d.criticality && <p>Criticality: <span className="font-medium">{d.criticality[0] + d.criticality.slice(1).toLowerCase()}</span></p>}
          {d.recommendedAction && <p>Engine suggests: <span className="font-medium">{ACTION_LABELS[d.recommendedAction] ?? d.recommendedAction}</span></p>}
        </div>
      </div>

      {d.categoryScores && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Category risk (0–100, higher is riskier)</h4>
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
            const v = d.categoryScores?.[key] ?? 0;
            return (
              <div key={key} className="grid grid-cols-[150px_1fr_32px] items-center gap-2 text-sm">
                <span>{label}</span>
                <div className="h-2 rounded-full bg-gray-100"><div className={`h-2 rounded-full ${barColor(v)}`} style={{ width: `${v}%` }} /></div>
                <span className="text-right tabular-nums">{v}</span>
              </div>
            );
          })}
        </div>
      )}

      {d.factors.length > 0 && (
        <div>
          <h4 className="mb-1 text-sm font-medium">Contributing factors (points added to the score)</h4>
          <ul className="divide-y rounded-md border text-sm">
            {[...d.factors].sort((a, b) => b.points - a.points).map((f) => (
              <li key={f.factor} className="flex items-center justify-between gap-3 px-3 py-1.5">
                <span><span className="text-xs text-muted-foreground">{f.category}</span> · {f.reason}</span>
                <span className="font-medium tabular-nums">+{f.points}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
