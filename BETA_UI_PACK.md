# Furgo Beta UI Pack

The temporary Customer Portal Home pack contains the greeting badge and a compact version footer. The top Beta banner has been removed, along with its dismissal behavior and session storage handling. The Beta portion of the footer contains an orange BETA badge and the configured version label, followed by the existing company details and legal and policy links. The shared logo and previous Beta tagline and thank-you message are absent from the footer.

[js/beta-ui/config.js](js/beta-ui/config.js) is the single source of truth. Change `version` there to update the displayed Beta version. Set `enabled` to `false` to hide the entire pack, or set it to `true` to restore it.

Work Package 02 also uses the configuration's `restrictCreditTopups`, `restrictCoinTopups`, and `restrictPaymentMethods` flags. Credit shows a non-submitting Coming Soon button. Coins omits its top-up entry. The Payment Method profile entry opens a dialog, and direct Payment Method and Coin Top Up routes redirect to Profile. These flags remain independent of `enabled`, so hiding the Beta badges does not activate financial features. Review payment and top-up readiness separately before changing those flags.

Voucher redemption remains unchanged during Beta; vouchers are not being distributed.

## Files and integration points

| File | Responsibility |
| --- | --- |
| [js/beta-ui/config.js](js/beta-ui/config.js) | Enable flag, version, and badge label |
| [js/beta-ui/home.js](js/beta-ui/home.js) | Shared greeting badge and compact version footer markup, including existing legal links |
| [js/beta-ui/home.css](js/beta-ui/home.css) | Badge and compact footer styling and greeting wrapping |
| [js/pages/home.js](js/pages/home.js) | Pack import, greeting badge and its layout class, and footer before bottom navigation |
| [index.html](index.html) | Pack stylesheet link |
| [js/pages/credit.js](js/pages/credit.js) | Beta credit top-up presentation |
| [js/pages/tokens.js](js/pages/tokens.js) | Beta coin top-up presentation and customer-facing exchange errors |
| [js/pages/profile.js](js/pages/profile.js) | Payment Method dialog |
| [js/app.js](js/app.js) | Payment Method dialog events and direct-route restrictions |

## Permanent removal at official launch

1. Remove the pack import, badge variable and markup, conditional greeting class, and footer call from `js/pages/home.js`. Keep the existing greeting, Home content, bottom navigation, and company and legal links by rendering `legalLinks()` in a standalone `legal-footer`.
2. Review the restrictions in `js/pages/credit.js`, `js/pages/tokens.js`, `js/pages/profile.js`, and `js/app.js`. Remove the temporary Beta branches and route guards only after the corresponding financial and payment features receive separate activation approval. Preserve existing wallet, checkout, reward, and legal behavior.
3. Remove the pack stylesheet link from `index.html` and delete `js/beta-ui/` after the feature restrictions have been resolved.
4. Delete this document and any pack-only QA fixtures. Preserve `Image/Icon/Logo 3.png` and shared portal features.
5. Search the repository for remaining pack references. Review each match and verify that no pack-specific code, styles, configuration, listeners, storage keys, imports, or UI remain.
   ```sh
   rg -n --hidden -g '!.git' 'beta-ui|furgo-beta|BETA_UI_PACK|beta(Config|Badge|Footer)|Beta Version|Thank you for being part of our journey' .
   ```
6. Verify Home and the affected profile, Credit, and Coins pages on desktop and mobile. Check direct routes and the approved financial activation state.
