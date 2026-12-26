# WP08.3 — Financial Statements, Filters and Export

**Implementation verdict: local focused acceptance PASS, with explicit source-data limitations below.** Four Director-only statements and CSV/XLSX/PDF exports are implemented in the existing Statements tab. No new financial ledger, accounting writer or manual adjustment API. Stop after WP08.3; WP08.4 has not begun.

Worktree `/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App`; branch `codex/furgo-ai-integration`; HEAD unchanged at `3f83b25afd3da6c6b1e3f5fa944ebb3a7a453bc6`. No hosted operations, live OpenAI/FX calls, paid resources, staging, commits, merges or pushes.

## Source-data limits identified before implementation

The existing contracts do **not** persist provider/mock provenance or invoice verification, separate authoritative image/reasoning token counts, an explicit historical Coin check-in reward-version reference, or an independent recorded USD cost. These are not invented. Token splits/config references show Unavailable; aggregate input includes cached/image tokens and output includes reasoning, counted once. All recorded costs are explicitly **unverified**, never certified production OpenAI spending. Verified provider MYR is NULL, not zero. USD is a read-only derivation of recorded MYR / the request's immutable historical FX; snapshot-priced USD is shown separately. An unresolved request has unknown recorded cost, with only existing reservation estimates when available.

Wallet openings/closings reconstruct current authoritative balances by subtracting recorded subsequent movements. Historical completeness, deleted records and any unrecorded legacy/initial funding cannot be certified by the current contracts. The basis is displayed/exported; no adjustment ledger or silent repair is introduced. Known synthetic records reconcile exactly. Historical Coin reward configuration stays unavailable rather than being inferred from today's settings.

## Statements and reconciliation

| Statement | Accepted result |
| --- | --- |
| Furgo Coins | 32 rows; opening 7, credits 31, deductions 1, closing 37. AI Coin exchange is linked through financial_ledger.shared_ledger_id; check-in and other Furgo Coin movements are explicitly non-AI. |
| Furgo Energy | 8 rows; independent openings 1000/1000, closing Pet Assistant 1183 / Nutritionist 1095. Credits 300, reserved 32, settled charges 10, released 10. Available net movement +278. Outstanding held 12 remains separate, not available Energy or completed spending. |
| OpenAI API Cost | 3 execution rows; recorded unverified MYR 0.001245, two recorded-cost rows and one unresolved unknown-cost row. Aggregate input 2000, cached subset 400, output 200. Locked pricing1/FX1/config3 references and rates retained. |
| Reward | 3 rows: one Coin check-in (+1), one Pet Assistant free Energy claim (+100, locked 3-day interval), one Nutritionist free Energy claim (+100, interval1). Authoritative claim/ledger references and frozen next dates included. Coin historical config reference explicitly unavailable. |

Energy reservation rows debit available balances; settlement rows credit released Energy and report charges informationally, avoiding double debit. Shared-wallet balance scopes are not redefined by category/status/model filters: selected movement + excluded movement reconciles opening to closing. Held balances are reconstructed from reservation/settlement timestamps at reporting boundaries. Reservation time falls back to execution creation only when dispatch time is absent, and that source is labeled.

The accepted old fixture uses arbitrary recorded charges/costs for projection tests. Its recorded MYR need not equal usage × locked rates; both recorded-cost-derived USD and separate snapshot-priced USD are exposed without rewriting old entries. This is not provider invoice reconciliation.

## Filters, pagination and export

One additive migration `20261222180000_wp083_statements.sql` (187 total) creates a private read-only statement_rows view and public furgo_ai_statement RPC. It reads only existing shared Coin ledger/check-ins, Energy financial ledger, executions/settlement entries, locked configurations/prices/FX and reward claims/cycles.

Filters: inclusive MYT start/through dates, service, model identifier, category and status. Stable date/reference ordering, all-filter totals and a bounded page of up to 100 records. Default UI page25. Maximum 366 days and 10000 matching query records; exceeding a bound fails explicitly. Current-day closing is as of the returned timestamp, not a future midnight balance. API dates use execution creation, with status and recorded outcome as of the current query snapshot. Other statements use source ledger, claim and reservation/settlement event dates.

Exports requery under the same active filters with the current revision token. Changed rows/balances reject with 40001 and require refresh. Complete export cap 1000 records; 1000 accepted, 1001 denied, no partial download. UI disables export after unsaved filter edits. Server summaries and returned rows use one MVCC statement snapshot; pagination/export checks revision consistency rather than claiming an indefinite historical snapshot.

No substantial dependency installed. CSV uses UTF-8/BOM, quoted escaping and formula-prefix protection while preserving valid negative decimal strings. XLSX is a standard local OOXML ZIP with Summary/Records sheets and exact decimal inline-string cells, no formulas or external relationships. PDF reuses the existing receipt writer pattern with repeated headings/page numbers, explicit field labels and complete multipage records. PDF rejects unsupported non-ASCII projection text explicitly; CSV/XLSX retain Unicode. Current financial projection fields are controlled ASCII identifiers/labels. Limits and this restriction are visible, never silent truncation. Export values/totals match the selected statement, not just the visible page.

