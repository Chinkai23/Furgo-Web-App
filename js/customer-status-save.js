// The server commits the status and audit entry together. Never fall back to a table update.
export async function saveCustomerStatus({ supabase, actor, target, version, status, current }) {
  if (!actor || !target || !version || !['Active', 'Blacklisted', 'Restricted'].includes(status) || !current()) {
    throw new Error('The account or sign-in session cannot be verified. Reload before saving.');
  }
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || auth?.user?.id !== actor || !current()) {
    throw new Error('The sign-in session changed. Reload before saving.');
  }
  const { data, error } = await supabase.rpc('set_customer_status_with_audit', {
    p_actor: actor, p_target: target, p_expected_version: version, p_status: status.toLowerCase(),
  });
  if (!current()) throw new Error('The sign-in session changed. Reload to verify the save.');
  if (error?.code === 'PT409') throw new Error('The account status changed. Reload before saving.');
  if (error || !data) throw new Error('The account status and audit could not be confirmed. Reload before trying again.');
  return data;
}
