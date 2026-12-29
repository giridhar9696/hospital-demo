# Phase 2 shared records and access

Phase 2 code and schema foundations are implemented. The separate Supabase test project has migrations 002 through 004 applied. Local checks, database policy tests and a concurrent booking check pass. Genuine staff-login, email confirmation and payment-provider checks remain pending credentials at the user's request. Nothing has been deployed to production.

## Application changes

- Operational reads and writes use the caller's Supabase session and database policies when configured. Public pages, booking, profiles, reports, package reservations and administrative data use the shared records. Server callers now await these operations.
- JSON persistence and quick-access sessions require `NIVARA_DEMO_MODE=true`, no Supabase configuration, and a generated demo secret. Vercel production disables this mode. Database errors do not switch to JSON or create successful demo transactions. Public illustrative copy can still render without an operational database.
- Registration provisions a patient profile and patient record through an Auth database trigger. User-controlled signup metadata cannot select a staff role. Email confirmation requirements are reflected in the registration response and interface.
- Receptionist access is separate from administrator access. Doctor and receptionist accounts route to `/staff`, which currently provides an account landing page. Full reception and clinical workspaces belong to later phases.
- Missing patient profiles no longer fall back to the first patient in the store.
- Both authenticated and guest website bookings use one atomic database function. The function validates the doctor, department and available slot, derives the fee and financial state, and creates a linked payment reference in the same transaction. Guest bookings create an unlinked patient record and never attach to an existing patient based only on an email match. Verified linking remains reception work for phase 3.
- Cancellation preserves financial entries and releases the slot. Arbitrary consultation completion and refund claims through the old appointment endpoint are disabled outside the isolated demo.
- Real online checkout and payment posting return an explicit unavailable response until phase 6's verified integration. The website offers pay-at-hospital in database mode. This prevents the earlier simulated flow from being presented as real payment collection.

The shared database reader currently assembles the existing page data shape using several RLS-filtered queries. It preserves the existing page/component structure. It is not a tuned reporting interface, and volume/performance checks remain assigned to phase 7.

## Database changes

| Migration | Purpose |
| --- | --- |
| `002_shared_records_and_access.sql` | Optional portal identity for walk-ins, patient MRN sequence, visits, clinical notes/amendments, charges/collections/refunds, signup provisioning, narrower RLS, auditing and transactional booking/cancellation/visit functions |
| `003_master_data_integrity.sql` | Atomic doctor/schedule creation, authoritative package identity/fees and additional change auditing |
| `004_audited_report_access.sql` | Audited report reads and protection of clinical amendments |

Clinical note reads require the currently assigned doctor and produce an audit entry. Reception and administrative roles have no clinical read/edit grant. Assigned doctors and patients can read permitted existing report summaries through audited functions. Direct report and note reads are denied. Finalized notes cannot be overwritten, and amendments are append only. Ordinary staff cannot update or delete audit entries.

The new financial tables use integer paise. Legacy appointment/payment amounts remain integer INR to preserve current interfaces. Phase 6 must map those units explicitly when it adds collection posting. New collections and refunds cannot be written directly by ordinary authenticated clients at this stage.

The schema establishes relationships and permissions for later workflows. It does not deliver note editing, clinical finalization screens, counter collection screens or refund execution in this phase.

## ESLint repair

Installed ESLint 9, `eslint-config-next` matching the installed Next.js 15.5.31 line, and the flat-config compatibility package. `eslint.config.mjs` enables Next.js Core Web Vitals and TypeScript rules and ignores generated/runtime files. The App Router root layout alone excludes the Pages Router custom-font rule because its font links apply to all routes. There is no global lint suppression.

Removed `ignoreDuringBuilds` from Next.js configuration, so builds now include lint checks. `npm run lint` and the production build pass.

## Verification

| Check | Observed result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed with no errors or warnings |
| `npm run build` | Passed, including lint and type checks |
| `npm test` | Six tests passed, zero failures |
| `npm run phase2:database` | Public catalogue/availability work; anonymous sensitive-table and clinical-RPC access is denied |
| `supabase/tests/phase2_access.sql` | Passed in the test project; fixture transactions rolled back |
| Concurrent public booking requests | One HTTP 200 and one HTTP 400 conflict; exactly one appointment and one pending payment reference |
| Fixture cleanup | Verified zero test patients, doctors, appointments and payments afterward; 12 departments and six packages retained |

The six local tests cover the isolated baseline workflow, environment isolation, role entry points, explicit demo opt-in and visible failures for absent/unreachable database configuration. The runtime emits a Node module-format detection warning when importing TypeScript for a unit test. This is separate from ESLint and does not fail the tests.

The transactional SQL tests exercise signup provisioning, metadata role escalation rejection, patient identity protection, cross-patient isolation, slot uniqueness, visit idempotency, receptionist/admin separation, immutable final notes, audited clinical/report reads, doctor reassignment, package tariff enforcement and payment-preserving cancellation. They simulate authenticated roles through the database connection and are not evidence that genuine Auth login or email delivery has been exercised.

The concurrency check used a named fictional doctor in the separate project and `scripts/phase2-concurrency-check.mjs`, with a public test key and pay-at-hospital requests. The fixture and generated records were removed after the check. The script is deliberately outside `npm test` because it requires controlled database fixture setup and cleanup.

## Remaining checks

- Genuine patient/staff sign-in, session refresh and email confirmation remain pending test credentials. No production credentials are required for these checks.
- Actual Razorpay Test Mode checkout, callbacks and reconciliation remain pending credentials and the planned phase 6 integration.
- A full empty-database replay of all migrations in one run was not performed. The existing initial schema was applied to the new test project in phase 1, followed by the incremental phase 2 migrations. Existing department/package content survived the upgrade.
- Reception UI, arrival alerts, consultation editing/printing and financial posting remain in phases 3 through 6.
- `npm audit` reports three existing production dependency findings involving Next.js/PostCSS and Zod. The suggested automatic fixes require major upgrades. They were recorded rather than introduced into this phase's change. The audit also reported ESLint 9 as deprecated; that version was selected for compatibility with Next.js 15's supported configuration.

The approved [implementation plan](../HMS-IMPLEMENTATION-PHASES.md) retains its credential-dependent checks. No Git commit, push, production deployment, real patient record or real charge was made.
