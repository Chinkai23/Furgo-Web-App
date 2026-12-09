import { createPetCareSaver } from '../app-data-sync.js';
import { loadGroomingBookings } from './grooming-data.js';
import { loadHotelBookings } from './hotel-data.js';
import { loadDaycareBookings } from './daycare-data.js';

export const petReminderStorageKey = (petId) => `furgo-pet-reminders-${String(petId || '')}`;
export const petRecordStorageKey = (petId) => `furgo-pet-records-${String(petId || '')}`;
export const petRemindersCloudKey = 'furgo-demo-pet-reminders';
export const petRecordsCloudKey = 'furgo-demo-pet-records';
export function localPetDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const malaysiaDateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kuala_Lumpur', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function malaysiaPetDate(date = new Date()) {
  const parts = Object.fromEntries(malaysiaDateFormat.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function petWeightHistory(records, dateForTimestamp = localPetDate) {
  const points = records.flatMap((record) => {
    if (!record) return [];
    if (Array.isArray(record.weightHistory) && record.weightHistory.length) {
      const history = record.weightHistory.flatMap((entry) => {
        const value = Number(entry?.value ?? entry?.weightKg ?? entry?.weight);
        if (!Number.isFinite(value) || value <= 0) return [];
        const timestamp = entry.changedAt || record.date;
        // Older measurements without an offset keep their original calendar day.
        const hasOffset = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(entry.changedAt || '');
        const changedAt = new Date(entry.changedAt);
        let date = record.date;
        if (entry.changedAt && Number.isFinite(changedAt.getTime())) date = hasOffset ? dateForTimestamp(changedAt) : localPetDate(changedAt);
        return [{ date, timestamp, value }];
      });
      if (history.length) return history;
    }
    const value = Number(record.weightKg ?? record.weight);
    return Number.isFinite(value) && value > 0 ? [{ date: record.date, value }] : [];
  });
  points.sort((a, b) => String(a.date || '').localeCompare(String(b.date || ''))
    || Date.parse(a.timestamp || a.date) - Date.parse(b.timestamp || b.date));
  const byDay = new Map();
  points.forEach((point) => byDay.set(point.date || '', point));
  return [...byDay.values()];
}

export function petExerciseMinutes(records, date = malaysiaPetDate()) {
  const seconds = records.reduce((total, record) => {
    const sessions = Array.isArray(record?.exerciseSessions) ? record.exerciseSessions : [];
    return sessions.reduce((sum, session) => {
      const duration = Number(session?.durationSeconds);
      if (!Number.isFinite(duration) || duration <= 0) return sum;
      const end = Date.parse(session.startedAt) + duration * 1000;
      // Existing trackers save the session on the day it ends.
      const day = Number.isFinite(new Date(end).getTime()) ? malaysiaPetDate(new Date(end)) : record.date;
      return day === date ? sum + duration : sum;
    }, total);
  }, 0);
  return Math.round(seconds / 60);
}

export function loadPetReminders(petId) {
  const id = String(petId || '');
  try {
    const all = JSON.parse(localStorage.getItem(petRemindersCloudKey) || 'null');
    if (all && Object.prototype.hasOwnProperty.call(all, id)) return all[id] || {};
    const legacy = JSON.parse(localStorage.getItem(petReminderStorageKey(id)) || 'null');
    if (legacy && typeof legacy === 'object') {
      // Legacy data is readable for recovery, but rendering must never persist it.
      return legacy;
    }
    return {};
  } catch { return {}; }
}

export async function savePetReminders(petId, value, save = createPetCareSaver(petRemindersCloudKey)) {
  const id = String(petId || '');
  const all = safePetCollection(petRemindersCloudKey);
  if (!Object.prototype.hasOwnProperty.call(all, id) && localStorage.getItem(petReminderStorageKey(id)) !== null) throw new Error('Legacy reminders require review before they can be saved.');
  const { vaccinationDate: _retiredDate, ...reminders } = value;
  const { vaccination: _retiredVisibility, ...showInAssistant } = reminders.showInAssistant || {};
  all[id] = { ...reminders, showInAssistant };
  await save(all);
}

export function loadPetRecords(petId) {
  const id = String(petId || '');
  try {
    const all = JSON.parse(localStorage.getItem(petRecordsCloudKey) || 'null');
    if (all && Object.prototype.hasOwnProperty.call(all, id)) return Array.isArray(all[id]) ? all[id] : [];
    const value = JSON.parse(localStorage.getItem(petRecordStorageKey(id)) || 'null');
    if (Array.isArray(value)) {
      // A read does not authorize importing a browser-only record into the cloud.
      return value;
    }
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}

export async function savePetRecord(petId, record, save = createPetCareSaver(petRecordsCloudKey)) {
  const all = safePetCollection(petRecordsCloudKey);
  const id = String(petId || '');
  if (!Object.prototype.hasOwnProperty.call(all, id) && localStorage.getItem(petRecordStorageKey(id)) !== null) throw new Error('Legacy pet records require review before they can be saved.');
  const previous = loadPetRecords(petId).find((item) => item.date === record.date) || {};
  const merged = { ...previous, ...record };
  if (record.weightKg !== undefined || record.weight !== undefined) {
    const nextWeight = String(record.weightKg ?? record.weight);
    const history = Array.isArray(previous.weightHistory)
      ? previous.weightHistory.slice()
      : previous.weightKg != null || previous.weight != null
        ? [{ value: String(previous.weightKg ?? previous.weight), changedAt: `${record.date || previous.date || localPetDate()}T00:00:00` }]
        : [];
    if (history.at(-1)?.value !== nextWeight) history.push({ value: nextWeight, changedAt: new Date().toISOString() });
    merged.weightHistory = history;
  }
  const records = loadPetRecords(petId).filter((item) => item.date !== record.date);
  records.unshift(merged);
  all[id] = records;
  await save(all);
  return records;
}


function safePetCollection(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}

export function petServiceReminders(pet) {
  if (!pet?.id) return [];
  const today = localPetDate();
  const petMatches = (booking) => [booking.petId, ...(booking.petIds || []), ...(booking.pets || []).map((item) => item.id)]
    .some((id) => String(id) === String(pet.id));
  const upcoming = [
    ...loadGroomingBookings().filter((booking) => petMatches(booking) && String(booking.date || '').slice(0, 10) >= today && !['cancelled', 'completed', 'rejected'].includes(String(booking.status || '').toLowerCase())).map((booking) => ({ ...booking, service: 'Grooming' })),
    ...loadHotelBookings().filter((booking) => petMatches(booking) && String(booking.checkIn || booking.startDate || booking.date || '').slice(0, 10) >= today && !['cancelled', 'completed', 'rejected'].includes(String(booking.status || '').toLowerCase())).map((booking) => ({ ...booking, date: booking.checkIn || booking.startDate || booking.date, service: 'Pet Hotel' })),
    ...loadDaycareBookings().filter((booking) => petMatches(booking) && String(booking.date || '').slice(0, 10) >= today && !['cancelled', 'completed', 'rejected'].includes(String(booking.status || '').toLowerCase()) && booking.type !== 'pass-purchase').map((booking) => ({ ...booking, service: 'Pet Daycare' })),
  ];
  return upcoming.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

export function formatPetDate(value) {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (date.getTime() === today.getTime()) return 'today';
  if (date.getTime() === tomorrow.getTime()) return 'tomorrow';
  return date.toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
}
