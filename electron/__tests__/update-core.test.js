// The update checker and installer (0.25.0) — the rules updater.cjs wires to
// electron-updater. Which copies may replace themselves, the only feed a test
// may substitute, and the state the renderer is shown after each event.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('../updateCore.cjs');
const pkg = require('../../package.json');
const { createClient } = require('electron-updater/out/providerFactory');

describe('which copies update themselves', () => {
  it('the Windows installer and an AppImage install; a packaged .deb only points at the release; a dev run has no updater', () => {
    expect(core.installModeFor({ platform: 'win32', isPackaged: true })).toBe('install');
    expect(core.installModeFor({ platform: 'linux', isPackaged: true, appImagePath: '/opt/apps/ChuckleMagic-0.25.0.AppImage' })).toBe('install');
    expect(core.installModeFor({ platform: 'linux', isPackaged: true })).toBe('download');
    expect(core.installModeFor({ platform: 'darwin', isPackaged: true })).toBe('download');
    expect(core.installModeFor({ platform: 'linux', isPackaged: false, appImagePath: '/x.AppImage' })).toBe('none');
    expect(core.targetFor({ platform: 'linux', isPackaged: true, appImagePath: '/x.AppImage' })).toBe('appimage');
    expect(core.targetFor({ platform: 'linux', isPackaged: true })).toBe('package');
    expect(core.targetFor({ platform: 'win32', isPackaged: true })).toBe('windows');
  });

  it('points the public updater, source and issues at the same GitHub project', () => {
    expect(pkg.build.publish).toEqual({ provider: 'github', owner: 'whp199', repo: 'ChuckleMagic' });
    const { owner, repo } = pkg.build.publish;
    expect(pkg.homepage).toBe(`https://github.com/${owner}/${repo}`);
    expect(pkg.bugs.url).toBe(`${pkg.homepage}/issues`);
    expect(core.RELEASES_URL).toBe(`${pkg.homepage}/releases`);
  });

  it.each([
    ['win32', 'latest.yml', 'ChuckleMagic-Setup-1.2.3.exe'],
    ['linux', 'latest-linux.yml', 'ChuckleMagic-1.2.3.AppImage']
  ])('resolves %s downloads from the stable release using the real provider', async (platform, manifest, file) => {
    const base = '/whp199/ChuckleMagic/releases';
    const responses = new Map([
      [`${base}.atom`, `<feed><entry><title>1.2.3</title><link href="${core.releasePageFor('1.2.3')}"/></entry></feed>`],
      [`${base}/latest`, JSON.stringify({ tag_name: 'v1.2.3' })],
      [`${base}/download/v1.2.3/${manifest}`, `version: 1.2.3\nfiles:\n  - url: ${file}\n    sha512: test\n`]
    ]);
    const executor = { request: async ({ hostname, path, headers }) => {
      expect(hostname).toBe('github.com');
      expect(headers?.authorization).toBeUndefined();
      expect(responses.has(path)).toBe(true);
      return responses.get(path);
    } };
    const client = createClient(pkg.build.publish, { allowPrerelease: false }, { platform, executor });
    const info = await client.getLatestVersion();
    expect(info.version).toBe('1.2.3');
    expect(client.resolveFiles(info)[0].url.href).toBe(`${core.RELEASES_URL}/download/v1.2.3/${file}`);
  });

  it('accepts a substitute feed only on loopback http', () => {
    expect(core.testFeedFrom('http://127.0.0.1:8123/feed/')).toEqual({ provider: 'generic', url: 'http://127.0.0.1:8123/feed/' });
    expect(core.testFeedFrom('http://localhost:9000/')).toEqual({ provider: 'generic', url: 'http://localhost:9000/' });
    for (const bad of ['https://127.0.0.1/', 'http://evil.example/', 'http://127.0.0.2/', 'file:///tmp/x', 'not a url', '', null]) {
      expect(core.testFeedFrom(bad)).toBeNull();
    }
  });
});

describe('the state the renderer is shown', () => {
  const info = { version: '0.25.0', releaseName: '0.25.0 — Copies and Clones', releaseNotes: '# 0.25.0\n\nNotes.' };
  it('walks check → available → download → downloaded, naming the version, its page and its notes', () => {
    let s = core.initialState('install', '0.24.1', 'appimage');
    expect(s).toMatchObject({ mode: 'install', target: 'appimage', status: 'idle', currentVersion: '0.24.1', latest: null });
    s = core.reduce(s, { type: 'checking' });
    expect(s.status).toBe('checking');
    s = core.reduce(s, { type: 'available', info });
    expect(s).toMatchObject({ status: 'available', latest: { version: '0.25.0', name: '0.25.0 — Copies and Clones', notes: '# 0.25.0\n\nNotes.',
      page: 'https://github.com/whp199/ChuckleMagic/releases/tag/v0.25.0' } });
    s = core.reduce(s, { type: 'download-started' });
    expect(s).toMatchObject({ status: 'downloading', progress: { percent: 0 } });
    s = core.reduce(s, { type: 'progress', progress: { percent: 41.27, transferred: 40000000, total: 96000000, bytesPerSecond: 5000000 } });
    expect(s.progress).toEqual({ percent: 41.3, transferred: 40000000, total: 96000000, bytesPerSecond: 5000000 });
    s = core.reduce(s, { type: 'downloaded', info });
    expect(s).toMatchObject({ status: 'downloaded', progress: { percent: 100 }, latest: { version: '0.25.0' } });
  });
  it('an error keeps the version it was about, so the renderer can offer to try again', () => {
    let s = core.reduce(core.initialState('install', '0.24.1'), { type: 'available', info });
    s = core.reduce(s, { type: 'error', message: 'net::ERR_INTERNET_DISCONNECTED' });
    expect(s).toMatchObject({ status: 'error', error: 'net::ERR_INTERNET_DISCONNECTED', latest: { version: '0.25.0' }, progress: null });
    expect(core.reduce(s, { type: 'nonsense' })).toBe(s);
  });
  it('up to date names the newest version found; a dev run is unsupported from the start', () => {
    const s = core.reduce(core.initialState('download', '0.25.0'), { type: 'none', info: { version: '0.25.0' } });
    expect(s).toMatchObject({ status: 'none', latest: { version: '0.25.0' } });
    expect(core.initialState('none', '0.25.0').status).toBe('unsupported');
  });
  it('per-version release notes are joined into one text', () => {
    expect(core.notesText([{ version: '0.25.0', note: 'A' }, { version: '0.24.2', note: 'B' }])).toBe('A\n\nB');
    expect(core.notesText(null)).toBe('');
    expect(core.releasePageFor(null)).toBe(core.RELEASES_URL);
  });
});
