# Nivara Hospital — Website, Patient Portal & Admin Console

A multi-specialty hospital web platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **GSAP + Lenis**, **Border Beam**, **Recharts**, **Supabase PostgreSQL / Auth / Storage (RLS)**, and **Razorpay Test Mode** server-side payment verification.

## Folder Structure

```text
nivara/
├── public/
│   ├── images/                # Local architectural & doctor portrait photography
│   └── logo/                  # nivara-logo.svg (exact folded N-cross brand mark)
├── supabase/
│   ├── migrations/            # 001_initial_schema.sql (18 tables + RLS + atomic booking RPC)
│   └── seed.sql               # Initial seed data for Supabase
├── src/
│   ├── app/                   # Next.js App Router entrypoints (thin route wiring)
│   │   ├── (public)/          # Public website routes
│   │   ├── (auth)/            # Login, register & password recovery routes
│   │   ├── patient/           # Authenticated patient portal routes
│   │   ├── admin/             # Authenticated hospital admin console routes
│   │   ├── api/               # REST API route handlers (delegating to @/backend)
│   │   ├── icon.svg           # Browser tab favicon
│   │   ├── layout.tsx         # Root layout
│   │   ├── robots.ts          # Robots policy
│   │   └── sitemap.ts         # Dynamic sitemap
│   ├── frontend/              # All UI components & styling (@/frontend/*)
│   │   ├── components/        # admin, appointments, common, doctors, homepage, navigation, packages, patient
│   │   └── styles/            # globals.css
│   ├── backend/               # All server logic, data, auth & integrations (@/backend/*)
│   │   ├── auth/              # session.ts (Supabase Auth + HMAC session fallback)
│   │   ├── data/              # store.ts, seed.ts
│   │   ├── payments/          # razorpay.ts (order creation + signature/webhook verification)
│   │   ├── supabase/          # client.ts, server.ts
│   │   └── validations/       # index.ts (Zod schemas)
│   ├── lib/
│   │   └── utils.ts           # Shared pure formatters (cn, formatINR, formatDate, slugify)
│   └── types/
│       └── index.ts           # Shared TypeScript interfaces
├── .env.example
├── package.json
└── tsconfig.json
```

> **Note:** Next.js App Router requires `src/app/` to hold route files (`page.tsx`, `layout.tsx`, `api/**/route.ts`) for routing and Vercel deployment compatibility. All presentation modules live cleanly under `src/frontend/` and all backend logic lives under `src/backend/`.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For an isolated demo walkthrough, build the app and run `npm run phase1:serve`. Quick portal access is enabled only in this explicit demo environment. Operational use requires Supabase configuration.

## Production Configuration (Supabase & Razorpay)

Configured operational routes use Supabase records and per-user database permissions. Database failures do not fall back to JSON. See the [Phase 2 report](docs/phase2-shared-records.md) for verified behavior and pending checks.

