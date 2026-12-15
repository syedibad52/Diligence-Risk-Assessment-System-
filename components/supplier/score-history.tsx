"use client";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type ScorePoint = { date: string; score: number; level: "LOW" | "MEDIUM" | "HIGH" };

const COLOR = { LOW: "#16a34a", MEDIUM: "#f59e0b", HIGH: "#dc2626" } as const;
const LABEL = { LOW: "Low", MEDIUM: "Medium", HIGH: "High" } as const;
const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" });

type DotProps = { cx?: number; cy?: number; payload?: ScorePoint };
function LevelDot({ cx, cy, payload }: DotProps) {
  if (cx == null || cy == null || !payload) return null;
  return <circle cx={cx} cy={cy} r={5} fill={COLOR[payload.level]} stroke="#fff" strokeWidth={1.5} />;
}

export function ScoreHistory({ data, thresholds }: { data: ScorePoint[]; thresholds: { low: number; medium: number } }) {
  const rows = data.map((d, i) => ({ ...d, label: fmt(d.date), idx: i }));
  return (
    <Card>
      <CardHeader><CardTitle>Score history</CardTitle></CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer>
            <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" fontSize={11} />
              <YAxis domain={[1, 100]} fontSize={11} />
              <Tooltip
                content={({ active, payload }) => {
                  const p = active ? (payload?.[0]?.payload as ScorePoint | undefined) : undefined;
                  if (!p) return null;
                  return (
                    <div className="rounded-md border bg-background px-3 py-2 text-xs shadow-sm">
                      <div className="font-medium">{fmt(p.date)}</div>
                      <div>Score: {p.score}</div>
                      <div>Level: {LABEL[p.level]}</div>
                    </div>
                  );
                }}
              />
              <ReferenceLine y={thresholds.low} stroke={COLOR.LOW} strokeDasharray="4 4" label={{ value: `Low ≤ ${thresholds.low}`, position: "insideTopRight", fontSize: 10, fill: COLOR.LOW }} />
              <ReferenceLine y={thresholds.medium} stroke={COLOR.MEDIUM} strokeDasharray="4 4" label={{ value: `Medium ≤ ${thresholds.medium}`, position: "insideTopRight", fontSize: 10, fill: COLOR.MEDIUM }} />
              <Line type="monotone" dataKey="score" stroke="#6b7280" strokeWidth={2} dot={<LevelDot />} activeDot={<LevelDot />} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        {data.length < 2 && <p className="mt-2 text-xs text-muted-foreground">History builds up as the supplier is re-assessed.</p>}
      </CardContent>
    </Card>
  );
}
