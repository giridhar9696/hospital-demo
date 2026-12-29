# Phase 4 arrivals, queue management and doctor alerts

Phase 4 is implemented locally and in the separate hospital test database. Reception uses `/reception/queue`, and doctors use `/staff`. The original reception registration and booking workspace remains at `/reception`. No production deployment was made.

## Delivered behaviour

- Registration and booking leave the patient not arrived. Reception explicitly confirms identity and arrival before the visit becomes waiting. The same saved version cannot record arrival twice.
- Scheduled waiting patients retain their order. Only the assigned doctor can start the first eligible patient. A doctor can have one active consultation across all dates. Clinical completion and notes belong to Phase 5.
- A late arrival receives the earliest currently available slot today. If none exists, the action fails without recording arrival. The original scheduled timestamp remains on the visit, and appointment history records the previous timing. The shared appointment constraint also protects against a website booking taking the same slot.
- Reception can skip absent patients, resume them, move appointments, reassign doctors, record an urgent override following clinical staff direction, remove that override, and cancel before consultation. Skips, moves, reassignments, urgency changes and cancellations require a reason. Changing the day resets arrival so it must be confirmed again.
- Cancellation removes the patient from the active queue and releases the appointment slot. Payment entries and amounts remain unchanged for the separate financial/refund workflow. The older patient cancellation route also updates the visit and its version.
- Each material queue action stores actor, reason, previous state and new state in a protected event record. Updates increment the visit version. Stale actions return a conflict and require staff to inspect the latest row. Reassignment immediately changes which doctor can read or start the visit.
- Doctor and reception screens fetch the saved queue every five seconds. New arrival and reassignment events display an in-app alert. Initial load and reconnect always fetch saved state, so a missed alert cannot hide a waiting patient. Network failures display an error and disable mutation controls. Manual refresh remains available. A timed-out connection can be restarted by refresh, returning online or focusing the window.

Urgency is a recorded staff override. There is no automated medical triage. A valid day's confirmed arrival may be consulted early when it is the first eligible waiting patient. An absent earlier booking does not block an arrived patient, and staff can record that absence through Skip.

## Implementation

| File or migration | Purpose |
| --- | --- |
| `006_arrivals_queue.sql` | Queue metadata, protected events, version trigger, one-consultation constraint, authorized queue read/action functions |
| `007_queue_reschedule_arrival.sql` | Reset arrival when a visit moves to another day |
| `/api/queue` | Validated, role-checked reads and actions with explicit conflict/error responses |
| `queue-board.tsx` | Reception and doctor views, automatic refresh, alerts, errors and reasoned actions |
| `queue-rules.ts` | Isolated demo rules with focused tests |
| `phase4-preview.mjs` | Disposable local two-role browser rehearsal without provider credentials |

Queue writes use a transaction advisory lock and lock appointment before visit to match cancellation. Appointment uniqueness protects rescheduling, while a partial unique index prevents simultaneous consultations for one doctor. Doctor reads return only their assigned visits and limited operational demographics. Queue events cannot be inserted, updated or deleted directly by ordinary authenticated clients. Existing clinical-note access controls remain in place.

No new runtime dependencies were added. Ponytail and ECC verification guidance were applied. Graphify remained disabled because `.planning/config.json` is absent.

## Verification evidence

| Check | Result |
| --- | --- |
| TypeScript, ESLint and production build | Passed |
| Full local suite | 13 tests passed, zero failures |
| Focused queue-rule coverage | 100% lines/functions, 91.67% branches, measured with Node test coverage |
| `supabase/tests/phase4_queue.sql` | Passed against `nivarana-hms-test`; fixture transaction rolled back |
| Phase 2 and Phase 3 SQL regressions | Passed after the Phase 4 migrations |
| Two simultaneous consultation starts | One success, one stale-version rejection; exactly one active consultation and one start event |
| Fixture cleanup | Verified zero patients, doctors, appointments, payments, visits and queue events afterward |
| Two isolated browser sessions | Reception arrival appeared automatically in the assigned doctor's queue with an alert |
| Offline/reconnect browser check | Doctor screen showed stale-data error and disabled starts while offline, then recovered both waiting patients and the new alert without manual refresh |
| Browser Skip and Start | Reasoned skip enabled the next patient; doctor start propagated to reception automatically |
| Responsive layout | Desktop and 390-pixel mobile view inspected; no horizontal overflow |
| Browser console | No reception errors or warnings; doctor errors were the expected offline simulation failures |
| Diff and limited credential-pattern review | No whitespace errors or matching live-key/private-key patterns in the reviewed Phase 4 files; this is not a full security audit |

The real database checks simulate authenticated roles through the administrative test connection. The browser rehearsal used generated local-only demo sessions and synthetic records, not genuine Supabase login. The concurrency setup/start/cleanup scripts are stored under `supabase/tests/phase4_concurrency_*.sql`. Run the start script in two simultaneous test connections after setup, and always run cleanup. These database fixtures use end-of-day slots, so run the main SQL checks before 23:50 and the concurrency rehearsal before 23:55 Asia/Kolkata.

Run the local suite with `npm test` after building. Focused coverage is reproducible with `node --experimental-test-coverage --test scripts/phase4-queue.test.mjs`. The reported coverage is for the pure queue-rule module, not the whole application. Existing Node module-format warnings remain non-failing.

## Pending and release limits

- Genuine staff/patient Auth login, session refresh, email confirmation and two genuine staff sessions against Supabase remain pending test credentials, as requested.
- Provider payment checks remain pending credentials and Phase 6 integration.
- Clinical editing, finalization and consultation completion are Phase 5 work. Phase 4 intentionally provides consultation start only.
- Opening-day capacity, sustained polling load, operational rehearsal and broader accessibility checks remain Phase 7 work. Queue writes currently serialize across the pilot, and alerts may take about five seconds while connected. Background browser throttling can increase that delay.
- Existing dependency audit findings remain unchanged. This phase did not perform a fresh full dependency/security audit or a clean-database replay of all migrations.

The executed local and dedicated-test checks passed. Production acceptance is not performed and remains blocked on genuine credentials and the later pilot phases. No Git commit, push, production deployment, real patient record or real charge was made.