1. Copy `.env.example` to `.env.local` and fill in your credentials.
2. Apply the SQL files in `supabase/migrations/` in numeric order, beginning with [`001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql). Use migration history to avoid reapplying existing migrations.
3. Run [`supabase/seed.sql`](supabase/seed.sql) for initial records.
4. Configure actual staff, doctors and schedules for the pilot. Keep `NIVARA_ONLINE_PAYMENTS_ENABLED=false` until genuine provider/Auth and reconciliation acceptance is complete. Demo mode never posts provider payments.

## Deployment

Push to GitHub and deploy directly on **Vercel** with the environment variables from `.env.example`.

## Phase 1 regression checks

Run `npm run typecheck`, `npm run lint`, `npm run build`, then `npm test`. Tests use loopback ports 3101 through 3103, disable provider credentials and use disposable records under ignored `data/phase1/`. The existing demo data file is checked for unintended changes.

For a manual walkthrough, use `npm run phase1:serve` after building. Stop it before `npm test` so port 3101 is free. `npm run phase1:database` checks the separate test database using ignored `.env.phase1.local`. The [foundation report](docs/phase1-foundation.md) records scope, observed results and remaining provider setup.

`npm run phase2:database` checks anonymous access boundaries in the separate hospital test project. `supabase/tests/phase2_access.sql` provides transactional database-role checks whose fixtures roll back. Genuine login and provider checks remain pending credentials.

## Reception pilot

Receptionists enter at `/reception` after sign-in. Administrators can open Reception from their sidebar. Staff can search or register a patient, confirm identity and create a walk-in visit in an available slot, or prepare a visit from an online booking. Registration needs no email or portal account. Arrival and queue controls are available at `/reception/queue`, and assigned doctors see their queue at `/staff`.

Apply `005_reception_workflow.sql` after the earlier migrations. The expanded `npm test` covers the reception APIs in an isolated demo, including retries and competing website/reception bookings. `supabase/tests/phase3_reception.sql` checks the real database functions using temporary role fixtures and rolls back its records. See the [Phase 3 report](docs/phase3-reception.md) for acceptance evidence and pending checks.

Apply `006_arrivals_queue.sql` and `007_queue_reschedule_arrival.sql` next. Queues refresh every five seconds, with arrival/reassignment alerts and manual refresh after connection failures. Moves and overrides require reasons, and doctor starts are version checked and limited to one consultation per doctor. See the [Phase 4 report](docs/phase4-queue.md).

For a disposable browser rehearsal after building, run `node scripts/phase4-preview.mjs` with Node 24. This serves synthetic records on loopback port 3104 with generated local-only test sessions under ignored `data/phase1/`. It never connects to Supabase or payment providers. Stop the process when finished. Genuine staff login checks remain pending credentials.

## Clinical consultation pilot

Assigned doctors open notes from `/staff`. Drafts use version checks, finalization locks the original record and completes the consultation, and amendments remain append only. Only separately approved patient-facing text reaches `/staff/consultations/[id]/summary`. Reception and patient portal users cannot read this clinical content.

Apply migrations `008_consultation_workflow.sql` and `009_clinical_history_boundary.sql` after the queue migrations. The latter prevents an old completed consultation from exposing clinical notes finalized later. See the [Phase 5 report](docs/phase5-consultation.md) and [clinician review packet](docs/phase5-clinician-review.md). Clinical template approval remains a release requirement.

After building, `node scripts/phase5-preview.mjs` starts synthetic clinical records on loopback port 3105. The explicit local demo accepts `phase5-doctor@example.test` with any password of at least six characters. Provider credentials are disabled. Stop this preview before `npm test`, which uses the same port for its isolated clinical HTTP check. No genuine Auth acceptance is implied by this demo.

## Consultation billing pilot

Reception and administrators use `/reception/billing` for cash, manually confirmed counter UPI, deferrals, immutable receipt reprints and daily reconciliation in Asia/Kolkata. Administrators can record a refund already processed externally against its original collection. The system does not send refunds. Gross collections, refunds, net collections, outstanding fees and overpayments remain separate. Clinical completion never depends on payment.

Apply migrations `010_billing_ledger.sql` through `013_gateway_retry_projection.sql` in order. The separate hospital test project has these migrations; production has not been changed. Counter actions lock the charge and use request UUIDs, and provider captures deduplicate by both event and payment IDs. A late online capture preserves a real counter collection and exposes the overpayment. The admin dashboard uses actual consultation collections less refunds. Booking payment status views are not reconciliation reports.

Online payment is an explicit activation gate. It requires the flag, Razorpay key/secret and webhook secret, and a server-only Supabase service-role key. Signed-in owners can pay an already booked consultation; guests continue booking with payment at reception. Orders use the stored fee, and browser callbacks require signature verification plus a provider payment fetch before posting. Configure `payment.captured`, `payment.failed` and `payment.authorized` webhooks at `/api/webhooks/razorpay`. Genuine provider and Auth acceptance remains pending; leave the flag false for now.

See the [Phase 6 report and reconciliation procedure](docs/phase6-billing.md). `supabase/tests/phase6_billing.sql` exercises database roles and financial retries using rollback-only fixtures. After building, `node scripts/phase6-preview.mjs` serves disposable synthetic billing records on port 3106; sign in as `phase6-reception@example.test` using any local-demo password of at least six characters. Stop it before `npm test`. The expanded test suite also uses this port and never calls a payment provider.

## Pilot opening and release preparation

Phase 7 tooling and the [operations/rehearsal packet](docs/phase7-operations.md) are available. Fill confirmed, non-secret opening details and reviewed acceptance evidence in `docs/pilot-opening.json`, then run `npm run phase7:readiness`. Exit 2 / `NOT_READY` is expected while hospital decisions and evidence are pending. This check does not deploy or enable payments. The synthetic integrated rehearsal is included in `npm test`; its demo snapshot round-trip does not establish real database restoration. Genuine Auth/provider checks, clinician/staff sign-off, capacity, actual restore and release compatibility remain release gates.

The [HMS expansion report](docs/hms-expansion.md) covers prescriptions/pharmacy, inpatient admissions/beds, assigned nursing/MAR, IP accounting/discharge and the management palette. The public site retains its existing palette. `/pharmacy` and `/inpatient` provide role-specific worklists; `node scripts/hms-preview.mjs` serves a disposable, provider-disabled review fixture on port 3110 after building. Migrations through `027` are applied only to the hospital test project. The opening readiness manifest now includes pharmacy, inpatient/nursing, discharge/accounting and management UI acceptance, all still pending actual hospital approval.

## Laboratory

The [laboratory module](docs/laboratory.md) extends the OP pilot with administrator-managed catalogue, assigned-doctor orders, technician sample tracking, authorized result verification and immutable amendments. Use `/laboratory`; doctor consultation pages link directly to the visit's order entry. Apply migrations 014–017 in order. Laboratory technicians require role `lab_technician`; result verification also requires separately provisioned `can_verify_lab` permission. No real catalogue, reference ranges or staff assignments are seeded. Credential-dependent checks and opening decisions remain pending. Run `node scripts/laboratory-preview.mjs` for a synthetic rehearsal on port 3107; stop it before `npm test`.
