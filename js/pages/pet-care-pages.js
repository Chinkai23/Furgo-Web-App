import { createPetCareSaver, captureCloudSession, reportSyncIssue } from '../app-data-sync.js';
import { bottomNavigation, escapeHTML } from '../shared.js';
import { defaultPetAvatarPath, freePetAssistantAvatars, freePetCatAvatars, loadPetProfiles, petAvatarUrl, petCustomAvatarLibrary, petProfilePictureUrl, petProfilesStorageKeyForCurrentUser } from './home.js';
import { formatPetDate, localPetDate, loadPetRecords, loadPetReminders, malaysiaPetDate, petExerciseMinutes, petServiceReminders, petWeightHistory, savePetRecord, savePetReminders } from './pet-care-data.js';
import { loadGroomingBookings } from './grooming-data.js';
import { loadHotelBookings } from './hotel-data.js';
import { loadDaycareBookings } from './daycare-data.js';
import { createPetReminderInboxNotification, showPortalBrowserNotification } from '../portal-notifications.js';
import { healthRecordsForPet, outstandingDue, validHealthDate } from './pet-health-data.js';
import { healthRecordsMarkup, scanHealthRecordReminders } from './pet-health-records.js';
import { supabase } from '../supabase.js';
import { disposePetProfileDeck, petProfileDeck, setupPetProfileDeck, petSwitchTrigger } from './pet-profile-deck.js';
import { mountPetFeatureCarousel } from './pet-feature-carousel.js';

const icon = (file) => `Image/Icon/${encodeURIComponent(file)}`;
const getPet = (petId) => loadPetProfiles().find((pet) => String(pet.id) === String(petId)) || null;
const medicineDetailsList = (reminders = {}) => Array.isArray(reminders.medicines)
  ? reminders.medicines.map((item, index) => ({ ...item, id: item.id || `medicine-${index + 1}` }))
  : reminders.medicine?.name ? [{ ...reminders.medicine, id: reminders.medicine.id || 'legacy-medicine' }] : [];
