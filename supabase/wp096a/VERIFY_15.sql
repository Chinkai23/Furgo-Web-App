-- Verification only. Execute AFTER the matching unchanged migration file.
-- No newly created table in this file.
select n.nspname||'.'||p.proname as function,pg_get_function_identity_arguments(p.oid)as arguments,md5(pg_get_functiondef(p.oid))as definition_md5,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname in ('furgo_ai.image_writer_live','public.furgo_ai_image_authorize','public.furgo_ai_image_cleanup_candidates') order by 1,2;
