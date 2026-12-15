// Server-authoritative history adapter for the future AI interface.
// Never hydrate from or write to the legacy localStorage history key.
export function createAiHistoryClient(supabase) {
  async function call(name, args) {
    const { data, error } = await supabase.rpc(name, args);
    if (error) throw error;
    return data;
  }
  return {
    consent: service => call('furgo_ai_consent_status', { p_service: service }),
    setConsent: (service, version, grant, explicit = false) =>
      call('furgo_ai_set_consent', { p_service: service, p_version: version, p_grant: grant, p_explicit: explicit }),
    conversations: service => call("furgo_ai_conversations", { p_service: service }),
    page: (conversation, before = null) =>
      call('furgo_ai_history', { p_conversation: conversation, p_before: before }),
    clear: conversation => call('furgo_ai_clear_chat', { p_conversation: conversation }),
    importLegacy: () => call('furgo_ai_import_legacy', {}),
  };
}
