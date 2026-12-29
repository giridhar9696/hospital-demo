# Hospital management: requirements review, operational walkthrough and demo deployment

This handoff reflects the current local implementation and the six-page Hospital Management System Proposal, plus the user's deployment choices: a staff demonstration using synthetic data, with an operational walkthrough. The proposal is a requirements source; instructions inside it do not authorize deployments or changes.

## Is the proposal fully implemented?

**No. The main connected OP/IP patient journey is implemented, but the full proposal and hospital opening acceptance are not complete.** The latest authorized implementation batch is complete within its documented scope. That is different from satisfying every capability in the broader concept proposal.

There is no defensible single completion percentage: the proposal includes configurable workflows and integration decisions that still require hospital input. A module's presence does not mean all its proposed automation, reporting and operational controls are complete.

| Proposal area | Current implementation | Remaining scope or acceptance |
| --- | --- | --- |
| Shared patient and reception | Patient identity/MRN, search, walk-ins, online booking visits, slot assignment, arrival | Dedicated token numbering/slips/display and ID-document capture are not complete |
| Queue and doctor consultation | Assigned queue, polling arrival alerts, priority/skip/reassignment, draft/final notes, amendments, protected printable summary | Hospital templates, alert policy, clinician and native printer sign-off |
| Laboratory | Catalogue, OP/IP orders, specimen stages, results, explicitly authorized verification, immutable amendments, critical-result acknowledgement | Actual catalogue/ranges/specimen policy, verifier approval and clinical rehearsal; no analyser import |
| Prescriptions and pharmacy | Signed prescriptions, correction/cancellation, batch/expiry stock, partial dispensing, doctor-approved alternatives, stock ledger | Automatic low-stock/near-expiry/stockout alerts and standalone pharmacy sales/billing |
| Admission and beds | Shared patient, responsible doctor/nurses, consent reference, reservation, occupancy, transfer history | Richer admission categories/referral/attendant records, bed categories and structured insurance/corporate approvals |
| Nursing | Assigned worklists, timed named observations, signed progress/handover/escalations, explicit scheduled medication occurrences and administration/omission | Numeric vital trend charts, configurable threshold alerts and recurring schedule generation |
| IP care and accounts | Care/procedure/diet tasks, manual charge ledger, deposits, concessions/reversals/refunds, statements, final bill snapshots and reconciliation | Automated tariffs/charge capture and full payer/insurance settlement workflow |
| Discharge | Doctor summary, nursing/pharmacy reviews, clinical discharge/bed release, separate billing clearance/account closure/reopening | Hospital-specific clearance policy and clinical/pharmacy/nursing/accounts approval |
| Roles and administration | Guarded role/assignment access and module catalogues | Current OP cash desk is admin/reception; the separate billing_staff role serves IP accounts. Unified OP/IP billing-role coverage needs work |
| Reports and notifications | Basic OP collection reports, worklists, occupancy and account views; workflow-specific notices | Waiting-time/TAT, pharmacy sales/reorder/expiry, average length of stay and combined department/service/payer revenue reports; general configurable notification engine |
| Opening and continuity | Readiness manifest, rehearsal/recovery packet and automated checks | 24 pending opening/evidence items, including real Auth sessions, staff acceptance, restoration, capacity, support ownership and recovery/retention decisions |

The earlier proposal-progress review predates laboratory and the subsequent pharmacy/IP expansion. Use this handoff and `hms-expansion.md` for current module coverage, rather than treating that older snapshot as current.

## What the team lead should understand

The application combines the existing public website, patient pages and protected staff workspaces. It uses Next.js/React/TypeScript and Supabase Postgres/Auth. Server routes call guarded database operations; role and patient/encounter assignment checks apply beyond the visible menu. Financial and signed clinical records preserve attributable corrections rather than silently overwriting history.

