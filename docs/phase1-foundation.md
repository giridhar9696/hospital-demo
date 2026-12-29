# Phase 1 foundation findings

This report preserves the Phase 1 baseline. The user authorized Phase 2 while credential-dependent checks remain pending. The [Phase 2 report](phase2-shared-records.md) supersedes the current-state statements below about JSON-only operational paths and missing ESLint.

Phase 1 is in progress. Local baseline checks and an isolated Supabase project are established. Genuine staff authentication and Razorpay Test Mode verification remain pending. This report records observed behavior and does not certify production readiness.

## Deployment and test environment

- The Vercel production alias is `nivarana-eosin.vercel.app`. Its ready deployment is `dpl_6sKTRwNLVKCmUhs1UMjJ6bKakRoB`, project `prj_1APS7OPugTaJZFSAkqZMuXPKyIxn`.
- Deployment source and local HEAD match commit `4f8012a6aa3639784acdc00cb4b03e0f0ad85cdd` on `main`.
- The current Vercel project environment response is `envs: []` with zero hidden production variables. This observes current project configuration, not a reconstruction of every environment value at the time of the existing deployment.
- Local Node is v24.14.0. The installed production build reports Next.js 15.5.31. `package.json` declares `^15.3.2`.
- The user selected `vyshnavimondi's Org` for a separate hospital test project. Supabase quoted $0 monthly and created `nivarana-hms-test` in `ap-south-1`. The project ID is `zsnzismqrjfsfizsrtue`; `get_project` confirmed `ACTIVE_HEALTHY` before database operations.
- The new project's public schema was empty before setup. The repository's existing migration applied successfully as `phase1_existing_schema_baseline`. The existing fictional SQL seed was then loaded. There are 18 public tables with RLS enabled, 12 departments and six packages. There are no seeded doctors or staff profiles. The `medical-reports` bucket exists with `public=false`.
- The ignored `.env.phase1.local` contains only the test project's public connection credentials, a generated demo signing secret, an isolated demo-data path and empty payment/admin credentials. No production environment configuration was changed.

## Operational data inventory

| Capability | Current implementation | Durable Supabase operational path |
| --- | --- | --- |
| Registration and login | `src/app/api/auth` uses Supabase Auth when configured; otherwise demo profiles/session cookies | Auth calls exist; profile and patient provisioning after signup is absent from the reviewed SQL migration and signup route |
| Session role lookup | `src/backend/auth/session.ts` queries Supabase profiles/patients when configured, then can fall back to the demo cookie | Partial auth integration, with demo fallback still present |
| Patient profile changes | `src/app/api/patient/profile/route.ts` mutates the demo store | Not connected |
| Availability and appointments | `src/app/api/slots`, `src/app/api/appointments` and appointment updates use `src/backend/data/store.ts` | SQL tables and booking RPC exist but the reviewed routes do not call them |
| Patient/admin dashboards | Pages read the demo store | Not connected |
| Reports | Patient and admin report APIs add structured summaries to the demo store | A private bucket is declared, but these APIs do not upload files to it. Private storage access remains untested |
| Payments | Gateway orders/signature helpers exist; appointment/payment records and webhook updates use the demo store | Financial records are not connected to Postgres |
| Packages, feedback, enquiries and content | API routes read or mutate the demo store | Not connected |
| Audit | `appendAuditLog` adds demo entries and keeps only the latest 80 | Database audit table exists but these writes do not use it |

The store reads `data/nivara-demo.json` and caches it per process. Read/parse errors can lead to reseeding, and write failures retain an in-memory result. This implementation does not provide the shared, durable record behavior required by the approved staff pilot.

## Findings that subsequent phases must address

