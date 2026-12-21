# WP06B.1 — local accounting foundation

Implemented in the existing integration worktree, branch codex/furgo-ai-integration, HEAD bbf60ab663b63885a9e60e0fe397ff7015e71854. No existing file was edited. No migrations added: 179 remain. Production images remain disabled. No provider dispatch, settlement integration, UI, jobs, hosted/database/Storage operations, paid calls, commits or pushes occurred.

## Official documentation review (2026-12-18)

| Configuration | Image input | Standard USD / million input; cached; output | Exact image formula, detail and provider sizing |
| --- | --- | --- | --- |
| Instant: gpt-6-luna, none | Verified | 0.10; 0.01; 0.50 | Unverified; denied |
| Think: gpt-6.1-terra, low | Verified | 1.00; 0.05; 5.00 | Unverified; denied |

Sources: [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna), [Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra), [vision guide](https://developers.openai.com/api/docs/guides/images-vision).

The guide describes URL, Base64 data URL and file-ID inputs; JPEG, PNG, WEBP and nonanimated GIF. Images consume billable input tokens. Its sizing and multiplier tables omit both configured identifiers. Rules for Astra or GPT-5.6 cannot establish these models' behavior. Exact-model image pricing, cache behavior and aggregate usage reconciliation require further verification. No supported numeric image estimate is claimed.

## Implementation and integration boundary

New server module: functions/_shared/furgo-ai-image-tokens.ts. Capability lookup uses existing MODELS identifiers without substitution. Metadata resolver is a trusted dependency, never a client callback: future callers must supply the existing exact-request provider authorization adapter and canonical processed database metadata. Resolver failures propagate. No runtime route uses this module yet; attaching it to reservation and dispatch is later work.

At most three distinct image IDs; JPEG processed metadata; positive safe integer dimensions at most 1280 on each axis. No client token estimate parameter. Every selected image is validated; nonempty selections fail with an explicit unverified accounting error. Unknown models fail closed. No permissive rule registration API exists.

Combined arithmetic validates nonnegative safe integers, detects addition overflow and rejects totals above 4000. This pure arithmetic utility is not an eligibility gate and must never receive browser estimates. Preparation reuses boundedPrompt/inputBound, including system instructions, pet context, selected history and user text. Text-only history selection remains unchanged. No selected image is dropped. Individual/combined result contracts exist, but only empty-image results can currently succeed; numeric image estimation is blocked by missing evidence.

Representative processed inputs: 720×1280 portrait, 1280×720 landscape and 1280×1280 square each yield “exact_model_token_rules_unverified” for both models, for one, two and three selections. There is no honest model-specific numeric calculation available. Arithmetic-only fixtures (not model estimates): text 3700 + three 100-token bounds = 4000; text 3701 + those bounds is rejected.

Aggregate usage utility validates and copies input/cached/output without adding image estimates. It is not wired to settlement. Production acceptance must verify that actual Responses aggregate input includes images, cached input is a subset, output includes reasoning, and immutable pricing snapshots cover any cache writes, regional or processing premiums before image billing can open. Existing provider usage parser and financial engine remain unchanged.

Existing eight-decimal fixed-point Energy, 1.25/1.50 multipliers, 1.05 buffer, FX/pricing snapshots, separate wallets, 400/800 output limits and minimum 128/256 output affordability remain intact. Upload cannot charge through this module: it has no wallet/store/provider dependency.

## Actual verification

- Focused new accounting plus existing engine: 16 passed, 0 failed.
- All furgo-ai-*.test.mjs units: 79 passed, 1 failed. Existing foundation fixture omits selected_pet_id; existing receipt validation rejects undefined with invalid_receipt. Both files retain their starting hashes. Left unchanged to preserve prior work and scope.
- Strict TypeScript: new module and dependencies passed; existing WP06A9 strict project passed.
- No SQL suite or clean installation rerun: no migrations or SQL were changed.
- All preexisting captured Supabase files retained hashes; see WP06B1_VERIFICATION.json. Full test outputs are WP06B1_FOCUSED_TESTS.txt and WP06B1_ALL_TESTS.txt.
- New reusable tests: tests/furgo-ai-image-tokens.test.mjs. Positive exact-model numerical accounting and model differences are blocked, not claimed tested. Synthetic combined bounds test arithmetic only.

Quarantines A 1,048,620; B2 110; C 44; A9 22 reserved bytes were not accessed or mutated. Prior evidence is preserved; no fresh database-state certification is claimed. Existing WP06A final gates remain mandatory, including real processing/package, staff/HTTP authorization, lifecycle/provider binding and production financial reconciliation. Stop at WP06B.1.
