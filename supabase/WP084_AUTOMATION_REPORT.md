# WP08.4 — Automation, Recovery, Monitoring and Historical Energy Estimates

**Verdict: implementation and focused local acceptance PASS, with the connected Storage and provider-provenance limits stated below. Production deployment is not accepted or activated.** Stop after WP08.4; WP08.5 has not begun.

Worktree `/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App`, branch `codex/furgo-ai-integration`, HEAD unchanged at `3f83b25afd3da6c6b1e3f5fa944ebb3a7a453bc6`. No hosted operations, external FX/OpenAI requests, paid resources, staging, commits, merges or pushes.

## Scheduled inventory

All eight job definitions default to disabled. The dispatcher uses the existing Furgo pg_cron/pg_net pattern as a **commented deployment template only**; no hosted schedule is registered. Local minute timing and overlap suppression are tested with an injected timer, rather than claiming a long-running production schedule.

| Job | Frequency in Asia/Kuala_Lumpur | Scope and bound |
| --- | --- | --- |
| Recovery | Every minute | Captured authoritative outcomes at least 5 minutes old;100 settlements/run,1000 unresolved observations. |
| Image retention | Daily 00:15 | Accepted 30-day expiry,100 candidate expiries/run,20 closed receipt-bound deletions/run. |
| Storage monitoring | Every 5 minutes | Two 50-object pages/run,100 retained pages and 10000 finding ceiling; private continuation. |
| FX | Daily 08:00 | Fixed approved Open Access USD endpoint;10 s request timeout,64 KB streaming response cap. |
| Budget alerts | Every 5 minutes | Existing authoritative overall/independent service usage, daily/monthly 80/90/100 thresholds; Alert Only. |
| Financial reconciliation | Daily 00:30 | Read-only 100-reference batches and private resumable cursor; no balance repair. |
| Historical estimates | Monday 00:45 weekly | Rolling 30 days; minimum 100 eligible records/exact group; stop at 50001 eligible observations if the 50000 bound is exceeded. |
| Technical retention | Daily 01:00 | At most 1000 technical logs and 1000 expired automation alert-dedup keys/run; strict older-than 30 days. |

Per-job leases last 120 seconds, use fresh fencing tokens, reject overlaps and stale tokens, and allow at most 5 attempts per slot. Failed/partial runs back off 30–300 seconds. Successful slots are skipped. Durable FX effects survive a crash between effect and completion. Rotating dispatch order, a 45 s dispatcher wall budget, bounded work and per-job exception isolation prevent an unrelated failure from stopping all work. Deployment secrets are private; Edge entry is disabled by default and rejects unauthorized/missing-config requests before network access.

## Local acceptance and reconciliation

The new `furgo-wp084-db/auth/rest/gateway` fixture uses actual local PostgreSQL, Auth and PostgREST. The browser runs the actual Admin Portal with all external requests blocked. Six real Auth actors cover Director, Customer, Manager, Executive, Marketplace Store and Driver; anonymous requests are also checked.

- Director monitoring renders in the existing Emergency tab, retaining all nine tabs. Other roles and anonymous sessions cannot read monitoring or call privileged worker RPCs. Switching accounts and refreshing clears the Director view. No browser page errors were observed.
- Recovery settles the known captured response once:8.91 Energy charged and 12.3525 released from 21.2625 reserved. Four-minute captured evidence is skipped; five/six-minute handling, repeat execution, concurrent claims and stale-token rejection pass. The original unknown 12-Energy hold and the new unresolved dispatched 21.2625 hold remain unchanged. No timeout refund, redispatch or settlement fabrication is introduced by the new scheduler.
- Available Energy is 2047.8275, held Energy 33.2625, settled charges 18.91, Coins 7 and recorded unverified MYR 0.001839. Bounded reconciliation flags the two deliberately inconsistent old synthetic costs, five unverified-provider executions and five unanchored legacy/synthetic wallets. It does not certify complete historical wallet provenance or repair records. It reports the snapshot scope explicitly.
- Synthetic image accounting starts at 600 reserved bytes. Delete failure retains 600. A successful injected delete plus committed acknowledgement whose response is lost releases exactly 100 once; retry leaves 500. The remaining 500 comprise 230 quarantined/unresolved bytes and 270 active bytes. Database drift is 0. The customer text message survives image expiry.
- Deterministic Storage observations plus actual reconciliation RPCs report missing 1, unknown 1, size mismatch 1 and unresolved writers 2; observed 306 bytes include 55 unknown bytes. Director output contains sanitized counts/status/times, no private paths, tokens or signed URLs. Database accounting is a logical snapshot; physical scanning is advisory, never certified physical capacity.
- FX invalid responses/network failure preserve the last valid rate; failure records deduplicate by daily slot. A validated deterministic 4.6 rate replaces the manual rate once, and retry does not duplicate the effect. Concurrent manual changes cause a conflict. Malaysia 08:00 boundaries, fixed URL, redirect rejection, timeout and response-size cancellation pass. **No external FX request occurred.**
- All three budget scopes × daily/monthly ×80/90/100 produce 18 threshold events and 36 deliveries to the two synthetic Directors. Reevaluation produces zero new deliveries. MYT midnight/month boundaries pass; alerts do not mutate rollout, rewards, exchanges or wallets. Automation failures/drift use sanitized, daily-deduplicated Director website inbox alerts.
- Technical logs older than 30 days are deleted; exactly 30-day and younger logs remain. Permanent audit, financial, consent, conversation, unresolved recovery and upload provenance/receipt evidence are not cleanup targets. Last run status remains in job state. No new log accepts arbitrary message bodies or secret/path strings.

