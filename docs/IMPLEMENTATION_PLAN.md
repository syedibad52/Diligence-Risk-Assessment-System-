# Implementation Plan — SupplierShield (vertical slices)

Each slice is a thin, end-to-end feature: **DB → server action → UI → test → commit → deployable**.
Finish slices in order. Tick boxes as you go. Times are from the hackathon start (0:00).

---

## S0 — Skeleton & deploy (0:00–0:25)
**Goal:** an empty app live on a URL, connected to Supabase.
- [ ] `npx create-next-app@latest . --ts --tailwind --app --eslint --src-dir=false --import-alias "@/*"`
- [ ] `npx shadcn@latest init`, then add: button card input label select textarea table badge dialog tabs form checkbox separator sonner dropdown-menu progress
- [ ] Install: `prisma @prisma/client zod next-auth bcryptjs recharts lucide-react @google/generative-ai` and dev deps `vitest @types/bcryptjs tsx`
- [ ] Create a Supabase project; copy the pooled + direct connection strings into `.env`
- [ ] `prisma/schema.prisma` with `directUrl`, `User` + `Supplier` models and enums
- [ ] `npx prisma migrate dev --name init`
- [ ] `lib/db.ts` Prisma singleton
- [ ] `.env.example`, `.gitignore` covers `.env`
- [ ] Push to GitHub, import into Vercel, set env vars, deploy
- **Done when:** the live URL renders and the tables exist in Supabase.
- Commit: `feat(slice-0): skeleton deployed`

## S1 — Auth & roles (0:25–0:55)
**Goal:** 3 demo users log in, and each sees only their own area.
- [ ] `lib/auth.ts`: NextAuth Credentials, bcrypt compare, `role` + `id` in the JWT/session callbacks
- [ ] `requireRole(roles[])` helper for server components/actions (redirects or throws)
- [ ] `middleware.ts`: `/admin/*` needs ADMIN · `/dashboard` needs MANAGER or ADMIN · `/agent/*` and `/suppliers/new` need FIELD_AGENT or ADMIN
- [ ] `/login` page + demo chips (agent@demo, manager@demo, admin@demo) that prefill the form
- [ ] `app/(app)/layout.tsx`: sidebar with role-aware nav, user menu, logout
- [ ] `prisma/seed.ts`: 3 users (configure `prisma.seed` in package.json)
- **Done when:** each user logs in and lands on their home page, and forbidden routes redirect.
- Commit: `feat(slice-1): auth + 3 roles`

## S2 — Register supplier → list → detail (0:55–1:25)
**Goal:** a Field Agent creates a supplier, and the Manager can see it.
- [x] `lib/validators/gstin.ts` (15-char regex, mod-36 checksum, state code matches state, embedded PAN), `pan.ts`, `cin.ts` + `*.test.ts`
- [x] `lib/audit.ts` `writeAudit({actorId, supplierId, action, details})`
- [x] `actions/supplier.ts` `createSupplier`: Zod schema, validators, duplicate check on GSTIN/PAN/CIN, status DRAFT, audit
- [x] `/suppliers/new` step 1 "Company & identity": name, contact person, email, phone, registration no (CIN), GSTIN, PAN, Udyam, business category, city/state/country, years in business, annual turnover, planned annual spend, single-source flag
- [x] `/suppliers`: basic table (name, category, location, status, risk)
- [x] `/suppliers/[id]`: profile card
- **Done when:** an invalid GSTIN is rejected with a clear message; a valid supplier appears in the manager's list; an audit row exists.
- Commit: `feat(slice-2): supplier registration`

