-- Read-only verification AFTER Migration08. Original catalog checks retained
-- in one result, with new-table RLS, private-bucket and zero-capacity fields.
WITH expected(name) AS (VALUES ('furgo_ai.image_attachments'), ('furgo_ai.image_capacity'), ('furgo_ai.image_cleanup_queue'), ('furgo_ai.image_upload_attempts')), relations AS (
 SELECT e.name,to_regclass(e.name)::text AS relation,c.relrowsecurity AS rls_enabled
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('furgo_ai.queue_image_cleanup','furgo_ai.queue_invalidated_images','furgo_ai.queue_marked_image','public.furgo_ai_bind_images','public.furgo_ai_image_authorize','public.furgo_ai_image_cleanup_ack','public.furgo_ai_image_cleanup_candidates','public.furgo_ai_image_cleanup_claim','public.furgo_ai_image_preflight','public.furgo_ai_image_provider_authorize','public.furgo_ai_image_register','public.furgo_ai_image_upload_outcome') order by 1,2
)
SELECT jsonb_build_object(
 'relations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
 'functions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t),
 'image_bucket',(SELECT jsonb_agg(jsonb_build_object('id',id,'public',public,
   'file_size_limit',file_size_limit,'allowed_mime_types',allowed_mime_types))
   FROM storage.buckets WHERE id='furgo-ai-images'),
 'image_capacity',(SELECT jsonb_agg(to_jsonb(t)) FROM furgo_ai.image_capacity t)
) AS verification;
