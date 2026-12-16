# WP04 local implementation status

The local transport uses the Responses streaming endpoint with store=false,
explicit model and reasoning settings, and no automatic model fallback. This
does not guarantee zero provider retention. Separate Edge secrets are named
FURGO_PET_ASSISTANT_OPENAI_KEY and FURGO_NUTRITIONIST_OPENAI_KEY. No keys are
included. FURGO_AI_EXECUTION_ENABLED defaults to off. Database rollout, consent,
pricing and FX must also authorize execution.

Official references
- https://developers.openai.com/api/docs/models/gpt-6-luna
- https://developers.openai.com/api/docs/models/gpt-6.1-terra
- https://developers.openai.com/api/docs/guides/streaming-responses
- https://developers.openai.com/api/reference/resources/responses/methods/create
- https://developers.openai.com/api/docs/guides/your-data

The text budget uses UTF-8 byte length plus framing headroom. It is an
estimate, not verified provider tokenization. Images and tools are excluded.
Model access and actual token accounting require controlled WP09 verification.
Provider cache-write billing and any pricing changes require reconciliation
before enabling live execution.

Reservation and settlement use private PostgreSQL transactions and immutable
request pricing anchors. A dispatch is recorded before the external call.
A timeout can leave acceptance unknown. Recovery never redispatches and releases
uncertain reservations after the review window. Captured usage is settled once.
A disconnected client can leave the Edge runtime running until its lifetime
limit. The recovery contract has no installed scheduler.

## Outstanding acceptance work

WP04 remains blocked for acceptance. Durable streaming checkpoints, authenticated
stop/reconnect and explicit continuation client contracts, full pause/resume
behavior, provider failure and valid-response policy, and comprehensive
concurrency and privacy tests remain incomplete. The initial handler does not
provide a finished browser execution flow. Quick replies cover exact greetings
and acknowledgements only. Nutritionist without a selected pet returns a
clarification signal. Verify mapping date windows and all ownership cases.

Before deployment complete the WP04 tests, security review and coordinated
WP09 hosted compatibility, financial recovery, retention and cutover gates.
WP06 image handling, WP07 customer interfaces and legacy browser history,
and WP08 scheduling and notifications remain outstanding. No hosted changes,
legal publication, production cutover or live provider tests were performed.

## WP04.1 lifecycle

Dispatched workers persist cumulative text checkpoints at 512 characters or
one second, whichever comes first, when a text delta arrives. Sequence numbers
start at one. An identical retry is accepted and conflicting or out-of-order
writes are rejected. A conversation-generation change removes checkpoints.
Only dispatched, authorized workers may write; stop and terminal states reject
late writes. Checkpoints contain visible output only and are private chat data.

The authenticated Edge contract accepts action=status, stop or pending with
conversationId and petId, and requestId for status/stop. The endpoint fixes
the service identity. The database checks ownership, conversation, pet,
generation, consent and rollout. Status returns the latest checkpoint and
final persisted response when available. Reconnect replaces the displayed
checkpoint rather than appending it. It never dispatches a provider request.
Pending discovers authorized paused/in-flight requests for the selected
conversation across sessions. No provider stream resumption is claimed.

Stop persists an idempotent intention. The worker checks authorization and
stop status on deltas and polls while waiting, aborting the local stream when
possible. A local abort cannot guarantee provider cancellation or billing.
A terminal result already received may win a stop race. Settlement and
recovery serialize on the execution row.

Completed, output-limit and customer-cancelled responses with nonempty visible text and reliable
usage can be charged up to the reservation. Failed, empty, unauthorized or
uncertain responses receive no customer charge. Known usage is recorded
separately. An interrupted stream without reliable usage follows stale
release, even when a checkpoint contains visible text. Hidden reasoning and
technical errors are never valid responses.

Explicit continue_paused creates a new request linked to the paused parent,
with the same input and model. The original user message is not duplicated.
Output-limit continuation uses a new request with parentId, the same model,
current pricing and a new reservation. No automatic exchange or redispatch
occurs. The database rejects competing dispatched continuations.

An external acceptance can precede local persistence. Recovery never retries
that external call. Unknown costs remain unknown. A scheduled worker and live
provider verification remain deployment requirements.

## WP04.2 acceptance

Cancellation with reliable usage and visible partial text is chargeable within
the reservation. Unknown usage and whitespace-only output never qualify.
The transport may lose usage when locally aborted, so live cancellation
billing remains unverified. Usage capture requires the validated response
boundary, including for the service role. Dispatch rate counts use the
dispatch timestamp. A paused request cannot dispatch again under its old ID.

The local acceptance suite covers independent expected-value accounting,
transaction rollback, privilege checks, rate boundaries and coordinated
independent-connection races. Engine fault simulations are separate from
database fault injection. Live provider behavior remains unverified.

## WP04.3A isolated Edge fixture

The local runner copies the current shared AI modules and production entrypoints
to a temporary fixture. It substitutes the test-only handler through relative
imports. The original handler retains its default production provider factory.
The gateway and fixture are mounted read-only in the cached Edge Runtime image.
PostgREST and Edge share the disposable PostgreSQL container's network namespace,
which has no external network or published ports. Only synthetic JWTs and keys
are generated. The runner removes its temporary fixture and gateway containers.

Run `python3 supabase/tests/furgo_ai_edge_acceptance.py <isolated-db-name>`
for service/model, Quick Reply and basic authorization checks. Append
`lifecycle`, `financial`, `security`, `delivery`, `race` or `checkpoint`
to run the corresponding targeted checks. The database must already contain
the local migrations and be network-isolated. The security mode changes
synthetic rollout settings. Use a fresh disposable database between suites
when necessary. The race check uses concurrent SQL transactions. Delivery
cancels the response body in the test gateway.

## WP04.3B browser fixture

The Chrome fixture `supabase/tests/furgo_ai_browser_local.cjs` renders the
actual AI page modules with a synthetic Supabase client. It blocks non-local
requests and substitutes a local preference-save stub. It covers streaming
rendering, modes, quick replies, duplicate submission, pet switching and
stale session rejection. It does not verify the full portal application or
a live browser-to-PostgreSQL connection.

Run with `FURGO_PLAYWRIGHT_PATH=<installed-playwright-core-directory> node
supabase/tests/furgo_ai_browser_local.cjs` on a Mac with Chrome installed.
