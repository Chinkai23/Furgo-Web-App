import { bottomNavigation, escapeHTML } from '../shared.js';

// Edit Profile screen: username can be changed, while the phone ID and email are read-only.
export function editProfilePage(returnTo = 'profile') {
  const profile = JSON.parse(sessionStorage.getItem('furgo-demo-user-profile') || '{}');
  const icon = (file) => `Image/Icon/${encodeURIComponent(file)}`;
  const isPortalProfile = ['admin', 'admin-access', 'driver'].includes(returnTo);
  const backHref = returnTo === 'admin' ? '#admin' : returnTo === 'admin-access' ? '#admin-access' : returnTo === 'driver' ? '#driver' : returnTo === 'home' ? '#home' : '#profile';
  const backLabel = returnTo === 'admin' || returnTo === 'admin-access' ? 'Back to Admin Portal' : returnTo === 'driver' ? 'Back to Driver Portal' : returnTo === 'home' ? 'Back to Home' : 'Back to My Profile';
  return `<main class="profile-page edit-profile-page${isPortalProfile ? ' portal-edit-profile-page' : ''}">
    ${isPortalProfile ? `<header class="admin-portal-header"><a class="admin-portal-brand" href="${backHref}"><img src="Image/Icon/Logo.png" alt="Furgo" /><span>${returnTo === 'driver' ? 'Driver Portal' : 'Admin Portal'}</span></a></header>` : ''}
    <header class="profile-heading"><a class="profile-back" href="${backHref}" aria-label="${backLabel}">‹</a><h1>Edit Profile</h1></header>
    <form class="edit-profile-form" data-profile-form><h2>Your Information</h2>
      <div class="edit-field"><label for="profile-name">Username</label><input id="profile-name" name="name" autocomplete="name" value="${escapeHTML(profile.name || '')}" required maxlength="80" /></div>
      <div class="edit-field"><label for="profile-phone">User ID. Phone Number</label><input id="profile-phone" value="${escapeHTML(profile.phone || 'Not provided in this demo')}" readonly aria-readonly="true" /></div>
      <div class="edit-field"><label for="profile-email">Email Address</label><input id="profile-email" value="${escapeHTML(profile.email || 'Not provided in this demo')}" readonly aria-readonly="true" /></div>
      <div class="form-feedback" role="status" aria-live="polite"></div><button class="button button-primary edit-save-button" type="submit">Save Edit</button>
    </form>
    ${isPortalProfile ? '' : bottomNavigation(returnTo === 'home' ? 'home' : 'profile', icon)}<div class="home-toast" role="status" aria-live="polite"></div>
  </main>`;
}

export function changePasswordPage(from = 'profile') {
  const profile = JSON.parse(sessionStorage.getItem('furgo-demo-user-profile') || '{}');
  const role = profile.role === 'admin' ? 'director' : profile.role || 'customer';
  const isSupplier = role === 'supplier';
  const isSeller = from === 'seller' || role === 'seller';
  const isDriver = role === 'driver';
  const isAdmin = ['executive', 'manager', 'director'].includes(role);
  const returnTo = {
    profile: '#profile', driver: '#profile', supplier: '#store?tab=profile',
    seller: '#seller-portal?section=profile',
    admin: '#admin-access', 'admin-access': '#admin-access',
  }[from] || (isSupplier ? '#store?tab=profile' : isAdmin ? '#admin-access' : '#profile');
  const form = `<form class="edit-profile-form change-password-form" data-change-password-form novalidate><h2>Change Password</h2><p>Enter your current password, then choose a new password.</p>
    <div class="edit-field"><label for="profile-current-password">Current Password</label><input id="profile-current-password" name="currentPassword" type="password" autocomplete="current-password" required aria-describedby="profile-current-password-error" /><small id="profile-current-password-error" data-auth-field-error="currentPassword"></small></div>
    <div class="edit-field"><label for="profile-new-password">New Password</label><input id="profile-new-password" name="newPassword" type="password" autocomplete="new-password" minlength="8" required aria-describedby="profile-new-password-error" /><small id="profile-new-password-error" data-auth-field-error="newPassword"></small></div>
    <div class="edit-field"><label for="profile-confirm-password">Confirm New Password</label><input id="profile-confirm-password" name="confirmPassword" type="password" autocomplete="new-password" minlength="8" required aria-describedby="profile-confirm-password-error" /><small id="profile-confirm-password-error" data-auth-field-error="confirmPassword"></small></div>
    <div class="form-feedback" role="alert"></div><button class="button button-primary edit-save-button" type="submit">Update Password</button>
  </form>`;
  if (isSeller) {
    return `<main class="seller-portal-page seller-change-password-page"><header class="seller-topbar"><a class="seller-brand" href="${returnTo}"><img src="Image/Icon/Logo.png" alt="Furgo"/><span>Furgo Seller</span></a><div><span>${escapeHTML(profile.name || profile.email || 'Seller')}</span></div></header><header class="seller-heading"><div><span>GENERAL</span><h1>Change Password</h1></div></header><section class="seller-card seller-change-password-card">${form}</section></main>`;
  }
  if (isAdmin || isSupplier) {
    const portalName = isSupplier ? 'Marketplace Store' : 'Admin';
    return `<main class="admin-portal-page change-password-page"><header class="admin-portal-header"><a class="admin-portal-brand" href="${returnTo}"><img src="Image/Icon/Logo.png" alt="Furgo" /><span>${portalName} Portal</span></a><div class="admin-portal-account"><span>${escapeHTML(profile.name || profile.supplierName || '')}</span></div></header><header class="admin-market-heading"><a href="${returnTo}" aria-label="Back to General Settings">‹</a><div><span>General</span><h1>Change Password</h1></div></header>${form}</main>`;
  }
  return `<main class="profile-page change-password-page${isDriver ? ' driver-profile-page' : ''}"><header class="profile-heading"><a class="profile-back" href="${returnTo}" aria-label="Back to General Settings">‹</a><h1>Change Password</h1></header>${form}<div class="home-toast" role="status" aria-live="polite"></div></main>`;
}
