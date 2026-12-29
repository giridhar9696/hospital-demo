# Phase 3 reception workflow

The reception workspace is implemented at `/reception`. It uses the shared patient, appointment, payment-reference and visit records established in Phase 2. Migration `005_reception_workflow.sql` was applied only to the separate `nivarana-hms-test` project (`zsnzismqrjfsfizsrtue`). Production has not been deployed or modified.

## Delivered workflow

- Receptionists enter the workspace after sign-in. Administrators have a Reception sidebar link. Page and API guards restrict entry, and database functions independently require an active reception or administrator role.
- Staff search by patient ID, name or phone. Search returns a bounded set of demographic fields, including inactive records that cannot be selected. Shared names, email addresses or phones never automatically merge patients.
- New patients receive a stable patient ID without an email or portal account. Optional date of birth, gender, address and emergency-contact fields are retained. A registration request key makes a repeated save return the same patient. Reusing a saved request with changed details is rejected.
- Walk-ins use the website's available-slot query and transactional booking allocator. Staff confirm the selected patient's identity before saving. Appointment, payment reference and registered visit are created in one database transaction. A visit request key protects retries.
- Online bookings can be filtered by day, doctor, reference, name, phone or patient ID. Preparing a visit reuses the booked patient and appointment. Repeated saves return the same visit. Inactive or cancelled bookings cannot create visits.
- An unlinked guest booking can be explicitly associated with a confirmed existing patient. A reason is required and an attributable audit entry records the previous and selected patient IDs. Both patient records remain. Only this appointment and its payment references move. Financial amounts and states remain unchanged. A portal-linked booking or existing visit cannot be reassigned through this action.
- Day counts and visit rows distinguish prepared visits from arrivals. Creation leaves `arrived_at` empty and visit status `registered`. Phase 4 owns arrival confirmation, queues and doctor alerts.

Failed saves retain form data. Known slot conflicts refresh availability and let staff choose another slot. For visit creation, an uncertain network or server response retains the original request and locked inputs for a safe retry. Starting another task is an explicit action after reviewing the day's records. Registration also keeps its request key for retries. Refreshing the page discards unsaved input, so staff should search for a saved record before repeating registration.

## Implementation

The workspace reuses `PortalShell`, current colours, doctor records, the slot endpoint and existing server/database wrappers. It adds no runtime dependencies. The three `/api/reception` routes handle patient lookup/registration, day records and visit creation. Inputs are validated on the server and database functions enforce role, identity, active records, booking state and retry constraints.

Demo records stay behind explicit isolated demo mode. Demo guest booking was corrected to leave portal identity empty and avoid automatic email-based matching, matching the database behaviour. The demo store remains a local test fixture, while deployed operational use requires Supabase.

## Verification

| Acceptance check | Evidence |
| --- | --- |
| Walk-in receives patient ID, slot and visit without portal email | Transactional Phase 3 SQL and isolated API regression |
| Online booking reuses its patient and one visit | Same SQL and API checks, including repeated saves |
| Website and reception share slot conflicts | SQL checks against the shared allocator and concurrent requests in the isolated API regression |
| Identity confirmation and explicit matching | Unconfirmed saves, changed retry payloads, signed-booking reassignment and missing linkage reasons rejected |
| Payment references and audit are preserved | SQL verifies pending payment amount/state and attributed guest-link audit entry |
| Earlier access controls remain intact | Phase 2 transactional SQL passed after migration 005 |
| Fixture isolation | Database tests rolled back; zero patients, doctors, appointments, payments and visits afterward |

The SQL checks simulate authenticated identities through the database connection. They do not exercise genuine Auth sessions.

| Local check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed with no errors or warnings |
| `npm run build` | Passed, including lint and type checks |
| `npm test` | Six tests passed, zero failures |
| Native Chrome walkthrough | Admin sidebar entry, email-free patient registration, identity confirmation, doctor/date/slot selection, walk-in visit creation, online booking review and visit creation passed |
| Browser outcome | Both visits displayed as registered and not arrived. The walk-in slot became booked, the online patient's existing ID and paid status were retained, and the booking showed visit already prepared |

The browser used an isolated local demo with synthetic records and provider credentials disabled. Keyboard date and slot controls were exercised. A full mobile and assistive-technology audit was not performed. The temporary browser tab was signed out and closed after verification. Node's existing module-format detection warning remains separate from ESLint and does not fail the tests.

## Pending checks and scope

- Genuine staff and patient login, session refresh and email confirmation remain pending test credentials.
- Razorpay Test Mode checkout, callbacks and reconciliation remain pending credentials and Phase 6 implementation.
- Two genuine staff browser sessions against Supabase remain pending staff accounts. Database-role and isolated API concurrency checks provide supporting evidence, without replacing that rehearsal.
- Opening-day capacity and performance testing remain in Phase 7, once hospital staffing and expected volume are known.
- Graphify was skipped because `.planning/config.json` is absent, as required by its configuration gate. No graph or workflow configuration was invented.
- Existing Next.js/PostCSS and Zod audit findings still require a separately reviewed dependency upgrade. No dependency upgrades were added in Phase 3.

Ponytail and ECC frontend guidance were applied. No Git commit, push, production deployment, real patient record or real charge was made.
