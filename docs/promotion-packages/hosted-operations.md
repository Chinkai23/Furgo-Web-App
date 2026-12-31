# Promotion package release operations

This runbook is for owner review. No hosted SQL, secret changes, cron job, or Edge Function deployment has been run.

## Local QA evidence and limits

The isolated Docker Supabase project has the promotion migrations applied. The app uses its local API and actual `furgo-promotion-package` Edge Runtime. Real browser ZIP import wrote compressed JPEGs to the private Storage bucket; publish/unpublish/replacement/delete were exercised. Replacement and deletion removed real objects. An expired staging reservation plus a real orphan object was removed by the cleanup action. Public package access, private preview, direct Storage denial, and order RPC permissions were checked against the local gateway.

A separate disposable PostgreSQL fixture ran both migrations and checked RLS, visibility, 11 live packages, nine live banners, order synchronization, cleanup leases, and access failures. `handler.ts` is a mocked-HTTP regression test: it uses real ZIP decoding and the pinned WASM but stubs Auth, PostgREST, and Storage. It is not an integration test.

The Docker project is a scoped V2 schema subset with the local registration fixture, not a restore of the separately prepared full V2 release baseline. The local project also lacks `pg_cron` and `pg_net`, so the five-minute job itself was not installed or run locally. The CLI `deno` executable is absent; Edge Runtime import and cleanup requests did run. Hosted baseline compatibility and hosted schedule delivery remain owner/deployment checks.

## Ordered hosted update

1. **Check and back up the target.** Record the project reference, take a database backup, and run the read-only hosted preflight. This project currently has no `supabase_migrations.schema_migrations` table and the Supabase migration listing is empty, so record both SQL Editor executions in the release log rather than relying on CLI migration history. Stop if either promotion table already exists or the expected `public.app_data`, `public.current_portal_level`, `public.has_role`, Auth, or Storage dependencies differ; review installed objects and existing data before proceeding.
2. **Apply the package schema first.** In the hosted SQL Editor, execute the complete contents of `supabase/migrations/20261231090000_furgo_promotion_packages.sql`. This creates the package table, private bucket, visibility/editor protections, and retry queue. Run the package and RLS checks below before continuing.
3. **Apply unified ordering second.** Execute the complete contents of `supabase/migrations/20261231100000_unified_promotion_order.sql`. This backfills the existing order with current banners first and packages after them, preserving order within each type. It adds the shared order triggers and public/manager RPCs. Run the ordering checks below.
4. **Deploy the Edge Function from this worktree.** The function’s `verify_jwt = false` setting is intentional for public live-page reads; the handler validates manager identity for every write and private preview. Use the CLI Docker build so the pinned sibling WASM asset is packaged. Do not use `--use-api`.

   ```sh
   node supabase/scripts/verify-image-wasm.mjs
   supabase functions deploy furgo-promotion-package --project-ref <project-ref>
   ```

