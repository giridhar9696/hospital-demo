# Phase 7 — Pilot rehearsal, recovery and release preparation

Status: technical preparation implemented; operational acceptance and release **pending**.

## Opening setup and readiness gate

`docs/pilot-opening.json` records the opening cohort, ownership, volume/recovery targets and acceptance evidence. Unknown values intentionally remain null or empty. Do not put passwords, keys, patient details or clinical content in this tracked file. Use role/owner labels and protected evidence references.

Run `npm run phase7:readiness`. Exit 0 means all required documentation fields are populated; exit 2 means NOT_READY; exit 1 means invalid/unreadable JSON. The command does not connect to external services, configure staff, grant permissions, activate payments or deploy anything. It checks evidence structure, not whether a reviewer actually performed the referenced check. Hospital/release owners must review evidence before release.

Doctor entries use `{ "name": "approved doctor name", "department": "confirmed department", "fee_paise": 100000, "schedule_reference": "protected approved schedule reference" }`. This example is a format, not opening data. Each evidence item needs `{ "status": "passed", "reviewer": "responsible reviewer", "date": "YYYY-MM-DD", "reference": "protected evidence reference" }`. Keep an item null until it actually passes; never convert a credential-dependent pending check into passed based on synthetic tests.

The user has not confirmed departments, staff, opening volume, recovery targets or owners. No actual opening configuration has been applied. Genuine Auth/provider checks remain pending as previously requested. `NIVARA_ONLINE_PAYMENTS_ENABLED` remains false by default.

## Rehearsal packet

Run against a separate test environment with synthetic patients only. Record date, build/commit, migration versions, named roles, actual outcome, defects and reviewer for each row. Existing automated checks provide supporting evidence; every staff acceptance row below is still pending.

| Scenario | Expected result | Reviewer / evidence |
| --- | --- | --- |
| Walk-in without email | Register/find patient, confirm identity, allocate available slot, prepare visit with stable MRN. | Reception; pending |
| Online booking and returning patient | Find booking, explicitly confirm/link identity, prepare one visit; similar phone/name never silently merges records. | Reception; pending |
| Competing bookings and retries | One slot reservation; failed request retains form; retry recovers saved result without duplicate visit. | Reception + test operator; genuine sessions pending |
| Arrival and doctor handoff | Confirm arrival once; correct assigned doctor sees alert and saved waiting list. | Reception + doctor; genuine sessions pending |
| Late/absent/urgent/reassigned patient | Preserve original timing; reasoned next-slot/skip/priority/reassignment; no duplicate active consultation. | Reception + doctor; pending |
| Connection interruption and missed alert | Visible stale/error state; reconnect/manual refresh restores authoritative queue; check saved state before retrying. | Staff + support; pending |
| Consultation draft and competing save | Correct patient/history; saved draft recovers; stale write rejected without discarding entered text. | Doctor; pending |
| Finalize, amend and print | One finalized record/completion, original immutable, attributed amendment, no internal content printed. Review paper pagination and identifiers. | Clinician; pending |
| Fee deferral | Recorded reason and outstanding balance; doctor can complete care without collection. | Reception + doctor; pending |
| Cash / confirmed counter UPI | Correct amount/method/actor/reference, one receipt, explicit UPI verification, repeat full collection rejected. | Reception; pending |
| Gateway success/failure/delay/lost callback | Only verified capture posts; pending/failed distinguishable; safe retries; reconcile unresolved order before another payment. | Billing/admin; test credentials pending |
| Online capture after counter collection | Preserve both receipts, expose overpayment, arrange external refund and record against original collection. | Admin; provider acceptance pending |
| Refund and reconciliation | Reception denied refund; admin records completed external refund within original balance; gross/refund/net/outstanding match entries. | Admin + reception; pending |
| Access boundaries | Reception/admin/patient/unassigned doctor denied clinical content; patients isolated; no self-registration staff escalation. | Release owner; genuine Auth pending |
| Daily close and external services | Match drawer/account/provider, review deferrals/overpayments and unresolved orders; document lab/pharmacy/IP handoff outside pilot. | Admin + hospital owner; pending |

