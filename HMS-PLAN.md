# Hospital management system

The goal is to extend the deployed Nivarana Hospital website into a hospital management system that supports the hospital’s real patient and staff workflows. The proposal describes a connected OP and IP journey, from reception and consultation through diagnostics, pharmacy, billing, admission and discharge.

The user approved the [implementation phases and acceptance checks](./HMS-IMPLEMENTATION-PHASES.md), then requested implementation through Phase 5. Assigned doctors can now save drafts, finalize consultations, append amendments and open approved patient summaries. Genuine credential-dependent checks and clinician template approval remain pending. The [Phase 5 report](./docs/phase5-consultation.md) records changes, evidence and limitations. Production has not been changed.

## In scope

- Use the existing deployed website and the current Next.js, Supabase and Razorpay project as the starting point. The website’s public pages, appointment booking, patient portal and admin console are already present in the project and visible on the deployed site.
- The first release is an OP staff pilot covering patient registration, arrival, queue handling and doctor consultation.
- Walk-ins and online bookings both enter the staff workflow. Reception confirms arrival before adding the patient to the assigned doctor's waiting list.
- Preserve scheduled appointment order and assign walk-ins to available slots.
- Include consultation fee collection and receipts, with online payment visibility and payments recorded at reception.
- Completing the consultation produces saved clinical notes and a printable patient summary.
- Keep the full proposal as the roadmap for later modules. Their inclusion in later releases still needs confirmation.
- Keep clinical access, audit history, privacy, backups and operational safety in the approach.

## Current findings

- The hospital has not started operations. There is no current reception registration process to replace. An opening setup is needed for actual departments, doctors, schedules and staff accounts. Existing website examples do not establish the opening staff or expected patient volume.
- The deployed site has public department and doctor directories, appointment booking, a patient sign-in and registration path, a patient portal entry, and an admin console entry.
- The local project includes Next.js App Router, Supabase Auth/Postgres/Storage, appointment and payment APIs, patient and admin pages, and a schema with patient, doctor, schedule, appointment, report, payment and audit tables.
- The proposal’s lab worklists, clinical notes, e-prescriptions, pharmacy inventory/dispensing, ward/bed management, nursing observations, medication administration, IP billing and discharge flows are not evident in the current schema overview.
- The local code also has a JSON-backed demo store and broad staff access paths. Production persistence, live environment configuration, and role-specific access are unverified and need review before real clinical use.
- The proposal is a discussion document. It explicitly leaves hospital-specific workflows, integrations and compliance requirements for discovery.

## Deferred decisions and remaining verification

- The user left opening departments, doctor count and expected daily patient volume undecided. Revisit before setting rollout size and capacity test targets. No fixed scale is assumed in this plan.
- Live deployment configuration, database usage and permissions remain unverified. Their review is part of implementation preparation.
- Clinicians need to validate the exact consultation form during pilot preparation. The agreed behavior is saved clinical notes, doctor finalization, amendments and a printable patient summary.
- The pilot workflows, operating defaults and phased implementation approach are approved. Remaining verification is assigned to the preparation and acceptance checks in the implementation plan.

## Approved approach

Treat this as a staged extension of the existing platform, beginning with an OP staff pilot. First confirm the pilot workflow, real staff roles and operational constraints, then verify production persistence and access controls before using real patient data. Build and test a narrow end-to-end OP flow, then expand into any dependent diagnostics, pharmacy and IP workflows the hospital selects. Preserve the public website and patient-facing capabilities as the front door and connect staff operations to a governed patient record.

Prepare the pilot for the hospital's opening. No legacy patient migration is currently planned, based on the hospital having no operating registration process. Confirm whether any pre-opening patient or master data needs importing. Use confirmed hospital data for the opening setup and keep illustrative records separate from operational records. Propose a staff rehearsal with test patients before opening.

### Pilot workflow

Reception finds or registers the patient, creates a visit, assigns the doctor and marks arrival. The doctor sees the waiting patient, opens the visit, records the consultation and marks it complete. The patient record connects successive visits without treating an appointment as the complete clinical record.

Support both walk-ins and website appointments. Reception registers or finds a walk-in patient and creates the visit. For an online booking, reception finds the appointment and confirms the patient and arrival. Both paths then enter the assigned doctor's waiting list. Online booking alone does not mark the patient as physically present. Preserve scheduled order and assign walk-ins to available slots. Apply the agreed exception rules below.

### Consultation fees and receipts

Include basic consultation fee collection and receipts within the pilot, using the existing appointment and payment foundations after verifying them. Reception sees the visit fee and verified online payment status, records a counter payment and issues a receipt without charging an already paid booking again. Include basic payment reconciliation in pilot testing. Apply the agreed payment and refund rules below. Full billing, insurance and inpatient charging remain outside the pilot boundary.

### Scheduled queue

Keep booked appointments in scheduled order and assign walk-ins the next available slot. Only arrived patients appear as waiting. Show scheduled time and arrival time so staff can explain the order. Apply the agreed exception rules below. Propose that slot assignment uses the same availability checks for website bookings and walk-ins so two receptionists or an online patient cannot reserve the same slot.

### Consultation record proposal

Propose a short consultation form covering symptoms, relevant history and allergies, examination findings, assessment or diagnosis, advice and follow-up. The doctor saves a draft, reviews it and finalizes the consultation with their identity and timestamp. Later corrections retain the earlier record through an amendment. Exact fields need doctor review.

The doctor saves clinical notes and produces a printable patient summary with approved consultation and follow-up advice. Digital prescriptions, lab orders and automatic portal publication of the consultation are outside the pilot.

### Agreed operating rules

The user accepted these defaults for the pilot.

