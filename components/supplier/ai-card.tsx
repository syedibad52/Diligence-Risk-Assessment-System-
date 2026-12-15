import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Flag = { text: string; category: string; severity: "LOW" | "MEDIUM" | "HIGH" };
export type AiCardRiskResult = {
  aiSummary?: string | null;
  aiRecommendation?: string | null;
  aiConditions?: unknown;
  aiFlags?: unknown;
  aiSource?: string | null;
};

const SEV: Record<string, string> = {
  LOW: "bg-green-100 text-green-800",
  MEDIUM: "bg-amber-100 text-amber-800",
  HIGH: "bg-red-100 text-red-800",
};

export function AiCard({ riskResult }: { riskResult: AiCardRiskResult | null | undefined }) {
  if (!riskResult?.aiSummary) return null;
  const conditions = Array.isArray(riskResult.aiConditions)
    ? (riskResult.aiConditions as unknown[]).filter((c): c is string => typeof c === "string")
    : [];
  const flags = Array.isArray(riskResult.aiFlags)
    ? (riskResult.aiFlags as Flag[]).filter((f) => f && typeof f.text === "string")
    : [];
  const isAi = riskResult.aiSource === "gemini";
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4" /> AI explanation
        </CardTitle>
        <Badge variant="outline" className="text-xs">
          {isAi ? "Gemini" : "Template"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p>{riskResult.aiSummary}</p>
        {riskResult.aiRecommendation && (
          <div>
            <p className="font-medium">Recommendation</p>
            <p>{riskResult.aiRecommendation}</p>
          </div>
        )}
        {conditions.length > 0 && (
          <div>
            <p className="font-medium">Suggested conditions</p>
            <ul className="list-disc space-y-1 pl-5">
              {conditions.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="rounded-md border border-dashed p-3">
          <p className="font-medium">AI-detected concerns – manager review</p>
          <p className="mb-2 text-xs text-muted-foreground">
            Advisory only. These do not affect the risk score or level.
          </p>
          {flags.length === 0 ? (
            <p className="text-muted-foreground">No concerns detected in site notes.</p>
          ) : (
            <ul className="space-y-2">
              {flags.map((f, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Badge className={SEV[f.severity] ?? SEV.MEDIUM}>{f.severity}</Badge>
                  <span>
                    {f.text} <span className="text-muted-foreground">({f.category})</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
