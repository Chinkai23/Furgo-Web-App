# WP06B.1R — verification and regression resolution

Reviewed 2026-12-18 in the existing integration worktree, branch codex/furgo-ai-integration, committed HEAD bbf60ab663b63885a9e60e0fe397ff7015e71854. This report supplements rather than rewrites WP06B1_ACCOUNTING_FOUNDATION.md. No live API request (including counting), database/Storage/hosted operation, paid resource, dispatch, main-workspace edit, commit or push occurred.

## Separate verdicts

| Area | Verdict |
| --- | --- |
| Exact-model image capability | Verified image input for gpt-6-luna (Instant/none) and gpt-6.1-terra (Think/low). No model changes. |
| Official pre-generation counting | Official multimodal endpoint exists; documented free. Preferred candidate, but exact-model availability, accepted detail configuration and operational acceptance remain unverified. Not production enabled. |
| Exact-model formula | Not found in current official sizing/multiplier tables for either identifier; unavailable for implementation. |
| Conservative accounting | No useful documented upper bound established for these identifiers. Keep rejection rather than guessing. |
| Broader regression | Preexisting fixture defect reproduced on isolated committed baseline; corrected fixture only. Full unit suite now 80/80. |
| WP06B.2 local development | Ready for isolated mock-provider contracts and synthetic metadata/payload/lifecycle integration. Not approval for real provider image dispatch or production eligibility. |

## Exact official sources and findings

