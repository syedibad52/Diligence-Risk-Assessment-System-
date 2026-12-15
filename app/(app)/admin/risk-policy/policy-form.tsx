"use client";
import { useActionState, useState } from "react";
import { saveRiskPolicy, type AdminFormState } from "@/actions/admin";
import { DOC_LABEL, DOC_TYPES } from "@/lib/doc-types";
import { CATEGORY_LABEL } from "@/lib/supplier-schema";
import type { RiskConfigData } from "@/lib/risk/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const W = ["quality", "delivery", "financial", "regulatory", "environmental"] as const;

export function PolicyForm({ config }: { config: RiskConfigData }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(saveRiskPolicy, {});
  const [w, setW] = useState<Record<string, number>>({ ...config.weights });
  const total = W.reduce((a, k) => a + (w[k] || 0), 0);
  return (
    <form action={action} className="max-w-3xl space-y-4">
      <Card>
        <CardHeader><CardTitle>Category weights <span className={`text-sm font-normal ${total === 100 ? "text-green-700" : "text-red-600"}`}>(total {total}/100)</span></CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-5">
          {W.map((k) => (
            <div key={k} className="space-y-1">
              <Label htmlFor={`w_${k}`} className="capitalize">{k}</Label>
              <Input id={`w_${k}`} name={`w_${k}`} type="number" min={0} max={100} value={w[k]} onChange={(e) => setW({ ...w, [k]: Number(e.target.value) })} />
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Risk bands &amp; expiry</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1"><Label htmlFor="t_low">Low up to score</Label><Input id="t_low" name="t_low" type="number" defaultValue={config.thresholds.low} /></div>
          <div className="space-y-1"><Label htmlFor="t_medium">Medium up to score (above = High)</Label><Input id="t_medium" name="t_medium" type="number" defaultValue={config.thresholds.medium} /></div>
          <div className="space-y-1"><Label htmlFor="expiryWarnDays">Expiry warning (days)</Label><Input id="expiryWarnDays" name="expiryWarnDays" type="number" defaultValue={config.expiryWarnDays} /></div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Mandatory documents per category</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {(Object.keys(CATEGORY_LABEL) as (keyof typeof CATEGORY_LABEL)[]).map((c) => (
            <div key={c}>
              <p className="mb-1 text-sm font-medium">{CATEGORY_LABEL[c]}</p>
              <div className="grid gap-1 sm:grid-cols-3">
                {DOC_TYPES.map((t) => (
                  <label key={t} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name={`doc_${c}`} value={t} defaultChecked={config.mandatoryDocs[c]?.includes(t)} /> {DOC_LABEL[t]}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      {state.message && <p className={`text-sm ${state.ok ? "text-green-700" : "text-red-600"}`}>{state.message}</p>}
      <Button type="submit" disabled={pending || total !== 100}>{pending ? "Saving…" : "Save policy"}</Button>
    </form>
  );
}
