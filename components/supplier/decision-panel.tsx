"use client";

import { useActionState, useState } from "react";
import { decide, type DecisionFormState } from "@/actions/decision";
import { DOC_LABEL, DOC_TYPES, type DocType } from "@/lib/doc-types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const OPTIONS = [
  { value: "APPROVE", label: "Approve" },
  { value: "APPROVE_WITH_CONDITIONS", label: "Approve with conditions" },
  { value: "REJECT", label: "Reject" },
  { value: "REQUEST_DOCS", label: "Request documents" },
] as const;

export interface DecisionPanelProps {
  supplierId: string;
  status: string;
  riskLevel: string | null;
  criticality: string | null;
  recommendedAction?: string | null;
  missingDocs?: string[];
}

export function DecisionPanel({ supplierId, status, riskLevel, criticality, recommendedAction, missingDocs = [] }: DecisionPanelProps) {
  const [state, action, pending] = useActionState<DecisionFormState, FormData>(decide.bind(null, supplierId), {});
  const [type, setType] = useState<string>(recommendedAction && OPTIONS.some((o) => o.value === recommendedAction) ? recommendedAction : "APPROVE");

  if (status !== "PENDING_REVIEW") {
    return (
      <Card>
        <CardHeader><CardTitle>Decision</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {status === "PENDING_L2" ? "Awaiting L2 approval by an Admin." : "No decision pending — the supplier is not in review."}
        </CardContent>
      </Card>
    );
  }
  const needsL2 = criticality === "STRATEGIC" && (riskLevel === "MEDIUM" || riskLevel === "HIGH");
  const err = state.errors ?? {};
  const optLabel = OPTIONS.find((o) => o.value === recommendedAction)?.label;
  const preselect = new Set(missingDocs);

  return (
    <Card>
      <CardHeader><CardTitle>Decision</CardTitle></CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          {optLabel && <p className="text-sm text-muted-foreground">System recommendation (hint only): <strong>{optLabel}</strong></p>}
          {needsL2 && <p className="rounded-md border border-amber-200 bg-amber-50 p-2 text-sm text-amber-800">Strategic supplier with {riskLevel?.toLowerCase()} risk: an approval will go to Admin for L2 sign-off.</p>}
          <fieldset className="grid gap-2 sm:grid-cols-2">
            {OPTIONS.map((o) => (
              <label key={o.value} className="flex items-center gap-2 rounded-md border p-2 text-sm">
                <input type="radio" name="type" value={o.value} checked={type === o.value} onChange={() => setType(o.value)} />
                {o.label}
              </label>
            ))}
          </fieldset>
          {type === "APPROVE_WITH_CONDITIONS" && (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="conditions">Conditions</Label>
                <Textarea id="conditions" name="conditions" rows={3} />
                {err.conditions && <p className="text-xs text-red-600">{err.conditions}</p>}
              </div>
              <div className="space-y-1">
                <Label htmlFor="dueDate">Due date</Label>
                <Input id="dueDate" name="dueDate" type="date" />
                {err.dueDate && <p className="text-xs text-red-600">{err.dueDate}</p>}
              </div>
            </div>
          )}
          {type === "REQUEST_DOCS" && (
            <div className="space-y-1">
              <Label>Documents to request</Label>
              <div className="grid gap-1 sm:grid-cols-2">
                {DOC_TYPES.map((t: DocType) => (
                  <label key={t} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="requestedDocs" value={t} defaultChecked={preselect.has(t)} />
                    {DOC_LABEL[t]}
                  </label>
                ))}
              </div>
              {err.requestedDocs && <p className="text-xs text-red-600">{err.requestedDocs}</p>}
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="comment">Comment (required)</Label>
            <Textarea id="comment" name="comment" rows={3} />
            {err.comment && <p className="text-xs text-red-600">{err.comment}</p>}
          </div>
          {state.message && <p className={`text-sm ${state.ok ? "text-green-700" : "text-red-600"}`}>{state.message}</p>}
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Submit decision"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