## Twelve export acceptance results

| Category | CSV | Excel .xlsx | PDF |
| --- | --- | --- | --- |
| Coins (32 records) | [PASS](tests/wp083/exports/coins.csv) | [PASS](tests/wp083/exports/coins.xlsx) | [PASS](tests/wp083/exports/coins.pdf) |
| Energy (8 records) | [PASS](tests/wp083/exports/energy.csv) | [PASS](tests/wp083/exports/energy.xlsx) | [PASS](tests/wp083/exports/energy.pdf) |
| API Cost (3 records) | [PASS](tests/wp083/exports/api.csv) | [PASS](tests/wp083/exports/api.xlsx) | [PASS](tests/wp083/exports/api.pdf) |
| Rewards (3 records) | [PASS](tests/wp083/exports/rewards.csv) | [PASS](tests/wp083/exports/rewards.xlsx) | [PASS](tests/wp083/exports/rewards.pdf) |

All twelve actual browser downloads were independently parsed. CSV and XLSX record tables/decimal strings match expected rows exactly; XLSX summary totals match the server. PDF extraction contains every record value, with no missing wrapped fields. Representative first/middle/last PDF pages were rendered and inspected. Filtered unresolved-hold exports and empty exports also passed. Malicious spreadsheet-formula prefixes, embedded quotes/newlines and tab prefixes were tested: CSV escapes them and XLSX retains literal strings with no formula cells. Incomplete/over-limit client input is rejected as a second boundary.

Independent inspection caught and corrected XLSX default-style/date metadata; visual review collapsed raw detail cells to keep mobile rows compact and improved PDF record page breaks. No financial backend behavior changed in those corrections. Initial Poppler font configuration failed; a temporary local fontconfig/cache resolved rendering without an installation or user-global setting change.

## Authorization and focused acceptance

Actual isolated local Auth/PostgREST/PostgreSQL and the full Admin Portal were used. All four categories were tested under Director access. Direct query and export calls by Customer, Manager, Executive, Marketplace Store and Driver return 42501/no payload; anonymous exports and SQL query are denied. New RPC grants EXECUTE only to authenticated and uses existing server-authoritative is_director(); private view has no client or service-role grants. Director reporting access still cannot read customer history/private message tables or invoke service-only image authorization. No conversations, images, private paths, signed URLs, provider keys or customer names/emails enter rows or files.

Focused tests also verify exact concatenation of pages to the full export, filtered totals beyond the visible page, MYT date boundaries, empty ranges, unsupported filters/limits, real revision invalidation after a new ledger movement, and old rows unchanged after new active FX **and** pricing. No WP04–WP07 suite rerun. Mobile390/tablet768/desktop1440 checks show no document overflow; financial tables scroll horizontally and details expand on demand. Existing unprovisioned local Realtime banner is visible; actual RPC reporting works.

## Evidence, changed files and preservation

[Connected results](tests/wp083/connected-results.json), [refreshed exports/screenshots](tests/wp083/export-refresh-results.json), [four-statement SQL checks](tests/wp083/contracts.log), [ordering/pricing/privacy checks](tests/wp083/additional.log), [twelve independent export results](tests/wp083/independent-export-validation.json), [injection/boundaries](tests/wp083/export-boundary-results.json), [financial reconciliation](tests/wp083/financial-reconciliation.json), [PDF contact sheet](tests/wp083/pdf-contact-sheet.png), [preservation](tests/wp083/preservation.json), [exact changed-file inventory](tests/wp083/changed-files.json).

Screenshots: [Coins mobile](tests/wp083/coins-390.png), [Coins desktop](tests/wp083/coins-1440.png), [Energy mobile](tests/wp083/energy-390.png), [Energy desktop](tests/wp083/energy-1440.png), [API mobile](tests/wp083/api-390.png), [API desktop](tests/wp083/api-1440.png), [Rewards mobile](tests/wp083/rewards-390.png), [Rewards desktop](tests/wp083/rewards-1440.png). Tablet captures and all twelve sample exports are in tests/wp083; each category's expected JSON preserves the exact filters and financial snapshot used.

Only preexisting product files changed: js/pages/admin-ai.js (Statements routing) and styles.css (scoped reporting layout). New files: js/pages/admin-ai-statements.js, js/ai-statement-export.js, the additive migration, this report and targeted QA artifacts. Previously accepted tabs and WP07 customer UI remain unchanged.

All **186 existing migration hashes** preserved. All **168 pre-task containers** preserve IDs/states/start times/mounts, excluding routine health-log timestamps. Retained environments, quarantines and reservations received no writes. All 483 tracked original main-workspace files retain their hashes. No accepted evidence changed. The new fixture retains the original unknown 12-Energy reservation and config3/pricing1/FX1 anchors. Production dispatch/image eligibility remains disabled; T-01 and every WP09 gate remain open.

Remaining limitations: source-data/provenance and historical-completeness gaps above; PDF ASCII-only rejection; large statement/export bounds require narrower filters; live Microsoft Excel/hosted-scale/provider invoice qualification is not claimed. No replacement accounting architecture. WP08.4 not begun.
