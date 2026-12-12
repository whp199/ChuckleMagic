// The update checker's renderer half (0.25.0). The desktop build's preload
// exposes `chuckleNative.updates` (electron/updater.cjs); the browser build
// has no such bridge and every function here is a quiet no-op there.
//
// A check at startup is silent unless it finds something: "you are up to
// date" and a failed check (offline, say) are only said after a check the
// player asked for.

const bridge = () => (typeof window !== 'undefined' ? window.chuckleNative?.updates || null : null);

export const updatesSupported = () => !!bridge();

let lastCheckManual = false;
let startupCheckDone = false;
const listeners = new Set();

/** Whether the most recent check was one the player asked for. */
export const lastCheckWasManual = () => lastCheckManual;

export const getUpdateState = async () => (bridge() ? bridge().state() : null);

/** Subscribe to state changes; returns the unsubscribe. */
export const onUpdateState = (callback) => {
  const b = bridge();
  if (!b) return () => {};
  listeners.add(callback);
  const off = b.onState(state => callback(state));
  return () => { listeners.delete(callback); off(); };
};

export const checkForUpdates = async ({ manual = false } = {}) => {
  const b = bridge();
  if (!b) return null;
  lastCheckManual = manual;
  // The bridge broadcasts every change, but a check that changes nothing
  // (already current, already checked) broadcasts nothing — hand the state to
  // the listeners so a manual "check" always gets an answer.
  const state = await b.check();
  if (manual) listeners.forEach(fn => fn(state));
  return state;
};

/** The one startup check per app session (the home screen remounts after a match). */
export const checkForUpdatesAtStartup = async (enabled) => {
  if (!enabled || startupCheckDone || !bridge()) return null;
  startupCheckDone = true;
  return checkForUpdates({ manual: false });
};

export const downloadUpdate = async () => (bridge() ? bridge().download() : null);
export const installUpdate = async () => (bridge() ? bridge().install() : false);
export const openReleasePage = async () => (bridge() ? bridge().openReleasePage() : false);

export const formatBytes = (n) => {
  const v = Number(n) || 0;
  if (v >= 1024 * 1024) return `${(v / (1024 * 1024)).toFixed(1)} MB`;
  if (v >= 1024) return `${Math.round(v / 1024)} KB`;
  return `${v} B`;
};

// GitHub's Atom feed supplies HTML. Keep the text and list breaks without
// inserting remote markup into the document or loading embedded images.
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#x27': "'" };
export const plainNotes = (notes) => String(notes || '')
  .replace(/\r\n/g, '\n')
  .replace(/<li\b[^>]*>/gi, '• ')
  .replace(/<\/(?:p|li|h[1-6])>|<br\s*\/?>/gi, '\n')
  .replace(/<\/?[A-Za-z][^>]*>/g, '')
  .replace(/&(amp|lt|gt|quot|apos|nbsp|#39|#x27);/g, (_, name) => entities[name])
  .replace(/\n{3,}/g, '\n\n')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/^#{1,6}\s+/gm, '')
  .replace(/\*\*([^*]+)\*\*/g, '$1')
  .trim();

/** For tests: forget the session's startup check. */
export const resetUpdateSession = () => { startupCheckDone = false; lastCheckManual = false; listeners.clear(); };
