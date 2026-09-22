// The update checker and installer's rules (0.25.0), kept free of Electron so
// they are pinned by electron/__tests__/update-core.test.js; updater.cjs wires
// them to electron-updater and to the renderer.
//
// Every release on gitgud carries electron-builder's manifests (latest.yml,
// latest-linux.yml) beside the installers, so electron-updater's GitLab
// provider reads the newest release anonymously and fetches its file, checking
// the SHA-512 the manifest records. Two installs update in place: the Windows
// installer and the AppImage. A .deb copy (and anything else packaged) is told
// a newer version exists and pointed at its download page — installing a
// system package needs root, and the app does not ask for it.

const RELEASES_URL = 'https://gitgud.io/PunishedChuckle/ChuckleMagic/-/releases';

// The GitLab provider writes the project into the API path as given, so it is
// the numeric id: the path form reads as two path segments and 404s.
const FEED = Object.freeze({ provider: 'gitlab', host: 'gitgud.io', projectId: 50476 });

/**
 * How this copy can be updated: 'install' (it can replace itself), 'download'
 * (it can only point at the release), or 'none' (not a packaged build).
 */
const installModeFor = ({ platform, isPackaged, appImagePath } = {}) => {
  if (!isPackaged) return 'none';
  if (platform === 'win32') return 'install';
  if (platform === 'linux' && appImagePath) return 'install';
  return 'download';
};

/**
 * A generic feed for the updater's own end-to-end test (a local server holding
 * a manifest and a build). Loopback http only: anything else is ignored and the
 * real feed is used.
 */
const testFeedFrom = (value) => {
  if (!value) return null;
  let url;
  try { url = new URL(String(value)); } catch { return null; }
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname)) return null;
  return { provider: 'generic', url: url.href };
};

const releasePageFor = (version) => (version ? `${RELEASES_URL}/v${version}` : RELEASES_URL);

/** electron-updater hands release notes over as a string or as a per-version list. */
const notesText = (notes) => Array.isArray(notes)
  ? notes.map(n => (n && n.note) || '').filter(Boolean).join('\n\n')
  : String(notes || '');

const latestFrom = (info) => info && info.version ? {
  version: String(info.version),
  name: info.releaseName ? String(info.releaseName) : null,
  notes: notesText(info.releaseNotes),
  page: releasePageFor(info.version)
} : null;

/** Which kind of copy this is, for the words the renderer uses. */
const targetFor = ({ platform, isPackaged, appImagePath } = {}) => {
  if (!isPackaged) return 'dev';
  if (platform === 'win32') return 'windows';
  if (platform === 'linux' && appImagePath) return 'appimage';
  return 'package';
};

const initialState = (mode, currentVersion, target = null) => ({
  mode,
  target,
  status: mode === 'none' ? 'unsupported' : 'idle',
  currentVersion: String(currentVersion || ''),
  latest: null,
  progress: null,
  error: null
});

const round = (n, digits = 1) => Math.round(Number(n || 0) * 10 ** digits) / 10 ** digits;

/** The state after one updater event; an unknown event leaves it as it was. */
const reduce = (state, event) => {
  switch (event && event.type) {
    case 'checking':
      return { ...state, status: 'checking', error: null };
    case 'available':
      return { ...state, status: 'available', latest: latestFrom(event.info), progress: null, error: null };
    case 'none':
      return { ...state, status: 'none', latest: latestFrom(event.info) || state.latest, progress: null, error: null };
    case 'download-started':
      return { ...state, status: 'downloading', progress: { percent: 0, transferred: 0, total: 0, bytesPerSecond: 0 }, error: null };
    case 'progress': {
      const p = event.progress || {};
      return { ...state, status: 'downloading', error: null,
        progress: { percent: round(p.percent), transferred: Number(p.transferred || 0), total: Number(p.total || 0), bytesPerSecond: Number(p.bytesPerSecond || 0) } };
    }
    case 'downloaded':
      return { ...state, status: 'downloaded', latest: latestFrom(event.info) || state.latest,
        progress: state.progress ? { ...state.progress, percent: 100 } : { percent: 100, transferred: 0, total: 0, bytesPerSecond: 0 }, error: null };
    case 'error':
      // `latest` is kept, so the renderer can name the version and offer to
      // try again.
      return { ...state, status: 'error', error: String(event.message || 'The update could not be completed.'), progress: null };
    default:
      return state;
  }
};

module.exports = { RELEASES_URL, FEED, installModeFor, targetFor, testFeedFrom, releasePageFor, notesText, initialState, reduce };