const activeMedicineDetails = (reminders, date = localPetDate()) => medicineDetailsList(reminders).filter((item) => item.name && item.startDate && item.endDate && item.frequency && item.dosage && item.startDate <= date && item.endDate >= date);
const medicineIntakeFieldKey = (id) => `medicine_${String(id || '').replace(/[^a-zA-Z0-9_]/g, '_')}`;
const medicineIntakeEntry = (entry, reminders = {}) => {
  if (typeof entry === 'string') return { time: entry, medicineId: '', name: reminders.medicine?.name || 'Medicine' };
  return entry || {};
};
let medicineReminderInterval = null;
const petSettingTitle = (pet, section) => pet?.name?.trim() ? `${escapeHTML(pet.name)}’s ${section}` : `This Pet ${section}`;
const petSettingIcon = (name) => {
  const paths = {
    Weight: '<path d="M9 8V6a3 3 0 0 1 6 0v2m-7 0h8a2 2 0 0 1 2 1.6l2 9a1.2 1.2 0 0 1-1.2 1.4H5.2A1.2 1.2 0 0 1 4 18.6l2-9A2 2 0 0 1 8 8Z"/>',
    Exercise: '<path d="M6.5 17c0-2.1 3-5.5 5.5-5.5s5.5 3.4 5.5 5.5c0 2.4-2.1 3.4-5.5 1.8-3.4 1.6-5.5.6-5.5-1.8Z" fill="currentColor"/><ellipse cx="4.5" cy="10" rx="1.3" ry="1.7"/><ellipse cx="9" cy="6.5" rx="1.3" ry="1.7"/><ellipse cx="15" cy="6.5" rx="1.3" ry="1.7"/><ellipse cx="19.5" cy="10" rx="1.3" ry="1.7"/>',
    Age: '<rect x="3" y="11" width="18" height="10" rx="2"/><path d="M3 15c3-2 6 2 9 0s6 2 9 0M7 11V7m5 4V7m5 4V7M7 4h.01M12 3h.01M17 4h.01"/>',
    Male: '<circle cx="9.5" cy="14.5" r="6.5"/><path d="m14 10 6-6m-6 0h6v6"/>',
    Female: '<circle cx="12" cy="8.5" r="5.5"/><path d="M12 14v8m-3.5-4.5h7"/>',
    Gender: '<circle cx="12" cy="12" r="8"/><path d="M9 12h6"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
};
const pageHeader = (title, pet, back = `#pet-profile?id=${encodeURIComponent(pet?.id || '')}&section=settings`) => `<header class="profile-heading"><a class="profile-back" href="${back}" aria-label="Back to Pet Profile settings">‹</a><h1>${title}</h1></header>`;
const missingPet = () => `<section class="profile-summary"><h2>Pet profile not found</h2><p>Return to the home page and choose a pet profile.</p><a href="#home">Go to Home</a></section>`;

const petFeatures = [
  ['Pet', 'Avatar', 'pet-avatar', 'orange', '01'],
  ['Daily', 'Care', 'pet-record', 'peach', '02'],
  ['Pet', 'Exercise', 'pet-exercise', 'charcoal', '03'],
  ['Health', 'Records', 'pet-vaccination', 'orange', '04'],
  ['Pet', 'Reminders', 'pet-reminder', 'peach', '05'],
  ['Pet', 'Data', 'pet-data', 'charcoal', '06'],
];

function petFeatureCarousel(name, petIdQuery, preview) {
  const manualOnly = !petIdQuery;
  const trackTag = manualOnly || preview ? 'div' : 'nav';
  return `<section class="pet-dashboard-space"${preview ? '' : ` data-pet-feature-carousel="manual" aria-labelledby="pet-space-heading"`}>
    <h2${preview ? '' : ' id="pet-space-heading"'}>${name}’s Space</h2>
    <div class="pet-feature-row">
      <div class="pet-feature-viewport" data-pet-feature-viewport${preview ? '' : ' tabindex="0" role="group" aria-label="Pet features. Use left and right arrows to browse."'}>
        <${trackTag} class="pet-feature-track" data-pet-feature-track${manualOnly && !preview ? ' role="group"' : ''} aria-label="Pet features">
          ${petFeatures.map(([first, second, route, color, asset]) => {
            const artwork = `<img src="Image/Other%20Image/pet%20profile-${asset}.webp" alt="" draggable="false" /><span>${first}<br />${second}</span>`;
            const classes = `pet-feature-card pet-feature-${color}`;
            return `<div class="pet-feature-slot">${manualOnly || preview
              ? `<div class="${classes}" aria-disabled="true">${artwork}</div>`
              : `<a class="${classes}" href="#${route}?id=${petIdQuery}">${artwork}</a>`}</div>`;
          }).join('')}
        </${trackTag}>
      </div>
    </div>
    <div class="pet-feature-controls">
      <div class="pet-feature-pagination" aria-label="Browse pet features" role="group">
        ${petFeatures.map(([first, second], index) => preview ? `<span${index === 0 ? ' class="is-current"' : ''}></span>` : `<button type="button" data-pet-feature-position="${index}" aria-label="Show ${first} ${second}"${index === 0 ? ' aria-current="true"' : ''}></button>`).join('')}
      </div>
    </div>
  </section>`;
}

const petAssistantButtonLabel = (name) => `<span class="pet-dashboard-action-kicker">Pet Assistant</span><span>Chat With ${name}</span>`;

function petProfileAge(pet, today) {
  if (pet.birthDateType !== 'birthday' || !/^\d{4}-\d{2}-\d{2}$/.test(pet.birthDate || '') || pet.birthDate > today) return 'Unknown';
  const birthday = new Date(pet.birthDate);
  if (!Number.isFinite(birthday.getTime()) || birthday.toISOString().slice(0, 10) !== pet.birthDate) return 'Unknown';
  const years = Number(today.slice(0, 4)) - birthday.getUTCFullYear() - Number(today.slice(5) < pet.birthDate.slice(5));
  return years === 0 ? '< 1 yr' : `${years} ${years === 1 ? 'yr' : 'yrs'}`;
}

function aboutPet(pet, name, today, weight, petIdQuery, preview) {
  const remarks = Array.isArray(pet?.remarks) ? pet.remarks : [...(pet?.tags || []), ...(pet?.redFlagRemark ? [pet.redFlagRemark] : [])];
  const genderIcon = ['Male', 'Female'].includes(pet?.sex) ? pet.sex : 'Gender';
  const stats = [
    ['Age', pet ? petProfileAge(pet, today) : '—', 'Age'],
    ['Weight', weight ? `${weight} kg` : pet ? 'Not added' : '—', 'Weight'],
    ['Gender', pet ? pet.sex || 'Not added' : '—', genderIcon],
  ];
  const fields = [
    ['Breed', pet ? pet.breed || 'Not added' : '—'],
    ['Birthday / Adoption Day', pet ? formatPetDate(pet.birthDate) || 'Not added' : '—'],
    ['Type of Pet', pet ? pet.species : '—'],
    ['Neutered / Spayed', pet ? { yes: 'Yes', no: 'No' }[pet.neutered] : '—'],
    ['Colour', pet ? pet.colour : '—'],
  ];
  return `<section class="pet-dashboard-about"${preview ? '' : ' aria-labelledby="pet-about-heading"'}>
    <h2${preview ? '' : ' id="pet-about-heading"'}>About ${name}</h2>
    <dl class="pet-dashboard-stats">${stats.map(([label, value, glyph]) => `
      <div class="pet-dashboard-stat"><dt>${petSettingIcon(glyph)}<span>${label}</span></dt><dd>${escapeHTML(value)}</dd></div>
    `).join('')}</dl>
    <dl class="pet-dashboard-details">${fields.filter(([, value]) => value).map(([label, value]) => `
      <div><dt>${label}</dt><dd>${escapeHTML(value)}</dd></div>
    `).join('')}</dl>
    <h3>Special Care Notes</h3>
    ${remarks.length ? `<ul class="pet-dashboard-notes">${remarks.map((remark) => `<li>${escapeHTML(remark)}</li>`).join('')}</ul>` : `<p class="pet-dashboard-no-notes">${pet ? 'None added' : 'No information yet'}</p>`}
    ${pet
      ? preview ? '<span class="pet-dashboard-action">Edit Profile</span>' : `<a class="pet-dashboard-action" href="#pet-profile-edit?id=${petIdQuery}&amp;from=pet-profile">Edit Profile</a>`
      : preview ? '<span class="pet-dashboard-action">Add New Profile</span>' : '<a class="pet-dashboard-action" href="#pet-profile?mode=add&amp;from=pet-profile-deck">Add New Profile</a>'}
  </section>`;
}

function emptyPetDashboardCard(canSwitch, preview) {
  return `<section class="pet-profile-overview-shell pet-dashboard-shell pet-dashboard-empty" aria-label="Your New Pet">
    <section class="pet-dashboard-overview${canSwitch ? ' has-switch' : ''}" aria-label="New pet overview">
      <div class="pet-dashboard-hero">
        ${canSwitch && !preview ? petSwitchTrigger : ''}
        <div class="pet-overview-media"><span class="pet-profile-photo pet-empty-photo has-photo" aria-hidden="true">${petSettingIcon('Exercise')}</span></div>
        <div class="pet-dashboard-intro"><h2>Your New Pet</h2><p>Welcome a new family member</p></div>
        <dl class="pet-dashboard-metrics"><div class="pet-dashboard-metric"><dt>${petSettingIcon('Weight')}Weight</dt><dd>—</dd></div><div class="pet-dashboard-metric"><dt>${petSettingIcon('Exercise')}Exercise</dt><dd>—</dd></div></dl>
      </div>
    </section>
    ${preview ? '<span class="pet-dashboard-action pet-empty-assistant">Pet Assistant</span>' : '<button class="pet-dashboard-action pet-empty-assistant" type="button" disabled>Pet Assistant</button>'}
    ${petFeatureCarousel('Your New Pet', '', preview)}
    ${aboutPet(null, 'Your New Pet', '', null, '', preview)}
  </section>`;
}

function petDashboardCard(pet, canSwitch, preview = false) {
  if (!pet) return emptyPetDashboardCard(canSwitch, preview);
  const name = escapeHTML(pet.name || 'Unnamed Pet');
  const petIdQuery = encodeURIComponent(pet.id);
  const today = malaysiaPetDate();
  const records = loadPetRecords(pet.id);
  const weights = petWeightHistory(records, malaysiaPetDate).filter(({ date }) =>
    /^\d{4}-\d{2}-\d{2}$/.test(date || '') && date <= today && Number.isFinite(Date.parse(date)));
  const latest = weights.at(-1);
  const profileWeight = Number(pet.weight);
  const weight = Number.isFinite(profileWeight) && profileWeight > 0 ? profileWeight : null;
  const weightLabel = !weight ? 'Weight' : latest?.date === today ? 'Today’s Weight' : 'Latest Weight';
  const exercise = petExerciseMinutes(records, today);
  const breed = String(pet.breed || '').trim();
  const gender = String(pet.sex || '').trim();
  const age = petProfileAge(pet, today);
  const identityDetails = [
    /^(unknown|not added|unspecified|n\/a|—)$/i.test(gender) ? '' : gender,
    age === 'Unknown' ? '' : `${age} old`,
  ].filter(Boolean).join(' · ');
  return `<section class="pet-profile-overview-shell pet-dashboard-shell" aria-label="${name} profile and settings">
    <section class="pet-dashboard-overview${canSwitch ? ' has-switch' : ''}"${preview ? '' : ' aria-labelledby="pet-overview-name"'}>
      <div class="pet-dashboard-hero">
        ${canSwitch && !preview ? petSwitchTrigger : ''}
        <section class="pet-overview-media"${preview ? '' : ` data-pet-overview-media data-pet-id="${escapeHTML(pet.id)}"`} aria-label="Pet pictures and avatar">
          <${preview ? 'span' : 'button'} class="pet-profile-photo ${pet.photo || pet.profilePictureMode === 'avatar' ? 'has-photo' : ''}"${preview ? '' : ' type="button" data-open-profile-picture-menu aria-label="Choose a pet profile picture"'}><img data-pet-profile-preview src="${escapeHTML(petProfilePictureUrl(pet))}" alt="${name} profile picture" /><span class="pet-photo-prompt">${pet.photo ? 'Change Photo' : pet.profilePictureMode === 'avatar' ? 'Pet Avatar' : 'Add Photo'}</span><span class="pet-photo-upload-mark" aria-hidden="true"><img src="${icon('Icon-17.png')}" alt="" /></span></${preview ? 'span' : 'button'}>
          ${preview ? '' : `<input type="file" accept="image/*" data-pet-overview-photo hidden />
          <dialog class="pet-photo-crop-dialog pet-profile-picture-choice-dialog" data-profile-picture-dialog aria-labelledby="overview-picture-title"><button class="pet-profile-picture-dialog-close" type="button" data-close-profile-picture-dialog aria-label="Close" title="Close">×</button><h2 id="overview-picture-title">Pet Profile Picture</h2><p>Choose a picture for this profile.</p><div class="pet-profile-picture-choice-actions"><button type="button" data-use-created-avatar>${pet.avatar ? 'Use Pet Avatar' : 'Create Avatar'}</button><button type="button" data-upload-profile-photo>Upload a Photo</button><button class="pet-profile-picture-delete" type="button" data-delete-profile-picture ${pet.photo || pet.profilePictureMode === 'avatar' ? '' : 'hidden'}>Delete Profile Picture</button></div></dialog>
          <dialog class="pet-photo-crop-dialog pet-profile-picture-confirm-dialog" data-delete-profile-picture-confirm aria-labelledby="delete-picture-title"><h2 id="delete-picture-title">Delete profile picture?</h2><p>Your pet profile picture will return to the default image.</p><div class="pet-photo-crop-actions"><button type="button" data-cancel-delete-profile-picture>Cancel</button><button type="button" data-confirm-delete-profile-picture>Yes, Delete</button></div></dialog>
          <dialog class="pet-photo-crop-dialog" data-pet-profile-crop-dialog aria-labelledby="pet-profile-crop-title"><h2 id="pet-profile-crop-title">Adjust Profile Picture</h2><p>Drag the photo and zoom to fit it inside the circle.</p><div class="pet-photo-crop-viewport" data-pet-profile-crop-viewport tabindex="0" aria-label="Photo crop area. Drag to reposition, or use arrow keys."><img data-pet-profile-crop-image alt="Pet profile picture crop preview" /></div><label class="pet-photo-zoom">Zoom<input type="range" min="1" max="3" step="0.01" value="1" data-pet-profile-crop-zoom /></label><p class="pet-profile-crop-feedback" data-pet-profile-crop-feedback role="status" aria-live="polite"></p><div class="pet-photo-crop-actions"><button type="button" data-pet-profile-cancel-crop>Cancel</button><button type="button" data-pet-profile-use-crop>Use Photo</button></div></dialog>
          <div class="pet-profile-picture-options"><button type="button" data-create-pet-avatar hidden>Create your pet avatar</button><input type="file" accept="image/*" data-pet-avatar-source-photo hidden /><div class="pet-avatar-create-result" data-pet-avatar-result hidden><img data-pet-avatar-preview src="${escapeHTML(pet.avatar || '')}" alt="Created pet avatar preview" /><span data-pet-avatar-result-label>${pet.avatar ? 'Current pet avatar' : ''}</span></div><p class="pet-avatar-create-feedback" data-pet-avatar-feedback role="status" aria-live="polite"></p></div>`}
        </section>
        <div class="pet-dashboard-intro">
          <h2${preview ? '' : ' id="pet-overview-name"'}>${name}</h2>
          ${breed ? `<p class="pet-dashboard-breed">${escapeHTML(breed)}</p>` : ''}
          ${identityDetails ? `<p class="pet-dashboard-identity-meta">${escapeHTML(identityDetails)}</p>` : ''}
        </div>
        <dl class="pet-dashboard-metrics">
          <div class="pet-dashboard-metric"${preview ? '' : ` role="link" tabindex="0" data-open-pet-weight="${escapeHTML(pet.id)}" aria-label="Open ${name}’s weight page"`}>
            <dt>${petSettingIcon('Weight')}${weightLabel}</dt>
            <dd>
              ${weight ? `<strong>${weight}</strong> <small>kg</small>` : '<span>Not recorded</span>'}
            </dd>
          </div>
          <div class="pet-dashboard-metric">
            <dt>${petSettingIcon('Exercise')}Exercise</dt>
            <dd><strong>${exercise}</strong> <small>min</small></dd>
          </div>
        </dl>
      </div>
    </section>
    <${preview ? 'span' : 'a'} class="pet-dashboard-action pet-dashboard-chat"${preview ? '' : ` href="#pet-assistant?pet=${petIdQuery}"`}>${petAssistantButtonLabel(name)}</${preview ? 'span' : 'a'}>
    ${petFeatureCarousel(name, petIdQuery, preview)}
    ${aboutPet(pet, name, today, weight, petIdQuery, preview)}
  </section>`;
}

export function petProfileOverviewPage(petId = '') {
  const deck = petProfileDeck(loadPetProfiles(), petId, petDashboardCard);
  return `<main class="pet-profile-page pet-care-page pet-profile-dashboard" data-pet-profile-page>
    ${pageHeader('Pet Profile', null, '#home')}
    ${deck || missingPet()}
    ${bottomNavigation('home', icon)}
  </main>`;
}

export function petAvatarPage(petId = '') {
  const pet = getPet(petId);
  if (!pet) return `<main class="pet-profile-page pet-care-page">${pageHeader('This Pet Avatar', null, '#home')}${missingPet()}${bottomNavigation('home', icon)}</main>`;
  const customAvatars = petCustomAvatarLibrary();
  const activeCustomIndex = customAvatars.findIndex((avatar) => (pet.avatarPath && avatar.path === pet.avatarPath) || avatar.url === pet.avatar);
  const activeCustom = activeCustomIndex >= 0 ? `custom:${activeCustomIndex}` : '';
  const cards = [
    ...customAvatars.map((avatar, index) => ({ label: avatar.petName, url: avatar.url, value: `custom:${index}` })),
    { label: 'Furgo Assistant Dog', url: defaultPetAvatarPath, value: 'free:furgo' },
    ...freePetAssistantAvatars.map((avatar) => ({ label: avatar.label, url: avatar.url, value: `free:${avatar.id}` })),
    ...freePetCatAvatars.map((avatar) => ({ label: avatar.label, url: avatar.url, value: `free:${avatar.id}` })),
  ];
  const customCards = cards.filter((card) => card.value.startsWith('custom:'));
  const dogCards = cards.filter((card) => card.value === 'free:furgo' || freePetAssistantAvatars.some((avatar) => card.value === `free:${avatar.id}`));
  const catCards = cards.filter((card) => freePetCatAvatars.some((avatar) => card.value === `free:${avatar.id}`));
  const renderAvatarCarousel = (items, title, emptyMessage = '', footer = '') => `<section class="pet-avatar-library-section" aria-label="${escapeHTML(title)}">
      <h2>${escapeHTML(title)}</h2>
      ${items.length ? `<div class="pet-avatar-carousel-wrap"><button class="pet-avatar-carousel-arrow" type="button" data-avatar-scroll="prev" aria-label="Scroll ${escapeHTML(title)} backward">‹</button><div class="pet-avatar-carousel" role="group" aria-label="${escapeHTML(title)} avatars">${items.map((card) => `<label class="pet-avatar-choice"><input type="radio" name="pet-avatar-choice" value="${escapeHTML(card.value)}" ${card.value === activeChoice ? 'checked' : ''} /><img src="${escapeHTML(card.url)}" alt="" loading="lazy" /><span>${escapeHTML(card.label)}</span></label>`).join('')}</div><button class="pet-avatar-carousel-arrow" type="button" data-avatar-scroll="next" aria-label="Scroll ${escapeHTML(title)} forward">›</button></div>` : `<p class="pet-avatar-empty">${escapeHTML(emptyMessage)}</p>`}
      ${footer}
    </section>`;
  const activeChoice = activeCustom || (freePetAssistantAvatars.find((avatar) => avatar.url === pet.avatar)?.id
    ? `free:${freePetAssistantAvatars.find((avatar) => avatar.url === pet.avatar).id}`
    : freePetCatAvatars.find((avatar) => avatar.url === pet.avatar)?.id
      ? `free:${freePetCatAvatars.find((avatar) => avatar.url === pet.avatar).id}`
      : 'free:furgo');
  return `<main class="pet-profile-page pet-care-page pet-avatar-page" data-pet-avatar-page data-pet-id="${escapeHTML(pet.id)}">
    ${pageHeader(petSettingTitle(pet, 'Avatar'), pet)}
    <section class="pet-avatar-intro"><img data-pet-avatar-current-preview src="${escapeHTML(petAvatarUrl(pet))}" alt="${escapeHTML(pet.name)}’s Pet Assistant avatar preview" /><div class="pet-avatar-intro-content"><h2>${escapeHTML(pet.name)}’s Pet Assistant</h2>${customAvatars.length ? '<p>Your created pet avatars appear first, followed by free Furgo avatars.</p>' : '<p>Choose or create an avatar for your pet.</p>'}<button class="button button-primary pet-avatar-save-inline" type="button" data-save-pet-avatar>Save This Avatar</button></div></section>
    <p class="pet-avatar-page-feedback" data-pet-avatar-feedback role="status" aria-live="polite"></p>
    <div class="pet-avatar-library" aria-label="Choose a pet avatar">
      ${renderAvatarCarousel(customCards, 'Your Avatar', 'Create a pet avatar and it will appear here.', '<button class="button button-outline pet-avatar-create-cta" type="button" data-pet-avatar-create-coming-soon>Create Your Pet Avatar Now</button>')}
      ${renderAvatarCarousel(dogCards, 'Furgo Dog Avatar')}
      ${renderAvatarCarousel(catCards, 'Furgo Cat Avatar')}
    </div>
    ${bottomNavigation('home', icon)}
  </main>`;
}

export function petDataPage(petId = '') {
  const pet = getPet(petId);
  if (!pet) return `<main class="pet-profile-page pet-care-page">${pageHeader('This Pet Data', null, '#home')}${missingPet()}${bottomNavigation('home', icon)}</main>`;
  const records = loadPetRecords(pet.id).slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  const reminders = loadPetReminders(pet.id);
  const weightPoints = petWeightHistory(records);
  const currentWeight = Number(pet.weight);
  if (Number.isFinite(currentWeight) && currentWeight > 0) {
    const todayPoint = weightPoints.find((point) => point.date === localPetDate());
    if (todayPoint) {
      todayPoint.value = currentWeight;
      todayPoint.current = true;
    }
    else weightPoints.push({ date: '', value: currentWeight, current: true });
  }
  const vaccinationRecords = healthRecordsForPet(pet.id).filter(row => row.care_type === 'vaccination');
  const medicineEvents = records.flatMap((record) => {
    const loggedIntakes = (Array.isArray(record.medicineIntakes) ? record.medicineIntakes : []).map((entry) => {
      const details = medicineIntakeEntry(entry, reminders);
      const saved = medicineDetailsList(reminders).find((medicine) => String(medicine.id) === String(details.medicineId));
      return { date: record.date, medicineId: details.medicineId, name: details.name || saved?.name || record.medicineName || 'Medicine' };
    });
    const legacyEvents = (Array.isArray(record.medicineEvents) ? record.medicineEvents : Array.isArray(record.medicationHistory) ? record.medicationHistory : [])
      .map((entry) => ({ date: record.date, ...(typeof entry === 'string' ? { name: entry } : entry) }));
    return [...loggedIntakes, ...legacyEvents];
  });
  const savedMedicines = medicineDetailsList(reminders);
  const medicineHistory = new Map();
  savedMedicines.forEach((medicine) => medicineHistory.set(`medicine:${medicine.id}`, { name: medicine.name, startDate: medicine.startDate || '', endDate: medicine.endDate || '' }));
  medicineEvents.forEach((event) => {
    const name = event.name || event.medicine || 'Medicine / Supplement';
    const key = event.medicineId ? `medicine:${event.medicineId}` : `medicine-name:${name.toLocaleLowerCase()}`;
    const saved = event.medicineId ? savedMedicines.find((medicine) => String(medicine.id) === String(event.medicineId)) : null;
    const item = medicineHistory.get(key) || { name: saved?.name || name, startDate: '', endDate: '' };
    if (event.date) {
      if (!item.startDate || event.date < item.startDate) item.startDate = event.date;
      if (!item.endDate || event.date > item.endDate) item.endDate = event.date;
    }
    medicineHistory.set(key, item);
  });
  const medicineHistoryRows = Array.from(medicineHistory.values()).map((medicine) => {
    const dateRange = medicine.startDate ? `${formatPetDate(medicine.startDate)} – ${formatPetDate(medicine.endDate || medicine.startDate)}` : '—';
    return `<tr><td>${escapeHTML(medicine.name)}</td><td>${escapeHTML(dateRange)}</td></tr>`;
  }).join('');
  const vaccineRows = vaccinationRecords.map(record => `<tr><td>${escapeHTML(record.product_name || 'Vaccination')}</td><td>${validHealthDate(record.completed_on) ? escapeHTML(formatPetDate(record.completed_on)) : 'Not recorded'}</td><td>${validHealthDate(record.next_due_on) ? escapeHTML(formatPetDate(record.next_due_on)) : 'Not set'}</td><td>${record.attachments?.length ? `<a href="#pet-vaccination?id=${encodeURIComponent(pet.id)}">${record.attachments.length} attachment(s) in Health Records</a>` : 'No attachment'}</td></tr>`).join('');
  const serviceBookings = [
    ...loadGroomingBookings().filter((booking) => petBookingMatches(booking, pet.id)).map((booking) => ({ ...booking, _service: 'Grooming', _date: booking.date })),
    ...loadHotelBookings().filter((booking) => petBookingMatches(booking, pet.id)).map((booking) => ({ ...booking, _service: 'Pet Hotel', _date: booking.checkIn || booking.startDate || booking.date, _dateEnd: booking.checkOut || booking.endDate })),
    ...loadDaycareBookings().filter((booking) => petBookingMatches(booking, pet.id) && booking.type !== 'pass-purchase').map((booking) => ({ ...booking, _service: 'Pet Daycare', _date: booking.date })),
  ].sort((a, b) => String(b._date || b.createdAt || '').localeCompare(String(a._date || a.createdAt || '')));
  const intakeHistoryChart = petIntakeHistoryChart(records, reminders);
  const exerciseRows = records.slice().reverse().filter((record) => Number(record.exerciseKm || 0) || (record.exerciseSessions || []).length).map((record) => `<tr><td>${escapeHTML(formatPetDate(record.date) || '—')}</td><td>${Number(record.exerciseKm || 0).toFixed(2)} km</td><td>${(record.exerciseSessions || []).length} session${(record.exerciseSessions || []).length === 1 ? '' : 's'}</td></tr>`).join('');
  const petIdQuery = encodeURIComponent(pet.id);
  return `<main class="pet-profile-page pet-care-page">
    ${pageHeader(petSettingTitle(pet, 'Data'), pet)}
    <div class="pet-data-dashboard">
      <section class="pet-data-section" id="pet-data-service"><header><h2>Service History</h2><a class="pet-intake-history-toggle" href="#services">Book Services</a></header><div class="pet-data-table-wrap"><table><thead><tr><th>Service</th><th>Date</th><th>Outlet</th><th>Status</th></tr></thead><tbody>${serviceBookings.map((booking) => `<tr><td>${escapeHTML(booking._service)}</td><td>${escapeHTML(formatPetDate(booking._date) || '—')}${booking._dateEnd ? ` – ${escapeHTML(formatPetDate(booking._dateEnd))}` : ''}</td><td>${escapeHTML(booking.outlet || '—')}</td><td>${escapeHTML(booking.status || 'Booked')}</td></tr>`).join('')}</tbody></table>${serviceBookings.length ? '' : '<p class="pet-data-empty">No grooming, Pet Hotel, or Pet Daycare bookings found.</p>'}</div></section>
      <section class="pet-data-section pet-data-weight" id="pet-data-weight"><header><h2>Weight Changes</h2><a class="pet-intake-history-toggle" href="#pet-profile-edit?id=${petIdQuery}&amp;from=pet-profile&amp;section=weight">Edit Profile</a></header><span class="pet-data-current-weight">${pet.weight ? `${escapeHTML(pet.weight)} kg current` : 'No current weight'}</span>${petWeightGraph(weightPoints)}</section>
      <section class="pet-data-section" id="pet-data-vaccination"><header><h2>Vaccination History</h2><a class="pet-intake-history-toggle" href="#pet-vaccination?id=${petIdQuery}">‹ Back to Health Records</a></header><div class="pet-data-table-wrap"><table><thead><tr><th>Record</th><th>Date</th><th>Next vaccination</th><th>Document</th></tr></thead><tbody>${vaccineRows}</tbody></table>${vaccineRows ? '' : '<p class="pet-data-empty">No vaccination records uploaded.</p>'}</div></section>
      <section class="pet-data-section" id="pet-data-medicine"><header><h2>Medicine &amp; Supplement History</h2><a class="pet-intake-history-toggle" href="#pet-record?id=${petIdQuery}&amp;section=medicine">‹ Back to Daily Care</a></header><div class="pet-data-table-wrap"><table><thead><tr><th>Medicine / Supplement</th><th>Date range</th></tr></thead><tbody>${medicineHistoryRows}</tbody></table>${medicineHistoryRows ? '' : '<p class="pet-data-empty">No medicine or supplement history recorded.</p>'}</div></section>
      <section class="pet-data-section" id="pet-data-intake"><header><h2>Food, Water &amp; Medicine / Supplement Intake History</h2><a class="pet-intake-history-toggle" href="#pet-record?id=${petIdQuery}&amp;section=intake">‹ Back to Daily Care</a></header>${intakeHistoryChart}</section>
      <section class="pet-data-section" id="pet-data-exercise"><header><h2>${escapeHTML(pet.name)}’s Exercise History</h2><a class="pet-intake-history-toggle" href="#pet-exercise?id=${petIdQuery}">‹ Back to Pet Exercise</a></header><div class="pet-data-table-wrap"><table><thead><tr><th>Date</th><th>Distance</th><th>Sessions</th></tr></thead><tbody>${exerciseRows}</tbody></table>${exerciseRows ? '' : '<p class="pet-data-empty">No exercise history recorded.</p>'}</div></section>
    </div>
    ${bottomNavigation('home', icon)}
  </main>`;
}

function petBookingMatches(booking, petId) {
  return [booking.petId, ...(Array.isArray(booking.petIds) ? booking.petIds : []), ...(Array.isArray(booking.pets) ? booking.pets.map((item) => item.id) : [])].some((id) => String(id) === String(petId));
}

function petWeightGraph(points) {
  if (!points.length) return '<p class="pet-data-empty">No weight measurements recorded yet.</p>';
  const visible = points.slice().reverse();
  const svgWidth = Math.max(700, 72 + Math.max(0, visible.length - 1) * 105);
  const values = visible.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = Math.max(max - min, 1);
  const coords = visible.map((point, index) => ({ ...point, index, x: visible.length === 1 ? svgWidth / 2 : 36 + index * 105, y: 164 - ((point.value - min) / spread) * 78 }));
  const path = coords.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  const labelSize = coords.length > 20 ? 6 : coords.length > 10 ? 8 : coords.length > 6 ? 9 : 11;
  return `<div class="pet-data-weight-chart"><svg style="width:${svgWidth}px;min-width:${svgWidth}px" viewBox="0 0 ${svgWidth} 222" role="img" aria-label="Weight history timeline with latest measurement first, followed by older records"><line x1="24" y1="168" x2="${svgWidth - 24}" y2="168" class="pet-data-chart-axis"/><path d="${path}" class="pet-data-chart-line"/>${coords.map((point) => {
    const dateLabel = point.current ? 'Current' : point.date ? new Date(`${String(point.date).slice(0, 10)}T00:00:00`).toLocaleDateString('en-MY', { day: 'numeric', month: 'short' }) : 'Current';
    const titleDate = point.date ? new Date(`${String(point.date).slice(0, 10)}T00:00:00`).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' }) : 'current profile weight';
    const dateY = 180 + (point.index % 3) * 12;
    return `<circle cx="${point.x}" cy="${point.y}" r="${point.current ? 7 : 5}" class="pet-data-chart-point${point.current ? ' is-current' : ''}"><title>${point.current ? 'Current weight: ' : ''}${point.value} kg · ${escapeHTML(titleDate)}</title></circle><text x="${point.x}" y="${dateY}" text-anchor="middle" font-size="${labelSize}">${escapeHTML(dateLabel)}</text><text x="${point.x}" y="${point.y - 10}" text-anchor="middle" class="pet-data-chart-value${point.current ? ' is-current' : ''}" font-size="${labelSize}">${escapeHTML(point.value)} kg</text>`;
  }).join('')}</svg></div>`;
}

function petIntakeHistoryChart(records = [], reminders = {}) {
  const dailyRecords = records.filter((record) => record.date && (Number(record.foodCount) > 0 || Number(record.waterCount) > 0 || Number(record.medicineCount) > 0 || (Array.isArray(record.medicineIntakes) && record.medicineIntakes.length) || (Array.isArray(record.foodIntakes) && record.foodIntakes.length) || (Array.isArray(record.waterIntakes) && record.waterIntakes.length)));
  if (!dailyRecords.length) return '<p class="pet-data-empty">No food, water, medicine, or supplement intakes recorded yet.</p>';

  const savedMedicines = medicineDetailsList(reminders);
  const medicineRows = new Map();
  dailyRecords.forEach((record) => {
    (Array.isArray(record.medicineIntakes) ? record.medicineIntakes : []).forEach((rawEntry) => {
      const entry = medicineIntakeEntry(rawEntry, reminders);
      const medicine = savedMedicines.find((item) => String(item.id) === String(entry.medicineId));
      const name = entry.name || medicine?.name || 'Medicine / Supplement';
      const key = entry.medicineId ? `medicine:${entry.medicineId}` : `medicine-name:${name.toLocaleLowerCase()}`;
      if (!medicineRows.has(key)) medicineRows.set(key, { key, name });
    });
    if (Number(record.medicineCount) > (record.medicineIntakes || []).length && !medicineRows.has('medicine:legacy')) {
      medicineRows.set('medicine:legacy', { key: 'medicine:legacy', name: reminders.medicine?.name || 'Medicine / Supplement' });
    }
  });
  const series = [
    { key: 'food', name: 'Food', kind: 'food', color: '#fe7801' },
    { key: 'water', name: 'Water', kind: 'water', color: '#5599c4' },
    ...Array.from(medicineRows.values()).map((medicine) => ({ ...medicine, kind: 'medicine', color: '#79a77e' })),
  ];
  const dates = [...new Set(dailyRecords.map((record) => record.date))].sort((a, b) => String(b).localeCompare(String(a)));
  const recordByDate = new Map(dailyRecords.map((record) => [record.date, record]));
  const countFor = (record, item) => {
    if (item.kind !== 'medicine') return Math.max(0, Number(record?.[`${item.kind}Count`]) || (Array.isArray(record?.[`${item.kind}Intakes`]) ? record[`${item.kind}Intakes`].length : 0));
    const entries = (Array.isArray(record?.medicineIntakes) ? record.medicineIntakes : []).map((rawEntry) => medicineIntakeEntry(rawEntry, reminders));
    if (item.key === 'medicine:legacy') return Math.max(0, (Number(record?.medicineCount) || 0) - entries.length);
    return entries.filter((entry) => (entry.medicineId ? `medicine:${entry.medicineId}` : `medicine-name:${(entry.name || 'Medicine / Supplement').toLocaleLowerCase()}`) === item.key).length;
  };
  const maxCount = Math.max(1, ...dates.flatMap((date) => series.map((item) => countFor(recordByDate.get(date), item))));
  const chartMax = Math.max(4, Math.ceil(maxCount / 4) * 4);
  const chartHeight = 230;
  const axisLeft = 38;
  const plotTop = 16;
  const plotHeight = 155;
  const axisY = plotTop + plotHeight;
  const groupWidth = Math.max(82, series.length * 15 + 20);
  const chartWidth = axisLeft + dates.length * groupWidth + 12;
  const ticks = [...new Set([0, Math.round(chartMax / 4), Math.round(chartMax / 2), Math.round(chartMax * 3 / 4), chartMax])].sort((a, b) => a - b);
  const grid = ticks.map((tick) => {
    const y = axisY - (tick / chartMax) * plotHeight;
    return `<line x1="${axisLeft}" y1="${y}" x2="${chartWidth - 8}" y2="${y}" class="pet-intake-chart-gridline"/><text x="${axisLeft - 8}" y="${y + 4}" text-anchor="end" class="pet-intake-chart-axis-label">${tick}</text>`;
  }).join('');
  const bars = dates.map((date, dateIndex) => {
    const record = recordByDate.get(date);
    const xStart = axisLeft + dateIndex * groupWidth;
    const visibleSeries = series.filter((item) => countFor(record, item) > 0);
    const barWidth = Math.min(13, (groupWidth - 18) / Math.max(1, visibleSeries.length));
    const barGap = 3;
    const barsWidth = visibleSeries.length * barWidth + Math.max(0, visibleSeries.length - 1) * barGap;
    const xOffset = (groupWidth - barsWidth) / 2;
    const rects = visibleSeries.map((item, seriesIndex) => {
      const count = countFor(record, item);
      const barHeight = count ? Math.max(2, (count / chartMax) * plotHeight) : 0;
      const x = xStart + xOffset + seriesIndex * (barWidth + barGap);
      const y = axisY - barHeight;
      return `<rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="3" fill="${item.color}" role="button" tabindex="0" data-intake-bar data-intake-date="${escapeHTML(date)}" data-intake-name="${escapeHTML(item.name)}" data-intake-count="${count}" aria-label="${escapeHTML(item.name)}: ${count} intake${count === 1 ? '' : 's'} on ${escapeHTML(formatPetDate(date))}"><title>${escapeHTML(item.name)}: ${count} intake${count === 1 ? '' : 's'} · ${escapeHTML(formatPetDate(date))}</title></rect>`;
    }).join('');
    const label = new Date(`${date}T00:00:00`).toLocaleDateString('en-MY', { day: 'numeric', month: 'short' });
    return `${rects}<text x="${xStart + groupWidth / 2}" y="${axisY + 22}" text-anchor="middle" class="pet-intake-chart-date">${escapeHTML(label)}</text>`;
  }).join('');
  const legend = [
    '<span><i style="--intake-series-color:#fe7801"></i>Food</span>',
    '<span><i style="--intake-series-color:#5599c4"></i>Water</span>',
    '<span><i style="--intake-series-color:#79a77e"></i>Medicine / Supplement</span>',
  ].join('');
  return `<div class="pet-intake-chart-legend" aria-label="Intake chart legend">${legend}</div><div class="pet-intake-chart-scroll" tabindex="0" role="region" aria-label="Daily intake bar chart. Latest date first; scroll horizontally for older records."><svg style="width:${chartWidth}px;min-width:${chartWidth}px" viewBox="0 0 ${chartWidth} ${chartHeight}" role="img" aria-label="Daily food, water, medicine, and supplement intake counts by date, latest date first"><text x="10" y="${(plotTop + axisY) / 2}" text-anchor="middle" transform="rotate(-90 10 ${(plotTop + axisY) / 2})" class="pet-intake-chart-axis-label">Intakes / day</text>${grid}<line x1="${axisLeft}" y1="${axisY}" x2="${chartWidth - 8}" y2="${axisY}" class="pet-intake-chart-axis"/>${bars}</svg></div><p class="pet-intake-chart-detail" data-intake-chart-detail aria-live="polite">Click a bar to view the intake details.</p><p class="pet-data-caption">Dates run left to right. The latest date is on the left; scroll right for older records.</p>`;
}

export function petReminderPage(petId = '', from = '') {
  const pet = getPet(petId);
  if (!pet) return `<main class="pet-profile-page pet-care-page">${pageHeader('This Pet Reminder', null, '#home')}${missingPet()}${bottomNavigation('home', icon)}</main>`;
  const reminders = loadPetReminders(pet.id);
  const services = petServiceReminders(pet);
  const serviceRows = services.map((booking) => `<li><span>${escapeHTML(booking.service)}</span><strong>${escapeHTML(formatPetDate(booking.date))}</strong></li>`).join('');
  const healthRows = healthRecordsForPet(pet.id).filter(outstandingDue)
    .sort((a, b) => a.next_due_on.localeCompare(b.next_due_on))
    .map((record) => `<li><span>${escapeHTML(record.care_type === 'other' ? record.care_name : record.care_type.replaceAll('_', ' '))}</span><strong>${escapeHTML(formatPetDate(record.next_due_on))}</strong></li>`).join('');
  const bubbleSettings = { service: true, health: true, foodWater: true, exercise: true, medicine: true, foodWeight: true, milestone: true, ...(reminders.showInAssistant || {}) };
  const customReminders = Array.isArray(reminders.customReminders) ? reminders.customReminders : [];
  const bubbleOptions = [
    ['service', 'Grooming / Pet Hotel / Pet Daycare reminders'],
    ['health', 'Health Records reminders'],
    ['foodWater', 'Food and water intake'],
    ['medicine', 'Medicine & Supplement reminders'],
    ['exercise', 'Exercise updates'],
    ['foodWeight', 'Weight check-ins (from pet profile)'],
    ['milestone', 'Birthday or adoption day'],
    ['custom', 'Custom reminders'],
  ];
  return `<main class="pet-profile-page pet-care-page">
    ${pageHeader(petSettingTitle(pet, 'Reminder'), pet, from === 'home' ? '#home' : `#pet-profile?id=${encodeURIComponent(pet.id)}`)}
    <section class="pet-care-panel pet-reminder-panel"><div class="profile-menu-group"><h2>${escapeHTML(pet.name)}’s Reminders</h2></div>
      <form class="pet-care-form" data-pet-reminder-form data-pet-id="${escapeHTML(pet.id)}">
        <fieldset class="pet-reminder-visibility"><legend>Show in the home speech bubble</legend>${bubbleOptions.map(([key, label]) => `<label><input type="checkbox" name="show-${key}" ${bubbleSettings[key] !== false ? 'checked' : ''} /><span>${label}</span></label>`).join('')}</fieldset>
        <a class="button button-outline" href="#pet-weight?id=${encodeURIComponent(pet.id)}">Weight Check-in Settings</a>
        <section class="pet-custom-reminder-editor" aria-labelledby="custom-reminder-title"><div class="pet-custom-reminder-heading"><div><h3 id="custom-reminder-title">Custom Reminders</h3><p>Add one or more reminders for ${escapeHTML(pet.name)}.</p></div><button class="button button-outline" type="button" data-add-custom-reminder>Add Reminder</button></div><div class="pet-custom-reminder-list" data-custom-reminder-list>${customReminders.length ? customReminders.map((reminder) => customReminderEditorRow(reminder)).join('') : '<p class="pet-custom-reminder-empty" data-custom-reminder-empty>No custom reminders yet.</p>'}</div></section>
        <p class="pet-care-note">Grooming, Pet Hotel, and Pet Daycare reminders appear here automatically from your bookings.</p>
        <div class="form-feedback" role="status" aria-live="polite"></div><button class="button button-primary" type="submit">Save Reminders</button>
      </form>
      <ul class="pet-care-list">${serviceRows || '<li><span>Service reminder</span><strong>No upcoming bookings</strong></li>'}${healthRows || '<li><span>Health Records</span><strong>No outstanding due dates</strong></li>'}</ul>
    </section>
    ${bottomNavigation('home', icon)}
  </main>`;
}

export function petWeightPage(petId = '') {
  const pet = getPet(petId);
  if (!pet) return `<main class="pet-profile-page pet-care-page">${pageHeader('Weight', null, '#home')}${missingPet()}${bottomNavigation('home', icon)}</main>`;
  const lastRecorded = petWeightHistory(loadPetRecords(pet.id), malaysiaPetDate).at(-1)?.date;
  return `<main class="pet-profile-page pet-care-page">
    ${pageHeader(petSettingTitle(pet, 'Weight'), pet)}
    <section class="pet-care-panel"><form class="pet-care-form pet-weight-form" data-pet-weight-form data-pet-id="${escapeHTML(pet.id)}" data-pet-version="${escapeHTML(pet.petDataVersion || '')}">
      <div class="pet-current-weight"><h2>Current Weight</h2><label><span class="sr-only">Current weight in kilograms</span><input type="number" name="weight" min="0.01" max="9999.99" step="0.01" inputmode="decimal" value="${escapeHTML(pet.weight || '')}" placeholder="—" /> <span>kg</span></label><p data-weight-last-date>${lastRecorded ? `Last check-in: ${escapeHTML(formatPetDate(lastRecorded))}` : 'Last check-in date not available'}</p></div>
      <section class="pet-weight-settings"><h2>Weight Check-in Reminder</h2><label><input type="checkbox" name="enabled" /> Enable weight check-ins</label><label>Check-in interval<select name="interval"><option value="7">7 days</option><option value="14">14 days</option><option value="30" selected>30 days</option><option value="60">60 days</option><option value="90">90 days</option></select></label><p data-weight-next-date>Next check-in: Not scheduled</p></section>
      <p class="form-feedback" data-weight-feedback role="status" aria-live="polite"></p><button class="button button-primary" type="submit" disabled>Save Changes</button>
    </form></section>${bottomNavigation('home', icon)}
  </main>`;
}

let weightPopupActive = false;
export async function setupWeightCheckinPopup() {
  if (weightPopupActive || window.location.hash.split('?')[0] !== '#home' || document.querySelector('dialog[open]')) return;
  weightPopupActive = true;
  try {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const owner = auth.user.id;
    const { data: due, error } = await supabase.from('pet_weight_checkin_settings')
      .select('pet_id,enabled,interval_days,next_due_on,version')
      .eq('user_id', owner).eq('enabled', true).lte('next_due_on', malaysiaPetDate())
      .order('next_due_on', { ascending: true }).limit(20);
    if (error) { console.warn('Weight check-ins could not load:', error); return; }
    for (const setting of due || []) {
      if (window.location.hash.split('?')[0] !== '#home') break;
      const pet = getPet(setting.pet_id);
      if (!pet || pet.ownerId && pet.ownerId !== owner) continue;
      const done = await new Promise((resolve) => {
        const dialog = document.createElement('dialog');
        dialog.className = 'pet-weight-popup';
        dialog.innerHTML = `<form method="dialog"><button type="button" class="pet-weight-popup-close" aria-label="Close weight check-in">×</button><img src="Image/Other%20Image/pet%20profile-05.webp" alt="" /><h2>Time for a Weight Check!</h2><p>Let's keep track of ${escapeHTML(pet.name)}'s health and growth.</p><div class="pet-current-weight"><h3>Current Weight</h3><label><span class="sr-only">${escapeHTML(pet.name)}'s weight in kilograms</span><input type="number" min="0.01" max="9999.99" step="0.01" inputmode="decimal" value="${escapeHTML(pet.weight || '')}" placeholder="—" /> <span>kg</span></label></div><p class="form-feedback" role="status" aria-live="polite"></p><div class="pet-weight-popup-actions"><button class="button button-primary" type="button" data-weight-update>Update Weight</button><button class="button button-outline" type="button" data-weight-keep>Keep Current Weight</button></div></form>`;
        document.body.append(dialog);
        dialog.showModal();
        const close = (force = false) => { if (saving && !force) return; window.removeEventListener('hashchange', onHash); dialog.close(); dialog.remove(); resolve(false); };
        dialog.querySelector('.pet-weight-popup-close').addEventListener('click', close);
        dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
        const onHash = () => { if (window.location.hash.split('?')[0] !== '#home') close(true); };
        window.addEventListener('hashchange', onHash, { once: true });
        let saving = false;
        dialog.querySelectorAll('[data-weight-update],[data-weight-keep]').forEach((button) => button.addEventListener('click', async () => {
          if (saving) return;
          const weight = dialog.querySelector('input').value.trim();
          const update = button.hasAttribute('data-weight-update');
          if (update && (!Number.isFinite(Number(weight)) || Number(weight) <= 0 || Number(weight) > 9999.99)) {
            dialog.querySelector('.form-feedback').textContent = 'Enter a valid weight in kilograms.';
            dialog.querySelector('.form-feedback').classList.add('visible'); return;
          }
          if (!update && (!pet.weight || Number(pet.weight) <= 0)) {
            dialog.querySelector('.form-feedback').textContent = 'Enter a weight before completing this check-in.';
            dialog.querySelector('.form-feedback').classList.add('visible'); return;
          }
          saving = true; button.disabled = true;
          const { data, error: saveError } = await supabase.rpc('wp05_save_weight_checkin', {
            p_pet_id: pet.id, p_expected_pet_version: pet.petDataVersion,
            p_expected_settings_version: setting.version, p_enabled: true,
            p_interval_days: setting.interval_days,
            p_weight_kg: update && Number(weight) !== Number(pet.weight) ? Number(weight) : null,
            p_confirm: true,
          });
          saving = false; button.disabled = false;
          if (!dialog.isConnected) return;
          if (saveError) { console.warn('Weight check-in could not save:', saveError);
            dialog.querySelector('.form-feedback').textContent = saveError.code === 'PT409' ? 'This check-in changed on another device. Reload to continue.' : 'Could not save the check-in. Please try again.';
            dialog.querySelector('.form-feedback').classList.add('visible'); return; }
          localStorage.setItem(petProfilesStorageKeyForCurrentUser(), JSON.stringify(loadPetProfiles().map((item) =>
            item.id === pet.id ? { ...item, weight: String(data.weight_kg || ''), petDataVersion: data.pet_data_version } : item)));
          if (update && Number(weight) !== Number(pet.weight)) {
            try { await savePetRecord(pet.id, { date: localPetDate(), weightKg: String(data.weight_kg) }); }
            catch (recordError) { console.warn('Weight record could not sync:', recordError); reportSyncIssue('Weight saved, but the daily record could not sync.'); }
          }
          window.removeEventListener('hashchange', onHash);
          dialog.close(); dialog.remove(); resolve(true);
        }));
      });
      if (!done) break;
    }
  } finally { weightPopupActive = false; }
}