5. **Set the cleanup bearer secret.** Generate a dedicated random value and set it only in the Edge Function environment. Keep the same value in Vault for the scheduler. Never use the service-role key as the cleanup bearer secret.

   ```sh
   openssl rand -hex 32
   supabase secrets set FURGO_PROMOTION_CLEANUP_SECRET=<generated-value> --project-ref <project-ref>
   ```

   The Edge Runtime supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`; do not copy the service-role key into SQL, Vault, browser code, or the cron command.
6. **Configure the five-minute cleanup job.** Confirm `pg_cron`, `pg_net`, and Vault are enabled. Create or update the two named Vault entries used in `cleanup-schedule.sql` (`furgo_promotion_endpoint` and `furgo_promotion_cleanup_secret`) through the Vault dashboard, using the project URL and generated cleanup secret. Confirm exactly one row exists for each name. In `cleanup-schedule.sql`, replace `<project-publishable-or-anon-key>` with that project’s public key. Then execute the file as the database owner. Keep the custom cleanup bearer secret only in Vault and the Edge Function environment; the publishable key is not secret. `pg_net` temporarily stores request headers until delivery, so restrict access to its request queue and logs to trusted database roles. It replaces only `furgo-promotion-package-cleanup`; its HTTP call is conditional on at least one due, unreferenced queue row, so an empty queue causes no Edge Function invocation.
7. **Verify.** Run the post-migration queries below. In a disposable hosted test campaign, import a package, verify its private objects and public-state behavior, then replace and delete it and confirm both the object rows and due queue rows drain. Confirm the cron job runs once per five minutes and does not call the function when no path is due. Test Manager and customer sessions separately.
8. **Release the matching web client.** Publish the reviewed branch source containing the unified list, shared order RPC calls, updated Edge response consumption, and service-worker cache v10 only after the database and Edge Function are ready. Until then, the hosted app remains on its existing source.

## Post-migration SQL checks

### Read-only preflight SQL

Run this before either migration. It returns schema metadata and secret names/counts only; it does not return Vault secret values or modify the database.

```sql
with wanted(name) as (
  values ('public.app_data'), ('public.promotion_packages'),
         ('public.promotion_banner_editor'), ('public.promotion_package_cleanup'),
         ('public.promotion_display_order'), ('storage.buckets'),
         ('storage.objects'), ('auth.users')
),
relations as (
  select jsonb_agg(jsonb_build_object('name', name,
                                     'exists', to_regclass(name) is not null)) as rows
  from wanted
),
app_columns as (
  select jsonb_agg(jsonb_build_object('column', column_name,
                                     'type', data_type,
                                     'nullable', is_nullable)
                  order by ordinal_position) as rows
  from information_schema.columns
  where table_schema = 'public' and table_name = 'app_data'
),
helpers as (
  select jsonb_agg(jsonb_build_object('name', p.proname,
                                     'args', pg_get_function_identity_arguments(p.oid),
                                     'result', pg_get_function_result(p.oid),
                                     'security_definer', p.prosecdef,
                                     'acl', coalesce(p.proacl::text, ''))
                  order by p.proname) as rows
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('current_portal_level', 'has_role',
                      'enforce_live_promotion_limit', 'synchronize_promotion_visibility',
                      'track_promotion_assets', 'claim_promotion_cleanup',
                      'set_promotion_package_state', 'get_promotion_display_order',
                      'set_promotion_display_order', 'read_promotion_editor')
),
promotion_triggers as (
  select jsonb_agg(jsonb_build_object('table', c.relname, 'name', t.tgname,
                                     'enabled', t.tgenabled,
                                     'definition', pg_get_triggerdef(t.oid))
                  order by c.relname, t.tgname) as rows
  from pg_trigger t join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  where not t.tgisinternal and n.nspname = 'public'
    and (c.relname in ('app_data', 'promotion_packages')
         or t.tgname ilike '%promotion%' or t.tgname ilike '%live%')
),
promotion_policies as (
  select jsonb_agg(jsonb_build_object('schema', schemaname, 'table', tablename,
                                     'name', policyname, 'roles', roles,
                                     'command', cmd, 'using', qual,
                                     'check', with_check)
                  order by schemaname, tablename, policyname) as rows
  from pg_policies
  where (schemaname = 'public' and tablename in
           ('app_data', 'promotion_packages', 'promotion_banner_editor',
            'promotion_package_cleanup', 'promotion_display_order'))
     or (schemaname = 'storage' and tablename = 'objects')
),
extensions as (
  select jsonb_agg(jsonb_build_object('name', wanted.name,
                                     'available', a.name is not null,
                                     'installed', e.extname is not null,
                                     'version', e.extversion)
                  order by wanted.name) as rows
  from (values ('pg_cron'), ('pg_net'), ('supabase_vault')) wanted(name)
  left join pg_available_extensions a on a.name = wanted.name
  left join pg_extension e on e.extname = wanted.name
)
select jsonb_build_object(
  'relations', (select rows from relations),
  'app_data_columns', (select rows from app_columns),
  'helpers_and_collisions', (select rows from helpers),
  'promotion_triggers', (select rows from promotion_triggers),
  'relevant_policies', (select rows from promotion_policies),
  'promotion_bucket', (select to_jsonb(b) - 'created_at' - 'updated_at'
                       from storage.buckets b where id = 'promotion-packages'),
  'shared_promotions_record_count', (select count(*) from public.app_data
                       where record_id = 'shared:furgo-demo-promotions:shared'),
  'required_roles', (select jsonb_agg(rolname order by rolname) from pg_roles
                       where rolname in ('anon', 'authenticated', 'service_role')),
  'extensions', (select rows from extensions),
  'migration_history_table_exists', to_regclass('supabase_migrations.schema_migrations') is not null,
  'cleanup_jobs', (select coalesce(jsonb_agg(jsonb_build_object(
                       'jobname', jobname, 'schedule', schedule, 'active', active)), '[]'::jsonb)
                   from cron.job where jobname = 'furgo-promotion-package-cleanup'),
  'vault_entry_counts', (select coalesce(jsonb_agg(jsonb_build_object(
                       'name', name, 'copies', copies)), '[]'::jsonb)
                         from (select name, count(*) copies from vault.decrypted_secrets
                               where name in ('furgo_promotion_endpoint',
                                              'furgo_promotion_cleanup_secret')
                               group by name) v)
) as promotion_preflight;
```

Also use the Supabase project’s read-only Edge Function listing to confirm `furgo-promotion-package` is not already deployed. Never inspect or print secret values.

Run these as a database owner in the hosted SQL Editor. Do not include secret values in output.

```sql
-- Both migrations created their expected tables.
select to_regclass('public.promotion_packages') as packages,
       to_regclass('public.promotion_banner_editor') as banner_editor,
       to_regclass('public.promotion_package_cleanup') as cleanup_queue,
       to_regclass('public.promotion_display_order') as unified_order;

