import { isConfirmedPolicyDate, isPublishedPolicy, legalCompany, policies } from './legal-content.js';

const text = {
  en: {
    legal: 'Legal', version: 'Version', effective: 'Effective date', updated: 'Last updated',
    pending: 'To be confirmed', contents: 'Contents', language: 'Language',
    preview: 'Preview. This policy has not been published.',
    future: 'Its effective date is scheduled for the future.',
    unavailable: 'This policy version is unavailable.', current: 'View the current version',
    home: 'Furgo home', company: 'Company', email: 'Email', phone: 'Phone',
  },
  ms: {
    legal: 'Maklumat undang-undang', version: 'Versi', effective: 'Tarikh kuat kuasa', updated: 'Tarikh kemas kini terakhir',
    pending: 'Akan disahkan', contents: 'Kandungan', language: 'Bahasa',
    preview: 'Pratonton. Dasar ini belum diterbitkan.',
    future: 'Tarikh kuat kuasanya dijadualkan pada masa hadapan.',
    unavailable: 'Versi ini tidak tersedia.', current: 'Lihat versi semasa',
    home: 'Laman utama Furgo', company: 'Syarikat', email: 'E-mel', phone: 'Telefon',
  },
};

export function legalRoute(hash) {
  const page = hash.slice(1).split('?')[0];
  return page === 'privacy' || page === 'terms' ? page : '';
}

export function legalHref(page, { language = 'en', version, section } = {}) {
  const parameters = new URLSearchParams();
  if (language === 'ms') parameters.set('lang', language);
  if (version) parameters.set('version', version);
  if (section) parameters.set('section', section);
  const query = parameters.toString();
  return `#${page}${query ? '?' + query : ''}`;
}

export function legalLink(page, { language = 'en', version, newTab = false } = {}) {
  const policy = policies[page];
  const title = policy.releases[policy.currentVersion].content[language].title;
  return `<a class="legal-link" href="${legalHref(page, { language, version })}"${newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${title}</a>`;
}

export function legalLinks({ language = 'en', newTab = false } = {}) {
  const links = ['privacy', 'terms'].map((page) => legalLink(page, { language, newTab }));
  const identity = document.createElement('p');
  identity.className = 'legal-company';
  const number = legalCompany.ssmRegistrationNumber?.trim();
  identity.textContent = `© 2026 ${legalCompany.name}`;
  if (number) identity.append(document.createElement('br'), number);
  identity.append(document.createElement('br'), 'All rights reserved.');
  return `${identity.outerHTML}<nav class="legal-links" aria-label="${text[language].legal}">${links.join('<span aria-hidden="true">|</span>')}</nav>`;
}

export function privacyNotice() {
  return `<p class="legal-notice">Read our ${legalLink('privacy', { newTab: true })}.</p>`;
}

function add(parent, tag, value) {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  parent.append(element);
  return element;
}

function addContact(section, copy) {
  const contact = add(section, 'dl');
  contact.className = 'legal-metadata';
  for (const [label, value, href] of [
    [copy.company, legalCompany.name],
    [copy.email, legalCompany.email, `mailto:${legalCompany.email}`],
    [copy.phone, legalCompany.telephone, `tel:${legalCompany.telephoneHref}`],
  ]) {
    add(contact, 'dt', `${label}:`);
    const description = add(contact, 'dd');
    if (href) {
      const link = add(description, 'a', value);
      link.className = 'legal-link';
      link.href = href;
    } else description.textContent = value;
  }
}