- Demo login lookup does not validate a stored password. Quick access grants the seeded administrator role when Supabase is absent. Session code also has a default demo signing secret and a fallback path. These are baseline demo behaviors, not genuine staff authentication checks.
- Receptionists are included in the broad `isAdminRole` application helper and SQL `is_staff_role` helper. The new staff workspaces need the approved narrower access boundaries.
- The online booking handler currently chooses `paid` from the requested payment method. It does not tie booking confirmation to a persisted, verified collection. The verification route has a demo branch, and the current booking UI does not complete a provider checkout. Provider order creation alone does not establish collection.
- The SQL seed provides department/package content but does not recreate the full TypeScript demo dataset. Its doctors, staff, schedules and patient identity relationships need deliberate setup.
- The baseline migration creates a private bucket but no storage-object access policies. RLS being enabled on a table or a bucket being private is not evidence that the final access rules work.
- `npm run lint` fails because ESLint is not installed. The Next.js configuration skips lint during builds. Passing the build is therefore not a lint result.

These findings were obtained through source/configuration inspection. No authentication or payment bypass was exercised against the deployed site. Production routes and data were not modified.

## Local test setup

`npm run phase1:serve` runs the production build on `127.0.0.1:3101`. Each run uses a fresh directory under ignored `data/phase1/`, a generated session secret, and blank Supabase/payment credentials. Only synthetic data should be entered. The normal `data/nivara-demo.json` remains separate. Stop this server before running `npm test`, which uses the same port.

`npm test` uses the built-in Node test runner and starts/stops its own isolated app instance. It checks provider credential isolation, unique test directories, public page responses, registration, appointment creation, duplicate-slot rejection, patient appointment isolation, demo administrator access and sign-out. It also checks that the default demo file is unchanged. No test dependency was added.

`npm run phase1:database` performs a read-only public-catalogue request against the specific hospital test project. It refuses a different project URL. This is a connectivity/RLS catalogue check, not a staff authentication test.

`npm run phase1:supabase` loads `.env.phase1.local` and starts the app on loopback port 3102 for later genuine-auth verification. Operational data still uses the isolated JSON store until phase 2. Do not interpret this command as a completed database integration.

On this Windows environment, a long-running server started inside the sandbox was reachable by its own test harness but timed out from the browser and separate shell. Restarting the same isolated server outside the sandbox allowed the native Chrome walkthrough to pass. Remote ECC and in-app browser connection attempts were unsuccessful before this recovery.

## Verification evidence

| Check | Result |
| --- | --- |
| Original `npx --no-install tsc --noEmit` baseline | Passed |
| Original `npm run build` baseline | Passed, with lint skipped |
| Build after the optional demo-data-directory change | Passed |
| `npm run typecheck` after changes | Passed |
| Initial `npm test` | Two tests passed; includes the HTTP workflow and original demo-file preservation assertion |
| Final `npm test` after stronger redirect/sign-out assertions | Passed, two tests, zero failures; integration workflow completed in approximately 16 seconds |
| `npm run phase1:database` | Passed outside the sandbox; sandbox run could not resolve the new hostname |
| `npm run lint` | Failed, existing missing ESLint dependency |
| Native Chrome login → booking → portal → logout | Passed with isolated fictional records; confirmation `NVR-24130`, pay at hospital, visible in patient appointments |
| Genuine Supabase staff login and role checks | Pending account provisioning and profile/patient setup |
| Razorpay provider Test Mode | Pending test credentials; no real order or charge created |

## Acceptance status and remaining dependencies

- Operational data inventory and baseline commands are recorded.
- An isolated local regression environment and a separate, healthy Supabase test database exist.
- The existing website booking, demo sign-in and patient access walkthrough passes locally. This is a demo-mode baseline.
- Phase 1 is not fully accepted yet. Test staff accounts with explicit roles and actual provider Test Mode checks are unfinished. The available connector exposes publishable keys but no auth-admin credential for provisioning staff through the supported admin API. No such credential or Razorpay test secret is available locally.
- To finish provider checks, the ignored test configuration needs the test project's auth-admin/service-role credential and Razorpay Test Mode key ID, secret and webhook secret. Secrets should stay in the ignored local configuration. No production keys are needed.
- The current migration lacks the profile/patient provisioning needed by the configured-auth app. That integration belongs to the approved shared-record and access work in phase 2 and must be tracked as a dependency rather than reported as already working.

Graphify was not run. `.planning/config.json` is absent and the invoked skill requires graphify to be explicitly enabled. No graph files or configuration were fabricated.

No production deployment, real patient record, real payment, Git commit or push was performed.