export function petVaccinationPage(petId = '') {
  const pet = getPet(petId);
  if (!pet) return `<main class="pet-profile-page pet-care-page">${pageHeader('This Pet Health Records', null, '#home')}${missingPet()}${bottomNavigation('home', icon)}</main>`;
  return `<main class="pet-profile-page pet-care-page">
    ${pageHeader(petSettingTitle(pet, 'Health Records'), pet)}
    <section class="pet-care-panel pet-vaccination-page-panel">${healthRecordsMarkup(pet.id)}</section>
    ${bottomNavigation('home', icon)}
  </main>`;
}

function customReminderEditorRow(reminder = {}) {
  const reminderId = reminder.id || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `<div class="pet-custom-reminder-row" data-custom-reminder-row data-reminder-id="${escapeHTML(reminderId)}"><label>Reminder<input type="text" data-custom-reminder-title value="${escapeHTML(reminder.title || '')}" placeholder="e.g. Give flea treatment" maxlength="100" required /></label><div class="pet-custom-reminder-fields"><label>Date<input type="date" data-custom-reminder-date value="${escapeHTML(reminder.date || '')}" required /></label><label>Time (optional)<input type="time" data-custom-reminder-time value="${escapeHTML(reminder.time || '')}" /></label></div><button class="pet-custom-reminder-remove" type="button" data-remove-custom-reminder aria-label="Remove reminder">Remove</button></div>`;
}

