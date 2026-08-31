// Build/version info injected by vite.config.js `define`; safe fallbacks for
// tests or tooling that bypass Vite.
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
export const BUILD_DATE = typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : '';
/** Where Corresponding Source lives — see the AGPL note on HomeScreen's disclaimer strip. */
export const SOURCE_URL = typeof __APP_HOMEPAGE__ !== 'undefined'
  ? __APP_HOMEPAGE__
  : 'https://gitgud.io/PunishedChuckle/ChuckleMagic';

export const VERSION_LABEL = `v${APP_VERSION}${BUILD_DATE ? ` · ${BUILD_DATE}` : ''}`;
