"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitAssessment } from "@/actions/assessment";
import { assessFull } from "@/lib/risk/engine";
import type { AssessmentInput } from "@/lib/risk/assessment-schema";
import { CREDIT_RATINGS, type AssessInputV2, type RiskConfigData } from "@/lib/risk/types";
import type { DocType } from "@/lib/doc-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RiskPreview } from "@/components/risk/risk-preview";

export interface PreviewDoc { type: DocType; submitted: boolean; verified: boolean; expiryDate: string | null }
type Supplier = AssessInputV2["supplier"];

const STEPS = [
  { key: "quality", title: "Quality", sub: "Quality rating" },
  { key: "capacity", title: "Production & capacity", sub: "Delivery capability" },
  { key: "logistics", title: "Logistics & delivery", sub: "Delivery capability" },
  { key: "financial", title: "Financial", sub: "Financial stability" },
  { key: "compliance", title: "Compliance & E&S", sub: "Compliance status" },
  { key: "notes", title: "Site visit & review", sub: "Notes and live risk preview" },
] as const;

const selectCls = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function AssessForm({
  supplierId, initial, documents, config, supplier, resubmit,
}: {
  supplierId: string; initial: AssessmentInput; documents: PreviewDoc[]; config: RiskConfigData; supplier: Supplier; resubmit: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<AssessmentInput>(initial);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function set<S extends keyof AssessmentInput>(section: S, patch: Partial<AssessmentInput[S]>) {
    setData((d) => ({ ...d, [section]: { ...(d[section] as object), ...patch } }));
  }

  const preview = useMemo(
    () =>
      assessFull(
        {
          supplier,
          documents: documents.map((d) => ({ ...d, expiryDate: d.expiryDate ? new Date(d.expiryDate) : null })),
          assessment: data,
        },
        config,
      ),
    [data, documents, config, supplier],
  );

  function submit() {
    setError(null);
    start(async () => {
      const r = await submitAssessment(supplierId, data);
      if (!r.ok) {
        setError(r.errors ? `${r.message} ${Object.entries(r.errors).map(([k, v]) => `${k}: ${v}`).join("; ")}` : r.message);
        return;
      }
      router.push(`/suppliers/${supplierId}`);
      router.refresh();
    });
  }

  const num = (v: number | null, onChange: (n: number | null) => void, id: string, label: string, hint?: string, step = "any") => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="number" inputMode="decimal" step={step} min={0} value={v ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
  const check = (v: boolean, onChange: (b: boolean) => void, id: string, label: string) => (
    <label htmlFor={id} className="flex items-center gap-2 text-sm">
      <input id={id} type="checkbox" className="h-4 w-4" checked={v} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );

  const q = data.quality, c = data.capacity, l = data.logistics, f = data.financial, k = data.compliance;
  const utilisation = c.monthlyCapacity && c.requiredVolume != null ? Math.round((c.requiredVolume / c.monthlyCapacity) * 100) : null;

  return (
    <div className="max-w-3xl space-y-5">
      <ol className="flex flex-wrap gap-1.5 text-xs" aria-label="Assessment steps">
        {STEPS.map((s, i) => (
          <li key={s.key}>
            <button type="button" onClick={() => setStep(i)} className={`rounded-full border px-3 py-1 ${i === step ? "bg-primary text-primary-foreground" : "bg-background"}`}>
              {i + 1}. {s.title}
            </button>
          </li>
        ))}
      </ol>

      <div>
        <h2 className="text-lg font-medium">{STEPS[step].title}</h2>
        <p className="text-sm text-muted-foreground">{STEPS[step].sub}</p>
      </div>

      {step === 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {num(q.rating, (n) => set("quality", { rating: n }), "q-rating", "Quality rating (1–5)", "5 = best", "1")}
          {num(q.defectPpm, (n) => set("quality", { defectPpm: n }), "q-ppm", "Defect rate (PPM)")}
          {num(q.complaints12m, (n) => set("quality", { complaints12m: n ?? 0 }), "q-comp", "Complaints (12 months)", undefined, "1")}
          {num(q.majorComplaints12m, (n) => set("quality", { majorComplaints12m: n ?? 0 }), "q-major", "Major complaints (12 months)", "3 or more is a knock-out", "1")}
          {num(q.stopShips12m, (n) => set("quality", { stopShips12m: n ?? 0 }), "q-stop", "Stop-ships (12 months)", "1 or more is a knock-out", "1")}
          <div className="space-y-3 pt-6">
            {check(q.ppapReady, (b) => set("quality", { ppapReady: b }), "q-ppap", "PPAP ready")}
            {check(q.fieldReturns, (b) => set("quality", { fieldReturns: b }), "q-field", "Field returns / recalls")}
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {num(c.monthlyCapacity, (n) => set("capacity", { monthlyCapacity: n }), "c-cap", "Monthly capacity (units)")}
          {num(c.requiredVolume, (n) => set("capacity", { requiredVolume: n }), "c-req", "Required volume (units / month)")}
          <div className="space-y-1.5">
            <Label>Capacity utilisation %</Label>
            <p className="flex h-9 items-center text-sm">{utilisation == null ? "—" : `${utilisation}%`}</p>
          </div>
          <div className="space-y-3 pt-6">
            {check(c.bcpInPlace, (b) => set("capacity", { bcpInPlace: b }), "c-bcp", "BCP in place")}
            {check(c.singleSite, (b) => set("capacity", { singleSite: b }), "c-site", "Single production site")}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {num(l.onTimePct, (n) => set("logistics", { onTimePct: n }), "l-otd", "On-time delivery %")}
          {num(l.premiumFreightIncidents, (n) => set("logistics", { premiumFreightIncidents: n ?? 0 }), "l-pf", "Premium-freight incidents", undefined, "1")}
          {num(l.leadTimeDays, (n) => set("logistics", { leadTimeDays: n }), "l-lt", "Average lead time (days)")}
          {num(l.requiredLeadTimeDays, (n) => set("logistics", { requiredLeadTimeDays: n }), "l-rlt", "Required lead time (days)")}
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="l-region">Logistics region</Label>
            <Input id="l-region" value={l.region} onChange={(e) => set("logistics", { region: e.target.value })} placeholder="e.g. Pune – Chakan belt" />
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="f-health">Financial health</Label>
            <select id="f-health" className={selectCls} value={f.health} onChange={(e) => set("financial", { health: e.target.value as typeof f.health })}>
              {["STRONG", "STABLE", "WEAK", "DISTRESSED"].map((h) => <option key={h} value={h}>{h[0] + h.slice(1).toLowerCase()}</option>)}
            </select>
            <p className="text-xs text-muted-foreground">Distressed is a knock-out</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-credit">Credit rating band (CRISIL / ICRA / CARE)</Label>
            <select id="f-credit" className={selectCls} value={f.creditRating} onChange={(e) => set("financial", { creditRating: e.target.value as typeof f.creditRating })}>
              {CREDIT_RATINGS.map((r) => <option key={r} value={r}>{r === "NONE" ? "None" : r.replace("_", "/")}</option>)}
            </select>
          </div>
          <div className="space-y-3">
            {check(f.pendingLitigation, (b) => set("financial", { pendingLitigation: b }), "f-lit", "Pending litigation")}
            {check(f.insolvency, (b) => set("financial", { insolvency: b }), "f-ins", "Insolvency proceedings (knock-out)")}
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {check(k.labourCompliant, (b) => set("compliance", { labourCompliant: b }), "k-lab", "Labour compliant")}
          {check(k.childForcedLabour, (b) => set("compliance", { childForcedLabour: b }), "k-child", "Child / forced-labour finding (knock-out)")}
          {check(k.environmentalCompliant, (b) => set("compliance", { environmentalCompliant: b }), "k-env", "Environmental compliant")}
          {check(k.co2Target, (b) => set("compliance", { co2Target: b }), "k-co2", "CO₂ reduction target")}
          {check(k.conflictMineralsDeclared, (b) => set("compliance", { conflictMineralsDeclared: b }), "k-cm", "Conflict-minerals declared")}
          {check(k.blacklisted, (b) => set("compliance", { blacklisted: b }), "k-bl", "Blacklisted (knock-out)")}
        </div>
      )}

      {step === 5 && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="notes">Site visit notes</Label>
              <Textarea id="notes" rows={5} value={data.siteNotes} onChange={(e) => setData((d) => ({ ...d, siteNotes: e.target.value }))} placeholder="Observations from the visit" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="visit">Visit date</Label>
              <Input id="visit" type="date" value={data.visitDate ?? ""} onChange={(e) => setData((d) => ({ ...d, visitDate: e.target.value || null }))} />
            </div>
          </div>
          <RiskPreview result={preview} />
        </div>
      )}

      {error && <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</div>}

      <div className="flex gap-2">
        <Button type="button" variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</Button>
        {step < STEPS.length - 1 ? (
          <Button type="button" onClick={() => setStep((s) => s + 1)}>Next</Button>
        ) : (
          <Button type="button" disabled={pending} onClick={submit}>{pending ? "Submitting…" : resubmit ? "Resubmit for review" : "Submit for review"}</Button>
        )}
      </div>
    </div>
  );
}
