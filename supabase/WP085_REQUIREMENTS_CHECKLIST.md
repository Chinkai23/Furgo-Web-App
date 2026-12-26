# WP08.5 requirements-to-implementation checklist

Baseline reviewed before product edits: owner WP08.1/2 A/2 B/3/4 requests and the two reward/estimate clarifications; WP08.1, WP08.1R, WP08.2A, WP08.2B, WP08.3 and WP08.4 reports with their SQL/browser/preservation evidence; current nine-tab implementation, WP07 approved restoration and screenshot references; WP06 final gate register.

No separate owner-supplied Manage AI visual mockup is available in this worktree or the supplied attachments. The accepted WP08 screenshots and existing Furgo Admin Portal are the visual baseline. Original WP07 A/B/C source images are not present here; accepted final Chrome/WebKit captures and the restoration report are available. Retain the existing design; do not reconstruct a new one.

| Requirement | Existing implementation / acceptance target |
| --- | --- |
| Exactly nine approved tabs and Director navigation | admin-ai.js; actual Admin Home route, all nine destinations, keyboard/focus and mobile active-tab visibility. |
| Financial Dashboard | Existing authoritative dashboard RPC; known synthetic available/held/settled/cost totals and overall/service periods, no private content. |
| Dynamic Model Settings | Versioned independent service settings, two modes only, local declaration/mock validation, confirmations/cancel and immutable audits. Fixed token budgets stay read-only. |
| Rewards Management | Three reward forms, independent 1–7 MYT calendar-day Energy intervals, future-effective changes, locked claim boundaries, confirmation; no wallet adjustment. |
| Manual FX | Existing validated manual writer and fixed-source automation status; last valid rate retained; no external request. |
| Budget Management | Three scopes, daily/monthly MYR, confirmation/audit; Alert Only. |
| Budget Notifications | Existing Director inbox, threshold delivery/dedup/read state; integrate actual automation status without a new tab. |
| Statements | Four categories, MYT filters, bounded pagination, representative CSV/XLSX/PDF exports and exact filtered totals. Reuse accepted twelve-export matrix. |
| Privacy Management | Independent version/status/statistics, unpublished draft/review, exact owner approval required for publication; Director cannot grant customer consent. |
| Emergency Stop | Independent disabled/internal/all controls, confirmation, immutable audit; existing holds/settlement and production gates unchanged. |
| WP08.4 monitoring | Existing read-only job/recovery/logical Storage projection in approved sections; retain advisory physical scan and real-provider provenance limits. |
| Customer estimates | Existing model/Add Energy/Settings layouts; exact disclaimer, informational only. Test eligible display in an explicitly synthetic browser-only fixture; committed connected history remains unavailable. |
| Responsive browsers | Actual Chrome and cached WebKit at 390/768/1440; controls/tables/dialogs/long content/scroll/focus/loading/empty/error states. |
| Security | Actual Auth/PostgREST/database role matrix for read/write/export/maintenance boundaries; stale responses after switch; private history/images/legal/wallet restrictions. |
| Regression | Representative Admin Home/inbox and customer AI interactions only; reuse unaffected WP04–WP08 suites and WP06 production gate evidence. |
| Owner preview | One isolated persistent loopback URL, synthetic Auth, private credential retrieval, all-tab screenshots and confirmations/notification/monitoring captures. |
| Preservation | Starting 188 migrations and 176 retained containers; hash/state/main-workspace comparisons; no hosted/live/paid/Git publication. |

Results and any confirmed corrections are recorded in WP 085_INTEGRATED_ACCEPTANCE_REPORT.md. T-01 and every WP09 gate remain open. Stop after WP08.5 for owner visual acceptance.
