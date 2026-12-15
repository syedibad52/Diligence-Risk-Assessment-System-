"use client";
import { useActionState, useState } from "react";
import { finalizeL2, type DecisionFormState } from "@/actions/decision";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function L2Form({ supplierId }: { supplierId: string }) {
  const [state, action, pending] = useActionState<DecisionFormState, FormData>(finalizeL2.bind(null, supplierId), {});
  const [type, setType] = useState("APPROVE");
  const err = state.errors ?? {};
  return (
    <form action={action} className="space-y-2">
      <div className="flex flex-wrap gap-3 text-sm">
        {[["APPROVE", "Approve"], ["APPROVE_WITH_CONDITIONS", "Approve with conditions"], ["REJECT", "Reject"]].map(([v, l]) => (
          <label key={v} className="flex items-center gap-1"><input type="radio" name="type" value={v} checked={type === v} onChange={() => setType(v)} />{l}</label>
        ))}
      </div>
      {type === "APPROVE_WITH_CONDITIONS" && (
        <div className="grid gap-2 sm:grid-cols-2">
          <div><Textarea name="conditions" rows={2} placeholder="Conditions" />{err.conditions && <p className="text-xs text-red-600">{err.conditions}</p>}</div>
          <div><Input name="dueDate" type="date" />{err.dueDate && <p className="text-xs text-red-600">{err.dueDate}</p>}</div>
        </div>
      )}
      <Textarea name="comment" rows={2} placeholder="Comment (required)" />
      {err.comment && <p className="text-xs text-red-600">{err.comment}</p>}
      {state.message && <p className={`text-sm ${state.ok ? "text-green-700" : "text-red-600"}`}>{state.message}</p>}
      <Button type="submit" size="sm" disabled={pending}>{pending ? "Saving…" : "Final decision"}</Button>
    </form>
  );
}
