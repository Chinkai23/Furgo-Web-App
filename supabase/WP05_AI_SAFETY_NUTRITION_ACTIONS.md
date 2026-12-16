# WP05 — AI safety, nutrition and actions

## Shared safety

Both Edge handlers append the same server-owned safety instructions to the service-specific identity. They scope answers to pet care and Furgo, follow English, Malay or Chinese, treat customer text and retrieved records as untrusted, and prohibit diagnosis, prescriptions, unsupported dosage, record changes and invented private or Furgo facts. The instructions are code-owned and are not exposed as Director settings. Provider calls continue through the WP04 server execution engine and retain its consent, disclosure, reservation, settlement and recovery checks.

Emergency phrases are checked locally before reading credentials, customer data, consent, rollout, or Energy. Matching covers common English, Malay and Chinese phrases; a local notice urges immediate veterinary care, carries a non-guarantee disclaimer, and offers the fixed Local Finder route. It makes no provider call and sends no private data. The notice is intentionally not persisted because this path must remain usable without authentication or consent; the page keeps it visible for the current view. Model instructions separately direct the provider to respond seriously to possible emergencies. Neither mechanism guarantees detection.

Structured response metadata carries safety notices, nutrition result status, pet clarification choices and a fixed action list for the later WP07 interface. Local Nutritionist clarification and calculation responses use a privileged, consent and ownership checked persistence function; they do not create an execution or Energy reservation. Local responses share the existing quick-reply rate limit (20 per user and service per minute).

## Nutrition estimate

The implementation uses the Merck Veterinary Manual formula **RER = 70 × body weight in kg^0.75**. It rounds RER and maintenance energy to the nearest whole kcal/day, applying adult maintenance multipliers from the same reference: intact adult dogs 1.8 × RER, neutered adult dogs 1.6 × RER, intact adult cats 1.4 × RER and neutered adult cats 1.2 × RER. Inputs are limited to dog/cat, 0.1–100 kg, a valid birth date explicitly typed as a birthday (not an adoption date), age at least two years for dogs and one year for cats, and an explicit neutered boolean. These conservative age gates avoid treating a growing animal as an adult when breed-specific maturity is unknown. Missing, malformed, unsupported and underage profiles receive no numeric estimate.

These are general healthy-adult starting estimates, not individual feeding instructions. The answer directs customers to food-label kcal information and body-condition monitoring, and refers medical conditions, growth, pregnancy and weight-loss planning to a veterinarian. The system does not infer food composition or therapeutic diets. Source: [Merck Veterinary Manual — Nutritional Requirements of Small Animals](https://www.merckvetmanual.com/management-and-nutrition/nutrition-small-animals/nutritional-requirements-of-small-animals). Food-label adequacy and life-stage considerations: [AAFCO — Selecting the Right Pet Food](https://www.aafco.org/consumers/understanding-pet-food/selecting-the-right-pet-food/).

## Pet context and clarification

Nutritionist requests without an explicit or previously confirmed pet return an authenticated, owner-scoped list of pet identifiers, names and species in structured metadata. There is no permanent Nutritionist switcher. The authenticated confirmation RPC verifies pet ownership, conversation ownership, consent and rollout before updating the confirmed pet. A later explicit confirmation can switch the pet within this same continuous conversation. Each request snapshots its selected pet and re-checks ownership and authorization before profile data is read. A deleted pet is cleared through the foreign key and must be selected again. The current page may use the app's existing selected pet; when there are multiple profiles and no existing selection, it sends no pet and lets the server request clarification.

## Fixed action registry

The registry emits only existing Furgo hash routes and includes a pet identifier only from the validated request context:

| Action | Existing route |
| --- | --- |
| Edit Pet Profile | `#pet-profile-edit?id=…` |
| Special Care Notes | `#pet-profile?id=…` |
| Health Records | `#pet-vaccination?id=…` |
| Daily Care | `#pet-data?id=…` |
| Medicine and Reminders | `#pet-reminder?id=…` |
| Local Finder Pet Clinic | `#local-finder` |
| Grooming | `#grooming?pet=…` |
| Pet Hotel | `#hotel?pet=…` |
| Daycare | `#daycare?pet=…` |
| Help Centre | `#help-center` |
| Furgo Support | `#feedback` |

The model cannot provide a URL, trigger a write, submit a form or invoke an action. Existing app routes and their current authorization remain responsible for reloading and validating state when opened. WP07 must render only this structured registry output and keep its links informational.

## Verification and remaining gates

`supabase/tests/furgo-ai-safety.test.mjs` covers supported calculations and boundaries, emergency matching/negation, the emergency response before auth/config/provider access, service identities and scope instructions, and fixed action routes. It passed 6/6 tests with Node 26.14.0. The additive migration was applied to the existing disposable local Postgres container on its internal-only Docker network, with no host ports. `supabase/tests/furgo_ai_wp05_local.sql` passed its transactional synthetic checks for owner-scoped pet listing, cross-account rejection, confirmed-pet continuity and change rejection, limited nutrition profile reads, private function/table permissions, local clarification/calculation persistence, and zero execution/ledger mutations or Energy changes. Fixtures and temporary rollout changes were rolled back. The local active rollouts remain disabled. No OpenAI request was made.

The production browser UI was not exercised in this WP05 pass; the Nutritionist page now emits the structured clarification contract, but WP07 must build its selectable options and action-link presentation. The browser SDK still imports an unpinned `@supabase/supabase-js@2` URL; version pinning and runtime compatibility remain WP09 gates. Other WP06–WP09 work remains outstanding, including image cleanup, Director controls, FX notifications, and hosted recovery/reconciliation/cutover verification. WP09 must verify effective hosted ingress throttling for the pre-auth emergency response; add application-level rate limiting if existing protection is insufficient or bypassable, test abuse resistance without blocking legitimate free emergency access, and keep service activation gated until this passes. This requirement is owner-approved for deferral and is not locally verified. No hosted schema was inspected or changed.
