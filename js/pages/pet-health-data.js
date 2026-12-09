// One account-scoped snapshot feeds the customer portal without per-card queries.
let activeOwner = '';
let healthRows = [];
let accessibleVaccinationPaths = new Set();
let backendCompatibilityIssue = '';

export function healthBackendCompatibilityIssue() { return backendCompatibilityIssue; }

export function validHealthDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match || Number(match[1]) < 1900) return false;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

export function outstandingDue(record) {
  return !['resolved', 'superseded', 'cancelled'].includes(record?.due_state)
    && validHealthDate(record?.next_due_on);
}

export function earliestOutstandingDue(records, careType = '') {
  return (records || []).filter(row => (!careType || row.care_type === careType) && outstandingDue(row))
    .reduce((earliest, row) => !earliest || row.next_due_on < earliest ? row.next_due_on : earliest, '');
}

export function healthRecordsForPet(petId) {
  return healthRows.filter(row => String(row.pet_id) === String(petId));
}

export function hasVaccinationDocument(petId) {
  return healthRecordsForPet(petId).some(row => row.care_type === 'vaccination'
    && Array.isArray(row.attachments) && row.attachments.some(file => accessibleVaccinationPaths.has(file.path)));
}

export function updateHealthRecordsForPet(petId, records) {
  healthRows = healthRows.filter(row => String(row.pet_id) !== String(petId)).concat(records || []);
}

export async function refreshVaccinationPaths(supabase, ownerId) {
  const { data, error } = await supabase.rpc('customer_vaccination_attachment_paths');
  if (error) throw error;
  if (activeOwner !== ownerId) return;
  accessibleVaccinationPaths = new Set((data || [])
    .filter(row => String(row.path || '').startsWith(`${ownerId}/${row.pet_id}/`))
    .map(row => row.path));
}

export function clearPetHealthData() {
  activeOwner = '';
  healthRows = [];
  accessibleVaccinationPaths = new Set();
  backendCompatibilityIssue = '';
}

function healthLoadError(cause) {
  const missingSchema = ['PGRST202', 'PGRST205', '42883', '42P01'].includes(cause?.code)
    || /customer_vaccination_attachment_paths.*(not found|does not exist)/i.test(cause?.message || '');
  backendCompatibilityIssue = missingSchema
    ? 'Health Records requires a backend update. Your account is still signed in; record changes are unavailable here until the update is applied.'
    : 'Health Records could not sync. Your account is still signed in; record changes are unavailable until the connection recovers.';
  const error = new Error(backendCompatibilityIssue);
  error.code = missingSchema ? 'FURGO_HEALTH_SCHEMA_REQUIRED' : 'FURGO_HEALTH_SYNC_UNAVAILABLE';
  error.cause = cause;
  return error;
}

export async function loadPetHealthData(supabase, ownerId, petIds) {
  clearPetHealthData();
  activeOwner = ownerId;
  if (!petIds.length) return;
  const [rows, paths] = await Promise.all([
    supabase.from('pet_health_records').select('*').in('pet_id', petIds),
    supabase.rpc('customer_vaccination_attachment_paths'),
  ]);
  if (rows.error) throw healthLoadError(rows.error);
  if (paths.error) throw healthLoadError(paths.error);
  if (activeOwner !== ownerId) return;
  const ownedIds = new Set(petIds.map(String));
  healthRows = (rows.data || []).filter(row => ownedIds.has(String(row.pet_id)));
  accessibleVaccinationPaths = new Set((paths.data || [])
    .filter(row => ownedIds.has(String(row.pet_id)) && String(row.path || '').startsWith(`${ownerId}/${row.pet_id}/`))
    .map(row => row.path));
}
