-- Read-only verification AFTER Migration03. One JSON output retains both
-- original catalog result sets and adds new-table RLS/disabled-control fields.
WITH expected(name) AS (VALUES
    ('furgo_ai.consent_documents'),
    ('furgo_ai.consent_events'),
    ('furgo_ai.consent_required'),
    ('furgo_ai.legacy_imports'),
    ('furgo_ai.legacy_pet_tombstones'),
    ('furgo_ai.legacy_state'),
    ('furgo_ai.messages')
), relations AS (
  SELECT e.name, to_regclass(e.name)::text AS relation,
         c.relrowsecurity AS rls_enabled
  FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.name)
), functions AS (
  SELECT n.nspname||'.'||p.proname AS function,
         pg_get_function_identity_arguments(p.oid) AS arguments,
         md5(pg_get_functiondef(p.oid)) AS definition_md5, p.proacl
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname||'.'||p.proname IN (
    'furgo_ai.activate_legacy_chat',
    'furgo_ai.consent_allowed',
    'furgo_ai.consent_event_guard',
    'furgo_ai.consent_lock',
    'furgo_ai.conversation_for',
    'furgo_ai.guard_legacy_chat',
    'furgo_ai.owned_conversation',
    'furgo_ai.pet_owned',
    'furgo_ai.require_financial_access',
    'furgo_ai.retire_pet_context',
    'public.furgo_ai_begin_context_request',
    'public.furgo_ai_clear_chat',
    'public.furgo_ai_consent_status',
    'public.furgo_ai_conversations',
    'public.furgo_ai_history',
    'public.furgo_ai_import_legacy',
    'public.furgo_ai_pet_context',
    'public.furgo_ai_publish_consent',
    'public.furgo_ai_select_history',
    'public.furgo_ai_set_consent',
    'public.furgo_ai_write_message'
  )
)
SELECT jsonb_build_object(
  'relations', (SELECT jsonb_agg(to_jsonb(t) ORDER BY name) FROM relations t),
  'functions', (SELECT jsonb_agg(to_jsonb(t) ORDER BY function,arguments) FROM functions t),
  'legacy_chat', (SELECT jsonb_agg(to_jsonb(t)) FROM furgo_ai.legacy_state t),
  'legacy_cutover', (SELECT jsonb_agg(to_jsonb(t)) FROM furgo_ai.cutover_state t),
  'service_rollouts', (
    SELECT jsonb_agg(jsonb_build_object('service',s.service_id,'rollout',c.rollout)
                     ORDER BY s.service_id)
    FROM furgo_ai.services s JOIN furgo_ai.config_versions c
      ON (c.service_id,c.version)=(s.service_id,s.active_version)
  )
) AS verification;
