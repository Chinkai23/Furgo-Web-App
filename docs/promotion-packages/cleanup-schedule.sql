-- Owner-run hosted setup only. First create the two Vault values and confirm pg_cron,
-- pg_net, and Vault are enabled as described in hosted-operations.md.
-- Replace <project-publishable-or-anon-key> with the public key for this project.
-- Re-running replaces only this named job; it does not change other cron jobs.
select cron.unschedule(jobid)
from cron.job
where jobname = 'furgo-promotion-package-cleanup';

select cron.schedule(
  'furgo-promotion-package-cleanup',
  '*/5 * * * *',
  $command$
  select net.http_post(
    url := (select decrypted_secret
            from vault.decrypted_secrets
            where name = 'furgo_promotion_endpoint'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', '<project-publishable-or-anon-key>',
      'x-package-action', 'cleanup',
      'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets
         where name = 'furgo_promotion_cleanup_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 15000
  )
  where exists (
    select 1
    from public.promotion_package_cleanup q
    where q.next_attempt_at <= now()
      and not exists (
        select 1 from public.promotion_packages p
        where q.path = any(p.asset_paths)
      )
  );
  $command$
);
