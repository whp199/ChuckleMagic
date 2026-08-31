// Build/version info injected by vite.config.js `define`; safe fallbacks for
// tests or tooling that bypass Vite.
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
export const BUILD_DATE = typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : '';

export const VERSION_LABEL = `v${APP_VERSION}${BUILD_DATE ? ` · ${BUILD_DATE}` : ''}`;