- **Queue exceptions.** Reception can skip, reassign or move a patient with a recorded reason. A late arrival takes the next available slot, keeping the original booking history. Clinical staff direct urgent priority changes. The system does not infer urgency.
- **Clinical completion.** The doctor reviews and finalizes the notes before the printable summary is issued. Changes after finalization use dated amendments that preserve the original record. A clinician reviews the proposed consultation form during pilot preparation.
- **Payments.** Support verified website payments, cash and manually verified UPI payments at reception. Record amount, method, staff member and transaction reference where applicable. Normally collect before consultation, with reception able to record a deferral reason and leave the amount outstanding. A pending or deferred amount does not prevent the doctor from documenting care.
- **Refunds.** An administrator processes refunds through the original payment provider or counter process outside the app, then records the reference and amount in the system. Keep collection and refund entries separate. Automated refund execution is outside the proposed pilot.
- **Access and output.** Reception manages demographics, appointments, queue and payments. Assigned doctors can read relevant patient history and author clinical notes. Administrators manage staff, schedules, configuration and reconciliation. Administrative access does not automatically grant clinical editing. Patient summaries are printable after finalization, with automatic portal publication outside the proposed pilot.

```mermaid
flowchart LR
    A[Find or register patient] --> B[Create visit and assign doctor]
    B --> C[Mark arrival and join queue]
    C --> D[Doctor opens consultation]
    D --> E[Record consultation and complete visit]
```

### Technical direction

- Extend the existing Next.js application with reception and doctor workspaces. Reuse existing patient, doctor, department and appointment data where it fits.
- Use one durable database for the pilot. The existing JSON demo store requires replacement in operational paths if the live system still uses it.
- Introduce a visit record linked to the patient, assigned doctor and optional appointment. Store consultation notes against that visit and preserve finalized notes through amendments. Clinicians will validate the exact fields during preparation.
- Define permissions for reception, doctors and administrators before adding clinical records. Review existing broad staff permissions and demo authentication paths.
- Keep the saved queue state authoritative. Propose in-app arrival alerts with a visible queue and refresh/reconnect behavior so staff can still find waiting patients after a missed alert.

### Fit with the proposal and existing project

| Proposal area | Existing project evidence | Pilot treatment |
| --- | --- | --- |
| Registration and appointments | Patient, doctor, schedule and appointment structures; booking pages and APIs | Reuse suitable structures, add reception workflow and shared slot allocation |
| Doctor arrival alerts and consultation | Doctor records exist; dedicated clinical visit workflow is absent from the reviewed schema | Add doctor workspace, visit-linked notes, queue and arrival alerts |
| Consultation payments | Razorpay integration and payment structures exist; live configuration unverified | Verify existing flow and add counter recording, receipts, balances and refund records |
| Lab requests and results | Existing report upload/display is not evidence of specimen tracking and result verification workflows | Later release |
| Prescriptions and pharmacy | No prescription, inventory or dispensing domain in the reviewed schema | Later release |
| IP, nursing and discharge | No admission, bed, vitals or medication administration domain in the reviewed schema | Later release |
| Access and audit | Auth, role and audit structures exist, with broad staff and demo paths | Review and enforce the agreed role boundaries and record access and changes |

Propose retaining Next.js and Supabase as one application with shared patient and visit data. There is no established need for a second backend or separate services for this pilot. Treat an appointment as the scheduling record, a visit as the actual care event, and a payment as a separately tracked financial entry linked to the visit. This allows a completed consultation to retain an outstanding fee without corrupting its clinical status.

## Later modules

Digital lab orders and results, electronic prescriptions, pharmacy dispensing and stock, inpatient admissions, nursing records and discharge are outside the first release. The user selected a pilot ending after doctor consultation. The hospital needs to define how services outside the pilot will be handled at opening, including any paper records or external services.

## Pilot checks

- Reception and a doctor can complete a visit with a test patient from registration through consultation.
- An online booking links to the correct patient and visit. A walk-in can use the same patient record without requiring an online account.
- Staff can distinguish waiting, active and completed visits without duplicate active queue entries.
- A verified online payment and a counter payment each produce the correct receipt and balance. Repeated payment notifications or repeated counter submissions do not charge or record the same payment twice.
- Permission checks confirm that each role can access only the agreed patient information and actions.
- Saved visits survive reloads and service restarts. Concurrent staff actions do not lose changes.
- The hospital approves the consultation form and agrees on the handoff to services outside the pilot.
- The printed summary matches the finalized consultation. Amendments preserve the earlier version and identify their author and time.

## Decisions

- The user approved the seven-phase implementation plan and its acceptance checks, then explicitly requested implementation beginning with Phase 1.
- The hospital has not started operations. Plan the pilot around the opening workflow.
- The deployed hospital website is the starting point and remains part of the product.
- The first operational release is an OP staff pilot ending after doctor consultation.
- Include walk-ins and online bookings, joined through reception's arrival confirmation.
- Include consultation fee collection and receipts in the pilot.
- Keep scheduled appointments in order and place walk-ins in available slots.
- Save clinical notes and provide a printable patient summary when the consultation is complete.
- Use the agreed operating rules for queue exceptions, finalization and amendments, payments, refunds, staff access and print output.
- Lab and prescription workflows are outside the first release.

## Evidence and links

- [Deployed Nivarana Hospital website](https://nivarana-eosin.vercel.app/)
- Proposal reviewed from `C:\Users\bylap\Downloads\Hospital_Management_System_Proposal.pdf`.
- Local project reviewed at `D:\Only Projects\nivarana hospital`, especially `README.md`, `package.json`, route structure and `supabase/migrations/001_initial_schema.sql`.
