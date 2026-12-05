# Furgo Legal and policy acceptance v1.0 rollout

## Confirmed local configuration

Furgo Tech Sdn. Bhd., SSM 202601041959 (1704054-K), incorporated 12 October 2026. Contact is support@furgo.app and +6014-361 8699. Privacy Policy and Terms of Service are both version 1.0 with effective and last-updated dates of 5 December 2026. English and Bahasa Melayu are available at `/#privacy` and `/#terms`; add `?lang=ms` for Bahasa Melayu. The public footer and policy contact blocks use central company configuration. No company address appears in either policy. Beta Live remains scheduled for 12 December 2026.

Both policy releases have `published: true` in `js/legal-content.js` for the approved 5 December 2026 publication. The registration form still checks the current policy pair and database publication state. Keep native signup and Furgo enrollment disabled. After signed-out page verification, apply [the guarded policy configuration update](maintenance/publish_policy_v1_2026_12_05.sql) manually; it updates the hosted date metadata and publication flag without opening enrollment.

CHIP is the planned payment gateway. It is not integrated. Current checkout contains bank transfer, Furgo Credit and a demo online payment path. The approved conditional policy wording is retained.

## Remaining release reviews

- Professional legal review of both policies and the Bahasa Melayu translations.
- Formal DPO applicability assessment, ownership and verification of the detailed internal privacy procedures. The approved management principles are in a separate confidential local document outside this public site repository.
- Category-level retention periods, legal holds, deletion execution, response deadlines, breach notification requirements and named authorised operators.
- Actual payment data and bank-transfer receipt access, storage and retention. Review CHIP processor responsibilities before integration.
- Marketplace supplier disclosures, including the required business address and Bahasa Melayu information. This is a separate compliance item from the two policy pages.
- Hosted database baseline, SQL migration and verification, live email and Google flows, WhatsApp challenge, and physical iPhone Safari.

## Manual SQL preparation

Run [the read-only hosted baseline](diagnostics/0171_policy_acceptance_baseline_readonly.sql) first. Review every result. Check that migrations 0169 and 0170 are present as expected, identify any 0171 table or RPC, and compare the Auth trigger and grants. If 0169 or 0170 is absent, follow [the registration runbook](FURGO_REGISTRATION_RUNBOOK.md) and apply those migrations in order after a hosted baseline review. If any variant of 0171 exists, stop and prepare a forward migration from the actual installed schema. Do not rerun 0171.

For a verified 0170 baseline with no 0171 objects, manually execute [migration 0171](migrations/0171_versioned_policy_acceptance.sql). It pauses Furgo enrollment, creates private acceptance history, records the age declaration in the same registration transaction and checks both before phone completion. Then run [the read-only 0171 verification](diagnostics/0171_policy_acceptance_verification.sql) and [the registration verification](diagnostics/0169_registration_verification.sql). Require all privilege, RLS and trigger checks to be true, zero inconsistent receipts and no missing registration policies.

Migration 0171 itself configures the confirmed v1.0 version pair and URLs. It sets both `enabled = false` and `policy_published = false`, and stores the confirmed effective and last-updated dates for both policies. The frontend `published` flags are also false. Publication and enrollment are separate later approvals. A changed schedule requires date review before either flag is changed.

## Deployment order after approval

1. Resolve the release reviews and confirm the publication schedule. Preserve the current frontend revision, Auth settings and hosted SQL baseline. Pause new Auth signups and keep Furgo enrollment disabled.
2. Apply the required SQL sequence manually, verify all diagnostics, and configure the approved version pair with `enabled = false`. Do not change existing Auth hooks without the registration runbook's staged checks.
3. Review the exact Git changes, commit and push only after approval. Deploy the matching frontend and any required registration Functions and hooks with enrollment paused. Confirm public routes, English and Bahasa Melayu dates, footer, versioned links and existing account access.
4. Run staging tests for email and Google signup, both unchecked declarations, WhatsApp phone completion, one receipt per version pair, existing roles and iPhone Safari. The approved frontend release sets `published: true` with 5 December 2026 dates. Verify the public routes signed out before running the guarded hosted policy metadata update; enrollment remains closed.
5. Seek a separate production enrollment approval. Reopen Auth signups and set `furgo_registration.settings.enabled = true` only after the live pages, providers, budget and tests pass. Repeat the read-only diagnostics. Keep `required_terms_version` unset for existing users until a separate approved reacceptance campaign.

## Rollback and existing accounts

Pause Auth signups and set `enabled = false` first. The 0171 completion trigger also stops an already issued phone challenge from completing a new account during a pause. Restore a tested compatible frontend and Auth delivery configuration while retaining outstanding callback routes. Keep migrations 0169–0171, receipt history and the Auth access gate. Repair forward and rerun diagnostics before reopening enrollment. Existing accounts retain access without fabricated acceptance records.