export function renderLegalPage(root, hash, { preserveScroll = false } = {}) {
  const page = legalRoute(hash);
  const parameters = new URLSearchParams(hash.split('?')[1]);
  const language = parameters.get('lang') === 'ms' ? 'ms' : 'en';
  const copy = text[language];
  const policy = policies[page];
  const requestedVersion = parameters.get('version');
  const version = requestedVersion ?? policy.currentVersion;
  const release = Object.keys(policy.releases).includes(version) ? policy.releases[version] : undefined;
  const documentCopy = (release || policy.releases[policy.currentVersion]).content[language];
  const title = documentCopy.title;
  const section = parameters.get('section');
  const selectedSection = /^[1-9][0-9]*$/.test(section || '') ? section : undefined;
  document.title = `${title} — Furgo`;

  const main = document.createElement('main');
  main.className = 'legal-page';
  main.dataset.policy = page;
  main.lang = language;
  const header = add(main, 'header');
  header.className = 'legal-header';
  const home = add(header, 'a');
  home.href = '#home';
  home.setAttribute('aria-label', copy.home);
  const logo = add(home, 'img');
  logo.src = 'Image/Icon/Logo%203.png';
  logo.alt = 'Furgo';

  const languages = add(header, 'nav');
  languages.className = 'legal-languages';
  languages.setAttribute('aria-label', copy.language);
  for (const [code, label] of [['en', 'English'], ['ms', 'Bahasa Melayu']]) {
    const link = add(languages, 'a', label);
    link.className = 'legal-link';
    link.href = legalHref(page, { language: code, version: requestedVersion, section: selectedSection });
    link.lang = code;
    link.hreflang = code;
    if (code === language) link.setAttribute('aria-current', 'true');
  }
  const heading = add(main, 'h1', title);
  heading.tabIndex = -1;

  if (!release) {
    add(main, 'p', copy.unavailable);
    const link = add(main, 'a', copy.current);
    link.href = legalHref(page, { language });
    link.className = 'legal-link';
  } else {
    const metadata = add(main, 'dl');
    metadata.className = 'legal-metadata';
    const dateFormat = new Intl.DateTimeFormat(language === 'ms' ? 'ms-MY' : 'en-MY', {
      day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
    });
    add(metadata, 'dt', copy.version);
    add(metadata, 'dd', version);
    for (const [label, date] of [[copy.effective, release.effectiveDate], [copy.updated, release.updatedDate]]) {
      add(metadata, 'dt', label);
      const value = add(metadata, 'dd');
      if (isConfirmedPolicyDate(date)) {
        add(value, 'time', dateFormat.format(new Date(date))).dateTime = date;
      } else value.textContent = copy.pending;
    }
    const published = isPublishedPolicy(release);
    if (!published) {
      const future = release.effectiveDate > new Date().toISOString().slice(0, 10);
      add(main, 'p', future ? `${copy.preview} ${copy.future}` : copy.preview).className = 'legal-preview';
    }
    add(main, 'p', documentCopy.intro).className = 'legal-intro';
    const contents = add(main, 'nav');
    contents.className = 'legal-contents';
    add(contents, 'h2', copy.contents).id = 'legal-contents-title';
    contents.setAttribute('aria-labelledby', 'legal-contents-title');
    const contentsList = add(contents, 'ol');
    for (const [index, { title: sectionTitle, blocks }] of documentCopy.sections.entries()) {
      const number = index + 1;
      const link = add(add(contentsList, 'li'), 'a', sectionTitle);
      link.className = 'legal-link';
      link.href = legalHref(page, { language, version: requestedVersion, section: number });
      const part = add(main, 'section');
      const partHeading = add(part, 'h2', `${number}. ${sectionTitle}`);
      partHeading.id = `legal-section-${number}`;
      partHeading.tabIndex = -1;
      part.setAttribute('aria-labelledby', partHeading.id);
      for (const block of blocks) {
        if (Array.isArray(block)) {
          const list = add(part, 'ul');
          for (const item of block) add(list, 'li', item);
        } else if (typeof block === 'string') add(part, 'p', block);
        else add(part, 'h3', block.heading);
      }
      if (number === documentCopy.sections.length) addContact(part, copy);
    }
  }
  add(main, 'footer').innerHTML = legalLinks({ language });
  root.replaceChildren(main);
  if (!preserveScroll) {
    const target = selectedSection && document.getElementById(`legal-section-${selectedSection}`);
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
      heading.focus({ preventScroll: true });
    }
  }
}