export function petExercisePage(petId = '') {
  const pet = getPet(petId);
  if (!pet) return `<main class="pet-profile-page pet-care-page">${pageHeader('Pet Exercise', null, '#home')}${missingPet()}${bottomNavigation('home', icon)}</main>`;
  const today = malaysiaPetDate();
  const records = loadPetRecords(pet.id);
  const todayRecord = records.find((item) => item.date === today) || {};
  return `<main class="pet-profile-page pet-care-page">
    ${pageHeader(petSettingTitle(pet, 'Exercise'), pet)}
    <section class="pet-care-panel pet-exercise-panel" id="pet-record-exercise" aria-labelledby="pet-exercise-heading">
      <div class="pet-intake-heading-row"><div class="profile-menu-group"><h2 id="pet-exercise-heading">Today’s Exercise</h2><p>Recorded today: <strong data-pet-exercise-minutes>${petExerciseMinutes(records, today)}</strong> min</p></div><a class="pet-intake-history-toggle" href="#pet-data?id=${encodeURIComponent(pet.id)}&amp;section=exercise">View History</a></div>
      <section class="pet-exercise-tracker" data-exercise-tracker data-pet-id="${escapeHTML(pet.id)}" aria-label="Exercise route tracker">
        <div class="pet-exercise-summary">
          <strong data-exercise-distance>0.00 km</strong>
          <span>Time: <b data-exercise-duration>--:--</b></span>
        </div>
        <div class="pet-exercise-map" data-exercise-map aria-label="Map showing your exercise route">
          <div class="pet-exercise-map-placeholder" data-exercise-map-placeholder>Allow location access and start an exercise to see your route.</div>
          <button class="button button-primary pet-exercise-start" type="button" data-exercise-start>Start Exercise</button>
        </div>
        <p class="pet-exercise-status" data-exercise-status role="status" aria-live="polite">Your route is only recorded while this page is open.</p>
      </section>
      <form class="pet-care-form" data-pet-record-form data-pet-id="${escapeHTML(pet.id)}">
        <label>Exercise today (km)<input type="number" name="exerciseKm" min="0" max="100" step="0.01" value="${escapeHTML(todayRecord.exerciseKm ?? '')}" /></label>
        <label>Notes<input name="notes" maxlength="240" value="${escapeHTML(todayRecord.notes || '')}" placeholder="Add a note about today" /></label>
        <div class="form-feedback" role="status" aria-live="polite"></div><button class="button button-primary" type="submit">Save Exercise Record</button>
      </form>
    </section>
    ${bottomNavigation('home', icon)}
  </main>`;
}

