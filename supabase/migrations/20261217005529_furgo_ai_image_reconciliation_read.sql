-- Server-only read interface. No path or scanner operation is granted to customer roles.
begin;
create index if not exists ai_image_reconcile_attachment_path on furgo_ai.image_attachments (object_path collate "C");
create index if not exists ai_image_reconcile_attempt_path on furgo_ai.image_upload_attempts (object_path collate "C");
create index if not exists ai_image_reconcile_cleanup_path on furgo_ai.image_cleanup_queue (object_path collate "C");
create or replace function public.furgo_ai_reconciliation_read(p_paths text[] default null,p_after text default null,p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare out_rows jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 or (p_paths is not null and (cardinality(p_paths)>100 or array_position(p_paths,null) is not null)) then raise exception 'Invalid scan request' using errcode='22023'; end if;
 with paths as (
   select path from unnest(coalesce(p_paths,array[]::text[])) path where p_paths is not null
   union
   (select object_path from furgo_ai.image_attachments where p_paths is null and (p_after is null or object_path collate "C">p_after collate "C") order by object_path collate "C" limit p_limit)
   union
   (select object_path from furgo_ai.image_upload_attempts where p_paths is null and (p_after is null or object_path collate "C">p_after collate "C") order by object_path collate "C" limit p_limit)
   union
   (select object_path from furgo_ai.image_cleanup_queue where p_paths is null and (p_after is null or object_path collate "C">p_after collate "C") order by object_path collate "C" limit p_limit)
 ), chosen as (
   select path from paths where (p_after is null or path collate "C">p_after collate "C") order by path collate "C" limit p_limit
 )
 select coalesce(jsonb_agg(jsonb_build_object('path',p.path,'attachment',case when a.id is null then null else jsonb_build_object('id',a.id,'state',a.state,'reserved_bytes',a.reserved_bytes,'expires_at',a.expires_at) end,'attempt',case when t.attachment_id is null then null else jsonb_build_object('id',t.attachment_id,'state',t.state,'outcome_generation',t.outcome_generation) end,'cleanup',case when q.attachment_id is null then null else jsonb_build_object('id',q.attachment_id,'reserved_bytes',q.reserved_bytes,'confirmed',q.confirmed_at is not null) end) order by p.path collate "C"),'[]'::jsonb) into out_rows
 from chosen p left join furgo_ai.image_attachments a on a.object_path=p.path left join furgo_ai.image_upload_attempts t on t.object_path=p.path left join furgo_ai.image_cleanup_queue q on q.object_path=p.path where a.id is not null or t.attachment_id is not null or q.attachment_id is not null;
 return out_rows;
end $$;
revoke all on function public.furgo_ai_reconciliation_read(text[],text,integer) from public,anon,authenticated;
grant execute on function public.furgo_ai_reconciliation_read(text[],text,integer) to service_role;
commit;
