# Phase 5 consultation notes and patient summary

The assigned doctor can open a consultation from `/staff`, recover saved drafts, finalize the clinical record, append corrections and open a printable patient summary. Migrations `008_consultation_workflow.sql` and `009_clinical_history_boundary.sql` were applied only to the separate hospital test project `zsnzismqrjfsfizsrtue`. Production has not been deployed.

## Delivered workflow

- A doctor sees the current patient's identifiers and previous finalized consultations, including recorded amendments. Reads are assignment checked and audited. Reception, administrators, patients and unassigned doctors cannot access clinical content through the new pages or API.
- Reviewing an old completed visit cannot reveal notes finalized after that consultation. This keeps historical assignment from granting continuing access to later consultations.
- History, allergies, symptoms, findings, assessment, advice and internal notes are separate from patient-facing summary and follow-up fields. Each field supports 6,000 characters. A clinician must review the form and sample handout before operational acceptance.
- Drafts save against a visit after consultation starts. The saved version is required for every write. A stale draft is rejected rather than overwriting a newer record. Failed saves retain the entered text while the page remains open. Loading a saved version for comparison does not replace entered text until the doctor explicitly chooses replacement.
- Finalization requires the doctor to approve non-empty patient summary and follow-up text. It records author, time, version and a request key. Retrying the same finalization returns the same note. Finalization completes the visit and appointment in one database transaction, releases the doctor's active-consultation slot and leaves payments unchanged.
- Finalized notes cannot be overwritten or deleted. Corrections append author, time, reason and content. Retried amendments use a stable request key. Optional patient-facing additions require separate approval and print as dated amendments beside the original text.
- The print page loads a dedicated summary response containing only approved text, patient identifiers, doctor identity, visit date and finalization metadata. Drafts, history, internal notes and internal amendment reasons are excluded. The original patient and doctor details are captured at finalization, so later demographic edits do not silently change an issued summary.
- Clinical summaries are not automatically published to the patient portal. They remain available only to the currently assigned doctor through the print workflow.

The form saves explicitly rather than autosaving. Entered, unsaved clinical text is held in page memory, not browser storage. Leave/reload warnings provide a safeguard, but closing the tab or explicitly discarding text can still lose unsaved work. During an outage, use the hospital's agreed temporary documentation procedure and reconcile later. No offline clinical-record synchronization was added.

## Implementation

| Location | Purpose |
| --- | --- |
| `/staff/consultations/[id]` | Doctor's clinical editor and saved-version comparison |
| `/staff/consultations/[id]/summary` | Approved patient handout and print control |
| `/api/consultations/[id]` | Role-checked context, save and summary operations |
| `008_consultation_workflow.sql` | Audited reads, validated writes, atomic finalization, immutable amendments and summary projection |
| `009_clinical_history_boundary.sql` | Completed-visit history stops at its finalization time |
| `clinical-rules.ts` | Isolated demo rules and focused tests |
| `phase5-fixture.mjs`, `phase5-preview.mjs` | Synthetic local rehearsal without provider access |

The existing portal shell, role/session helpers, database wrapper and queue records are reused. No runtime dependencies were added. The local demo email-login redirect now uses the same role-based destination helper as configured authentication, allowing a synthetic doctor to reach `/staff` correctly.

The database locks appointment before visit when finalizing, matching queue/cancellation lock order. Direct authenticated writes to notes and amendments are revoked. The existing final-note and append-only amendment triggers remain authoritative. Previously stored final notes without an explicitly approved print snapshot remain readable but are not automatically turned into patient handouts.

## Verification

| Check | Result |
| --- | --- |
| Clean production build | Passed, including lint and type checks |
| Standalone TypeScript and ESLint | Passed |
| Full local suite | 21 tests passed, zero failures |
| Focused clinical rules | Seven tests passed |
| Focused rule coverage | 100% lines, 92.50% branches, 88.24% functions |
| Phase 5 transactional database checks | Passed; fixtures rolled back |
| Earlier access/queue regressions | Phase 2, Phase 3 and Phase 4 SQL passed after migration 008 |
| Local clinical HTTP test | Access denials, draft recovery, two simultaneous finalization requests, one saved final record/completion, amendment replay and print privacy passed |
| Browser draft workflow | History, save/reload recovery, stale-save rejection, retained competing text and explicit saved-version replacement passed |
| Browser finalization/amendment | Completed status, read-only final note, attributed amendment and separate patient-facing approval passed |
| Summary layout/privacy | Correct identifiers, doctor, date, approved text and amendment visible; all internal test markers absent from summary DOM |
| Native print preview | In-app browser could not verify native preview; manual review remains pending |
| Diff and limited credential-pattern review | No whitespace errors or matching live-key/private-key patterns in the reviewed Phase 5 files; not a full security audit |

Focused coverage is for the clinical-rule module, not the whole application. Run `node --experimental-test-coverage --test scripts/phase5-clinical.test.mjs` to reproduce it. Run `npm run build`, then `npm test` for the complete local suite. The Phase 5 HTTP test uses port 3105, an isolated data directory and synthetic doctor sessions. Stop the manual preview first so it does not occupy that port.

Run `supabase/tests/phase5_clinical.sql` only against the separate hospital test database. Its end-of-day schedule fixtures require running before 23:50 Asia/Kolkata. It checks permissions, draft persistence/version conflicts, idempotent finalization, append-only amendments, print privacy, history, completion, audit attribution and unchanged payments. Database-role simulation does not establish genuine Auth-session acceptance.

## Clinical and provider review still pending

- The nominated clinician must approve the fields and sample printout. Use the [clinician review packet](phase5-clinician-review.md) to record feedback and sign-off. This acceptance check has not been represented as passed.
- Genuine staff/patient sign-in, session refresh and email confirmation remain pending test credentials, as requested in the ongoing implementation scope.
- Genuine multi-session Supabase rehearsal remains pending staff accounts. Local isolated sessions and database-role fixtures provide supporting checks.
- Provider/payment checks remain pending credentials and Phase 6 work. Clinical finalization does not imply fee collection or refund handling.
- Native print-preview acceptance and extended print pagination remain pending manual/clinician review. The in-app browser timed out while invoking the native print dialog; the approved handout layout and privacy were verified independently on the summary page.
- Assistive-technology checks, opening-day capacity and operational downtime rehearsal remain release checks.

Ponytail and ECC verification guidance were applied. Graphify was skipped under its [configuration gate](C:/Users/bylap/.agents/skills/gsd-graphify/SKILL.md), which says “If the file does not exist: display the disabled message below and STOP.” The missing file is `.planning/config.json`; only the optional graph workflow stopped. Existing dependency findings remain unchanged. No Git commit, push, production deployment, real patient record or real charge was made.