export function petRecordPage(petId = '') {
  const pet = getPet(petId);
  if (!pet) return `<main class="pet-profile-page pet-care-page">${pageHeader('This Pet Daily Care', null, '#home')}${missingPet()}${bottomNavigation('home', icon)}</main>`;
  const today = localPetDate();
  const records = loadPetRecords(pet.id);
  const todayRecord = records.find((item) => item.date === today) || {};
  const medicineReminders = loadPetReminders(pet.id);
  const medicines = medicineDetailsList(medicineReminders);
  const activeMedicines = activeMedicineDetails(medicineReminders, today);
  const intakeKinds = ['food', 'water', ...(activeMedicines.length ? ['medicine'] : [])];
  return `<main class="pet-profile-page pet-care-page">
    ${pageHeader(petSettingTitle(pet, 'Daily Care'), pet)}
    <section class="pet-care-panel pet-intake-panel" id="pet-record-intake" aria-labelledby="pet-intake-heading">
      <div class="pet-intake-heading-row"><div class="profile-menu-group"><h2 id="pet-intake-heading">Today with ${escapeHTML(pet.name)}</h2><p>Tap a card to log an intake.</p></div><a class="pet-intake-history-toggle" href="#pet-data?id=${encodeURIComponent(pet.id)}&amp;section=intake">View History</a></div>
      <div class="pet-intake-cards" data-pet-intake-cards data-intake-kinds="${intakeKinds.join(',')}" data-pet-id="${escapeHTML(pet.id)}" data-pet-name="${escapeHTML(pet.name)}">${petIntakeCards(todayRecord, pet.name, intakeKinds, activeMedicines)}</div>
      <p class="pet-intake-feedback" data-intake-feedback role="status" aria-live="polite"></p>
    </section>
    <section class="pet-care-panel pet-medicine-panel" id="pet-record-medicine" aria-labelledby="pet-medicine-heading">
      <div class="pet-intake-heading-row"><div class="profile-menu-group"><h2 id="pet-medicine-heading">${escapeHTML(pet.name)}’s Medicine &amp; Supplement</h2><p>Set the active period and frequency. Reminders and intake cards appear only during each item’s active period.</p></div><a class="pet-intake-history-toggle" href="#pet-data?id=${encodeURIComponent(pet.id)}&amp;section=medicine">View History</a></div>
      <button class="button button-primary pet-medicine-add" type="button" data-add-medicine ${medicines.length ? '' : 'hidden'}>Add Medicine/Supplement</button>
      <div class="pet-medicine-saved-details" data-medicine-saved-details>${petMedicineDetailsListMarkup(medicines)}</div>
      <form class="pet-care-form pet-medicine-editor" data-pet-medicine-form data-pet-id="${escapeHTML(pet.id)}" ${medicines.length ? 'hidden' : ''}>
        <input type="hidden" name="medicineId" value="" />
        <label>Medicine or supplement name<input name="medicineName" value="" maxlength="80" placeholder="e.g. Joint supplement" required /></label>
        <div class="pet-medicine-period"><strong>Medicine or Supplement Period</strong><p>Select the first and last active dates. Reminders and the intake card are active only within this period. Reminders appear in Furgo and can alert you on your browser or phone when enabled.</p><div class="hotel-range-display pet-medicine-range-display"><div><small>Start date</small><strong data-medicine-start-display>Choose date</strong></div><span aria-hidden="true">→</span><div><small>End date</small><strong data-medicine-end-display>Choose date</strong></div></div><input type="hidden" name="medicineStartDate" data-medicine-start value="" required /><input type="hidden" name="medicineEndDate" data-medicine-end value="" required /><div class="hotel-calendar pet-medicine-calendar" data-medicine-calendar aria-label="Select medicine or supplement active dates"><div class="hotel-calendar-heading"><button type="button" data-medicine-calendar-nav="previous" aria-label="Previous month">‹</button><strong data-medicine-calendar-month></strong><button type="button" data-medicine-calendar-nav="next" aria-label="Next month">›</button></div><div class="hotel-calendar-grid" data-medicine-calendar-grid role="grid"></div></div></div>
        <div class="pet-care-inline-fields"><label>Frequency<div class="pet-medicine-frequency"><span>Every</span><input name="medicineFrequencyInterval" type="number" min="1" max="24" value="1" required /><select name="medicineFrequencyUnit" aria-label="Medicine frequency unit"><option value="hours">hours</option><option value="days" selected>days</option></select></div></label><label>Dosage<input name="medicineDosage" value="" maxlength="80" placeholder="e.g. 1 tablet" required /></label></div>
        <div class="pet-medicine-notification-setting"><button class="button button-light" type="button" data-enable-medicine-notifications>Enable Browser Reminders</button><span data-medicine-notification-status role="status" aria-live="polite"></span></div>
        <div class="form-feedback" role="status" aria-live="polite"></div><div class="pet-medicine-editor-actions"><button class="button button-primary" type="submit">Save Details</button><button class="button button-light" type="button" data-cancel-medicine-edit>Cancel</button></div>
      </form>
    </section>
    ${bottomNavigation('home', icon)}
  </main>`;
}

function petIntakeCards(record = {}, petName = '', kinds = ['food', 'water'], medicines = []) {
  const intakeItems = [
    { key: 'food', label: `${petName}’s Food Intake`, asset: 'Food and Water Intake-01.png', count: Number(record.foodCount) || 0, last: record.foodLastAt || '' },
    { key: 'water', label: `${petName}’s Water Intake`, asset: 'Food and Water Intake-02.png', count: Number(record.waterCount) || 0, last: record.waterLastAt || '' },
    ...medicines.map((medicine, index) => {
      const key = medicineIntakeFieldKey(medicine.id);
      const events = Array.isArray(record.medicineIntakes) ? record.medicineIntakes.map((entry) => medicineIntakeEntry(entry)).filter((entry) => entry.medicineId === medicine.id) : [];
      const legacyEvents = medicine.id === 'legacy-medicine' && index === 0 && Array.isArray(record.medicineIntakes) ? record.medicineIntakes.filter((entry) => typeof entry === 'string') : [];
      const allMedicineEvents = [...events, ...legacyEvents.map((time) => ({ time }))];
      return { key, type: 'medicine', label: `${medicine.name} Intake`, count: allMedicineEvents.length, last: allMedicineEvents.map((entry) => entry.time).filter(Boolean).at(-1) || '' };
    }),
  ];
  return intakeItems.filter((item) => item.key === 'food' || item.key === 'water' ? kinds.includes(item.key) : kinds.includes('medicine')).map((item) => `<article class="pet-intake-card is-${item.type || item.key}">
    <button class="pet-intake-add" type="button" data-add-pet-intake="${item.key}" aria-label="Add ${item.key} intake for today">
      <span class="pet-intake-title">${escapeHTML(item.label)} Today</span>${item.asset ? `<img src="Image/Other%20Image/${encodeURIComponent(item.asset)}" alt="" />` : ''}
      <span class="pet-intake-count" data-intake-count="${item.key}">${item.count}</span><span class="pet-intake-times">${item.count === 1 ? 'Time' : 'Times'}</span>
      <span class="pet-intake-last" data-intake-last="${item.key}">Last Intake: ${item.last ? escapeHTML(item.last) : '—'}</span>
      <span class="pet-intake-prompt">Tap to add an intake</span>
    </button>
    <button class="pet-intake-undo" type="button" data-undo-pet-intake="${item.key}" aria-label="Undo last ${item.key} intake" ${item.count ? '' : 'disabled'}>Undo ↶</button>
  </article>`).join('');
}