**Connected Storage limit:** the new fixture does not run a physical Storage API. Deletion/list/info are injected deterministic adapters; accepted synthetic receipt helpers exercise the existing private contracts. Earlier accepted WP06 real Storage evidence remains intact and is reused. Fresh scheduler-to-physical-Storage integration, actual interrupted network deletion and deployed scheduling must be accepted under WP09. No physical capacity or production reliability is certified here.

## Approved historical methodology

P50 is the exact numeric median of actual authoritative settled Energy charges for eligible completed responses, calculated at backend precision. Text and image-assisted groups stay separate by service, mode, model, reasoning, pricing version and FX snapshot. The rolling 30-day window uses settlement time, refreshes weekly and requires 100 samples in each exact group. Positive display values round to the nearest whole Energy, minimum 1, as **“Est. X Energy / response”**. Wallet display, reservation and charging rules are unchanged.

Only completed settled executions with verified usage, matching authoritative settlement, valid historical pricing/FX and immutable verified-real-provider provenance qualify. Mock/unverified, free local/emergency, failed, cancelled, partial, unresolved, unsettled, incomplete-usage and out-of-window records do not qualify. The private provenance registry has no application writer; the existing provider contract does not yet supply reliable real/mock provenance, so an approved verification pipeline remains a deployment prerequisite.

Rollback-only synthetic fixtures verify 99 versus 100 samples, four separate service/mode/model/text-image groups, incompatible 99+1 FX snapshot histories, even P50, positive-minimum rounding and exclusions. No fixture provenance or cache record is committed. Actual connected customers in both services see **Energy estimate unavailable**, including configuration mismatch/stale-cache cases. No synthetic estimate is published as real history. Existing model selector, Add Energy and Settings layouts are retained.

The disclaimer remains exactly:

> Energy estimates are for reference only. Actual usage may vary depending on the conversation.

## Files and evidence

Modified preexisting files, and only these three relative to the WP08.4 baseline:

- `js/pages/admin-ai-controls.js` — append read-only monitoring in the existing Emergency tab.
- `js/furgo-ai-interface.js` — fetch/display compatible reference estimates and unavailable states in existing customer interfaces.
- `js/portal-notifications.js` — route sanitized automation inbox notifications.

New implementation files:

- `supabase/migrations/20261222190000_wp084_automation.sql`
- `supabase/functions/_shared/furgo-ai-automation.ts`
- `supabase/functions/furgo-ai-automation/index.ts`
- `supabase/automation/wp084-local-runner.mjs`
- `supabase/automation/WP084_DEPLOYMENT.sql.example`
- `js/ai-automation-status.js`

This report is new. Every new QA script, result, hash and screenshot is enumerated in [tests/wp084/manifest.json](tests/wp084/manifest.json), with reproduction instructions in [README](tests/wp084/README.md). Acceptance was executed in focused resumable phases; the consolidated reproduction runner is not presented as a separate later rerun. Unaffected accepted suites were reused.

Representative screenshots: [desktop Director](tests/wp084/director-desktop.png), [mobile Director](tests/wp084/director-mobile.png), [mobile monitoring](tests/wp084/monitoring-mobile.png), [Pet Assistant estimate unavailable](tests/wp084/pet-assistant-estimate-unavailable-mobile.png), [Nutritionist estimate unavailable](tests/wp084/ai-nutritionist-estimate-unavailable-mobile.png).

## Preservation and deployment gates

All 187 previous migration hashes remain intact; the additive migration makes 188 total. The final migration installs against a read-only accepted WP08.3 schema snapshot restored into a separate database inside the NEW WP08.4 container. All 172 retained containers preserve IDs, states, start times and mounts; routine health-log timestamps are excluded. All 483 tracked original main-workspace files and 1709 other baselined files retain hashes. Prior QA evidence, quarantines and retained reservations receive no writes. Read-only schema export is the only additional use of a retained database.

All new local jobs are disabled after acceptance. Both production AI services and image eligibility remain disabled; no provider/deployment gate is bypassed. T-01 and every existing WP09 gate remain open. WP09 must approve runtime secrets/authentication, registration/activation, real provider provenance and usage verification, actual FX/source access, physical Storage/receipt deployment, recovery under deployed failures, operational monitoring and production rollout. Source-data uncertainty and unresolved reservations remain visible. This is local implementation readiness, not production activation readiness. Stop at WP08.4.
