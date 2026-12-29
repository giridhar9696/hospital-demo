# OP pilot implementation phases

The user approved this implementation breakdown and its acceptance checks for the [hospital management system brief](./HMS-PLAN.md). Phases 1–6 are implemented. Phase 6 adds counter collections, immutable receipts, external refund recording, deferrals, reconciliation and gated verified online posting; see the [Phase 6 report](./docs/phase6-billing.md). Genuine Auth/provider acceptance, native print review and the prior clinician sign-off remain pending. The original acceptance criteria below remain applicable. Phase 7 technical preparation is implemented; operational acceptance and release remain pending.

Keep the existing Next.js and Supabase application. Separate appointment scheduling, actual visits and financial entries while linking them to the same patient. Use the existing interface components and server patterns where suitable. Lab orders, prescriptions, pharmacy, inpatient care, automated refunds and automatic publication of consultation summaries to the patient portal are outside this pilot.

## Sequence and verification

Follow phases 1 through 7. Phase 2 establishes the shared data and permissions. Reception comes next, then queue management, clinical records and payments. Payments may be developed after phase 3 while clinical work continues if ownership is separate, but release the staff pilot only after every phase passes.

Use small reviewable changes within each phase. Run TypeScript checking and the production build at each integration point, with focused automated checks for permissions, data persistence, concurrent booking, note finalization and payment accounting. Use browser checks for staff workflows, keyboard use and print output. Run full staff rehearsal in phase 7.

The project currently declares `npm run build` and `npm run lint`, but has no test script and no declared ESLint dependency. Phase 1 must establish which checks actually run. `npx --no-install tsc --noEmit` and `npm run build` are proposed baseline commands. No baseline command or acceptance check has been executed as part of this planning work.

## Phase 1 — Confirm the deployed foundation

**Result.** A verified account of the current application and a separate environment for pilot development and testing.

**Work.** Inspect `src/backend/data/store.ts`, `src/backend/auth/session.ts`, API handlers, the Supabase migration and the actual deployment configuration. Inventory operational data paths that currently use the demo store. Confirm the database, authentication, report storage and payment environment. Establish a small regression checklist for existing public booking, patient sign-in and portal access. Record baseline build and type-check results and choose the minimum test setup needed for the pilot.

**Acceptance checks.**

- Document which existing functions use durable storage and which use demo data. Include registration, website bookings, patient profiles and payments.
- A non-production environment uses separate test records and payment test configuration. Test staff accounts have explicit roles.
- Build and type-check outcomes are recorded, including existing failures and their effect on the pilot. The validation commands are reproducible.
- A baseline browser walkthrough covers booking, sign-in and patient access, without creating real charges or changing production patient data.

**Dependency and recovery.** No prior phase. Application behavior stays unchanged during this investigation. Correct configuration in the test environment before proceeding.

## Phase 2 — Establish shared records and access

**Result.** One durable source for patient identity, schedules, bookings and the new staff visit record.

**Work.** Extend the existing Supabase schema with visit, clinical-record and financial structures needed by the agreed pilot. Define their relationships before building screens. Connect shared production data paths to the database, including website registration and bookings, so staff and patients see the same records. Operational paths must not silently fall back to JSON or seeded patient records. Public illustrative content can stay separate. Define reception, assigned-doctor, administrator and patient access at both server and database boundaries. Retain an audit history of clinical access and material changes.

**Acceptance checks.**

- Website and reception use the same patient and booking records. A visit can link to an appointment or originate from a walk-in.
- Saved records remain after process restart and are visible to a second authorized session. A database failure produces a visible error without a success response from demo storage.
- Permission tests cover direct API/database access as well as hidden UI controls. Reception cannot read clinical notes. Administrators cannot edit clinical notes through their administrative role. Patients cannot read another patient's records.
- Staff cannot gain a privileged role through self-registration or profile editing. Production access does not depend on demo authentication.
- An unassigned doctor cannot access another doctor's current visit. Reassignment updates access without changing historical authorship. Viewing and changing clinical records produces attributable audit entries that ordinary staff cannot edit or delete.
- Migrations apply to a clean test database and the existing schema without losing supported records. Changed fields and role requirements are documented.