function petMedicineDetailsMarkup(details) {
  if (!details?.name) return '';
  return `<dl><div><dt>Medicine / Supplement</dt><dd>${escapeHTML(details.name)}</dd></div><div><dt>Medicine or Supplement Period</dt><dd>${escapeHTML(details.startDate ? formatPetDate(details.startDate) : 'Not set')} – ${escapeHTML(details.endDate ? formatPetDate(details.endDate) : 'Not set')}</dd></div><div><dt>Frequency</dt><dd>${escapeHTML(details.frequency || 'Not set')}</dd></div><div><dt>Dosage</dt><dd>${escapeHTML(details.dosage || 'Not set')}</dd></div></dl>`;
}

function petMedicineDetailsListMarkup(medicines = []) {
  return medicines.map((details) => `<article class="pet-medicine-saved-item" data-medicine-item="${escapeHTML(details.id)}"><dl><div><dt>Medicine / Supplement</dt><dd>${escapeHTML(details.name)}</dd></div><div><dt>Medicine or Supplement Period</dt><dd>${escapeHTML(details.startDate ? formatPetDate(details.startDate) : 'Not set')} – ${escapeHTML(details.endDate ? formatPetDate(details.endDate) : 'Not set')}</dd></div><div><dt>Frequency</dt><dd>${escapeHTML(details.frequency || 'Not set')}</dd></div><div><dt>Dosage</dt><dd>${escapeHTML(details.dosage || 'Not set')}</dd></div></dl><div class="pet-medicine-item-actions"><button class="button button-light" type="button" data-edit-medicine="${escapeHTML(details.id)}">Edit</button><button class="button button-light" type="button" data-delete-medicine="${escapeHTML(details.id)}">Remove</button></div></article>`).join('');
}

function resetMedicineForm(form, details = null) {
  form.reset();
  form.elements.medicineId.value = details?.id || '';
  form.elements.medicineName.value = details?.name || '';
  form.elements.medicineStartDate.value = details?.startDate || '';
  form.elements.medicineEndDate.value = details?.endDate || '';
  const parsed = parseMedicineFrequency(details?.frequency || '');
  form.elements.medicineFrequencyInterval.value = details?.frequencyInterval || parsed.interval || 1;
  form.elements.medicineFrequencyUnit.value = details?.frequencyUnit || parsed.unit || 'days';
  form.elements.medicineDosage.value = details?.dosage || '';
  const start = details?.startDate || localPetDate();
  const [year, month] = start.split('-').map(Number);
  renderMedicineCalendar(form, new Date(year, month - 1, 1));
  const feedback = form.querySelector('.form-feedback');
  if (feedback) { feedback.textContent = ''; feedback.classList.remove('visible'); }
}

function formatMedicineDate(value) {
  return value ? new Date(`${value}T12:00:00`).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

function parseMedicineFrequency(value = '') {
  const match = String(value).match(/every\s+(?:(\d+)\s*)?(hour|day)/i);
  if (!match) return { interval: 1, unit: 'days' };
  return { interval: Math.max(1, Number(match[1]) || 1), unit: match[2].toLowerCase().startsWith('hour') ? 'hours' : 'days' };
}

function renderMedicineCalendar(form, month) {
  const calendar = form.querySelector('[data-medicine-calendar]');
  if (!calendar) return;
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const start = form.elements.medicineStartDate.value;
  const end = form.elements.medicineEndDate.value;
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => `<span class="hotel-calendar-weekday" role="columnheader">${day}</span>`).join('');
  const blanks = Array.from({ length: firstWeekday }, () => '<span class="hotel-calendar-empty" aria-hidden="true"></span>').join('');
  const days = Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const value = localPetDate(new Date(year, monthIndex, day));
    const selected = value === start || value === end;
    const inRange = Boolean(start && end && value > start && value < end);
    const date = new Date(year, monthIndex, day);
    const label = date.toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return `<button type="button" class="hotel-calendar-day ${selected ? 'is-selected' : ''} ${inRange ? 'is-in-range' : ''}" role="gridcell" data-medicine-calendar-date="${value}" aria-label="${label}" aria-pressed="${selected}">${day}</button>`;
  }).join('');
  calendar.querySelector('[data-medicine-calendar-month]').textContent = month.toLocaleDateString('en-MY', { month: 'long', year: 'numeric' });
  calendar.querySelector('[data-medicine-calendar-grid]').innerHTML = `${weekdays}${blanks}${days}`;
  form.querySelector('[data-medicine-start-display]').textContent = formatMedicineDate(start) || 'Choose date';
  form.querySelector('[data-medicine-end-display]').textContent = formatMedicineDate(end) || 'Choose date';
}

function updatePetIntakeCards(record) {
  document.querySelectorAll('[data-pet-intake-cards]').forEach((cards) => {
    const kinds = cards.dataset.intakeKinds ? cards.dataset.intakeKinds.split(',') : ['food', 'water'];
    const medicines = kinds.includes('medicine') ? activeMedicineDetails(loadPetReminders(cards.dataset.petId)) : [];
    cards.innerHTML = petIntakeCards(record, cards.dataset.petName, kinds, medicines);
  });
}

let petFeatureCarouselController;

export function disposePetProfileInteractions() {
  disposePetProfileDeck();
  petFeatureCarouselController?.dispose();
  petFeatureCarouselController = null;
}

let cleanupPetExercise;

