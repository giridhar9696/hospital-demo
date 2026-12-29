# Hospital management expansion

Implementation record, 29 December 2026. This extends the existing outpatient pilot and laboratory workflow. The user-authorized management palette applies to all non-public routes. Production deployment and actual hospital opening acceptance remain separate.

## Delivered workflows

| Area | Implemented behavior | Acceptance evidence |
| --- | --- | --- |
| Management design | Cream `#F1FAEE`, navy `#1D3557`, aqua `#A8DADC`, blue `#457B9D`, red `#E63946`; readable derived text colors, scoped native/shared controls, status labels, charts, active navigation, focus and protected print layouts | Scoped-selector/contrast tests; 44 rendered route checks; desktop and 390px mobile review; public source hash and client-navigation comparison |
| Prescriptions | Administrator medicine catalogue, explicit dose/route/frequency/duration/instructions/quantity, doctor signing, immutable corrections and cancellations, printable signed versions | Rule tests, pharmacy SQL and HTTP role/retry/document checks |
| Pharmacy | Batch/lot/expiry stock receipts, reasoned positive/negative adjustments, partial fulfilment, explicit doctor-approved same-unit alternatives, cumulative issue quantities across corrections, attributable immutable stock ledger | Expiry/identity/quantity/retry tests; competing HTTP requests; database version/immutability checks |
| Admissions | Shared patient and optional matching OP source; responsible doctor, assigned nurses, admission reason, payer and consent-status/document reference | Inpatient rule/SQL/HTTP tests; mismatched source and duplicate active admission rejected |
| Beds | Ward/room/bed catalogue, timed patient reservations/release, occupancy, transfers and retained from/to location history | Database row/unique guards; actual parallel SQL admission race produced one success, one conflict and one occupant; disposable fixtures cleaned |
| Nursing and care | Assigned staff worklists, timed named observations with entered units/scale, progress, medication orders for explicit scheduled occurrences, linked administration/omission, care/procedure/diet tasks, completion, handover and escalation/acknowledgement | Assigned-role, duplicate administration, correction, order-stop and nursing-clearance tests; synthetic browser MAR save verified |
| IP accounting | Whole-paise service/room/pharmacy/lab charges, deposits and receipts, interim statements, concessions, charge/concession reversals, referenced external refunds, payer status, immutable final bill snapshots and per-episode reconciliation | Rule/SQL/HTTP tests for totals, role boundaries, refund limits, stale versions, clearance invalidation, snapshots and reopening |
| Discharge | Signed diagnosis/course/condition/advice, medicines and follow-up; nursing/pharmacy reviews; doctor clinical discharge releases bed independently of outstanding fees; separate billing clearance/account closure | Integrated SQL and HTTP rehearsals; protected summary/statement/receipt access tested |
| Corrections after closure | Administrator can reopen an account with a reason for further ledger entries; clinical discharge and vacant bed remain unchanged; earlier snapshots remain immutable | Rule, SQL and HTTP checks; closed clinical records allow attributable append-only corrections |

No medication doses, automatic substitutions, vital-sign thresholds, treatment recommendations, tariffs or actual opening staff are supplied. Nursing schedules are explicit clinician-entered occurrences. Stopping a pharmacy prescription and stopping a corresponding bedside medication order are distinct recorded actions. Financial entries record hospital-confirmed external funds movement; they do not execute bank transfers or insurer approval.

## Application and persistence

Entry points are `/pharmacy` and `/inpatient`, linked from the relevant staff/admin/reception workspaces. Pharmacists, nurses and billing staff land on their respective worklists. OP and IP prescriptions/laboratory orders use the same shared patient identity and checked encounter assignment. No synthetic IP visits are inserted into the outpatient queue.

The existing Supabase/session architecture is retained. Authenticated RPCs check roles and assignment, use request idempotency and version/row locks, and audit attributable changes. Direct application-role writes to the new clinical/stock/account tables are revoked. Signed prescriptions, care and money movements retain earlier versions instead of being overwritten. Explicit local-demo mode uses disposable JSON; operational persistence never falls back to it.

Migrations `018`–`027` are applied only to the connected **nivarana-hms-test** project. Earlier applied migrations are preserved; subsequent changes use forward migrations. No actual hospital staff permissions were provisioned, and no real patient data or external money was used. The committed concurrency fixtures were removed after verification; rollback-only SQL suites retain no fixtures. Final counts for profiles, patients, prescriptions, IP episodes, care and money records were zero. Direct table writes/clinical reads and anonymous staff RPC execution were denied; the IP sequence permissions were also revoked and rechecked.

## Public-site preservation and UI review