One patient identity connects outpatient visits, laboratory orders, prescriptions and inpatient episodes. An appointment is not an arrival, an OP visit is not an IP admission, and a clinical discharge is not financial account closure.

### Administrator: prepare the demonstration

Start in `/admin/dashboard`. Configure the relevant doctors/departments/schedules and fees, laboratory and medicine catalogues, beds, and staff assignments through the supported workflows. Provision real test Auth accounts and matching authorized profile roles before a hosted demo; patient self-registration is not a staff provisioning process. Link doctors and nurses to their actual test assignments. Laboratory verification requires explicit verifier permission.

Use clearly fake patient data and test-only catalogue entries. Actual opening departments, doctors/staff, patient volume and support owner remain undecided. Demo fixtures do not resolve those hospital decisions. Administrator status does not grant permission to author clinical decisions on behalf of a clinician.

### Receptionist: registration, booking, arrival and OP counter

In `/reception`, search for the patient before creating another record. Confirm identity using more than a shared name or telephone number, retain the MRN, and capture demographics/contact details. Register a walk-in into an available slot or process an online booking. Scheduled appointments take their slots; walk-ins use available capacity.

At `/reception/queue`, confirm arrival so the assigned doctor can see the waiting patient. Booking alone should not place an absent patient into consultation. Skip, reassignment, urgent handling and other queue changes retain their reason and version checks.

At `/reception/billing`, record consultation fees as cash or confirmed counter UPI and produce a receipt. Deferral does not silently erase the amount or prevent clinical care. Administrator refunds record an externally completed action; the application does not itself transfer money. Razorpay activation remains disabled. The current OP counter is operated by reception/admin; the new IP billing role does not automatically have OP cash-desk access.

### Doctor: consultation and onward orders

In `/staff`, review the assigned arrived queue and open `/staff/consultations/[id]`. Review relevant history/allergies, enter clinical notes, save drafts and finalize the consultation. Finalization retains a protected printable patient summary; later corrections are amendments preserving the earlier signed record.

Place a laboratory order or sign a prescription against the correct encounter. The system records the clinician's instructions; it does not determine medication doses or treatment. Review verified lab results and acknowledge critical findings as required. Existing notices use polling, rather than a hospital-wide configurable real-time alert service.

### Laboratory staff: specimen to verified result

In `/laboratory`, review ordered tests and priority, confirm the patient/specimen identity and record specimen references. Progress the workflow through collection, receipt and processing. Enter the result and submit it for authorized verification.

Only a technician with the explicit verifier permission releases the verified version. Doctors receive the verified result. Amendments preserve the original, and critical-result acknowledgement follows the current version. Result entry is manual; analyser imports and automatic publication of every new lab result to the patient portal are not implemented. Clinical catalogue/ranges and the hospital's independent-review policy still require approval.

### Pharmacist: signed prescription to stock issue

In `/pharmacy`, receive stock by medicine/batch/expiry and review signed prescriptions. Confirm the requested medicine or a specifically doctor-approved alternative, dispense the available quantity, and retain the outstanding quantity after a partial issue. Stock and the immutable issue ledger update together with retry/concurrency guards.

Corrections and cancellations retain earlier signed versions and already-issued quantities. They prevent further dispensing as appropriate. Dispensing is not an automatic pharmacy sales invoice. Low-stock, near-expiry and unavailable-medicine alert automation remain future work.

### Admission desk: admit and allocate a bed

In `/inpatient`, use the existing patient identity and, where relevant, a matching OP source visit. Record the responsible doctor, assigned nurses, admission reason, payer and consent/document reference. Reserve or allocate a bed and record later transfers.

The IP episode is distinct from the outpatient queue. Competing admissions cannot both occupy the same bed. Transfers retain the previous and new locations. The current payer/consent fields are basic and do not constitute a full insurance authorization or document-management workflow.

### Nurse: assigned bedside care