Use [clinician review](phase5-clinician-review.md) and [daily reconciliation](phase6-billing.md#daily-reconciliation-procedure) alongside this packet. Printouts must be reviewed on the hospital's intended printer; HTML verification alone does not close that gate.

## Recovery rehearsal — actual database gate still pending

Do not restore over production or the only copy of records. The recovery owner must obtain an authorized backup and a separate empty recovery environment. Keep backup files and evidence containing patient data out of this repository and test transcripts.

1. Agree recovery time (RTO), permitted data loss (RPO), retention, backup ownership, access and recovery-environment destination. Record approved values in the opening file. Do not infer them from a provider plan.
2. In a dedicated synthetic source environment, prepare representative linked patient/appointment/visit records: draft/final notes, amendments, charge, cash/UPI collections, refunds, deferrals, audit events and bound gateway/event records. Include an unpaid completed visit and overpayment case. Include Auth identity links and any actual private report objects separately from database metadata.
3. Capture a protected baseline: row counts, IDs/relationships, financial sums, receipt snapshots, finalized content/amendment hashes, policy/function definitions, migration list and backup timestamp. Do not log clinical payloads or keys.
4. Restore the authorized database backup into the separate destination using the approved operator/provider process. Restore required private objects and account dependencies separately when they are not included. Record actual start/end time and data-loss boundary.
5. Compare baseline and restored counts, references, final-note/amendment integrity, gross/refund/net/overpayment balances and immutable receipt snapshots. Verify no orphaned links. Using genuine test accounts, check allowed reads and denied direct clinical/financial writes; test queue recovery, draft read, approved summary and receipt reprints.
6. Do not replay restored gateway events against real payment services. Keep online activation disabled and outbound integrations isolated. Verify event/payment deduplication only with synthetic fixtures.
7. Have the recovery owner review discrepancies and measured RTO/RPO before recording evidence. Dispose of the recovery copy through the authorized retention process only after approval.

The automated Phase 7 serialization rehearsal tests only an isolated demo snapshot. It is **not** a PostgreSQL, Auth or object-storage backup/restore test. A real restore has not been performed in this phase.

## Downtime procedure to agree with staff

When records cannot be saved, stop claiming success and do not switch to demo storage. Ask support to establish the affected environment and incident owner. Staff follow the hospital-approved temporary paper/documentation process with a temporary reference, patient identity confirmation, timestamps, assigned clinician and accountable author. Clinical escalation follows hospital protocols.

For uncertain payments, inspect existing receipts/account/provider evidence before collecting again. Keep cash/UPI evidence and external refunds separate. After recovery, the nominated staff member reconciles temporary references against existing patients/visits, avoids duplicate bookings/collections, enters attributable records/amendments and has a second reviewer confirm discrepancies. Record clinical occurrence times separately from later electronic entry times; never falsify system timestamps. Agree details and service handoffs with the hospital before opening.

## Capacity and release gates

Do not invent an opening throughput target. Once daily volume and peak users are confirmed, rehearse the expected peak and agreed margin in a dedicated test environment. Measure queue/booking/consultation/billing latency, errors, competing writes and reconnect behavior against hospital-approved thresholds. Include historical record growth: current page readers load pilot records in full. No capacity acceptance or scale guarantee is claimed.

Before rollout:

1. Review/version all local changes. Record immutable release commit/artifact, migration hashes, actual previous production deployment, configuration **names**, target environment and release/support owner. Current known baseline is commit `4f8012a6aa3639784acdc00cb4b03e0f0ad85cdd`, deployment `dpl_6sKTRwNLVKCmUhs1UMjJ6bKakRoB`; reverify before release. Current pilot changes are uncommitted.
2. Review known dependency findings and unresolved defects with explicit disposition. Run build, typecheck, lint, full tests and the database regression scripts against dedicated test resources. Review all readiness evidence; a populated JSON file alone is not permission to deploy.
3. Rehearse additive migration application and app-version compatibility in the recovery/test environment. Verify the chosen rollback app can preserve/read new patient, clinical and financial records. Do not assume the old website supports the new pilot tables or permission changes.
4. Revert application code only to the verified compatible artifact if needed; never erase collections, finalized notes, amendments or new patient records to make an old version work. If compatibility is uncertain, pause writes through the agreed operational procedure and reconcile before resuming. Do not use destructive down migrations as a routine rollback.
5. Obtain hospital/staff/clinical/release sign-off, train the agreed cohort, and then authorize a controlled rollout. Keep lab/pharmacy/IP handoffs explicit. Watch errors, conflicts, queues, unresolved payments and reconciliation before widening use.

No release, provider activation, genuine account provisioning, production mutation or Git commit is performed by the Phase 7 preparation tooling.

## Technical verification

The new integrated synthetic test crosses queue, clinical finalization and billing boundaries: arrival/start, deferred care completion, immutable patient-facing summary, cash receipt replay after serialization and separate external refund. Existing API tests continue covering registration, online/walk-in bookings, permissions and exception paths. New readiness tests ensure missing setup and unreviewed/invalid-dated evidence cannot satisfy the documentation gate.

Verification completed: production build, standalone typecheck, ESLint and tracked diff whitespace checks passed. The full isolated suite passed **34 tests**, zero failures/skips. The new readiness module measured **86.96% lines, 95.24% branches and 100% functions**; this is not whole-application coverage. A limited credential-pattern scan of Phase 7 files found no live-key/private-key patterns; it is not a full security audit. The opening manifest correctly returns `NOT_READY` with 20 missing setup/evidence items after laboratory validation was added. No new database migrations were needed and no real database restore was run. Existing non-failing Node module-format warnings remain.

Operational acceptance remains pending regardless of those automated results. No new browser workflow was introduced or claimed as staff acceptance. Existing registration/booking/clinical/billing HTTP regression checks ran against isolated synthetic data with providers disabled.

Graphify stopped at the [skill configuration gate](C:/Users/bylap/.agents/skills/gsd-graphify/SKILL.md): “If the file does not exist: display the disabled message below and **STOP**.” `.planning/config.json` is absent; no graph or configuration was fabricated. Ponytail minimal-change and ECC verification guidance were applied.