The public route files, root layout, global stylesheet and public components in the captured 25-file baseline remain hash-identical to the start of this design task. Existing earlier-phase working-tree changes were retained. All added style selectors begin with `.management-theme`; standalone reception/staff/lab/pharmacy/IP print routes also have the wrapper. The dark navigation treatment targets `.management-sidebar`, leaving the inpatient worklist readable.

The browser review covered the 12 admin routes; reception/queue/billing and OP receipt; laboratory and pharmacy; doctor queue/consultation/approved summary; prescription print; IP worklist/discharge summary/interim statement/deposit receipt/final snapshot; eight patient sections and six patient report/appointment detail examples; login/register/forgot-password. These 44 route checks had no page overflow at the normal desktop viewport. Additional 390px checks covered IP navigation, nursing observations, pharmacy stock forms and the account statement. Keyboard focus used the scoped blue outline.

The synthetic UI rehearsal posted an OP receipt, a linked nurse administration and a partial medicine issue. The latter changed remaining prescribed quantity from five to three and batch stock from ten to eight, with one issue ledger entry. A fresh public homepage and a client-side return from management had identical body/heading colors and typography, with no management wrapper. Screenshot inspection was performed during review. Native printer and clinician acceptance remain pending.

Final spot-check results and automated totals are recorded in the verification completion section below.

## Verification completion

| Check | Observed result |
| --- | --- |
| `npm run build` | Passed on the final application source |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | 58 passed, zero failures, with two test-file workers |
| Final HMS HTTP recheck | Passed after making the race test retry whichever competing request actually won; cancellation and account reopening included |
| Rule coverage run | 20 passing tests; 100% lines, 86.39% branches across inpatient/laboratory/pharmacy rule modules; inpatient branches 80.95% |
| SQL | Phase 2–6, laboratory, pharmacy and inpatient suites passed; final IP suite also verified raw sequence access denied while guarded writes still worked |
| Actual bed race | One successful admission, one unavailable-bed conflict, one occupant; committed disposable fixtures removed |
| Public preservation | All 25 captured source hashes matched; rendered fresh-page and client-navigation public styles matched, before and after the final polish |
| Browser | 44 route checks plus final spot checks; synthetic receipt/MAR/partial issue/cancellation saved and reviewed; desktop/mobile/focus and protected documents checked |
| Diff | `git -c core.whitespace=cr-at-eol diff --check` passed |

Final browser checks confirmed the older report colors now resolve to navy, derived muted blue and derived dark red; the billing heading is present; administrative IP navigation excludes clinical editing; and a signed cancellation appears beside the preserved earlier prescription and prints as cancelled. The doctor cancellation form and document also fit the 390px viewport. The preview was signed out and closed, temporary browser tabs were closed and the viewport override was reset.

Earlier checks already passed the Phase 2–6, laboratory, pharmacy and inpatient SQL suites; the current inpatient suite additionally covers named observations, stops, transfer locations, concession reversal and account reopening. The real two-query bed race was tested separately. Earlier unrestricted test-file parallelism caused two local Next server startup timeouts; file concurrency is capped at two, while intentional competing HTTP requests remain parallel inside their test.

## Pending acceptance, as requested

`npm run phase7:readiness` stays **NOT_READY**, with 24 pending opening/evidence items. Genuine Supabase Auth and multi-staff sessions, real provider tests/reconciliation, actual DB/Auth/storage restoration, capacity, rollback compatibility, native printer and clinical/pharmacy/nursing/accounting approval remain pending. Confirmed departments/doctors/staff, daily volume, support/ownership, recovery targets and retention/opening policies are not invented.

The four added evidence gates are `pharmacy_validation`, `inpatient_and_nursing_validation`, `discharge_and_accounting_validation` and `management_ui_acceptance`. Local automated or synthetic browser results do not mark actual hospital acceptance as passed.

For a disposable local review, run `npm run build`, then `node scripts/hms-preview.mjs`. It serves a provider-disabled synthetic fixture on `http://127.0.0.1:3110`; the script prints its demo account names. Stop the preview after reviewing. Use genuine test credentials only when the deferred acceptance work is resumed.

## Skills and graph status

Ponytail, ECC verification-loop, awesome-design and design-md were used. The supplied palette supersedes the installed IBM reference colors; the reference informed the enterprise form/table hierarchy. See `DESIGN.md` for the contract.

Graph operations remain disabled because `.planning/config.json` does not exist. The [gsd-graphify skill](C:/Users/bylap/.agents/skills/gsd-graphify/SKILL.md:160) states: “If the file does not exist: display the disabled message below and **STOP**.” No graph or enabling configuration was fabricated. Implementation and direct verification continued within the user's authorization.

No production deployment, Git commit, payment activation or change to the public site's palette was performed.
