# CLAUDE.md — SupplierShield

Supplier due diligence & risk assessment system for an automotive OEM (hackathon build, 5 hours, solo).
Full roadmap: [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md). Open questions for judges: [docs/JUDGE_QUESTIONS.md](docs/JUDGE_QUESTIONS.md).

## Product
- **Users:** Field Agent (visits supplier, enters data) → Procurement Manager (reviews, decides) → Admin (users, risk policy, L2 approvals, audit).
- **Core flow:** register supplier → documents + assessment → automatic risk classification (Low / Medium / High) with explanation → Approve / Approve with conditions / Reject / Request documents.
- Fictional supplier data only. **No Toyota logo, name or trademarks in the UI.** Mention Toyota in the pitch only.

## Stack
- Next.js App Router, TypeScript strict
- Prisma ORM + **Supabase Postgres**
  - `DATABASE_URL` = pooled connection (port 6543, `?pgbouncer=true&connection_limit=1`)
  - `DIRECT_URL` = direct connection (port 5432), used by `prisma migrate`
- Supabase Storage bucket `supplier-docs` (private, signed URLs). Stretch goal only.
- NextAuth (Credentials provider) + bcryptjs, role stored in the JWT session
- Tailwind CSS + shadcn/ui, Recharts for charts, lucide-react icons
- Zod for validation, Vitest for tests
- `@google/generative-ai` (Gemini Flash) for the AI explanation layer
- Deploy: Vercel

## Commands
```bash
npm run dev               # local dev server
npx prisma migrate dev    # apply schema changes
npx prisma db seed        # seed demo users + ~25 suppliers
npx vitest run            # run tests
npm run build             # must pass before every deploy
```

## Structure
```
app/(auth)/login/                 login page with demo-account chips
app/(app)/dashboard/              Manager/Admin KPIs + charts
app/(app)/suppliers/              list, search, filters
app/(app)/suppliers/new/          Field Agent stepper form
app/(app)/suppliers/[id]/         detail, "Why this rating", AI card, decision panel, audit
app/(app)/agent/queue/            Field Agent drafts + DOCS_REQUESTED
app/(app)/admin/{users,risk-policy,approvals,audit}/
actions/*.ts                      server actions (all mutations)
lib/risk/engine.ts                PURE risk engine (+ engine.test.ts)
lib/validators/{gstin,pan,cin}.ts format + checksum validators (+ tests)
lib/ai/gemini.ts                  Gemini summary + note flags, fallback template
lib/auth.ts                       NextAuth config, requireRole()
lib/audit.ts                      writeAudit()
lib/db.ts                         Prisma client singleton
prisma/schema.prisma, prisma/seed.ts
middleware.ts                     route guards per role
```

## Rules (follow strictly)
1. **Vertical slices.** Each slice goes DB → server action → UI → test → commit, and leaves the app deployable. Don't start a slice until the previous one works end to end. Track progress in `docs/IMPLEMENTATION_PLAN.md`.
2. **The risk engine is a pure function.** No DB, network or AI calls inside `lib/risk/`. Input: supplier + documents + assessment + config. Every factor returns `{ category, factor, points, reason }`. Tests sit next to it.
3. **AI never changes the score or the risk level.** Gemini only writes the summary, recommendation text and note flags. It always has an 8s timeout and a templated fallback. Cache the result on `RiskResult`.
4. **Every server action checks the role itself** with `requireRole([...])`. Middleware is not enough.
5. **Every mutation writes an `AuditLog` row** via `writeAudit()`.
6. **Validate all input with Zod on the server.** Run the GSTIN/PAN/CIN validators at registration, plus a duplicate check on GSTIN/PAN/CIN.
7. **Show the problem statement's labels verbatim in the UI:** "Delivery capability", "Quality rating", "Financial stability", "Compliance status", and the KPI cards "Total suppliers", "Approved suppliers", "Pending suppliers", "High-risk suppliers".
8. **Risk policy lives in data.** Weights, thresholds and mandatory docs per category are read from `RiskConfig`. Never hard-code them in the UI.
9. **Secrets** go only in `.env` (gitignored). Keep `.env.example` up to date.
10. **UI:** use shadcn components, no custom design system. The Field Agent form must work at 375px width.
11. **Time-box every slice.** If one overruns by 15 minutes, cut features following the cut list. Never cut a "never cut" item.
12. **Commit after every slice:** `feat(slice-N): <what works now>`.

## Risk model (summary; details in the implementation plan)
- **Knock-outs force HIGH / Red** (modelled on D&B auto-9 overrides): missing GST or CIN/business licence, invalid GSTIN, missing ISO 9001, expired mandatory cert, blacklisted or insolvency, financial health DISTRESSED, ≥3 major complaints or ≥1 stop-ship in 12 months, child/forced labour finding.
- **Weighted exposure score 1–100** (higher = riskier, SAP Ariba style). Default weights: Quality 25, Operational/Delivery 25, Financial 20, Regulatory & legal 15, Environmental & social 15.
- **Bands:** ≤30 LOW (Green), ≤60 MEDIUM (Amber), >60 HIGH (Red). Admin can edit them.
- **Criticality** (STRATEGIC / IMPORTANT / ROUTINE) comes from category, single-source flag and spend. It never changes the score. It sets L2 approval (STRATEGIC + MEDIUM/HIGH) and the review cadence (HIGH 3 months, MEDIUM 6, LOW 12).
- **Confidence %** is the share of scoring fields filled in and verified. Below 70%, show a warning and don't recommend approval.

## Never cut
3-role login · knock-outs + weighted score + "Why this rating" panel · approve / reject / request-docs loop · dashboard counts · search + filters · GSTIN validation.

## Cut order if behind
file upload → CSV export → score history chart → L2 approval (keep the criticality badge) → heat map → admin users page.
