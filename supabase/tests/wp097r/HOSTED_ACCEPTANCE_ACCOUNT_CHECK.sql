-- Read-only. Replace NULL::uuid with the UUID of ONLY the owner-authorized
-- synthetic test account, e.g. 'the-test-account-uuid'::uuid. Never put tokens,
-- passwords or keys here. NULL returns no account data and changes nothing.
with chosen(user_id)as(values(NULL::uuid))
select jsonb_build_object(
 'test_user_id',c.user_id,
 'selection_required',c.user_id is null,
 'auth_account_exists',exists(select from auth.users u where u.id=c.user_id),
 'email_verified',exists(select from auth.users u where u.id=c.user_id and u.email_confirmed_at is not null),
 'phone_verified',exists(select from auth.users u where u.id=c.user_id and u.phone_confirmed_at is not null),
 'registration_access_allowed',furgo_registration.access_allowed(c.user_id),
 'existing_portal_level',(select level from public.portal_access where user_id=c.user_id),
 'owned_pet_ids',(select coalesce(jsonb_agg(id order by id),'[]'::jsonb)from public.pet_profiles where user_id=c.user_id),
 'ai_energy_wallets',(select coalesce(jsonb_agg(jsonb_build_object('service',service_id,'balance',balance)order by service_id),'[]'::jsonb)from furgo_ai.energy_wallets where user_id=c.user_id),
 'ai_consent',(select jsonb_agg(jsonb_build_object('service',s.service_id,'required_version',q.version,'valid',furgo_ai.consent_allowed(c.user_id,s.service_id)))from furgo_ai.services s join furgo_ai.consent_required q on q.service_id=s.service_id),
 'acceptance_round',(select to_jsonb(a)from furgo_ai.acceptance_round a where id)
)as selected_synthetic_acceptance_preflight from chosen c;
