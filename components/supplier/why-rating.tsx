import { RatingBreakdown, type BreakdownData } from "@/components/risk/rating-breakdown";

/** Shape of a RiskResult row (Prisma JSON columns arrive as unknown). */
export interface WhyRatingResult {
  level: "LOW" | "MEDIUM" | "HIGH";
  score: number | null;
  knockOuts: unknown;
  factors: unknown;
  categoryScores?: unknown;
  confidence?: number | null;
  criticality?: string | null;
  recommendedAction?: string | null;
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export function WhyRating({ result, thresholds }: { result: WhyRatingResult; thresholds?: { low: number; medium: number } }) {
  const t = thresholds ?? { low: 30, medium: 60 };
  const knockOuts = arr<BreakdownData["knockOuts"][number]>(result.knockOuts);
  const d: BreakdownData = {
    score: result.score,
    level: result.level,
    confidence: result.confidence ?? null,
    categoryScores: result.categoryScores && typeof result.categoryScores === "object" ? (result.categoryScores as Record<string, number>) : null,
    factors: arr<BreakdownData["factors"][number]>(result.factors).filter((f) => f.points > 0),
    knockOuts,
    recommendedAction: result.recommendedAction,
    criticality: result.criticality,
    highByKnockOutOnly: knockOuts.length > 0 && result.score != null && result.score <= t.medium,
  };
  return (
    <section className="rounded-lg border p-4">
      <h3 className="mb-3 text-lg font-medium">Why this rating</h3>
      <RatingBreakdown d={d} thresholds={t} />
    </section>
  );
}