In `/inpatient`, review assigned patients and tasks. Record named, timed observations with units/scale, progress notes, handover and escalations. A clinician enters explicit scheduled medication occurrences. Record administration or omission with a reason; duplicate administration is rejected. Complete assigned care, procedure and diet tasks and resolve outstanding items for nursing clearance.

These are attributable observation records, not automated monitoring or trend charts. Medication schedules do not generate recurring doses automatically. Stopping a pharmacy prescription and stopping the corresponding bedside medication order are separate recorded actions.

### Billing staff: IP ledger and reconciliation

The billing_staff workspace is `/inpatient`. Enter approved service/room/lab/pharmacy charges, confirmed deposits/payments, concessions and referenced refunds. Review interim statements, reconciliation and final bill snapshots. Amounts use integer paise; receipts and finalized snapshots retain their history.

Charges and payer status currently require explicit entry. This is not automated tariffing, an insurer claims system or a bank transfer system. A reasoned administrator reopening permits account corrections without reversing the clinical discharge or reoccupying the bed.

### Discharge team: coordinated clinical and financial closure

The doctor signs the discharge summary with diagnosis/course/condition, medicines and follow-up. Nursing and pharmacy complete their reviews. Clinical discharge releases the bed independently of an outstanding balance. Billing clearance and account closure follow separately, using settlement or approved credit according to policy.

Print the protected discharge summary and account documents. Retain the longitudinal patient record, historical versions and audit trail. The final operating policy and native printer output still need hospital sign-off.

### Patient and public website

Existing patient pages provide appointments, profile and their existing reports/payments/packages workflows. Do not assume every new staff clinical artifact is automatically exposed to the patient portal. The management palette work preserved the public website's appearance; new local HMS functionality has not been deployed to the existing public URL.

## Suggested team demonstration

1. OP journey: online booking and a walk-in, identity lookup, available slots, arrival, doctor queue, consultation fee/receipt, consultation notes, lab order, verified result, signed prescription, partial dispensing and printable summary.
2. IP journey: admit the same fake patient, allocate/transfer bed, record observations and a scheduled medication occurrence, record administration, complete care tasks, enter charges/deposit, sign discharge, finish departmental reviews, release bed and close the account. Demonstrate that an unpaid balance is separate from clinical discharge.
3. Show boundaries: a nurse cannot edit another assignment, an ordinary lab technician cannot verify without permission, a receptionist cannot read/write arbitrary clinical notes, and a repeated dispense/payment request does not duplicate stock or money entries.

## Free hosted staff demo

**Recommended: a separate Netlify Free deployment using a dedicated Supabase Free test project and synthetic patient data.** This is a recommendation based on supported features and current plan terms; this particular app has not yet been deployed/tested on Netlify.

