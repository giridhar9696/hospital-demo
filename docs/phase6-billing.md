# Phase 6 — Consultation collections, receipts and reconciliation

Implemented for the OP staff pilot, from online/walk-in booking through doctor consultation. This phase records money separately from clinical state. No production deployment, commit, push or provider activation was performed.

## Delivered workflow

- `/reception/billing`: search charges by patient, MRN or booking reference, inspect balances, record cash or explicitly confirmed counter UPI, and append a reasoned deferral.
- `/reception/billing/receipts/[id]`: protected, printable receipt with immutable amount, method, reference, original patient/doctor details, actor, timestamp and stable receipt number. Refunds are displayed separately; no clinical notes are included.
- Administrator-only recording of an **already completed external refund** with original collection, amount, reason and external reference. This action does not transfer money. Each original collection's remaining refundable amount is enforced transactionally.
- Daily reconciliation by **recording date in Asia/Kolkata**, including gross cash/UPI/verified online collections, refunds and net. Outstanding and overpayments cover all loaded appointments and are labelled separately from the selected day's transactions. Entries link to receipts or the original collection.
- Dashboard net OP collections and rolling monthly totals use actual ledger entries less refunds, including a refund posted in a later month. Booking-status screens are labelled separately from actual collections.
- Gated online checkout for signed-in owners of existing appointments. Guest bookings remain payable at reception. The server binds an order to the stored appointment fee; browser-supplied amounts and payment IDs cannot mark a booking paid.

## Financial rules and persistence

Migrations `010`–`013` are applied **only** to `nivarana-hms-test` (`zsnzismqrjfsfizsrtue`). Applied migration files are retained in order, including the later status/retry fixes.

The Phase 2 charge, collection and refund tables are reused. A consultation charge is created when the appointment is created, so verified payment can precede visit preparation; the visit links to that charge later. Monetary amounts use integer paise. Receipt snapshots are populated on collection insertion and collections/refunds/deferrals cannot be updated or deleted through the application. Authenticated table writes remain revoked. Reception/admin operations use guarded database functions; only the service role can bind provider orders or post provider events.

Counter collections lock the charge, reject amounts above the current outstanding fee and require an explicitly confirmed cash/UPI receipt. UPI references are unique across received counter UPI entries. Financial request UUIDs return the original result on an identical retry and reject changes to a reused request. Refunds are bounded by each original collection minus its previous refunds, with globally unique external refund references. Refunds do not alter the original receipt.

Net collection is gross received less recorded refunds. Outstanding is `max(effective fee − net, 0)` and overpayment is `max(net − effective fee, 0)`. A cancelled appointment's effective fee is zero, while its original charge, real collections and refunds remain visible. Deferral leaves the fee outstanding. An active visit refunded below its fee becomes outstanding again. None of these financial operations starts, completes or reopens clinical care.

Existing legacy bookings marked paid without a ledger receipt are **unverified**, not silently imported as confirmed money. Further counter collection is blocked until provider evidence is reconciled. The hospital has not begun operations and the dedicated test database contained no existing operational collections; this migration is not an automatic historical payment importer.

### Provider safeguards

`NIVARA_ONLINE_PAYMENTS_ENABLED` defaults false and must remain false for now. Activation also requires provider keys, webhook secret and a server-only service-role key. Explicit demo mode never calls the provider or simulates successful verification.

Order reservation is durable and authorized to the appointment's signed-in patient owner or reception/admin. Retries reuse its bound order. If the provider created an order but its response/binding was lost, the reservation stays unresolved and a second order is blocked. Staff see creating/pending/failed/received status in the billing workspace. Reconcile the reservation's UUID (sent as the provider receipt) against the provider dashboard before securely binding the matching order; do not blindly reset it or create a second booking.

Callbacks verify the order/payment signature, fetch the provider payment and validate its captured state and bound order/amount/currency. Webhooks verify the raw-body signature and require a matching supported payment event and event ID. Events retain only financial fields. Event IDs deduplicate delivery and unique provider payment IDs deduplicate the same capture across callback and webhook paths. Failed/authorized events cannot downgrade received money. A duplicate capture after a refund preserves the refund's resulting balance. A delayed genuine capture after counter payment records both collections and exposes the overpayment for an external refund. Captures never reinstate cancelled appointments.