-- The package bucket must be private and keep the importer limits.
select id, public, file_size_limit, allowed_mime_types
from storage.buckets where id = 'promotion-packages';

-- Confirm RLS on all private metadata tables.
select c.relname, c.relrowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname='public'
  and c.relname in ('promotion_packages','promotion_banner_editor',
                    'promotion_package_cleanup','promotion_display_order')
order by c.relname;

-- Review the exact installed promotion triggers. There must be no live-limit trigger.
select t.tgname, pg_get_triggerdef(t.oid)
from pg_trigger t
join pg_class c on c.oid=t.tgrelid
join pg_namespace n on n.oid=c.relnamespace
where not t.tgisinternal and n.nspname='public'
  and c.relname in ('app_data','promotion_packages')
  and (t.tgname ilike '%promotion%' or t.tgname ilike '%banner%')
order by c.relname,t.tgname;

-- Review RPC bodies/ACLs: state and order writes require Manager or Director.
select p.proname, p.proacl, pg_get_functiondef(p.oid)
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public'
  and p.proname in ('set_promotion_package_state','get_promotion_display_order',
                    'set_promotion_display_order')
order by p.proname;

-- Existing banner editor order and package order were backfilled. Look for missing IDs.
select count(*) as unified_rows,
       count(*) filter (where promotion_type='banner') as banners,
       count(*) filter (where promotion_type='package') as packages,
       count(*)-count(distinct display_order) as duplicate_positions
from public.promotion_display_order;

-- Owner view of current mixed order and statuses.
select o.display_order, o.promotion_type, o.promotion_id,
       case when o.promotion_type='package' then p.state
            else b.item->>'status' end as state
from public.promotion_display_order o
left join public.promotion_packages p
  on o.promotion_type='package' and p.id::text=o.promotion_id
left join lateral (
  select item from public.promotion_banner_editor e,
       lateral jsonb_array_elements(e.records) item
  where e.singleton and item->>'id'=o.promotion_id
) b on o.promotion_type='banner'
order by o.display_order;

-- Use the public-safe RPC as the SQL Editor owner (auth.uid() is null here):
-- its result must include only Live package/banner IDs.
select * from public.get_promotion_display_order();

-- The named five-minute job must appear once and be active after scheduling.
select jobname, schedule, active
from cron.job where jobname='furgo-promotion-package-cleanup';

-- Confirm exactly one of each Vault name exists; never select secret values.
select name, count(*) as copies
from vault.decrypted_secrets
where name in ('furgo_promotion_endpoint','furgo_promotion_cleanup_secret')
group by name order by name;
```

Check that all existing promotion IDs appear once, their relative order is intact, and the combined live count can exceed eight. Do not run a production write merely to create a ninth live promotion; the disposable local fixture already exercised nine banners plus eleven live packages. Confirm anon direct reads of `promotion_display_order` are denied, public RPC results contain only live IDs, private assets are not readable directly, and draft previews require a Manager/Director session.

## Rollback

Stop new imports in the web client first, while keeping the Edge Function and cleanup secret available. Let the cleanup job drain queued paths and verify the queue is empty before disabling cleanup. If imports must stop immediately at the gateway, leave the cleanup action available through a separately controlled rollback window; do not remove the function or its secret while files still need cleanup. Then unschedule only `furgo-promotion-package-cleanup` using the first statement in `cleanup-schedule.sql`, and remove the two named Vault entries and the matching function secret. Do not drop migration objects while package rows or private files remain.

To roll back data safely, export package metadata, current `asset_paths`, and every exact path in `promotion_package_cleanup`. Remove those exact objects from the private bucket and verify it is empty. If the banner visibility trigger hid draft/unpublished rows, restore `promotion_banner_editor.records` to the existing shared promotions row through the Director/admin versioned writer, preserving its sync version. Verify the prior banner records and statuses before removing the unified order trigger/RPC/table and then the package trigger/functions/tables/policies/bucket in a reviewed rollback. Keep the pre-deployment backup until that rollback is verified. Restore the matching web source separately; do not reset or revert unrelated development.
