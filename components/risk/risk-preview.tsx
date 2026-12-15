import type { AssessResultV2 } from "@/lib/risk/types";
import { RatingBreakdown } from "./rating-breakdown";

/** Live preview on the last stepper step. Pure view over engine output. */
export function RiskPreview({ result }: { result: AssessResultV2 }) {
  return (
    <div className="space-y-2 rounded-md border bg-muted/30 p-4">
      <h3 className="font-medium">Live risk preview</h3>
      <p className="text-xs text-muted-foreground">Updates as you type. Saved only when you submit.</p>
      <RatingBreakdown d={{ ...result, categoryScores: { ...result.categoryScores } }} />
    </div>
  );
}