The integration follows [Razorpay's SDK payment fetch documentation](https://github.com/razorpay/razorpay-node/blob/v2.9.9/documents/payment.md), [checkout integration steps](https://razorpay.com/docs/payments/server-integration/go/integration-steps), and [duplicate webhook guidance](https://axisbank-docs.razorpay.com/webhooks/validate-test). Context7 returned SDK v2.9.9 documentation for the installed 2.9.x range; the installed package was not upgraded. The Supabase Context7 lookup timed out; the separate server client was checked against [Supabase's server-side secret-key guidance](https://supabase.com/kb/troubleshooting/performing-administration-tasks-on-the-server-side-with-the-servicerole-secret-BYM4Fa).

## Verification evidence

| Check | Observed result |
| --- | --- |
| Production build, standalone typecheck, ESLint, tracked diff whitespace check | Passed on final implementation. |
| `npm test` | **32 passed**, zero failures/skips. Includes existing registration/booking, fail-closed modes, queue and clinical workflows, plus financial rules, provider input/signature validation and billing HTTP integration. |
| Financial HTTP integration | Anonymous/patient access denied; concurrent identical cash requests return one receipt; reused request details, unconfirmed funds, repeated UPI references and excess refunds rejected. Reception refund denied; administrator retry returns one refund. Receipt contains financial fields without clinical notes. Disabled provider endpoints return 503 even with a demo-success request. Dashboard uses the resulting ₹900 net after ₹1,000 gross and ₹100 refunded. |
| Transactional database checks | Phase 2 access, Phase 3 reception, Phase 4 queue, Phase 5 clinical and Phase 6 billing SQL all passed against the dedicated test project. Phase 6 covers server-priced order reservation, duplicate reservation, service-only posting ACLs, UPI confirmation/reference uniqueness, counter and refund retries, refund bounds, immutable rows, delayed capture after counter payment, duplicate events/payment IDs, stale failure protection, duplicate capture after refund, and cancellation preservation. |
| Test database cleanup | Zero patients, appointments, visits, charges, collections, refunds, deferrals, gateway orders/events or billing request fixtures after rollback. |
| Rule coverage | Billing rules: **100% lines, 92.75% branches, 96.23% functions**. Gateway entity validation: **100%**. Combined tested financial modules: 93.75% lines. Razorpay client construction/provider calls remain unexercised without credentials; coverage does not imply genuine provider acceptance. |
| Browser, synthetic local records | Reception cash ₹500 plus explicitly confirmed UPI ₹500 produced two receipts and zero outstanding on a ₹1,000 fee. Unconfirmed UPI was rejected. Refund controls were absent for reception; administrator recording of an external ₹200 refund produced gross ₹1,000, refunded ₹200, net ₹800 and outstanding ₹200. Deferral retained the balance and attributed its reason. Protected receipt HTML contained original amount, actor, reference, patient and doctor details. No browser console errors were observed. |

The final browser pass also verified direct navigation from the enlarged receipt link to its protected receipt page after collection. Browser sessions were signed out, temporary tabs closed and the preview process stopped.

Genuine Auth/provider acceptance is deliberately separate from simulated database roles, explicit local demo sessions and synthetic payment tests. No real money moved. All preview data is isolated under ignored `data/phase1/`; the normal demo dataset is unchanged by the regression suite.

## Daily reconciliation procedure

1. Refresh the ledger, select the hospital recording date and compare cash and counter UPI entries with the physical drawer and hospital account. Match every reference and staff actor, including partial collections.
2. Match verified online entries and unresolved orders to the provider dashboard. Creating, failed and pending orders are not received funds. A lost response is a status-recovery task; check existing orders/receipts before asking the patient to pay again.
3. Match recorded external refunds against evidence from the actual payment channel. Check the original collection and retained receipt. An administrator records the refund only after it was completed externally.
4. Review all outstanding/deferral reasons and overpayments. For a delayed duplicate real collection or cancellation, arrange the external refund, then record it against the specific original collection. Never delete or alter a receipt to balance the day.
5. Have reception and the administrator sign off the drawer/account/provider differences and unresolved entries. Recording-date totals are not a bank settlement report: provider fees, settlements and their timing must be checked separately. Complete this real procedure before enabling online payments.

## Pending acceptance and limits

- Genuine staff/patient Auth, session refresh and independent Supabase staff-session races remain pending test credentials, as requested.
- Genuine Razorpay test-mode success, failure, authorization/capture delay, callback loss, webhook redelivery, reconciliation and provider order recovery remain pending credentials. No genuine provider request was made and no real money moved.
- Provider production activation requires genuine test acceptance and the hospital's reconciliation procedure/sign-off. Keep the flag false.
- Receipt native print-preview/paper layout review remains pending. The protected HTML and print control were inspected; the in-app browser's screenshot capture timed out. No successful native print or screenshot capture is claimed.
- Prior clinician template/summary sign-off remains pending from Phase 5. Capacity testing and opening rehearsal remain Phase 7. The billing list currently loads the pilot ledger in full; production volume/pagination acceptance is not established.
- No dependencies were added or upgraded in Phase 6. Previously recorded dependency findings remain outside this change.

Ponytail's minimal-change workflow and ECC's verification loop were used. Optional knowledge-graph generation stopped at the [gsd-graphify configuration gate](C:/Users/bylap/.agents/skills/gsd-graphify/SKILL.md): “If the file does not exist: display the disabled message below and **STOP**.” `.planning/config.json` is absent; no graph/config was fabricated. This does not block the implemented billing workflow.
