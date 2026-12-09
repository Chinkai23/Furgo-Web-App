import { escapeHTML } from '../shared.js';
import { formatPetDate, malaysiaPetDate } from './pet-care-data.js';
import { vaccinationDateParts, vaccinationDateValue, vaccinationDaysInMonth, vaccinationYearChoices } from '../pet-vaccination-date.js';
import { createPetReminderInboxNotification } from '../portal-notifications.js';
import { earliestOutstandingDue, healthBackendCompatibilityIssue, outstandingDue, refreshVaccinationPaths, updateHealthRecordsForPet, validHealthDate } from './pet-health-data.js';

const careTypes = [
  ['vaccination', 'Vaccination', '💉'], ['deworming', 'Deworming', '🪱'],
  ['flea_tick', 'Flea & Tick Prevention', '🐾'], ['heartworm', 'Heartworm Prevention', '🫀'],
  ['checkup', 'Health Check-up', '🩺'], ['dental', 'Dental Care', '🦷'],
  ['blood_test', 'Blood Test', '🩸'], ['other', 'Other', '＋'],
];
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const labelFor = record => record.care_type === 'other' ? record.care_name : careTypes.find(([key]) => key === record.care_type)?.[1] || 'Health Record';
const groupKey = record => record.care_type === 'other' ? `other:${record.care_name.trim().toLocaleLowerCase()}` : record.care_type;
const byRecent = (a, b) => String(b.completed_on || '').localeCompare(String(a.completed_on || '')) || String(b.created_at || '').localeCompare(String(a.created_at || ''));
export function healthRecordGroups(records) {
  const groups = new Map();
  for (const record of [...records].sort(byRecent)) {
    const key = groupKey(record);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  return groups;
}
export function healthDueStatus(date, today = malaysiaPetDate()) {
  if (!date) return 'Not Scheduled';
  return date < today ? 'Overdue' : date === today ? 'Due Today' : 'Upcoming';
}
let lastReminderScan = '';
export async function scanHealthRecordReminders(supabase, petIds) {
  const today = malaysiaPetDate();
  if (!petIds.length) return;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  const scanKey = `${auth.user.id}:${today}:${[...new Set(petIds)].sort().join(',')}`;
  if (lastReminderScan === scanKey) return;
  const { data, error } = await supabase.from('pet_health_records').select('id,pet_id,care_type,care_name,next_due_on,due_state,reminder_days').in('pet_id', petIds);
  if (error) return; // The feature remains unavailable until its migration is applied.
  const todayUtc = Date.parse(`${today}T00:00:00Z`);
  let delivered = true;
  for (const record of data || []) {
    if (!outstandingDue(record) || !Array.isArray(record.reminder_days)) continue;
    const daysLeft = Math.round((Date.parse(`${record.next_due_on}T00:00:00Z`) - todayUtc) / 86400000);
    if (!record.reminder_days.includes(daysLeft)) continue;
    const name = labelFor(record), message = `${name} for your pet is ${daysLeft === 0 ? 'due today' : `due in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`}.`;
    const key = `health:${record.pet_id}:${record.id}:${record.next_due_on}:${daysLeft}`;
    if (!await createPetReminderInboxNotification('Health Record Reminder', message, key)) delivered = false;
  }
  if (delivered) lastReminderScan = scanKey;
}
function yearOptions(prefix, selectedYear = new Date().getFullYear()) {
  return vaccinationYearChoices(30, prefix === 'completed' ? 0 : 30, selectedYear)
    .map(year => `<option value="${year}" ${year === selectedYear ? 'selected' : ''}>${year}</option>`).join('');
}
function dateFields(prefix) {
  return `<div class="pet-health-date-row" data-health-date="${prefix}"><select name="${prefix}Day" aria-label="${prefix} day"><option value="">Day</option>${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('')}</select><select name="${prefix}Month" aria-label="${prefix} month"><option value="">Month</option>${months.map((month, i) => `<option value="${i + 1}">${month}</option>`).join('')}</select><select name="${prefix}Year" aria-label="${prefix} year">${yearOptions(prefix)}</select></div>`;
}
export function healthRecordsMarkup(petId = '') {
  return `<div class="pet-health-records" data-health-records data-pet-id="${escapeHTML(petId)}">
    <div class="pet-health-heading"><div><h2>Health Records</h2><p>Keep track of your pet’s health and preventive care.</p></div><button class="button button-primary" type="button" data-health-add>Add Record</button></div>
    <h3>My Records</h3><div class="pet-health-cards" data-health-cards><p class="pet-health-empty">Loading health records…</p></div>
    <button class="button button-outline pet-health-all-history" type="button" data-health-all-history>View All History</button>
    <dialog class="pet-health-dialog" data-health-editor aria-label="Health record editor"><form data-health-form><h2 data-health-form-title>Add Record</h2><label>Care Type<select name="careType" required><option value="">Select care type</option>${careTypes.map(([key, title]) => `<option value="${key}">${title}</option>`).join('')}</select></label><label data-health-custom hidden>Care Name<input name="careName" maxlength="100" /></label><label>Name / Product<input name="productName" maxlength="140" /></label><label>Date Completed${dateFields('completed')}</label><label>Next Due Date${dateFields('due')}</label><label>Due status<select name="dueState"><option value="outstanding">Outstanding</option><option value="resolved">Resolved</option><option value="superseded">Superseded</option><option value="cancelled">Cancelled</option></select></label><label>Veterinary Clinic<input name="clinic" maxlength="140" /></label><label>Notes<textarea name="notes" maxlength="2000" rows="3"></textarea></label><label>Attachments<input name="attachments" type="file" accept="image/*,.pdf,application/pdf" multiple /></label><div data-health-existing-files></div><label class="pet-health-reminder-toggle"><input type="checkbox" name="remindersEnabled" />Enable reminders</label><fieldset data-health-reminder-options hidden><legend>Remind me</legend>${[[30,'30 days before'],[14,'14 days before'],[7,'7 days before'],[1,'1 day before'],[0,'On the due date']].map(([days, title]) => `<label><input type="checkbox" name="reminderDays" value="${days}" />${title}</label>`).join('')}</fieldset><p data-health-feedback role="status"></p><div class="pet-health-dialog-actions"><button class="button button-outline" type="button" data-health-close>Cancel</button><button class="button button-primary" type="submit">Save Record</button></div></form></dialog>
    <dialog class="pet-health-dialog" data-health-history aria-label="Health record history"><div class="pet-health-history-heading"><h2 data-health-history-title>History</h2><button class="button button-outline" type="button" data-health-history-close>Close</button></div><div data-health-history-list></div></dialog>
  </div>`;
}
function recordRow(record) {
  const dueValid = validHealthDate(record.next_due_on);
  const status = !dueValid ? 'Not Scheduled' : outstandingDue(record) ? healthDueStatus(record.next_due_on) : record.due_state;
  return `<article class="pet-health-history-row"><div><strong>${escapeHTML(labelFor(record))}${record.product_name ? ` · ${escapeHTML(record.product_name)}` : ''}</strong><span>Last Completed: ${validHealthDate(record.completed_on) ? escapeHTML(formatPetDate(record.completed_on)) : 'Not Recorded'}</span><span>Next Due Date: ${dueValid ? escapeHTML(formatPetDate(record.next_due_on)) : 'Not Scheduled'} · ${escapeHTML(status)}</span>${record.clinic ? `<span>${escapeHTML(record.clinic)}</span>` : ''}${record.notes ? `<p>${escapeHTML(record.notes)}</p>` : ''}<div data-health-attachments="${record.id}"></div></div><div><button type="button" data-health-edit="${record.id}">Edit</button><button type="button" data-health-delete="${record.id}">Delete</button></div></article>`;
}
export function setupPetHealthRecords(supabase, petId) {
  const root = document.querySelector('[data-health-records]');
  if (!root) return;
  const compatibilityIssue = healthBackendCompatibilityIssue();
  if (compatibilityIssue) {
    root.querySelector('[data-health-cards]').innerHTML = `<p class="pet-health-empty" role="alert">${escapeHTML(compatibilityIssue)}</p>`;
    root.querySelector('[data-health-add]').disabled = true;
    root.querySelector('[data-health-all-history]').disabled = true;
    return;
  }
  const editor = root.querySelector('[data-health-editor]'), history = root.querySelector('[data-health-history]');
  const form = root.querySelector('[data-health-form]');
  let ownerId = '', records = [], editing = null, removedPaths = new Set();
  const feedback = message => { root.querySelector('[data-health-feedback]').textContent = message; };
  const removeDetachedFiles = async paths => {
    for (const path of new Set(paths)) {
      if (!path?.startsWith(`${ownerId}/${petId}/health/`)) continue;
      const check = await supabase.rpc('customer_health_attachment_can_remove', { _path: path });
      if (check.error) throw check.error;
      if (!check.data) continue;
      const removal = await supabase.storage.from('pet-records').remove([path]);
      if (removal.error) throw removal.error;
    }
  };
  const selectedDate = prefix => {
    const day = form.elements[`${prefix}Day`].value, month = form.elements[`${prefix}Month`].value;
    return !day && !month ? '' : vaccinationDateValue(day, month, form.elements[`${prefix}Year`].value);
  };
  const refreshDays = prefix => {
    const day = form.elements[`${prefix}Day`], month = form.elements[`${prefix}Month`], year = form.elements[`${prefix}Year`];
    const maximum = vaccinationDaysInMonth(month.value, year.value);
    for (const option of day.options) if (option.value) option.disabled = Number(option.value) > maximum;
    if (Number(day.value) > maximum) day.value = '';
  };
  for (const prefix of ['completed', 'due']) for (const select of root.querySelectorAll(`[data-health-date="${prefix}"] select`)) select.addEventListener('change', () => refreshDays(prefix));
  const render = () => {
    const groups = healthRecordGroups(records);
    root.querySelector('[data-health-cards]').innerHTML = groups.size ? [...groups].map(([key, group]) => {
      const latest = group.find(record => validHealthDate(record.completed_on)) || group[0];
      const nextDue = earliestOutstandingDue(group);
      const icon = careTypes.find(([type]) => type === latest.care_type)?.[2] || '✚';
      return `<button class="pet-health-card" type="button" data-health-group="${escapeHTML(key)}"><span class="pet-health-icon" aria-hidden="true">${icon}</span><span><strong>${escapeHTML(labelFor(latest))}</strong><small>Last Completed: ${validHealthDate(latest.completed_on) ? escapeHTML(formatPetDate(latest.completed_on)) : 'Not Recorded'}</small><small>Next Due Date: ${nextDue ? escapeHTML(formatPetDate(nextDue)) : 'Not Scheduled'}</small></span><b aria-hidden="true">›</b></button>`;
    }).join('') : '<p class="pet-health-empty">No health records yet. Add a record to get started.</p>';
  };
  const load = async () => {
    const auth = await supabase.auth.getUser();
    ownerId = auth.data?.user?.id || '';
    if (!ownerId) throw new Error('Sign in to view health records.');
    const pet = await supabase.from('pet_profiles').select('id').eq('id', petId).eq('user_id', ownerId).maybeSingle();
    if (pet.error || !pet.data) throw new Error('This pet profile is unavailable to your account.');
    const result = await supabase.from('pet_health_records').select('*').eq('pet_id', petId).order('completed_on', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
    if (result.error) throw result.error;
    records = result.data || [];
    updateHealthRecordsForPet(petId, records);
    render();
  };
  const showHistory = async (key = '') => {
    const shown = (key ? healthRecordGroups(records).get(key) || [] : [...records].sort(byRecent));
    root.querySelector('[data-health-history-title]').textContent = key && shown.length ? `${labelFor(shown[0])} History` : 'All Health Records';
    root.querySelector('[data-health-history-list]').innerHTML = shown.length ? shown.map(recordRow).join('') : '<p>No records yet.</p>';
    history.showModal();
    for (const record of shown) {
      const list = history.querySelector(`[data-health-attachments="${record.id}"]`);
      for (const file of record.attachments || []) {
        if (!file.path) continue;
        const result = await supabase.storage.from('pet-records').createSignedUrl(file.path, 3600);
        if (!result.error && result.data?.signedUrl) {
          const link = document.createElement('a'); link.href = result.data.signedUrl; link.target = '_blank'; link.rel = 'noopener'; link.textContent = file.name || 'View attachment'; list.append(link);
        }
      }
    }
  };
  const openEditor = record => {
    editing = record || null; removedPaths = new Set(); form.reset(); feedback('');
    root.querySelector('[data-health-form-title]').textContent = record ? 'Edit Record' : 'Add Record';
    for (const [field, value] of [['careType',record?.care_type],['careName',record?.care_name],['productName',record?.product_name],['clinic',record?.clinic],['notes',record?.notes]]) form.elements[field].value = value || '';
    form.elements.dueState.value = record?.due_state || 'outstanding';
    for (const [prefix, value] of [['completed',record?.completed_on],['due',record?.next_due_on]]) {
      const parts = vaccinationDateParts(value);
      const year = parts.year || new Date().getFullYear();
      form.elements[`${prefix}Year`].innerHTML = yearOptions(prefix, year);
      for (const part of ['Day','Month','Year']) form.elements[`${prefix}${part}`].value = parts[part.toLowerCase()] || '';
      form.elements[`${prefix}Year`].value = String(year);
      refreshDays(prefix);
    }
    for (const box of form.querySelectorAll('[name="reminderDays"]')) box.checked = (record?.reminder_days || []).includes(Number(box.value));
    form.elements.remindersEnabled.checked = Boolean(record?.reminder_days?.length);
    form.querySelector('[data-health-reminder-options]').hidden = !form.elements.remindersEnabled.checked;
    form.querySelector('[data-health-custom]').hidden = form.elements.careType.value !== 'other';
    const files = form.querySelector('[data-health-existing-files]'); files.replaceChildren();
    for (const file of record?.attachments || []) {
      const row = document.createElement('div'); row.className = 'pet-health-file';
      row.textContent = file.name || 'Attachment';
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove';
      remove.onclick = () => { removedPaths.add(file.path); row.remove(); };
      row.append(remove); files.append(row);
    }
    history.close(); editor.showModal();
  };
  root.addEventListener('click', async event => {
    if (event.target.closest('[data-health-add]')) return openEditor();
    if (event.target.closest('[data-health-close]')) return editor.close();
    if (event.target.closest('[data-health-history-close]')) return history.close();
    if (event.target.closest('[data-health-all-history]')) return showHistory();
    const card = event.target.closest('[data-health-group]'); if (card) return showHistory(card.dataset.healthGroup);
    const edit = event.target.closest('[data-health-edit]'); if (edit) return openEditor(records.find(row => row.id === edit.dataset.healthEdit));
    const remove = event.target.closest('[data-health-delete]'); if (!remove || !window.confirm('Delete this health record?')) return;
    const record = records.find(row => row.id === remove.dataset.healthDelete);
    const result = await supabase.from('pet_health_records').delete().eq('id', record.id).eq('pet_id', petId).select('id');
    if (result.error || result.data?.length !== 1) { window.alert(result.error?.message || 'Record deletion was not confirmed.'); return; }
    records = records.filter(row => row.id !== record.id); history.close(); render();
    updateHealthRecordsForPet(petId, records);
    lastReminderScan = '';
    try {
      await removeDetachedFiles((record.attachments || []).map(file => file.path));
      await refreshVaccinationPaths(supabase, ownerId);
    } catch { window.alert('Record deleted, but document cleanup could not finish. Reload this page.'); }
  });
  form.elements.careType.addEventListener('change', () => { form.querySelector('[data-health-custom]').hidden = form.elements.careType.value !== 'other'; });
  form.elements.remindersEnabled.addEventListener('change', () => { form.querySelector('[data-health-reminder-options]').hidden = !form.elements.remindersEnabled.checked; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const type = form.elements.careType.value, careName = form.elements.careName.value.trim();
    const completed = selectedDate('completed'), due = selectedDate('due');
    if (!careTypes.some(([key]) => key === type) || (type === 'other' && !careName) || !validHealthDate(completed) || completed > malaysiaPetDate() || due === null || due && (!validHealthDate(due) || due < completed || Number(due.slice(0, 4)) > new Date().getFullYear() + 30)) { feedback('Choose a care type, valid completion date, and a valid later due date if supplied. Other requires a care name.'); return; }
    const reminderDays = form.elements.dueState.value === 'outstanding' && form.elements.remindersEnabled.checked ? [...form.querySelectorAll('[name="reminderDays"]:checked')].map(box => Number(box.value)) : [];
    if (form.elements.remindersEnabled.checked && form.elements.dueState.value === 'outstanding' && (!due || !reminderDays.length)) { feedback('Choose a next due date and at least one reminder time.'); return; }
    const files = [...form.elements.attachments.files], retained = (editing?.attachments || []).filter(file => !removedPaths.has(file.path));
    if (files.length + retained.length > 3 || files.some(file => file.size > 1.5 * 1024 * 1024 || !['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type)) || files.reduce((sum,file) => sum + file.size,retained.reduce((sum,file) => sum + (Number(file.size) || 0),0)) > 2.5 * 1024 * 1024) { feedback('Use up to 3 JPG, PNG, WebP, or PDF files, each under 1.5 MB and 2.5 MB total.'); return; }
    const submit = form.querySelector('[type="submit"]'); submit.disabled = true; feedback('Saving record…');
    const uploaded = [];
    let committed = false;
    try {
      const attachments = [...retained];
      for (const file of files) {
        const path = `${ownerId}/${petId}/health/${crypto.randomUUID()}.${file.type === 'application/pdf' ? 'pdf' : file.type.split('/')[1] === 'jpeg' ? 'jpg' : file.type.split('/')[1]}`;
        const result = await supabase.storage.from('pet-records').upload(path, file, { contentType: file.type, upsert: false });
        if (result.error) throw result.error;
        uploaded.push(path); attachments.push({ name: file.name, path, size: file.size });
      }
      const payload = { care_type: type, care_name: type === 'other' ? careName : '', product_name: form.elements.productName.value.trim(), completed_on: completed, next_due_on: due || null, due_state: due ? form.elements.dueState.value : 'outstanding', clinic: form.elements.clinic.value.trim(), notes: form.elements.notes.value.trim(), attachments, reminder_days: reminderDays };
      const query = editing ? supabase.from('pet_health_records').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editing.id).eq('pet_id', petId) : supabase.from('pet_health_records').insert({ ...payload, pet_id: petId });
      const result = await query.select('*').single();
      if (result.error || !result.data) throw result.error || new Error('Record save was not confirmed.');
      committed = true;
      records = editing ? records.map(row => row.id === editing.id ? result.data : row) : [result.data, ...records];
      editor.close(); render(); updateHealthRecordsForPet(petId, records);
      try {
        await removeDetachedFiles([...removedPaths]);
        await refreshVaccinationPaths(supabase, ownerId);
      } catch { feedback('Record saved, but document cleanup could not finish. Reload this page.'); }
      lastReminderScan = '';
      void scanHealthRecordReminders(supabase, [petId]);
    } catch (error) {
      if (!committed && uploaded.length) await supabase.storage.from('pet-records').remove(uploaded);
      feedback(error.message || 'Record could not be saved.');
    } finally { submit.disabled = false; }
  });
  void load().catch(error => { root.querySelector('[data-health-cards]').innerHTML = `<p class="pet-health-empty">${escapeHTML(error.message || 'Health records could not be loaded. Apply the Health Records migration before using this feature.')}</p>`; root.querySelector('[data-health-add]').disabled = true; });
}
