"use client";

import { useActionState } from "react";
import { createSupplier, type FormState } from "@/actions/supplier";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/supplier-schema";
import { INDIAN_STATES } from "@/lib/validators/gstin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const selectCls =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function SupplierForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createSupplier, {});
  const v = state.values ?? {};

  function Field({ name, label, type = "text", placeholder, hint }: { name: string; label: string; type?: string; placeholder?: string; hint?: string }) {
    const err = state.errors?.[name];
    return (
      <div className="space-y-1.5">
        <Label htmlFor={name}>{label}</Label>
        <Input id={name} name={name} type={type} placeholder={placeholder} defaultValue={v[name] ?? (name === "country" ? "India" : "")} aria-invalid={!!err} />
        {err ? <p className="text-sm text-red-600" role="alert">{err}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    );
  }

  return (
    <form key={state.values ? JSON.stringify(state.values) : "new"} action={action} className="max-w-3xl space-y-6">
      {state.message && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{state.message}</div>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Company &amp; identity</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="name" label="Company name" />
          <Field name="contactPerson" label="Contact person" />
          <Field name="email" label="Email" type="email" />
          <Field name="phone" label="Phone" type="tel" placeholder="9876543210" />
          <Field name="cin" label="Registration no. (CIN)" placeholder="U29100MH2010PTC123456" />
          <Field name="gstin" label="GSTIN" placeholder="27AAPFU0939F1ZV" hint="Checked for format, checksum, state and PAN" />
          <Field name="pan" label="PAN" placeholder="AAPFU0939F" />
          <Field name="udyam" label="Udyam (optional)" placeholder="UDYAM-MH-00-0000000" />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Business &amp; location</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="category">Business category</Label>
            <select id="category" name="category" defaultValue={v.category ?? ""} className={selectCls}>
              <option value="" disabled>Select…</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
            </select>
            {state.errors?.category && <p className="text-sm text-red-600">{state.errors.category}</p>}
          </div>
          <Field name="city" label="City" />
          <div className="space-y-1.5">
            <Label htmlFor="state">State</Label>
            <select id="state" name="state" defaultValue={v.state ?? ""} className={selectCls}>
              <option value="" disabled>Select…</option>
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {state.errors?.state && <p className="text-sm text-red-600">{state.errors.state}</p>}
          </div>
          <Field name="country" label="Country" />
          <Field name="yearsInBusiness" label="Years in business" type="number" />
          <Field name="annualTurnover" label="Annual turnover (₹, optional)" type="number" />
          <Field name="plannedAnnualSpend" label="Planned annual spend (₹, optional)" type="number" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="singleSource" defaultChecked={v.singleSource === "on"} className="h-4 w-4" />
          Single-source supplier (no qualified alternative)
        </label>
      </section>

      <Button type="submit" disabled={pending}>{pending ? "Registering…" : "Register supplier"}</Button>
    </form>
  );
}
