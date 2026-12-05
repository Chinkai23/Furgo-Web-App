// Keep vaccination writes tied to the profile version and the initiating session.
export async function saveCloudVaccination({ supabase, userId, petId, version, cards, date, current }) {
  if (!userId || !petId || !version || !current()) throw new Error('Reload the pet profile before saving.');
  const { data, error } = await supabase.from('pet_profiles')
    .update({ vaccination_cards: cards, vaccination_valid_until: date || null })
    .eq('id', petId).eq('user_id', userId).eq('pet_data_version', version)
    .select('vaccination_cards,vaccination_valid_until,pet_data_version').maybeSingle();
  if (!current()) throw new Error('The sign-in session changed. Reload to verify vaccination details.');
  if (error) throw error;
  if (!data?.pet_data_version) throw new Error('This pet profile changed. Reload before saving.');
  return data;
}
