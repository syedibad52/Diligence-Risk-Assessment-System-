// Dev helper: prints engine results for every seed supplier without touching the DB.  npx tsx prisma/preview-scores.ts
import { DEFAULT_RISK_CONFIG } from "../lib/risk/defaults";
import { assessFull } from "../lib/risk/engine";
import { DOC_TYPES, EXPIRING_DOCS } from "../lib/doc-types";
import { EMPTY_ASSESSMENT } from "../lib/risk/assessment-schema";
import { buildGstin, GST_STATE_CODES } from "../lib/validators/gstin";
import { buildAssessment } from "./seed-suppliers";
import { SUPPLIERS } from "./seed-suppliers";

const STATE_CODE: Record<string, string> = Object.fromEntries(Object.entries(GST_STATE_CODES).map(([c, n]) => [n, c]));
const now = new Date();
for (const [i, s] of SUPPLIERS.entries()) {
  if (s.status === "DRAFT") continue;
  const pan = `AB${"CDEFGHJKLMNPRSTUVW"[i % 18]}C${s.name[0].toUpperCase()}1234F`;
  const docs = DOC_TYPES.map((type) => {
    const submitted = !s.missing?.includes(type);
    const exp = s.expiryDays?.[type] ?? (EXPIRING_DOCS.includes(type) ? 300 : null);
    return { type, submitted, expiryDate: submitted && exp != null ? new Date(now.getTime() + exp * 86_400_000) : null, verified: submitted };
  });
  const r = assessFull(
    { supplier: { category: s.category, gstin: buildGstin(STATE_CODE[s.state], pan), state: s.state, pan, singleSource: !!s.singleSource, plannedAnnualSpend: s.spendCr * 1e7 }, documents: docs, assessment: buildAssessment(s, s.city, EMPTY_ASSESSMENT, "2026-01-01") },
    DEFAULT_RISK_CONFIG, now,
  );
  console.log(s.name.padEnd(36), r.level.padEnd(7), String(r.score).padStart(3), r.criticality.padEnd(10), s.status.padEnd(15), r.knockOuts.map((k) => k.code).join(","));
}
