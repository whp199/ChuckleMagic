// The update checker's renderer half (0.25.0): quiet in the browser build, one
// startup check per app session, and a manual check that always gets an answer.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { updatesSupported, checkForUpdates, checkForUpdatesAtStartup, onUpdateState, lastCheckWasManual,
  formatBytes, plainNotes, resetUpdateSession } from '../updates';
import { normalizePreferences } from '../preferences';

const bridge = () => {
  const subs = new Set();
  const state = { mode: 'install', status: 'none', currentVersion: '0.25.0', latest: { version: '0.25.0' } };
  return {
    state: vi.fn(async () => state),
    check: vi.fn(async () => state),
    download: vi.fn(async () => state), install: vi.fn(async () => true), openReleasePage: vi.fn(async () => true),
    onState: vi.fn(cb => { subs.add(cb); return () => subs.delete(cb); }),
    subs
  };
};

beforeEach(() => { resetUpdateSession(); globalThis.window = {}; });

describe('the updates service', () => {
  it('does nothing without the desktop bridge', async () => {
    expect(updatesSupported()).toBe(false);
    expect(await checkForUpdates({ manual: true })).toBeNull();
    expect(await checkForUpdatesAtStartup(true)).toBeNull();
    expect(typeof onUpdateState(() => {})).toBe('function');
  });

  it('checks once at startup, and not at all when the preference is off', async () => {
    const b = bridge();
    window.chuckleNative = { updates: b };
    expect(await checkForUpdatesAtStartup(false)).toBeNull();
    await checkForUpdatesAtStartup(true);
    await checkForUpdatesAtStartup(true);
    expect(b.check).toHaveBeenCalledTimes(1);
    expect(lastCheckWasManual()).toBe(false);
  });

  it('a manual check is marked, and its answer reaches the listeners even when nothing changed', async () => {
    const b = bridge();
    window.chuckleNative = { updates: b };
    const seen = [];
    const off = onUpdateState(s => seen.push(s.status));
    await checkForUpdates({ manual: true });
    expect(lastCheckWasManual()).toBe(true);
    expect(seen).toEqual(['none']);
    off();
    expect(b.subs.size).toBe(0);
  });

  it('shows release notes as plain text and sizes in MB', () => {
    expect(plainNotes('<p>Fixes &amp; changes</p><ul><li><a href="https://example.com">Setup</a></li><li>Use &lt;Enter&gt;</li></ul>'))
      .toBe('Fixes & changes\n• Setup\n• Use <Enter>');
    expect(plainNotes('# 0.25.0 — Name\n\nSee the [notes](edhrec-x.md). **Fixed** it.')).toBe('0.25.0 — Name\n\nSee the notes. Fixed it.');
    expect(formatBytes(95398187)).toBe('91.0 MB');
    expect(formatBytes(2048)).toBe('2 KB');
  });

  it('the startup check is a saved preference, on unless turned off', () => {
    expect(normalizePreferences(null).checkForUpdates).toBe(true);
    expect(normalizePreferences({ checkForUpdates: false }).checkForUpdates).toBe(false);
    expect(normalizePreferences({ checkForUpdates: 'yes' }).checkForUpdates).toBe(true);
  });
});
