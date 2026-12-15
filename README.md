# SupplierShield — Supplier Due Diligence & Risk Assessment

SupplierShield helps an automotive manufacturer vet new suppliers. A field agent registers a supplier and records documents and an on-site assessment. The system then classifies the supplier as **Low / Medium / High** risk and explains why. A procurement manager reviews the result and approves, approves with conditions, rejects, or asks for more documents.

> Built solo in a 5-hour vibe-coding hackathon. All supplier data is fictional.

## Features

- **Three roles:** Field Agent, Procurement Manager and Admin, each with its own navigation and route guards.
- **Supplier registration:** a step-by-step form that works on phones. It checks GSTIN, PAN and CIN (format and checksum) and blocks duplicates.
- **Document verification:** GST, CIN, PAN, Udyam, factory licence, ISO 9001, IATF 16949, ISO 14001, ISO 27001/TISAX, BCP and declarations, with expiry tracking.
- **Explainable risk engine:**
  - *Knock-outs* force a HIGH rating: missing GST or CIN, invalid GSTIN, missing ISO 9001, expired mandatory certificate, blacklisting or insolvency, financial distress, repeated major complaints or stop-ships, child or forced labour findings.
  - *Weighted exposure score* from 1 to 100 across Quality, Delivery, Financial, Regulatory and Environmental & social.
  - *Criticality* (Strategic / Important / Routine) sets the approval level and how often the supplier is reviewed. It never changes the score.
  - *Confidence %* shows how complete and verified the data is.
  - A **"Why this rating"** panel lists every factor and the points it added.
- **Decision loop:** Approve / Approve with conditions / Reject / Request documents, with a mandatory comment. Strategic suppliers rated Medium or High also need a second approval from an Admin.
- **AI summary (Gemini):** a plain-language summary, a recommendation and flags drawn from the agent's notes. The AI **never changes the score or rating**, and the app falls back to a template if Gemini is slow or unavailable.
- **Dashboard:** KPI cards, charts, a risk × criticality heat map, score history and CSV export.
- **Admin:** user management, an editable risk policy (weights, thresholds, required documents per category), second-level approvals and a full audit log.

## Tech stack

Next.js (App Router) · TypeScript · Prisma · Supabase Postgres · NextAuth (Credentials) · Tailwind CSS + shadcn/ui · Recharts · Zod · Vitest · Google Gemini

## Getting started

### Prerequisites

- Node.js 20+
- A Postgres database (the project uses Supabase)
- Optional: a Gemini API key for AI summaries

### Setup

```bash
git clone https://github.com/syedibad52/Diligence-Risk-Assessment-System-.git
cd Diligence-Risk-Assessment-System-
npm install
cp .env.example .env    # then fill in the values
```

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled Postgres connection (port 6543, `?pgbouncer=true&connection_limit=1`) |
| `DIRECT_URL` | Direct Postgres connection (port 5432), used by migrations |
| `NEXTAUTH_URL` | App URL, e.g. `http://localhost:3000` |
| `NEXTAUTH_SECRET` | Random secret: `openssl rand -base64 32` |
| `GEMINI_API_KEY` | Optional. Without it, summaries use the built-in template |

Create the database schema, load the demo data and start the app:

```bash
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Open http://localhost:3000.

### Demo accounts

The seed creates three users. Their password is `Demo@1234`.

| Role | Email |
| --- | --- |
| Field Agent | `agent@demo.com` |
| Procurement Manager | `manager@demo.com` |
| Admin | `admin@demo.com` |

The login page has chips that fill these in for you.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm test` | Run the Vitest suite (risk engine, validators, AI fallback) |
| `npm run lint` | Lint the code |

## Project structure

```
app/(auth)/login/          Login page with demo-account chips
app/(app)/dashboard/       KPIs, charts, heat map
app/(app)/suppliers/       List, filters, registration, detail, assessment, documents
app/(app)/agent/queue/     Field Agent drafts and document requests
app/(app)/admin/           Users, risk policy, approvals, audit log
app/api/                   Auth and CSV export
actions/                   Server actions (all data changes)
lib/risk/                  Pure risk engine and its tests
lib/validators/            GSTIN / PAN / CIN validators and tests
lib/ai/                    Gemini client and fallback summary
prisma/                    Schema, migrations, seed data
docs/                      Implementation plan and open questions
```

## Design principles

- **The risk engine is a pure function.** It makes no database, network or AI calls, so it is easy to test and can run in the browser for a live preview.
- **The risk policy lives in data.** Weights, thresholds and required documents come from the `RiskConfig` table and Admins can edit them.
- **Every server action checks the user's role,** not just the middleware.
- **Every change is audited** in the `AuditLog` table.
- **All input is validated on the server** with Zod.

## Documentation

- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Open questions for judges](docs/JUDGE_QUESTIONS.md)
