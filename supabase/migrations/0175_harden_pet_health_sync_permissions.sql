-- Preserve the manually applied permission hardening without changing migration 0164.
revoke all on function public.sync_legacy_vaccination_health_records() from public, anon, authenticated;
