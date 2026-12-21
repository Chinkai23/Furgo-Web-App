# WP06B.2 — request-bound image input integration

Local implementation complete within the pre-reservation blocking boundary. No production image eligibility, real OpenAI count/generation transport, new Energy reservation or settlement, UI or scheduler is enabled. Branch codex/furgo-ai-integration; committed HEAD remains bbf60ab663b63885a9e60e0fe397ff7015e71854.

## Changed files

Existing application files changed in this work package only:

- functions/_shared/furgo-ai-engine.ts: executeRequest accepts a typed prepared image input and rejects it with image_reservation_unavailable before the existing store/reservation/provider path. String prompts keep the original execution behavior and duplicate-dispatch protection.
- functions/_shared/furgo-ai-handler.ts: imageIds/images/attachments properties receive image_execution_unavailable before text shortcuts, request creation, persistence, reservation or provider access. No customer option enables mock counting or image dispatch. The successful customer image flow remains disabled pending WP06B.3; no image-bearing request silently becomes text-only.

New implementation and reusable tests:

- functions/_shared/furgo-ai-image-input.ts
- tests/furgo-ai-image-input.test.mjs
- tests/furgo_wp06b2_connected.mjs

New report/evidence files: this report, WP06B2_VERIFICATION.json, WP06B2_APPLICATION_TESTS.txt, WP06B2_CONNECTED_TESTS.txt, WP06B2_SQL_REGRESSIONS.txt and WP06B2_QA_SETUP.txt. All prior WP06B.1/R modules/tests/evidence and WP06A evidence remain unchanged.

## Server contracts and ordering

prepareImageInput requires an actual prepared request identity, ordered UUID selection, existing imageAuthority-compatible server adapter, trusted immutable writer-record reader and bounded byte reader. These are server dependencies, not request/configuration knobs. The caller obtains user/request/service/mode/selected pet from trusted preparation. The existing database binding/provider RPCs remain the source of owner, service, conversation/generation, selected pet, consent, rollout, ready-state, expiry and exact-request authorization. No new SQL privileges, reader RPC or migration is introduced.

1. Snapshot only declared server request fields and normalize one-to-three unique image IDs. Reject empty, duplicate, invalid or excessive selections.
2. Bind the entire ordered selection through furgo_ai_bind_images. Authorize every selected image through furgo_ai_image_provider_authorize before retrieval. A failure rejects the whole operation.
3. Read immutable writer identity/path/byte count/SHA-256 from the trusted reader. Require exact selected ID, safe bounded byte count and digest. Retrieve from a fixed private AI bucket through server credentials, no redirect/retry/signing or customer URL. Streaming retrieval is bounded by the recorded size and 10-second timeout, even without Content-Length.
4. Copy bytes, verify exact length and SHA-256, inspect JPEG format and derive processed dimensions from the verified bytes; enforce positive safe integer dimensions at most 1280. Trusted writer digest ties these dimensions to issued content. Actual decoder/stripping/package acceptance remains WP06C. No client dimensions or token estimate are used.
5. Build the Responses input_text and selected input_image data URLs in the bound order; include only the existing system instructions and serialized message/context/history. Paths, user/request IDs, credentials and writer metadata stay outside provider input. No Files API operation or persistent provider file ID exists.
6. Reauthorize all images after retrieval. Freeze nested provider input and exact ordered selection. SHA-256 identity covers the server request, selected IDs and accounting-relevant payload. A private WeakSet rejects forged prepared objects. Image detail is omitted consistently, preserving the API default; no detail mode/model substitution is performed. This is a local payload shape, not verified production detail eligibility.
7. countPreparedInput rebinds/rechecks exact authorization immediately before invoking a server-owned InputCounter, validates returned identity and safe integer total ≤4000, then reauthorizes again. The counter receives the same frozen model/reasoning/instructions/input used by generationInput. No actual counting transport or endpoint configuration is supplied. Counts cannot authorize dispatch or update a wallet.
8. generationInput is a pure local payload projection with store:false, stream:true and existing 400/800 output limits/minimums. It is not an authorization grant or transport. The production engine rejects prepared image input before any Energy reservation. Test-only mock transport lives in tests and inspects serialized payloads; no production switch selects it.