export function setupPetCarePages() {
  const pageCurrent = captureCloudSession();
  document.querySelectorAll('[data-open-pet-weight]').forEach((area) => {
    const open = () => { window.location.hash = `#pet-weight?id=${encodeURIComponent(area.dataset.openPetWeight)}`; };
    area.addEventListener('click', open);
    area.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } });
  });
  const weightForm = document.querySelector('[data-pet-weight-form]');
  if (weightForm) {
    const petId = weightForm.dataset.petId;
    const feedback = weightForm.querySelector('[data-weight-feedback]');
    let settingsVersion = null;
    let initialWeight = String(getPet(petId)?.weight || '');
    supabase.from('pet_weight_checkin_settings').select('enabled,interval_days,last_checkin_on,next_due_on,version')
      .eq('pet_id', petId).maybeSingle().then(({ data, error }) => {
        if (!pageCurrent() || !weightForm.isConnected) return;
        if (error) { feedback.textContent = 'Weight check-in settings are unavailable right now.'; feedback.classList.add('visible'); weightForm.querySelector('[type="submit"]').disabled = true; return; }
        settingsVersion = data?.version || null;
        weightForm.querySelector('[type="submit"]').disabled = false;
        weightForm.elements.enabled.checked = data?.enabled === true;
        weightForm.elements.interval.value = String(data?.interval_days || 30);
        if (data?.last_checkin_on) weightForm.querySelector('[data-weight-last-date]').textContent = `Last check-in: ${formatPetDate(data.last_checkin_on)}`;
        weightForm.querySelector('[data-weight-next-date]').textContent = data?.next_due_on ? `Next check-in: ${formatPetDate(data.next_due_on)}` : 'Next check-in: Not scheduled';
      });
    weightForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!pageCurrent()) return;
      const weight = weightForm.elements.weight.value.trim();
      if (weight && (!Number.isFinite(Number(weight)) || Number(weight) <= 0 || Number(weight) > 9999.99)) {
        feedback.textContent = 'Enter a valid weight in kilograms.'; feedback.classList.add('visible'); return;
      }
      feedback.textContent = 'Saving changes…'; feedback.classList.add('visible');
      const { data, error } = await supabase.rpc('wp05_save_weight_checkin', {
        p_pet_id: petId, p_expected_pet_version: weightForm.dataset.petVersion,
        p_expected_settings_version: settingsVersion,
        p_enabled: weightForm.elements.enabled.checked,
        p_interval_days: Number(weightForm.elements.interval.value),
        p_weight_kg: weight && weight !== initialWeight ? Number(weight) : null,
        p_confirm: false,
      });
      if (!pageCurrent() || !weightForm.isConnected) return;
      if (error) { console.warn('Weight check-in could not save:', error);
        feedback.textContent = error.code === 'PT409' ? 'This pet changed on another device. Reload before saving.' : 'Could not save changes. Please try again.'; return; }
      settingsVersion = data.settings_version;
      weightForm.dataset.petVersion = data.pet_data_version;
      const changedWeight = weight && Number(weight) !== Number(initialWeight);
      initialWeight = String(data.weight_kg || '');
      localStorage.setItem(petProfilesStorageKeyForCurrentUser(), JSON.stringify(loadPetProfiles().map((pet) =>
        pet.id === petId ? { ...pet, weight: initialWeight, petDataVersion: data.pet_data_version } : pet)));
      weightForm.querySelector('[data-weight-last-date]').textContent = data.last_checkin_on ? `Last check-in: ${formatPetDate(data.last_checkin_on)}` : 'Last check-in date not available';
      weightForm.querySelector('[data-weight-next-date]').textContent = data.next_due_on ? `Next check-in: ${formatPetDate(data.next_due_on)}` : 'Next check-in: Not scheduled';
      if (changedWeight) {
        try { await savePetRecord(petId, { date: localPetDate(), weightKg: initialWeight }); }
        catch (recordError) { console.warn('Weight record could not sync:', recordError); reportSyncIssue('Weight saved, but the daily record could not sync.'); }
      }
      feedback.textContent = 'Changes saved.';
    });
  }
  disposePetProfileInteractions();
  const featureCarousel = document.querySelector('[data-pet-deck-active] [data-pet-feature-carousel]');
  if (featureCarousel) petFeatureCarouselController = mountPetFeatureCarousel(featureCarousel);
  setupPetProfileDeck(petDashboardCard, petFeatureCarouselController?.pause);
  setupMedicineReminderScheduler();
  const intakeChart = document.querySelector('.pet-intake-chart-scroll');
  const intakeChartDetail = document.querySelector('[data-intake-chart-detail]');
  intakeChart?.addEventListener('click', (event) => {
    const bar = event.target.closest('[data-intake-bar]');
    if (!bar || !intakeChartDetail) return;
    intakeChart.querySelectorAll('[data-intake-bar].is-active').forEach((activeBar) => activeBar.classList.remove('is-active'));
    bar.classList.add('is-active');
    const count = Number(bar.dataset.intakeCount) || 0;
    const date = formatPetDate(bar.dataset.intakeDate) || bar.dataset.intakeDate;
    intakeChartDetail.textContent = `${bar.dataset.intakeName}: ${count} intake${count === 1 ? '' : 's'} on ${date}.`;
  });
  intakeChart?.addEventListener('keydown', (event) => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-intake-bar]')) {
      event.preventDefault();
      event.target.click();
    }
  });
  const reminderForm = document.querySelector('[data-pet-reminder-form]');
  let reminderDraft = reminderForm ? createPetCareSaver('furgo-demo-pet-reminders') : null;
  const medicineForm = document.querySelector('[data-pet-medicine-form]');
  let medicineDraft = medicineForm ? createPetCareSaver('furgo-demo-pet-reminders') : null;
  if (medicineForm) {
    const notificationButton = medicineForm.querySelector('[data-enable-medicine-notifications]');
    const notificationStatus = medicineForm.querySelector('[data-medicine-notification-status]');
    if (!window.Notification || window.Notification.permission === 'granted') notificationButton.hidden = true;
    notificationButton.addEventListener('click', async () => {
      if (!window.Notification) {
        notificationStatus.textContent = 'This browser does not support browser notifications.';
        return;
      }
      const permission = await window.Notification.requestPermission();
      notificationStatus.textContent = permission === 'granted'
        ? 'Browser reminders are enabled.'
        : 'Allow notifications in your browser settings to receive reminders when this tab is in the background.';
      notificationButton.hidden = permission === 'granted';
    });
    let calendarMonth = new Date();
    const initialDate = medicineForm.elements.medicineStartDate.value || localPetDate();
    const [initialYear, initialMonth] = initialDate.split('-').map(Number);
    calendarMonth = new Date(initialYear, initialMonth - 1, 1);
    renderMedicineCalendar(medicineForm, calendarMonth);
    medicineForm.querySelector('[data-medicine-calendar]')?.addEventListener('click', (event) => {
      const nav = event.target.closest('[data-medicine-calendar-nav]');
      if (nav) {
        calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + (nav.dataset.medicineCalendarNav === 'next' ? 1 : -1), 1);
        renderMedicineCalendar(medicineForm, calendarMonth);
        return;
      }
      const day = event.target.closest('[data-medicine-calendar-date]');
      if (!day) return;
      const selectedDate = day.dataset.medicineCalendarDate;
      const startField = medicineForm.elements.medicineStartDate;
      const endField = medicineForm.elements.medicineEndDate;
      if (!startField.value || endField.value || selectedDate <= startField.value) {
        startField.value = selectedDate;
        endField.value = '';
      } else {
        endField.value = selectedDate;
      }
      renderMedicineCalendar(medicineForm, calendarMonth);
    });
    const medicinePanel = medicineForm.closest('.pet-medicine-panel');
    const openEditor = (details = null) => {
      medicineDraft = createPetCareSaver('furgo-demo-pet-reminders');
      resetMedicineForm(medicineForm, details);
      const selectedDate = medicineForm.elements.medicineStartDate.value || localPetDate();
      const [selectedYear, selectedMonth] = selectedDate.split('-').map(Number);
      calendarMonth = new Date(selectedYear, selectedMonth - 1, 1);
      medicineForm.hidden = false;
      medicineForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    medicinePanel.querySelector('[data-add-medicine]')?.addEventListener('click', () => openEditor());
    medicinePanel.querySelector('[data-cancel-medicine-edit]')?.addEventListener('click', () => {
      medicineForm.hidden = true;
      medicinePanel.querySelector('[data-add-medicine]').hidden = false;
    });
    medicinePanel.querySelector('[data-medicine-saved-details]')?.addEventListener('click', async (event) => {
      if (!pageCurrent()) { window.alert('The sign-in session changed. Reload before saving.'); return; }
      const editButton = event.target.closest('[data-edit-medicine]');
      const deleteButton = event.target.closest('[data-delete-medicine]');
      if (!editButton && !deleteButton) return;
      const current = loadPetReminders(medicineForm.dataset.petId);
      const medicines = medicineDetailsList(current);
      const medicineId = (editButton || deleteButton).dataset.editMedicine || (editButton || deleteButton).dataset.deleteMedicine;
      if (editButton) {
        const selected = medicines.find((item) => String(item.id) === String(medicineId));
        if (selected) openEditor(selected);
        return;
      }
      const remaining = medicines.filter((item) => String(item.id) !== String(medicineId));
      try { await savePetReminders(medicineForm.dataset.petId, { ...current, medicines: remaining, medicine: remaining[0] || null }); }
      catch (error) { window.alert(error.message || 'Medicine could not be removed.'); return; }
      medicinePanel.querySelector('[data-medicine-saved-details]').innerHTML = petMedicineDetailsListMarkup(remaining);
      medicinePanel.querySelector('[data-add-medicine]').textContent = 'Add Medicine/Supplement';
      medicinePanel.querySelector('[data-add-medicine]').hidden = false;
      const cards = document.querySelector('.pet-intake-panel [data-pet-intake-cards]');
      if (cards) {
        const todayRecord = loadPetRecords(medicineForm.dataset.petId).find((record) => record.date === localPetDate()) || {};
        const active = activeMedicineDetails({ medicines: remaining });
        const kinds = ['food', 'water', ...(active.length ? ['medicine'] : [])];
        cards.dataset.intakeKinds = kinds.join(',');
        cards.innerHTML = petIntakeCards(todayRecord, cards.dataset.petName, kinds, active);
      }
    });
  }
  const customReminderList = reminderForm?.querySelector('[data-custom-reminder-list]');
  customReminderList?.addEventListener('click', (event) => {
    if (!event.target.closest('[data-remove-custom-reminder]')) return;
    event.target.closest('[data-custom-reminder-row]')?.remove();
    if (!customReminderList.querySelector('[data-custom-reminder-row]')) customReminderList.innerHTML = '<p class="pet-custom-reminder-empty" data-custom-reminder-empty>No custom reminders yet.</p>';
  });
  reminderForm?.querySelector('[data-add-custom-reminder]')?.addEventListener('click', () => {
    customReminderList?.querySelector('[data-custom-reminder-empty]')?.remove();
    customReminderList?.insertAdjacentHTML('beforeend', customReminderEditorRow());
    customReminderList?.querySelector('[data-custom-reminder-row]:last-child [data-custom-reminder-title]')?.focus();
  });
  reminderForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!pageCurrent()) { window.alert('The sign-in session changed. Reload before saving.'); return; }
    const feedback = reminderForm.querySelector('.form-feedback');
    const current = loadPetReminders(reminderForm.dataset.petId);
    try { await savePetReminders(reminderForm.dataset.petId, {
      ...current,
      showInAssistant: {
        service: reminderForm.elements['show-service'].checked,
        health: reminderForm.elements['show-health'].checked,
        foodWater: reminderForm.elements['show-foodWater'].checked,
        medicine: reminderForm.elements['show-medicine'].checked,
        exercise: reminderForm.elements['show-exercise'].checked,
        foodWeight: reminderForm.elements['show-foodWeight'].checked,
        milestone: reminderForm.elements['show-milestone'].checked,
        custom: reminderForm.elements['show-custom'].checked,
      },
      customReminders: [...(customReminderList?.querySelectorAll('[data-custom-reminder-row]') || [])].map((row) => {
        const id = row.dataset.reminderId;
        const previousReminder = (current.customReminders || []).find((item) => String(item.id) === String(id));
        return {
          id,
          title: row.querySelector('[data-custom-reminder-title]').value.trim(),
          date: row.querySelector('[data-custom-reminder-date]').value,
          time: row.querySelector('[data-custom-reminder-time]').value,
          lastNotifiedDate: previousReminder?.lastNotifiedDate || '',
        };
      }).filter((reminder) => reminder.title && reminder.date),
    }, reminderDraft); }
    catch (error) { feedback.textContent = error.message || 'Reminders could not be saved.'; feedback.classList.add('visible'); return; }
    reminderDraft = createPetCareSaver('furgo-demo-pet-reminders');
    feedback.textContent = 'Reminders and home speech bubble settings saved.';
    feedback.classList.add('visible');
  });
  medicineForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!pageCurrent()) { window.alert('The sign-in session changed. Reload before saving.'); return; }
    const feedback = medicineForm.querySelector('.form-feedback');
    const name = medicineForm.elements.medicineName.value.trim();
    const startDate = medicineForm.elements.medicineStartDate.value;
    const endDate = medicineForm.elements.medicineEndDate.value;
    const frequencyInterval = Math.max(1, Math.min(24, Number(medicineForm.elements.medicineFrequencyInterval.value) || 1));
    const frequencyUnit = medicineForm.elements.medicineFrequencyUnit.value === 'hours' ? 'hours' : 'days';
    const frequency = frequencyUnit === 'days' && frequencyInterval === 1 ? 'Every day' : `Every ${frequencyInterval} ${frequencyUnit.replace(/s$/, frequencyInterval === 1 ? '' : 's')}`;
    const dosage = medicineForm.elements.medicineDosage.value.trim();
    if (!name || !startDate || !endDate || !frequency || !dosage) {
      feedback.textContent = 'Complete all medicine and supplement details before saving.';
      feedback.classList.add('visible');
      return;
    }
    if (endDate < startDate) {
      feedback.textContent = 'The end date must be the same as or later than the start date.';
      feedback.classList.add('visible');
      return;
    }
    const current = loadPetReminders(medicineForm.dataset.petId);
    const currentMedicines = medicineDetailsList(current);
    const medicineId = medicineForm.elements.medicineId.value || `medicine-${window.crypto?.randomUUID?.() || Date.now()}`;
    const now = new Date();
    const startAnchor = new Date(`${startDate}T${now.toTimeString().slice(0, 8)}`);
    const scheduleAnchorAt = (startAnchor.getTime() > now.getTime() ? startAnchor : now).toISOString();
    const oldDetails = currentMedicines.find((item) => String(item.id) === String(medicineId));
    const scheduleUnchanged = oldDetails && oldDetails.startDate === startDate && oldDetails.frequency === frequency;
    const details = { ...oldDetails, id: medicineId, name, startDate, endDate, frequency, frequencyInterval, frequencyUnit, dosage, scheduleAnchorAt: scheduleUnchanged ? oldDetails.scheduleAnchorAt : scheduleAnchorAt, lastReminderAt: scheduleUnchanged ? (oldDetails.lastReminderAt || '') : '' };
    const medicines = oldDetails ? currentMedicines.map((item) => String(item.id) === String(medicineId) ? details : item) : [...currentMedicines, details];
    try { await savePetReminders(medicineForm.dataset.petId, { ...current, medicines, medicine: medicines[0] || null }, medicineDraft); }
    catch (error) { feedback.textContent = error.message || 'Medicine could not be saved.'; feedback.classList.add('visible'); return; }
    const todayCards = document.querySelector('.pet-intake-panel [data-pet-intake-cards]');
    if (todayCards) {
      const active = activeMedicineDetails({ medicines });
      const kinds = ['food', 'water', ...(active.length ? ['medicine'] : [])];
      todayCards.dataset.intakeKinds = kinds.join(',');
      const todayRecord = loadPetRecords(medicineForm.dataset.petId).find((record) => record.date === localPetDate()) || {};
      todayCards.innerHTML = petIntakeCards(todayRecord, todayCards.dataset.petName, kinds, active);
    }
    const medicinePanel = medicineForm.closest('.pet-medicine-panel');
    medicinePanel.querySelector('[data-medicine-saved-details]').innerHTML = petMedicineDetailsListMarkup(medicines);
    medicinePanel.querySelector('[data-add-medicine]').hidden = false;
    medicineForm.hidden = true;
    feedback.textContent = oldDetails ? 'Medicine details updated.' : 'Medicine details saved.';
    feedback.classList.add('visible');
  });
  const recordForm = document.querySelector('[data-pet-record-form]');
  let recordDraft = recordForm ? createPetCareSaver('furgo-demo-pet-records') : null;
  const saveExercise = async (record) => {
    await savePetRecord(recordForm.dataset.petId, record, recordDraft);
    recordDraft = createPetCareSaver('furgo-demo-pet-records');
  };
  cleanupPetExercise?.();
  cleanupPetExercise = recordForm ? setupPetExerciseTracker(saveExercise, recordForm) : null;
  const intakeCards = document.querySelectorAll('[data-pet-intake-cards]');
  intakeCards.forEach((cards) => cards.addEventListener('click', async (event) => {
    if (!pageCurrent()) { window.alert('The sign-in session changed. Reload before saving.'); return; }
    const addButton = event.target.closest('[data-add-pet-intake]');
    const undoButton = event.target.closest('[data-undo-pet-intake]');
    const actionButton = addButton || undoButton;
    if (!actionButton) return;
    const kind = actionButton.dataset.addPetIntake || actionButton.dataset.undoPetIntake;
    const isMedicine = kind.startsWith('medicine_');
    const countField = `${kind}Count`;
    const lastField = `${kind}LastAt`;
    const eventsField = `${kind}Intakes`;
    const today = localPetDate();
    const current = loadPetRecords(cards.dataset.petId).find((record) => record.date === today) || { date: today };
    const time = new Date().toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
    let events;
    let nextRecord;
    if (isMedicine) {
      const medicineId = kind.slice('medicine_'.length);
      const reminders = loadPetReminders(cards.dataset.petId);
      const medicine = medicineDetailsList(reminders).find((item) => medicineIntakeFieldKey(item.id) === kind);
      const allEvents = Array.isArray(current.medicineIntakes) ? current.medicineIntakes.map((entry) => medicineIntakeEntry(entry, reminders)) : [];
      if (addButton) allEvents.push({ medicineId: medicine?.id || medicineId, name: medicine?.name || 'Medicine / Supplement', time });
      else {
        const removeIndex = allEvents.map((entry, index) => ({ entry, index })).filter(({ entry }) => medicineIntakeFieldKey(entry.medicineId) === kind).at(-1)?.index;
        if (removeIndex !== undefined) allEvents.splice(removeIndex, 1);
      }
      events = allEvents;
      const legacyTimes = allEvents.map((entry) => entry.time).filter(Boolean);
      nextRecord = { ...current, date: today, medicineIntakes: allEvents, medicineCount: String(allEvents.length), medicineLastAt: legacyTimes.at(-1) || '' };
    } else {
      const previousCount = Number(current[countField]) || 0;
      events = Array.isArray(current[eventsField]) ? [...current[eventsField]] : Array(previousCount).fill('');
      if (addButton) events.push(time);
      else if (events.length) events.pop();
      const nextCount = addButton ? previousCount + 1 : Math.max(0, previousCount - 1);
      nextRecord = {
        ...current,
        date: today,
        [countField]: String(nextCount),
        [eventsField]: events,
        [lastField]: events.filter(Boolean).at(-1) || '',
      };
    }
    try { await savePetRecord(cards.dataset.petId, nextRecord); }
    catch (error) { window.alert(error.message || 'Intake could not be saved.'); return; }
    updatePetIntakeCards(nextRecord);
    const feedback = cards.closest('.pet-care-panel')?.querySelector('[data-intake-feedback]');
    const label = kind === 'food' ? 'Food' : kind === 'water' ? 'Water' : 'Medicine or supplement';
    if (feedback) feedback.textContent = addButton ? `${label} intake added.` : `${label} intake removed.`;
  }));
  recordForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!pageCurrent()) { window.alert('The sign-in session changed. Reload before saving.'); return; }
    const feedback = recordForm.querySelector('.form-feedback');
    const record = {
      date: malaysiaPetDate(),
      exerciseKm: recordForm.elements.exerciseKm.value || '0',
      notes: recordForm.elements.notes.value.trim(),
    };
    const submit = recordForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    try { await saveExercise(record); }
    catch (error) { feedback.textContent = error.message || 'Record could not be saved.'; feedback.classList.add('visible'); return; }
    finally { submit.disabled = false; }
    feedback.textContent = 'Today’s exercise record saved.';
    feedback.classList.add('visible');
  });
}