## S3 — Documents + knock-out classification (1:25–1:55)
**Goal:** the first working risk classification, with reasons.
- [x] `Document` model (type, submitted, number, issueDate, expiryDate, verified, fileUrl?) + `RiskResult` + `RiskConfig` models, then migrate
- [x] Stepper step 2 "Document verification": GST, CIN/business licence, PAN, Udyam, factory licence, ISO 9001, IATF 16949, ISO 14001, ISO 27001/TISAX, BCP, substances-of-concern declaration, anti-bribery declaration
- [x] `lib/risk/engine.ts` v1: `assess(input, config)` → knock-outs (missing GST/CIN, invalid GSTIN, missing ISO 9001, expired mandatory cert), `missingDocs`, `expiringDocs` (<60 days)
- [x] `lib/risk/engine.test.ts`: missing ISO 9001 → HIGH; expired IATF on SPARE_PARTS → HIGH; complete docs → no knock-out
- [x] Seed default `RiskConfig` (weights, thresholds, mandatory docs per category)
- [x] Detail page: risk badge + reason list (knock-outs in red), doc checklist with expiry badges
- **Done when:** the tests pass, and a supplier with missing docs shows HIGH with readable reasons.
- Commit: `feat(slice-3): documents + knock-out engine`

## S4 — Full assessment + weighted engine (1:55–2:50)
**Goal:** the complete scoring model and the "Why this rating" panel.
- [x] `Assessment` model (history kept), then migrate
- [x] Stepper sections. Each shows the PDF label as its subtitle:
  - **Quality — "Quality rating":** quality rating 1–5, defect PPM, complaints (12m), major complaints (12m), stop-ships (12m), PPAP ready, field returns/recalls
  - **Production & capacity — "Delivery capability":** monthly capacity, required volume, capacity utilisation %, BCP in place, single site
  - **Logistics & delivery — "Delivery capability":** on-time delivery %, avg lead time vs required lead time, premium-freight incidents, logistics region
  - **Financial — "Financial stability":** STRONG/STABLE/WEAK/DISTRESSED, credit rating band (CRISIL/ICRA/CARE or none), pending litigation, insolvency proceedings
  - **Compliance & E&S — "Compliance status":** labour compliant, child/forced-labour finding, environmental compliant, CO₂ target, conflict minerals declared, blacklisted
  - **Site visit notes:** free text + visit date
