-- Execute manually only after the v1.0 pages are live and verified signed out.
-- This is a policy configuration update, not a replay of migration 0171.
begin;
do $$
begin
  if not exists (
    select 1 from furgo_registration.settings
    where singleton and enabled = false
      and policy_version = '1.0'
      and terms_version = '1.0'
      and privacy_policy_version = '1.0'
      and required_terms_version is null
  ) then
    raise exception 'Policy v1.0 baseline or closed enrollment does not match';
  end if;

  update furgo_registration.settings
  set terms_effective_date = date '2026-12-05',
      terms_updated_date = date '2026-12-05',
      privacy_effective_date = date '2026-12-05',
      privacy_updated_date = date '2026-12-05',
      policy_published = true
  where singleton and enabled = false;
end $$;
commit;

-- Read-only verification after execution:
select enabled, policy_published, policy_version, terms_version,
       privacy_policy_version, terms_effective_date, terms_updated_date,
       privacy_effective_date, privacy_updated_date, required_terms_version,
       terms_url, privacy_url
from furgo_registration.settings where singleton;