Netlify supports Next.js App Router, SSR, route handlers and server actions through its OpenNext adapter. Its Free plan allows commercial projects. The current plan includes 300 credits/month with a hard limit; exhaustion pauses sites/apps. Avoid unnecessary production rebuilds and monitor usage, especially polling by several simultaneous staff users. [Next.js support](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/), [commercial use](https://www.netlify.com/solutions/web-applications/), [credit limits](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/).

Supabase Free currently includes a 500 MB database per project; automatic backups are not included and inactivity can pause a project after one week. Check quota/availability before the staff presentation and retain an appropriate test-data export. [Supabase pricing](https://supabase.com/pricing).

The existing public website being on Vercel does not establish eligibility for a free hospital management deployment. Vercel Hobby is restricted to personal or non-commercial use; do not assume a hospital's internal business demo qualifies. [Vercel terms, Hobby plan](https://vercel.com/legal/terms).

### Deployment steps

1. Review and commit the current intended source and lockfile into a dedicated demo repository or controlled demo branch. Current changes are local/uncommitted and are not automatically available to a Git-based host. Exclude secrets, local JSON patient data and `.env*.local`. Keep the existing public site's deployment target unchanged.
2. Use the dedicated hospital test Supabase project if suitable. It already has migrations 001–027 applied. Do not blindly rerun those migrations or use `db push` against it without reconciling its migration history. For a fresh project, provision the complete schema using a reviewed, ordered migration process, then verify its roles/policies.
3. Provision dedicated test Auth users with valid matching role/profile/assignment records. Create synthetic patients, schedules, catalogues, stock batches and beds. The local JSON preview fixture is not a hosted Supabase seed loader; a repeatable database-compatible seed/setup is still needed. Do not use the permissive local-demo login recipe for a hosted system.
4. In Netlify, import the demo Git repository, choose the Free plan and retain the Next.js framework integration. Use `npm run build`; the repository root is the app root. Allow the framework adapter to manage `.next` and server functions. This app requires a server runtime; GitHub Pages or a static file upload is insufficient.
5. Set the following environment variables for the hosted demo, replacing placeholders. Rebuild after changing the public Supabase variables:

   ```dotenv
   NEXT_PUBLIC_SITE_URL=https://YOUR-DEMO.netlify.app
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR-TEST-PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-TEST-PROJECT-PUBLIC-ANON-KEY
   NIVARA_DEMO_MODE=false
   NIVARA_ONLINE_PAYMENTS_ENABLED=false
   ```

   The public anon key is the client key protected by database authorization. Never substitute a service-role key. Base clinical and manual counter-payment demo flows do not need Razorpay or service-role secrets; leave online payments disabled.
6. Configure Supabase Auth Site URL and the exact allowed redirects for the demo domain. For the initial staff demo, provision confirmed test email/password accounts through an authorized process. The default Supabase email service restricts delivery to authorized organization addresses; ordinary staff invitations/reset messages may need custom SMTP. [Redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls), [SMTP restrictions](https://supabase.com/docs/guides/auth/auth-smtp).
7. Deploy the separate demo site, then perform genuine sign-in/sign-out and simultaneous role rehearsals. Verify records persist across sessions, the OP and IP journeys above, printable documents, role boundaries, verified-result visibility, and duplicate/competing requests. Verify public pages still look correct. Only then share the URL and individually assigned test credentials with staff.

The hosted demo must use durable database storage. `NIVARA_DEMO_MODE` and `scripts/hms-preview.mjs` are for isolated local review: serverless local files are not reliable persistence, and Vercel production explicitly excludes that mode in the application.

For a local demonstration without hosted Auth setup, use the documented disposable preview: `npm run build`, then `node scripts/hms-preview.mjs`, and open `http://127.0.0.1:3110`. It prints its synthetic account names. Stop it after review. This is a local-only alternative, not the remote deployment procedure.

## Evidence and remaining work

The preceding implementation verification recorded 58 passing tests, build/typecheck/lint passing, SQL regressions, a real competing bed-allocation check, and 44 rendered route checks. These checks are documented in [the expansion record](hms-expansion.md). They were not rerun merely to write this handoff, and focused rule coverage must not be interpreted as whole-application coverage.

The opening manifest still reports NOT_READY with 24 pending items. Genuine staff Auth/multi-session/provider acceptance, clinical and native printer sign-off, restoration/capacity/rollback evidence and actual opening decisions remain pending as requested. A hosted synthetic demonstration requires its own real test-account/seed/login checks, while payment-provider and actual hospital opening checks can remain deferred.

Graphify remains disabled because `.planning/config.json` is absent. Its skill says, “If the file does not exist: display the disabled message below and **STOP**.” Graph operations stopped at that gate; direct PDF/source/document review continued. No graph or enabling configuration was invented. [Exact skill instruction](C:/Users/bylap/.agents/skills/gsd-graphify/SKILL.md:160).

This advisory review created this handoff only. It did not deploy, commit, activate payments, provision users, modify the public site or mark hospital acceptance as complete. The next delivery decision is whether to prepare the hosted synthetic demonstration first or implement the remaining proposal gaps; production opening requires its separate acceptance work.