1. [Counting tokens](https://developers.openai.com/api/docs/guides/token-counting): describes POST /v1/responses/input_tokens, full multimodal input counts including formatting, instructions, messages and conversations. Same model/input/instructions/tools must be used for counting and generation; max_output_tokens belongs only on generation. This is a full-request count, not an image-only estimate. Thus system instructions, selected pet context, explicit conversation history and user text count when actually included. The guide does not enumerate support for either configured model. Exact-model endpoint availability is unverified, not declared unsupported.
2. [Count API reference](https://developers.openai.com/api/reference/resources/responses/subresources/input_tokens/methods/count): image_url accepts URL or Base64 data URL; file_id references uploaded content. Generic image detail schema has low/high/auto/original, default auto. Schema acceptance is not proof of every detail level for either exact model. Returns input_tokens plus object type; no guaranteed image/cache breakdown or reservation quote. No endpoint-specific numerical throughput/latency guarantee was established.
3. [Official Help Center: Understanding and counting tokens](https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens), “Count a complete Responses input”: explicitly states input counting is free and does not consume normal model inference quota; later generation is billed separately. This establishes counting price, not unlimited throughput, storage charges or a latency SLA. It also distinguishes aggregate Responses input/output usage from visible text.
4. [Luna model](https://developers.openai.com/api/docs/models/gpt-6-luna) and [Terra model](https://developers.openai.com/api/docs/models/gpt-6.1-terra): both explicitly list image input and Responses support. These do not separately certify the counting subresource. No actual organization/project access was checked.
5. [Images and vision](https://developers.openai.com/api/docs/guides/images-vision), “Model sizing behavior” and “Calculating costs”: neither exact configured identifier appears in the sizing or multiplier tables. No formula from Astra, GPT-5.6 or a similarly named model is applied. No applicable conservative token ceiling was found. Provider sizing/detail limits remain unverified; Furgo's 1280-edge/three-image restrictions remain unchanged.
6. [Rate limits](https://developers.openai.com/api/docs/guides/rate-limits): generic operational guidance is not a published count-endpoint RPM/TPM guarantee. Do not reuse model generation RPM/TPM figures as counting quotas. Need endpoint-specific confirmation and bounded failure handling.
7. [Data controls](https://developers.openai.com/api/docs/guides/your-data): reference for production privacy review. Counting-specific retention/ZDR/residency acceptance was not established here. Do not infer counting is local or inherits store:false generation semantics.

No supported offline multimodal counter for these exact identifiers was established. Local plain-text tokenization cannot certify the complete image request.

## Accounting alternatives and recommendation

| Requirement | A: official counting | B: exact-model formula | C: documented upper bound |
| --- | --- | --- | --- |
| 4000 total input; ≤3 images | Count complete frozen payload; reject >4000, never truncate images. Application enforces image count. | Could combine all image bounds with existing text bound, but no applicable formula verified. | Could combine conservative bounds, but no useful applicable bound verified. |
| 105% Energy reservation | Retain 1.05 on existing fixed-point reservation; count is input, not Energy. | Same contract if later verified. | Same contract; buffer cannot repair an unproven token bound. |
| Immutable price/FX snapshots | Use captured snapshot, reserve input at uncached rate; do not predict cache savings from count. Validate any additional pricing dimensions separately. | Same, without count-service dependency. | Same; overreservation can reduce affordable output or reject unnecessarily. |
| Actual usage settlement | Use actual aggregate provider input once; do not add counted image tokens again. Keep cached tokens a subset and include reasoning in output cap. | Same. | Same; settle actual usage, never bill upper bound as actual. |
| Consent/privacy | Separate pre-generation disclosure to OpenAI is required. | Local calculation could avoid this extra disclosure. | Local bound could avoid extra disclosure. |
| Latency/cost | Extra network/processing round trip; documented free counting, generation separately billed. No measured latency. | No extra API latency or charge; blocked on evidence. | No extra API latency or charge; blocked on evidence. |

Recommendation: pursue A for later acceptance, retain fail-closed production eligibility now. Free counting materially improves feasibility, but is not sufficient to open the image gate. A single returned total must replace the whole input estimate for that payload; adding text/image bounds again would double count. It does not justify changing existing text-only accounting in this revision.

Privacy implication (architectural deduction): OpenAI must access the images to count the multimodal payload before generation. Data URLs transmit image bytes on that call, URLs permit remote retrieval, and file IDs require prior upload/provider possession. Metadata alone is not equivalent. Counting may disclose an image even when the eventual request is rejected for budget or cancelled. Apply the same owner/service/pet/request/generation/consent/rollout fences before counting; reauthorize before generation. Minimize payload lifetime, avoid bearer URLs in logs and prohibit client URLs. Consent must cover preflight processing and rejection without generation. Do not charge Energy merely for upload or counting.

## Precise WP09 verification plan (not executed)

1. Obtain official support confirmation for counting each exact identifier and selected detail, plus endpoint rate limits, access requirements, timeout behavior and privacy/retention/residency terms. Record dated sources. Verify documented free terms remain current.
2. Define one immutable generation payload builder; count its accounting-relevant projection with identical model, instructions, explicit history/context, image bytes and detail. Snapshot/hash processed bytes and configuration. Exclude only documented generation-only fields. Disable automatic truncation; reject mutation after count. No mutable provider-managed conversation state in this path.
3. First implement transport mocks: two models; portrait/landscape/square and tiny/1280-edge processed images; 1/2/3 selections; 3999/4000/4001 counts; malformed/negative/unsafe counts; auth failures, 429, timeout, stale consent, clear/delete/retirement, changed digest/model/detail, and insufficient Energy. No dispatch or charge on failed preflight. Preserve every selected image or reject the whole request.
4. Under separate explicit authorization only, use synthetic nonprivate images for actual count and generation comparison. Capture exact payload hashes, count input_tokens, actual aggregate input_tokens/cached subset/output including reasoning, and billing evidence. Require equality for identical frozen payloads; investigate every discrepancy before enabling a configuration. Test repeat/cache cases and signed-URL lifetime, plus rate/latency failures. This step may involve paid generation and is not authorized or executed now.
5. Reconcile reservation/settlement against existing immutable price/FX snapshots, eight-decimal Energy, separate wallets, 1.25/1.50 multipliers, 1.05 buffer, minimum output affordability and 400/800 total output caps. Never add image estimates to aggregate usage. Review cache-write/processing premiums independently. Acceptance must show no new settlement behavior bypass and no upload-only charge.
6. Close existing WP06A/WP09 gates for real image processing, private HTTP/staff access, binding, lifecycle races and operating configuration before any production enablement. Local mocks can proceed while these gates remain open. No scheduler, UI or real dispatch implemented here.

## Regression evidence and actual changes

Failing test: tests/furgo-ai-foundation.test.mjs:26, “verified identity and access gate precede privileged RPC”. Expected beginAiRequest to return created:true, then pass access/consent/RPC-order and unauthorized checks. Actual: invalid_receipt at furgo-ai-foundation.ts:85 before those assertions.

Baseline comparison extracted only the test and self-contained foundation module using git show HEAD:<path> into an isolated temporary directory. Both starting files were byte-identical to committed HEAD. Running that isolated test gave 2 passes, 1 failure, same invalid_receipt stack. No reset, checkout or worktree mutation was used for comparison.

Cause: the mocked RPC receipt omitted selected_pet_id. Existing production validation accepts null or a valid UUID and rejects undefined. This request selects a pet, so fixture now returns selected_pet_id:request.petId. Original created assertion is retained and an additional selected-pet equality assertion verifies the selected identity. All original access/RPC order/unauthorized assertions remain; no test is skipped or weakened. Application code and its receipt contract are unchanged.

Changed existing file: tests/furgo-ai-foundation.test.mjs only. New evidence: WP06B1R_BASELINE_TESTS.txt, WP06B1R_ALL_TESTS.txt, WP06B1R_VERIFICATION.json and this report. Prior WP06B.1 module/tests/reports and WP06A evidence remain unchanged.

Actual checks: full furgo-ai-*.test.mjs suite **80 passed, 0 failed**; strict TypeScript for accounting/foundation modules and the existing WP06A9 project both passed. No migration needed: all 179 migration hashes preserved. No database/Storage access: quarantines A 1,048,620; B2 110; C 44; A9 22 reserved bytes left untouched; existing evidence retained, no fresh state certification claimed. Stop after WP06B.1R.