**Dependency and recovery.** Depends on phase 1. Prefer additive migrations and retain a compatible app release. If a migration fails, stop the rollout and inspect its state before retrying. Keep test data disposable and preserve existing production records.

## Phase 3 — Build reception and visit creation

**Result.** Reception can register or find a patient, handle bookings and walk-ins, and create the correct visit.

**Work.** Add the reception workspace using existing UI components. Support patient search, identity confirmation, registration, doctor/date selection and shared availability. Existing patients can return without creating another patient record. Walk-ins can register without creating a patient portal account. Display scheduled and arrived patients separately and link online bookings to visits.

**Acceptance checks.**

- A walk-in can receive a stable patient ID, available slot and visit without an email-based portal login.
- A booked patient can be found, checked and linked to a visit using the existing patient record. Repeating visit creation does not create another active visit for that appointment.
- Two staff sessions, or staff and a website user, competing for the same slot cannot both reserve it. The unsuccessful attempt shows updated availability.
- Patient matching requires staff confirmation. A shared phone number or similar name does not silently merge patients.
- Existing online booking and patient access still pass the phase 1 regression walkthrough.

**Dependency and recovery.** Depends on phase 2. Keep staff routes unavailable to ordinary users until accepted. On a failed save, preserve entered form data and show a retryable error.

## Phase 4 — Connect arrivals, queue and doctor alerts

**Result.** Reception and doctors see the same scheduled queue and visit status.

**Work.** Add arrival confirmation, waiting and in-consultation states, doctor assignment and in-app arrival alerts. Preserve scheduled order, allocate walk-ins to available slots and implement the agreed late-arrival and override rules. Store status transitions in the database. Treat alerts as a prompt to view the saved queue.

**Acceptance checks.**

- Booking alone does not mark a patient arrived. Reception check-in adds the patient once to the assigned doctor's waiting list.
- Scheduled patients retain their order. A late arrival receives the next available slot while the original booking remains traceable.
- Skipping, moving or reassigning a patient requires a recorded reason. Urgent overrides follow staff direction.
- An absent scheduled patient can be skipped so the next eligible patient proceeds. A pre-consultation cancellation removes the patient from the active queue and releases the reserved slot while retaining visit history and payments for separate refund handling.
- Conflicting actions from two sessions do not start duplicate consultations or lose a reassignment. A stale action requests a refresh or shows the current state.
- In a connected rehearsal, arrival produces an alert in the assigned doctor's session without manual refresh. After disconnecting and reconnecting, the doctor sees the correct saved queue even if an alert was missed.

**Dependency and recovery.** Depends on phase 3. If live updates fail, retain manual refresh of the saved queue. Do not display a successful status change until it is saved.

## Phase 5 — Add clinical notes and the patient summary

**Result.** The assigned doctor can document, finalize and print a consultation.

**Work.** Validate the consultation form with a clinician. Support history and allergies, symptoms, findings, assessment, advice and follow-up. Save drafts against the visit. Finalize with author and timestamp, preserve later changes as amendments and generate a printable patient summary. Restrict who can access notes and finalized summaries.

**Acceptance checks.**

- The assigned doctor can open the correct patient's history, save a draft and recover it after reload. A failed save is visible and does not discard the entered notes.
- Repeated finalization does not create duplicate finalized records. An outdated draft cannot silently overwrite newer content.
- Finalized notes retain their original version. An amendment records its author, time and content.
- Print output contains the correct patient, doctor, visit date, approved summary and follow-up. Drafts and internal-only content are excluded from the patient printout.
- Reception cannot access clinical content through a URL or API. Automatic publication to the patient portal does not occur. A clinician approves the template and sample printout.

**Dependency and recovery.** Depends on phase 4. Keep clinical data if the feature is disabled. For downtime, follow the hospital's agreed temporary documentation procedure and reconcile records on recovery.