Official structure source: [OpenAI Images and vision](https://developers.openai.com/api/docs/guides/images-vision), “Giving a model images as input”. Responses supports input_image with a Base64 data URL alongside input_text. Exact-model counting/detail/usage operational acceptance remains the WP06B.1R/WP09 gate.

Authorization is a point-in-time check. Future WP06B.3 dispatch must atomically coordinate the durable request reservation/dispatch grant with image authorization in the appropriate request state: the current image RPC requires state=created and cannot simply be called after the existing reserve RPC changes it to processing. This revision does not claim to solve that transaction or allow a second dispatch. Count/preparation checks cannot retroactively withdraw an already transmitted provider request. Mutable conversation/generation, deletion and consent are rechecked before mock use; real dispatch is absent.

## Actual acceptance

- Application units: **100 passed, 0 failed** (80 retained plus 20 new). Both services, both configured models, 1/2/3 images; ordered/frozen payload; identity mismatch/forgery/count limits; invalid selections/integrity/dimensions/retrieval; revocation during preparation and counting; zero engine reservation/provider calls for image input; customer shortcut/override denial; bounded private-reader behavior; existing text-only and financial engine regressions.
- Connected SQL plus mock-byte/count/generation acceptance: **12 authorized payload combinations passed**, with exact model, ordered selected IDs, serialized image content, store:false and matching count/generation input inspected. The existing authority adapter calls actual database RPCs as service_role. Cross-service/cross-pet selection and cross-customer actor are denied; pending/deleted/expired/time-expired/stale attachment and conversation generations denied; consent and rollout changes after preparation denied; deletion before count denied. Wallet snapshots and execution records match before/after; actual provider calls = 0. No successful mock execution is represented as a billable engine dispatch.
- The connected harness uses the existing isolated QA setup and accepted synthetic HMAC receipt fixture. Writer integrity metadata is read directly under the QA database owner; bounded retrieval uses an injected synthetic Storage response. It does not certify real Storage GET, actual JPEG decoding, a deployed metadata reader or hosted HTTP acceptance. Synthetic JPEG headers exercise input contracts, not decoder quality. No real private image bytes, privileged credentials or sensitive paths appear in evidence.
- Clean disposable environments installed **179 migrations** using the existing harness. No migration was added or changed.
- Strict TypeScript passed for new input/engine/handler modules and dependencies, and for the existing WP06A9 image project. Connected script syntax check passed.
- Existing current execution SQL suite: PASS. Existing image binding SQL suite using the accepted synthetic receipt adapter: PASS. Both rolled back.
- Two historical SQL suites were run and failed without application changes: financial_local calls revoked furgo_ai_begin_request (permission denied); nutrition_pet_isolation references absent pet_profiles.pet_data_version. These are not counted as passes and no assertion, grant or schema was weakened to make them pass. The current execution suite and connected wallet invariance provide the affected financial/execution checks. Full compatibility of those historical harnesses remains unresolved.

The initial SQL runs on the populated integration fixture also failed on pre-cutover financial activity / consent version state; reruns used a second clean disposable environment. Early connected-harness attempts had fixture substitution, SQL-role/session and generation-probe rollback mistakes. Those were test harness issues; generation changes legitimately retire synthetic images. The final reusable harness uses a persistent SQL session, resumes only its fixed disposable 12-case checkpoint, and rolls back generation/rollout/consent probes. No quarantined writer was touched or force-settled.

## Limits and next gates

Local multimodal payload integration and mock counting are accepted within the explicit blocked dispatch boundary. The production HTTP handler does not retrieve or disclose images yet. A deployable least-privilege integrity/metadata reader is intentionally absent because the current RPC surface exposes no writer digest; the server dependency must be implemented and reviewed before activation. Customer input cannot provide that dependency.

WP06B.3 must integrate image-aware input reservation and atomic pre-dispatch authorization with the existing durable execution grant, affordable output and immutable pricing/FX snapshots. Preserve separate wallets, 1.25/1.50 service multipliers, 105% buffer, eight-decimal Energy, minimum output rules and 400/800 output including reasoning. No image estimate may be added to aggregate actual provider input again. Nothing in this revision uploads/counts/charges through a wallet.

WP09 must verify real counting for gpt-6-luna and gpt-6.1-terra, accepted detail behavior, count/generation equivalence, privacy/consent for preflight disclosure, rate/latency behavior and actual vision/cache/reasoning/billing reconciliation, plus existing WP06A production gates. WP06B.1 capability remains ineligible; no live request was made.

Preservation: all preexisting captured files except the two declared application edits retain hashes; all 179 migration hashes and prior WP06A/B evidence retained. Quarantines A 1,048,620; B2 110; C 44; A9 22 bytes were not accessed or modified. Evidence byte identity is verified locally; no fresh quarantine database/backend snapshot is claimed. Disposable environments are furgo-wp069-accept-wp06b2-* and furgo-wp069-accept-b2reg-*, separate from all retained quarantines. No hosted/staging/main-workspace operation, paid resource, merge, commit or push. Stop after WP06B.2.
