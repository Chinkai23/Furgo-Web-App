import privacyV1 from './legal/privacy-1.0.js';
import termsV1 from './legal/terms-1.0.js';

export const legalCompany = {
  name: 'Furgo Tech Sdn. Bhd.',
  ssmRegistrationNumber: '202601041959 (1704054-K)',
  email: 'support@furgo.app',
  incorporationDate: '2026-10-12',
  telephone: '+6014-361 8699',
  telephoneHref: '+60143618699',
};

export const policies = {
  privacy: {
    currentVersion: '1.0',
    releases: {
      '1.0': { effectiveDate: '2026-12-12', updatedDate: '2026-12-12', published: false, content: privacyV1 },
    },
  },
  terms: {
    currentVersion: '1.0',
    releases: {
      '1.0': { effectiveDate: '2026-12-12', updatedDate: '2026-12-12', published: false, content: termsV1 },
    },
  },
};

export function isConfirmedPolicyDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isPublishedPolicy(release) {
  return release?.published === true
    && isConfirmedPolicyDate(release.effectiveDate)
    && isConfirmedPolicyDate(release.updatedDate)
    && release.effectiveDate <= new Date().toISOString().slice(0, 10);
}

export function registrationPoliciesReady(settings) {
  return settings.policyPublished === true
    && settings.termsVersion === policies.terms.currentVersion
    && settings.privacyPolicyVersion === policies.privacy.currentVersion
    && settings.termsEffectiveDate === policies.terms.releases[settings.termsVersion]?.effectiveDate
    && settings.termsUpdatedDate === policies.terms.releases[settings.termsVersion]?.updatedDate
    && settings.privacyEffectiveDate === policies.privacy.releases[settings.privacyPolicyVersion]?.effectiveDate
    && settings.privacyUpdatedDate === policies.privacy.releases[settings.privacyPolicyVersion]?.updatedDate
    && isPublishedPolicy(policies.terms.releases[settings.termsVersion])
    && isPublishedPolicy(policies.privacy.releases[settings.privacyPolicyVersion]);
}