## Phase 6 — Complete fees, receipts and reconciliation

**Result.** Each visit has a traceable fee, collections, balance and any refund records.

**Work.** Verify and connect existing Razorpay order and payment confirmation paths. Add cash and manually verified counter UPI entries, receipts, payment deferral reasons and administrative refund recording. Keep payment state separate from clinical completion. Provide a basic daily reconciliation view for collections, refunds and outstanding amounts.

**Acceptance checks.**

- A previously paid online booking shows its verified payment against the visit and cannot be collected again as though unpaid.
- Cash and manually confirmed UPI record amount, method, actor and reference where applicable. A UPI payment is not marked received merely because a reference was entered without staff confirmation.
- Repeated gateway events, double-clicks and retried requests do not duplicate collections or receipts. Failed and pending payments remain distinguishable from received funds.
- If a delayed online capture arrives after a counter payment, retain both actual collections, show the overpayment for administrative reconciliation and keep any refund traceable. Do not discard either payment or hide the extra collection in a zero balance.
- An unpaid or deferred visit retains its outstanding balance while the doctor can document and complete consultation.
- Only authorized administrators can record externally processed refunds. Refunds reference the original collection, cannot exceed its refundable amount and preserve the original receipt. Reconciliation totals match the underlying entries.
- Payment test cases cover success, failure, delayed confirmation and a lost response. Production activation remains subject to verifying actual provider configuration and hospital reconciliation procedures.

**Dependency and recovery.** Depends on phases 2 and 3, with full workflow checks after phase 5. If a provider or request times out, check the existing payment state before retrying. Never erase received payments or fall back to simulated success.

## Phase 7 — Rehearse, prepare recovery and release the pilot

**Current status.** Readiness validation, synthetic integrated rehearsal and the [operations packet](docs/phase7-operations.md) are implemented. Actual opening setup, genuine credential-dependent acceptance, clinician/staff approval, capacity, backup restore, rollback compatibility and release remain pending. Phase 7 is not operationally accepted.

**Result.** Staff can operate the complete pilot and know what to do during an outage or failed release.

**Work.** Configure actual departments, staff, schedules and fees. Select the initial pilot cohort and expected volume. Run staff acceptance sessions, regression checks and capacity tests based on that volume. Verify backups by restoring into a separate environment. Agree a temporary process for service interruption, support ownership and a controlled rollout. Confirm the handoff to services outside the pilot.

**Acceptance checks.**

- Reception, doctor and administrator complete a rehearsal from online booking and walk-in registration through payment, consultation, printout and daily reconciliation.
- Rehearsal covers late arrivals, reassignment, duplicate submissions, missed alerts, payment deferral, refunds, note amendments and connectivity loss.
- Role/access checks, focused automated tests, type checking, production build and the existing public/patient regression checks pass. Any unresolved issue has an explicit disposition before release.
- Backup restoration preserves patient/visit links, finalized notes and financial records. Staff can explain the downtime and recovery process.
- Staff approve their workflows and clinical printout. The hospital confirms actual opening data, pilot scale, later-service handoffs and support arrangements.
- The release has a recorded previous application version and compatible database changes. Reverting the app preserves new patient, clinical and financial entries. If data compatibility fails, pause staff writes and reconcile before resuming.

**Dependency and recovery.** Depends on phases 1 through 6. Begin with the agreed cohort and review issues before widening access. Actual volume and recovery targets must be set before go-live. This plan does not assume a delivery date.

## Review and remaining choices

The approved sequence is incremental. Phases 3 and 4 prove the reception-to-doctor handoff before clinical and payment completion. Phase 7 is the operational release gate.

Opening scale, exact clinical template, production configuration, recovery targets and the hospital's procedure for services outside the pilot remain to be confirmed at their named preparation points. These affect sizing and readiness. The agreed pilot scope is unchanged. The approved cancellation and no-show checks make the staff skip and payment-retention rules explicit.

