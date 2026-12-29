# Laboratory module

Implemented: catalogue administration, visit-linked doctor orders, specimen tracking, result submission, authorized verification, immutable result versions/amendments and doctor acknowledgement of manually flagged critical results. Production has not been deployed or changed. Opening data and genuine credential-dependent checks remain pending.

## Workspaces

- Administrators open **Laboratory catalogue** from the admin sidebar. They create/edit/deactivate tests, with unique codes, names, specimen requirements, instructions, units and reference-range text. No real test catalogue or clinical ranges are seeded. Version checks reject stale edits. Deactivation blocks new orders while existing orders retain the original test snapshot.
- Doctors open **Laboratory orders and results** from their queue or consultation. They choose an assigned, non-cancelled visit and active test, set routine/clinician-directed urgent priority and submit. Each order is one catalogue test; submit additional orders for additional tests. Requests are idempotent. Repeated clinically required tests remain possible with a new request.
- Laboratory technicians sign in at `/laboratory`. The worklist includes patient/MRN, visit/order, ordering doctor, priority, specimen requirements, stage, label and specimen ID, with attributable event history. Technician access does not grant consultation-note access.
- The sample workflow is `requested → sample_collected → received → processing → completed → verified`. Collection requires explicit identity/specimen confirmation and a unique label/reference; the system also generates a specimen UUID. Processing cannot skip receipt/collection. A reasoned cancellation retains history; rejected specimens can be cancelled with the reason and a separate replacement order issued. Recollection attempts within the same order and barcode hardware integrations are not implemented.
- A technician submits manual result text and a manually assessed critical flag. Completion is not verification. Only an explicitly authorized laboratory verifier may release the saved submitted result. The result field is read-only while awaiting verification, avoiding an unsaved edit being mistaken for the reviewed result.
- Verified versions cannot be updated/deleted. Corrections append a reviewed version with author, timestamp, critical flag and reason; the original remains visible. Cancellation cannot erase a verified result. Lab reads/actions are audited, and stale actions fail rather than silently using refreshed data to overwrite an old form.
- Doctors see verified versions only; unverified result text and its critical flag are excluded by the server/database response. The workspace refreshes every ten seconds and shows an in-app message when a verified result or amendment appears. Critical verified results remain visibly flagged until acknowledged by the currently assigned doctor. An amendment resets acknowledgement. These alerts do not replace direct clinical communication or approved escalation procedures.

## Permissions and persistence

Apply migrations **014 through 017 in order** after the existing 001–013 migrations. All four are applied to the separate `nivarana-hms-test` project (`zsnzismqrjfsfizsrtue`), not production. Migration 014 commits the enum addition before later functions use it; 015 creates the workflow; 016/017 correct variable resolution found during transactional verification. Applied migrations were preserved rather than rewritten.

The new role is `lab_technician`. Verification additionally requires `profiles.can_verify_lab=true`; this does not come from signup metadata or a browser field. Existing profile-update column grants do not permit users to assign their own role or verifier flag. Provision genuine laboratory accounts and verification authority through the hospital's authorized account-management process; no actual staff account or verifier was created in this phase. The permission allows verification, including an authorized technician's own submitted work; an independent second-person policy, if required, needs hospital confirmation before activation.

Catalogue changes are admin-only. Administrators receive catalogue data without lab orders/results. Doctors see orders for visits currently assigned to their active doctor record; reassignment changes access through the existing visit relationship. Cancelled visits are excluded from the doctor's lab workspace. Lab technicians receive the laboratory worklist/results without unrelated clinical consultation content. Reception and patients cannot access these new routes or functions. Results are not automatically published to the patient portal or mixed with patient-uploaded/unverified legacy report summaries.

Configured operation uses transactional Supabase RPCs and authoritative row locks, request IDs and versions. The catalogue/order/result tables have RLS enabled and no direct authenticated read/write grants; result reads use guarded audited functions. Verified versions also have an update/delete rejection trigger. A unique specimen-reference index prevents cross-order label reuse. Clinical results have no automated financial side effects; this module does not add lab billing.

