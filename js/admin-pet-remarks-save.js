// Save and audit as one version-checked server transaction.
export async function saveAdminPetRemarks({ supabase, actor, petId, version, remarks, current }) {
  if (!actor || !petId || !version || !Array.isArray(remarks) || !current()) throw new Error('Pet details are unavailable. Reload before saving.');
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || auth?.user?.id !== actor || !current()) throw new Error('The sign-in session changed. Reload before saving.');
  const { data, error } = await supabase.rpc('save_admin_pet_remarks', {
    p_actor: actor, p_pet_id: petId, p_expected_version: version, p_remarks: remarks,
  });
  if (!current()) throw new Error('The sign-in session changed. Reload to verify the save.');
  if (error?.code === 'PT409') throw new Error('This pet profile changed. Reload before saving remarks.');
  if (error?.code === '42501') throw new Error('You are not authorized to save these pet remarks.');
  if (error || !data) throw new Error('Pet remarks could not be confirmed. Reload before retrying.');
  return data;
}
