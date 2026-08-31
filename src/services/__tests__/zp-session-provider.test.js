// 0.7.16 ZP — the session practice fallback, and the data-loss path it opens.
//
// When the configured backend is unreachable the player is offered the built-in
// opponent so the match can continue. That choice is SESSION-scoped on purpose:
// written through `setAiConfig` it would persist, the next launch would silently
// run Practice Mode, and the home screen would report it as a deliberate choice
// — the same "the app did something and did not say so" defect this milestone
// exists to remove, relocated by one screen.
//
// THE HAZARD THIS FILE MAINLY EXISTS FOR: SetupWizard's hydration effect returns
// early on `provider === 'practice'`, and its own comment records that saving
// from the resulting blank form "would have overwritten the real key with ''".
// So if the wizard read the gameplay config while an override was active, the
// fallback would eat the player's API key. It reads the SAVED config instead,
// which closes that structurally rather than by remembering to clear.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

// aiConfig touches localStorage: give the node test env a simple stub, the same
// pattern as deckLibrary.test.js and matchPersistence.test.js. The import has to
// come AFTER the stub, because the module reads storage at call time but the
// legacy migration path can run on first read.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};

const {
  getAiConfig, getSavedAiConfig, setAiConfig,
  enableSessionPracticeMode, clearSessionProvider, isSessionPracticeMode
} = await import('../aiConfig');

const REAL = { provider: 'custom', apiKey: 'sk-real-key', baseUrl: 'http://localhost:1234/v1', model: 'gemma4' };

beforeEach(() => {
  localStorage.clear();
  clearSessionProvider();
  setAiConfig(REAL);
});
afterEach(() => { clearSessionProvider(); localStorage.clear(); });

describe('ZP — the override changes ROUTING, not the saved config', () => {
  it('is off by default', () => {
    expect(isSessionPracticeMode()).toBe(false);
    expect(getAiConfig().provider).toBe('custom');
  });

  it('gameplay sees practice; the SAVED config is untouched', () => {
    enableSessionPracticeMode();
    expect(isSessionPracticeMode()).toBe(true);
    expect(getAiConfig().provider).toBe('practice');
    expect(getSavedAiConfig()).toEqual(REAL);
  });

  it('NOTHING is written to storage — the next launch must not inherit it', () => {
    enableSessionPracticeMode();
    expect(JSON.parse(localStorage.getItem('ai_config'))).toEqual(REAL);
  });

  it('THE DATA-LOSS PATH: the wizard still sees the real key', () => {
    // SetupWizard hydrates from getSavedAiConfig(). If it read getAiConfig()
    // it would see 'practice', bail out of hydration, and offer a blank form
    // whose Save overwrites apiKey with ''.
    enableSessionPracticeMode();
    const forWizard = getSavedAiConfig();
    expect(forWizard.provider).not.toBe('practice');
    expect(forWizard.apiKey).toBe('sk-real-key');
    expect(forWizard.baseUrl).toBe('http://localhost:1234/v1');
    expect(forWizard.model).toBe('gemma4');
  });

  it('the override KEEPS the api key on the object it returns', () => {
    // Dropping it would make a later `setAiConfig(getAiConfig())` — a shape
    // this codebase already uses — destroy the key.
    enableSessionPracticeMode();
    expect(getAiConfig().apiKey).toBe('sk-real-key');
    expect(getAiConfig().baseUrl).toBe('http://localhost:1234/v1');
  });

  it('clearing restores the configured provider', () => {
    enableSessionPracticeMode();
    clearSessionProvider();
    expect(isSessionPracticeMode()).toBe(false);
    expect(getAiConfig()).toEqual(REAL);
  });

  it('a genuinely saved practice config is not confused with the override', () => {
    setAiConfig({ provider: 'practice', apiKey: '', baseUrl: '', model: '' });
    expect(getAiConfig().provider).toBe('practice');
    expect(isSessionPracticeMode()).toBe(false);   // deliberate choice, not a fallback
  });
});