function setupMedicineReminderScheduler() {
  if (medicineReminderInterval) return;
  let scanning = false;
  const scan = async () => {
    if (scanning) return;
    scanning = true;
    const current = captureCloudSession();
    try {
    const now = Date.now();
    const today = localPetDate();
    void scanHealthRecordReminders(supabase, loadPetProfiles().map((pet) => pet.id));
    for (const pet of loadPetProfiles()) {
      if (!current()) return;
      const saveReminder = createPetCareSaver('furgo-demo-pet-reminders');
      const settings = loadPetReminders(pet.id);
      let changed = false;
      const medicines = [];
      for (const medicine of medicineDetailsList(settings)) {
        if (!medicine?.name || !medicine.startDate || !medicine.endDate || today < medicine.startDate || today > medicine.endDate) { medicines.push(medicine); continue; }
        const interval = Math.max(1, Number(medicine.frequencyInterval) || parseMedicineFrequency(medicine.frequency).interval);
        const unit = medicine.frequencyUnit || parseMedicineFrequency(medicine.frequency).unit;
        const cadenceMs = interval * (unit === 'hours' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000);
        const anchor = Date.parse(medicine.scheduleAnchorAt || medicine.savedAt || '');
        if (!Number.isFinite(anchor)) { medicines.push(medicine); continue; }
        const lastReminder = Date.parse(medicine.lastReminderAt || '');
        const dueAt = Number.isFinite(lastReminder) ? lastReminder + cadenceMs : anchor + cadenceMs;
        if (now < dueAt) { medicines.push(medicine); continue; }
        const message = `${medicine.name}${medicine.dosage ? ` · ${medicine.dosage}` : ''} is due for ${pet.name}.`;
        let delivered = await createPetReminderInboxNotification('Medicine & Supplement Reminder', message, `medicine:${pet.id}:${medicine.id}:${dueAt}`);
        if (!current()) return;
        if (!delivered) delivered = await showPortalBrowserNotification('pet_reminder', 'Medicine & Supplement Reminder', message, {
          tag: `furgo-medicine-${pet.id}-${medicine.id}`,
          data: { url: `#pet-record?id=${encodeURIComponent(pet.id)}` },
        });
        if (!delivered && !document.hidden) {
          showMedicineReminderToast(message, pet.id);
        }
        if (!delivered && document.hidden) { medicines.push(medicine); continue; }
        changed = true;
        medicines.push({ ...medicine, lastReminderAt: new Date(now).toISOString() });
      }
      const customReminders = [];
      for (const reminder of settings.customReminders || []) {
        if (!reminder?.title || reminder.date !== today || reminder.lastNotifiedDate === today) { customReminders.push(reminder); continue; }
        const reminderTime = reminder.time || '09:00';
        const due = new Date(`${reminder.date}T${reminderTime}:00`).getTime();
        if (!Number.isFinite(due) || now < due) { customReminders.push(reminder); continue; }
        const message = `${reminder.title} · ${pet.name}`;
        let delivered = await createPetReminderInboxNotification('Pet Reminder', message, `custom:${pet.id}:${reminder.id}:${today}`);
        if (!current()) return;
        if (!delivered) delivered = await showPortalBrowserNotification('pet_reminder', 'Pet Reminder', message, {
          tag: `furgo-custom-reminder-${pet.id}-${reminder.id}-${today}`,
          data: { url: `#pet-profile?id=${encodeURIComponent(pet.id)}&section=settings` },
        });
        if (!delivered && !document.hidden) showMedicineReminderToast(message, pet.id);
        if (!delivered && document.hidden) { customReminders.push(reminder); continue; }
        changed = true;
        customReminders.push({ ...reminder, lastNotifiedDate: today });
      }
      if (!current()) return;
      if (changed) {
        try { await savePetReminders(pet.id, { ...settings, medicines, medicine: medicines[0] || null, customReminders }, saveReminder); }
        catch (error) { reportSyncIssue(error.message || 'Reminder history could not be saved.'); }
      }
    }
    } finally { scanning = false; }
  };
  void scan();
  medicineReminderInterval = window.setInterval(scan, 30_000);
}

function showMedicineReminderToast(message, petId) {
  let toast = document.querySelector('[data-medicine-reminder-toast]');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'pet-medicine-reminder-toast';
    toast.dataset.medicineReminderToast = '';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.append(toast);
  }
  toast.innerHTML = `<span>${escapeHTML(message)}</span><button type="button" data-open-medicine-intake>Log Intake</button><button type="button" data-dismiss-medicine-toast aria-label="Dismiss reminder">×</button>`;
  toast.querySelector('[data-open-medicine-intake]').onclick = () => { window.location.hash = `#pet-record?id=${encodeURIComponent(petId)}`; toast.remove(); };
  toast.querySelector('[data-dismiss-medicine-toast]').onclick = () => toast.remove();
  window.clearTimeout(Number(toast.dataset.timeoutId));
  toast.dataset.timeoutId = String(window.setTimeout(() => toast.remove(), 12_000));
}

function setupPetExerciseTracker(saveExercise, recordForm) {
  const pageCurrent = captureCloudSession();
  const tracker = document.querySelector('[data-exercise-tracker]');
  if (!tracker) return;
  const mapElement = tracker.querySelector('[data-exercise-map]');
  const placeholder = tracker.querySelector('[data-exercise-map-placeholder]');
  const distanceLabel = tracker.querySelector('[data-exercise-distance]');
  const durationLabel = tracker.querySelector('[data-exercise-duration]');
  const status = tracker.querySelector('[data-exercise-status]');
  const startButton = tracker.querySelector('[data-exercise-start]');
  const todayMinutes = tracker.closest('.pet-exercise-panel').querySelector('[data-pet-exercise-minutes]');
  const listeners = new AbortController();
  const petId = tracker.dataset.petId;
  let map = null;
  let routeLine = null;
  let currentMarker = null;
  let watchId = null;
  let timerId = null;
  let startedAt = 0;
  let distanceMeters = 0;
  let lastPoint = null;
  let route = [];
  let wasHidden = false;
  let hasFix = false;


  const setStatus = (message, kind = '') => {
    status.textContent = message;
    status.classList.toggle('is-warning', kind === 'warning');
    status.classList.toggle('is-error', kind === 'error');
  };
  const formatDuration = (milliseconds) => {
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}` : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };
  const refreshMetrics = () => {
    distanceLabel.textContent = `${(distanceMeters / 1000).toFixed(2)} km`;
    durationLabel.textContent = formatDuration(Date.now() - startedAt);
  };
  const initMap = (lat, lon) => {
    if (map || !window.L) return;
    placeholder?.remove();
    map = window.L.map(mapElement, { zoomControl: true, attributionControl: true }).setView([lat, lon], 16);
    window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
    }).addTo(map);
    routeLine = window.L.polyline([], { color: '#ff7900', weight: 5, opacity: .9, lineCap: 'round', lineJoin: 'round' }).addTo(map);
    currentMarker = window.L.circleMarker([lat, lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#ff7900', fillOpacity: 1 }).addTo(map);
    requestAnimationFrame(() => map?.invalidateSize());
  };
  const onPosition = (position) => {
    if (!startedAt) return;
    const { latitude, longitude, accuracy } = position.coords;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    if (accuracy > 70) {
      setStatus('GPS signal is weak. Move to a more open area for a better route.', 'warning');
      return;
    }
    const point = [latitude, longitude];
    if (lastPoint) {
      const segment = distanceBetweenMeters(lastPoint, point);
      if (segment >= 3 && segment <= 250) distanceMeters += segment;
      else if (segment > 250) setStatus('A location jump was ignored. GPS may be reconnecting.', 'warning');
    }
    lastPoint = point;
    hasFix = true;
    route.push(point);
    if (route.length > 300) route = route.filter((_, index) => index % 2 === 0);
    initMap(latitude, longitude);
    if (map) {
      currentMarker?.setLatLng(point);
      routeLine?.setLatLngs(route);
      if (route.length === 1) map.setView(point, 16);
    }
    refreshMetrics();
    if (wasHidden && !document.hidden) {
      wasHidden = false;
      setStatus('Location tracking resumed.');
    } else if (!window.L) {
      setStatus('GPS is recording, but the map could not load. Check your internet connection.', 'warning');
    } else if (!document.hidden) {
      setStatus('Tracking your route. Keep this page open for the most reliable recording.');
    }
  };
  const onPositionError = (error) => {
    const message = error.code === 1
      ? 'Location permission is off. Allow location access in your browser to record this route.'
      : error.code === 3
        ? 'GPS is taking longer than expected. Move outdoors and check your location settings.'
        : 'Location updates were interrupted. Check your GPS signal and keep this page open.';
    setStatus(message, 'error');
  };
  const stopTracking = async (save = true) => {
    if (!startedAt) return;
    const start = startedAt;
    const end = new Date();
    startedAt = 0;
    if (watchId !== null) navigator.geolocation?.clearWatch(watchId);
    if (timerId !== null) window.clearInterval(timerId);
    watchId = null;
    timerId = null;
    const durationMs = end.getTime() - start;
    distanceLabel.textContent = `${(distanceMeters / 1000).toFixed(2)} km`;
    durationLabel.textContent = formatDuration(durationMs);
    startButton.textContent = 'Start Exercise';
    startButton.classList.remove('is-recording');
    if (save && hasFix) {
      const today = malaysiaPetDate(end);
      const current = loadPetRecords(petId).find((record) => record.date === today) || { date: today };
      const priorDistance = Number(current.exerciseKm) || 0;
      const session = {
        id: `exercise-${Date.now()}`,
        startedAt: new Date(start).toISOString(),
        durationSeconds: Math.round(durationMs / 1000),
        distanceKm: Number((distanceMeters / 1000).toFixed(3)),
        route: route.slice(0, 300),
      };
      const distance = (priorDistance + distanceMeters / 1000).toFixed(2);
      startButton.disabled = true;
      try {
        await saveExercise({
          date: today,
          exerciseKm: distance,
          exerciseSessions: [...(Array.isArray(current.exerciseSessions) ? current.exerciseSessions : []), session],
        });
      } catch (error) {
        setStatus(error.message || 'Exercise could not be saved.', 'error');
        return;
      } finally {
        startButton.disabled = false;
      }
      recordForm.elements.exerciseKm.value = distance;
      todayMinutes.textContent = petExerciseMinutes(loadPetRecords(petId));
      setStatus(`Exercise saved: ${(distanceMeters / 1000).toFixed(2)} km in ${formatDuration(durationMs)}.`);
    } else if (save) {
      setStatus('No route was recorded. Allow location access and try again.', 'error');
    } else {
      setStatus('Exercise tracking stopped.');
    }
  };
  startButton?.addEventListener('click', async () => {
    if (!pageCurrent()) { setStatus('The sign-in session changed. Reload before saving.', 'error'); return; }
    if (startedAt) {
      await stopTracking(true);
      return;
    }
    if (!navigator.geolocation) {
      setStatus('Location tracking is not available in this browser.', 'error');
      return;
    }
    distanceMeters = 0;
    lastPoint = null;
    route = [];
    wasHidden = false;
    hasFix = false;
    startedAt = Date.now();
    if (map) {
      routeLine?.setLatLngs([]);
      if (currentMarker) { map.removeLayer(currentMarker); currentMarker = null; }
    }
    startButton.textContent = 'Finish Exercise';
    startButton.classList.add('is-recording');
    setStatus('Waiting for GPS location. Allow location access when your browser asks.');
    timerId = window.setInterval(refreshMetrics, 1000);
    watchId = navigator.geolocation.watchPosition(onPosition, onPositionError, {
      enableHighAccuracy: true,
      maximumAge: 3000,
      timeout: 20000,
    });
  }, { signal: listeners.signal });
  document.addEventListener('visibilitychange', () => {
    if (!startedAt) return;
    if (document.hidden) {
      wasHidden = true;
      setStatus('The browser is in the background. GPS updates may be interrupted; return to this page and check the route.', 'warning');
    } else if (wasHidden) {
      setStatus('Checking GPS signal after returning to the page…', 'warning');
    }
  }, { signal: listeners.signal });
  const cleanup = () => {
    listeners.abort();
    void stopTracking(false);
    map?.remove();
    map = null;
  };
  window.addEventListener('hashchange', cleanup, { once: true, signal: listeners.signal });
  return cleanup;
}

function distanceBetweenMeters([lat1, lon1], [lat2, lon2]) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const earthRadius = 6371000;
  const deltaLat = radians(lat2 - lat1);
  const deltaLon = radians(lon2 - lon1);
  const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(deltaLon / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
