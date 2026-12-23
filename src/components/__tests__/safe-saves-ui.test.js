// What the home screen shows when something saved cannot be read, and that
// Start match asks before it writes anything (0.101.0). Rendered to static
// markup; the clicks are in scripts/drive-safe-saves.mjs.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const store = new Map();
vi.stubGlobal('localStorage', {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); }
});

const { default: HomeScreen } = await import('../HomeScreen');
const { default: SavedDataNotice } = await import('../SavedDataNotice');
const { readSaved, savedDataNotices } = await import('../../services/savedData');
const { savedMatchProblem } = await import('../../services/savedMatch');

const home = (props) => renderToStaticMarkup(createElement(HomeScreen, {
  aiConfig: { provider: 'practice', apiKey: '' }, onOpenSetup() {}, onStart() {}, onResumeMatch() {}, onDiscardMatch() {}, savedMatch: null, ...props
}));
const buttons = (html) => [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map(([, words]) => words.trim());

beforeEach(() => {
  store.clear();
  savedDataNotices.get().forEach(one => savedDataNotices.dismiss(one.id));
});

describe('a saved match that cannot be resumed', () => {
  it('has a line of its own with a way out, and no Resume', () => {
    const newer = home({ savedMatchProblem: savedMatchProblem({ status: 'newer', version: '9.9.0' }) });
    expect(newer).toContain('data-cm-saved-match-problem');
    expect(newer).toContain('Your saved match is from a newer version');
    expect(newer).toContain('It was saved by ChuckleMagic 9.9.0, and this version cannot open it.');
    expect(buttons(newer)).toContain('Discard');
    expect(buttons(newer)).not.toContain('Try again');
    expect(newer).not.toContain('Resume match');
  });

  it('offers another try only when another try can help', () => {
    expect(buttons(home({ savedMatchProblem: savedMatchProblem({ status: 'unreadable', damaged: true }) }))).not.toContain('Try again');
    expect(buttons(home({ savedMatchProblem: savedMatchProblem({ status: 'unreadable', damaged: false, error: 'EBUSY' }) }))).toContain('Try again');
  });

  it('is not there when all is well', () => {
    expect(home({})).not.toContain('data-cm-saved-match-problem');
    expect(home({})).not.toContain('data-cm-saved-data');
  });
});

describe('the notices', () => {
  it('are on the home screen, all of them, and only its own on a smaller one', async () => {
    const broken = { ask: async () => ({ ok: false, damaged: true, kept: '/data/x.json' }), holds: () => true };
    await readSaved({ id: 'decks', key: 'a', ...broken });
    await readSaved({ id: 'rooms', key: 'b', ...broken });
    const seen = (html) => [...html.matchAll(/data-cm-saved-data="([^"]+)"/g)].map(([, what]) => what);
    expect(seen(home({}))).toEqual(['decks:damaged', 'rooms:damaged']);
    expect(seen(renderToStaticMarkup(createElement(SavedDataNotice, { only: ['decks'] })))).toEqual(['decks:damaged']);
  });
});

describe('Start match', () => {
  const source = readFileSync(new URL('../HomeScreen.jsx', import.meta.url), 'utf8');

  it('asks before the first thing it writes', () => {
    const body = source.slice(source.indexOf('const handleStart = async'), source.indexOf('const startOnce = async'));
    const asks = body.indexOf('if (!await confirmStart()) return;');
    expect(asks).toBeGreaterThan(0);
    for (const write of ['localStorage.setItem', 'rememberDeck(', 'onStart(']) {
      expect(body.indexOf(write), write).toBeGreaterThan(asks);
    }
  });

  it('is told what is in the slot by the app, which asks in its own words', () => {
    const app = readFileSync(new URL('../../App.jsx', import.meta.url), 'utf8');
    expect(app).toContain('confirmStart={confirmStartMatch}');
    expect(app).toMatch(/mayStartMatch\(\{ before: saved, readMatch, ask: question => window\.confirm\(question\) \}\)/);
  });
});