- [x] Engine v2: category sub-scores (0–100) × weights → exposure score 1–100; bands from config; the remaining knock-outs (blacklisted, insolvency, DISTRESSED, ≥3 major complaints, ≥1 stop-ship, child labour); criticality; confidence %; nextReviewDate; recommendedAction
- [x] Tests: clean supplier → LOW; 78% OTD + 900 PPM → HIGH by score; great metrics + expired IATF → HIGH by knock-out; borderline → MEDIUM; weights sum to 100
- [x] Live risk preview on the last step (call the engine client-side, since it's pure)
- [x] Submit → save Assessment + RiskResult, update supplier score/level/criticality, status PENDING_REVIEW, audit
- [x] Detail "Why this rating": score gauge, traffic light, confidence, per-category bars, factors sorted by points, knock-out banner
- **Done when:** all engine tests pass and the breakdown renders for a submitted supplier.
- Commit: `feat(slice-4): full assessment + weighted engine`

## S5 — Decision loop (2:50–3:20)
**Goal:** the Manager decides and the loop back to the agent closes.
- [x] `Decision` model, then migrate
- [x] `actions/decision.ts`: APPROVE / APPROVE_WITH_CONDITIONS (conditions + due date) / REJECT / REQUEST_DOCS (pick missing docs). Comment is mandatory. STRATEGIC + MEDIUM/HIGH approval → PENDING_L2. Audit everything
- [x] Decision panel on the detail page (Manager/Admin), showing recommendedAction as a hint
- [x] `/agent/queue`: drafts + DOCS_REQUESTED with requested docs highlighted → edit → resubmit (re-runs the engine, status back to PENDING_REVIEW)
- [x] Audit timeline on the detail page
- **Done when:** request docs → agent fixes → re-score → approve works end to end, with every step in the audit log.
- Commit: `feat(slice-5): approval workflow`

## S6 — AI layer (3:20–3:40)
**Goal:** plain-English explanation + red flags from the notes.
- [x] `lib/ai/gemini.ts`: Gemini Flash, JSON response schema `{summary, recommendation, conditions[], noteFlags[{text, category, severity}]}`, 8s timeout
- [x] `fallbackSummary(engineResult)`: templated text from the top factors
- [x] Call it on submit/resubmit and cache it in `RiskResult.aiSummary` / `aiFlags`
- [x] AI card on the detail page: summary, recommendation, and "AI-detected concerns – manager review" (labelled clearly as not affecting the score)
- **Done when:** it works with `GEMINI_API_KEY`, and the fallback renders when the key is removed.
- Commit: `feat(slice-6): gemini explanations`

## S7 — Dashboard + search/filter (3:40–4:05)
**Goal:** a manager's overview, plus finding suppliers fast.
- [x] `/dashboard` KPI row: **Total suppliers, Approved suppliers, Pending suppliers, High-risk suppliers**, plus Docs requested, Reviews due
- [x] Risk distribution donut, suppliers by category bar, certs expiring in 30 days list, recent activity (from AuditLog)
- [x] `/suppliers`: search (name / GSTIN / CIN) + filters (category, risk level, approval status, criticality) via URL search params; traffic-light badges
- **Done when:** the counts match the DB and the filters combine correctly.
- Commit: `feat(slice-7): dashboard + filters`

## S8 — Admin (4:05–4:20)
**Goal:** risk policy that can change without code, plus governance.
- [x] `/admin/risk-policy`: weight inputs (must total 100), band thresholds, mandatory docs per category → save to `RiskConfig` (audited)
- [x] `/admin/approvals`: PENDING_L2 queue → final decision
- [x] `/admin/users`: list users + change role
- [x] `/admin/audit`: filterable audit log
- **Done when:** a changed weight affects the next assessment's score, and the L2 flow works.
- Commit: `feat(slice-8): admin`

## S9 — Seed, prod, rehearse (4:20–4:50)
- [x] Seed ~25 fictional suppliers (Pune, Chennai, Gurugram, Bengaluru, Hosur) scored by the real engine:
  - clean LOW strategic electronics → APPROVED
  - ISO 9001 without IATF → CONDITIONAL (development plan)
  - HIGH by score (78% OTD, 900 PPM, 4 premium-freight incidents)
  - HIGH by knock-out only (great metrics, expired IATF)
  - DOCS_REQUESTED, PENDING_L2, and some certs expiring in under 30 days
- [x] Risk × criticality heat map (if time)
- [ ] `npm run build` ✅, deploy (pending), run the seed against prod ✅ (Supabase)
- [ ] Click through all 3 roles on the live URL; confirm role guards
- Commit: `feat(slice-9): demo data + prod`

## S10 — Buffer / stretch (4:50–5:00)
- [ ] Rehearse the demo script (below)
- Stretch, only if ahead: Supabase Storage upload per document · ~~CSV export of filtered list~~ ✅ · ~~score history chart~~ ✅

---

## Demo script (3 minutes)
1. **Field Agent:** register "Apex Brake Systems" (spare parts, single source). A mistyped GSTIN gets caught. Expired IATF + note "two key customers left last quarter." Live preview shows Red.
2. **Manager:** dashboard counts updated → detail: HIGH, knock-out "IATF 16949 expired", category breakdown, confidence %, and Gemini flags the customer-loss note.
3. Request Docs → agent fixes the cert → resubmit → MEDIUM → STRATEGIC, so it goes to Admin L2 → approve with conditions ("BCP within 60 days"). The audit trail shows the full chain.
4. **Admin:** change a weight on the risk policy → "policy changes without code."

## Verification checklist
- [x] `npx vitest run` is green (engine + validators)
- [ ] Dashboard counts match the seed mix
- [x] An agent can't open `/dashboard` or `/admin/*`; a manager can't open `/admin/*`
- [ ] Without `GEMINI_API_KEY`, the fallback summary shows
- [ ] The full demo script runs on the live URL
