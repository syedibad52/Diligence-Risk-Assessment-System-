"use client";

import { useActionState } from "react";
import { saveDocuments, type DocFormState } from "@/actions/documents";
import { DOC_LABEL, DOC_TYPES, EXPIRING_DOCS, type DocType } from "@/lib/doc-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface DocValue { submitted: boolean; number: string; issue: string; expiry: string; verified: boolean }

export function DocForm({ supplierId, initial, mandatory }: { supplierId: string; initial: Record<DocType, DocValue>; mandatory: DocType[] }) {
  const [state, action, pending] = useActionState<DocFormState, FormData>(saveDocuments.bind(null, supplierId), {});
  return (
    <form action={action} className="max-w-4xl space-y-4">
      {state.message && <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{state.message}</div>}
      <div className="space-y-3">
        {DOC_TYPES.map((t) => {
          const v = initial[t];
          const hasExpiry = EXPIRING_DOCS.includes(t);
          return (
            <div key={t} className="grid gap-3 rounded-md border p-3 sm:grid-cols-[1.4fr_1fr_1fr_1fr_auto] sm:items-end">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" name={`${t}_submitted`} defaultChecked={v.submitted} className="h-4 w-4" />
                <span>{DOC_LABEL[t]}{mandatory.includes(t) && <span className="ml-1 text-xs text-red-600">required</span>}</span>
              </label>
              <Input name={`${t}_number`} placeholder="Number / ref" defaultValue={v.number} aria-label={`${DOC_LABEL[t]} number`} />
              <div>
                <Input type="date" name={`${t}_issue`} defaultValue={v.issue} aria-label={`${DOC_LABEL[t]} issue date`} />
                {state.errors?.[`${t}_issue`] && <p className="text-xs text-red-600">{state.errors[`${t}_issue`]}</p>}
              </div>
              <div>
                {hasExpiry ? <Input type="date" name={`${t}_expiry`} defaultValue={v.expiry} aria-label={`${DOC_LABEL[t]} expiry date`} /> : <span className="text-xs text-muted-foreground">No expiry</span>}
                {state.errors?.[`${t}_expiry`] && <p className="text-xs text-red-600">{state.errors[`${t}_expiry`]}</p>}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`${t}_verified`} defaultChecked={v.verified} className="h-4 w-4" /> Verified
              </label>
            </div>
          );
        })}
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Assessing…" : "Save & classify risk"}</Button>
    </form>
  );
}