An explicit isolated demo uses the same state/permission rules for local rehearsal; database failures never fall back to it. A timed-out save retains the request payload and locks the form for retry. Polling never replaces entered text or advances its saved version. Successful actions close the selected order so the next action starts from a fresh selection.

## Verification and remaining acceptance

Observed during implementation:

- Seven focused rule tests passed: catalogue permissions/version/code uniqueness/deactivation/snapshot, role isolation, stage ordering, specimen identity/label uniqueness, cross-actor retry conflicts, hidden unverified results, verification permission, preserved amendments, acknowledgement reset and cancellation.
- Rule coverage: **100% lines/functions, 92.31% branches**, not whole-application coverage.
- The laboratory HTTP integration passed across synthetic admin/doctor/technician/verifier/patient sessions. It exercises catalogue creation, idempotent order, collection-to-completion, denial of ordinary-technician verification, hidden unverified text, verifier retry, doctor acknowledgement, correction, admin result isolation and stale writes.
- `supabase/tests/laboratory.sql` passed with rollback-only fixtures: signup cannot grant role/verifier authority, own verifier flag cannot be changed, invalid/stale stages fail, ordinary technician cannot verify, direct result reads are denied, verified text is released once, correction retains versions, admin clinical isolation and immutable result protection. Earlier Phase 2–6 database regressions also passed.
- Database cleanup confirmed zero catalogue/order/result/patient fixtures after rollback. Anonymous RPC execution and direct authenticated order update/result read privileges are denied.

The final production build, standalone typecheck, ESLint and tracked diff whitespace checks passed. The full local suite passed **42 tests**, zero failures/skips. A limited credential-pattern review found no live-key/private-key matches in the reviewed module files; it is not a full security audit. Existing Node module-format warnings remain non-failing. No dependencies were added.

An isolated browser session verified admin catalogue entry/save, doctor visit/test selection and order submission, technician worklist identity, rejection of unconfirmed sample collection, confirmed collection with retained generated specimen ID/label and availability of the received stage. Responsive navigation was exercised; no browser console errors were observed. Browser sessions were signed out, the temporary tab closed and the preview stopped. Result verification/amendments were exercised by HTTP and real database-role fixtures, not claimed as a complete manual browser rehearsal. These tests simulate identities; they do not establish genuine Auth, staff qualification or clinical acceptance.

The opening-readiness manifest now also requires `laboratory_validation` evidence. This remains null: catalogue/ranges, verifier authority, sample/result workflow, escalation and access must be approved by responsible laboratory and clinical reviewers before release. All previously undecided opening fields remain unchanged.

Pending: real laboratory staff/verification assignments, catalogue/specimen/range approval, genuine Auth/session and multi-user rehearsal, clinical result wording, critical escalation/acknowledgement policy, independent-review requirements, capacity and the earlier pilot opening/recovery/print gates. Hospital opening details remain undecided. No real patient specimens or results were entered.

Manual text results are supported; instrument import, analyte-specific structured validation, attachments/report-PDF generation, reference-range interpretation, automatic critical thresholds, SMS/WhatsApp escalation, multi-specimen panels, turnaround analytics, pharmacy/IP and lab charging are outside this implementation. Do not treat the illustrative website's lab descriptions as evidence of those integrations.

## Reproduce

After `npm run build`, run `npm test` (laboratory HTTP uses loopback port 3107). `node --experimental-test-coverage --test scripts/laboratory.test.mjs` measures the laboratory rule module. SQL checks run only against the dedicated hospital test project and roll back their fixtures.

For an isolated browser rehearsal, run `node scripts/laboratory-preview.mjs`. At `http://127.0.0.1:3107/login`, synthetic emails `lab-doctor@example.test`, `lab-tech@example.test` and `lab-verifier@example.test` accept any local-demo password of at least six characters. Admin Console manages the initially empty catalogue. Providers and external Auth are disabled. Stop the preview before `npm test`; do not use these synthetic accounts as opening staff configuration.

Ponytail minimal-change and ECC verification guidance were used; no new dependencies were added. Graphify stopped under its [configuration gate](C:/Users/bylap/.agents/skills/gsd-graphify/SKILL.md), which requires “If the file does not exist: display the disabled message below and **STOP**.” `.planning/config.json` remains absent; no graph/configuration was fabricated.
