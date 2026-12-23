// What the app says about the saved match, and when it asks before replacing
// it (services/savedMatch.js, 0.101.0 — finding A-9).
import { describe, expect, it, vi } from 'vitest';
import { createSaveReporter, keepFinding, mayStartMatch, replaceQuestion, savedMatchProblem } from '../savedMatch';

const NONE = { status: 'none' };
const READY = { status: 'ready', gameState: { turnNumber: 7 } };
const NEWER = { status: 'newer', version: '1.4.0' };
const DAMAGED = { status: 'unreadable', damaged: true, error: 'x' };
const LOCKED = { status: 'unreadable', damaged: false, error: 'Could not read save: EBUSY: locked' };

describe('starting a match over a saved one', () => {
  const start = (before, now, says) => {
    const ask = vi.fn(() => says);
    return mayStartMatch({ before, readMatch: async () => now, ask }).then(answer => ({ ...answer, asked: ask.mock.calls.map(([question]) => question) }));
  };

  it('does not ask when the slot is empty', async () => {
    for (const before of [undefined, null, NONE]) expect(await start(before, NONE, false)).toEqual({ start: true, saved: NONE, asked: [] });
  });

  it('asks once when there is a match in it, and takes no for an answer', async () => {
    expect(await start(READY, READY, false)).toEqual({ start: false, saved: READY, asked: ['Start a new match? This deletes your match in progress (turn 7). This cannot be undone.'] });
    expect((await start(READY, READY, true)).start).toBe(true);
  });

  it('asks even when the home screen had not finished looking', async () => {
    const answer = await start(undefined, READY, false);
    expect(answer).toMatchObject({ start: false, saved: READY });
    expect(answer.asked).toHaveLength(1);
  });

  it('asks about a match this version cannot open', async () => {
    expect((await start(null, NEWER, false)).asked).toEqual(['Start a new match? This deletes the saved match from ChuckleMagic 1.4.0. This cannot be undone.']);
    expect((await start(null, LOCKED, false)).start).toBe(false);
    // The read that found the damage moved the file aside: the next one finds nothing, and the player is still asked.
    expect((await start(DAMAGED, NONE, false)).asked).toEqual(['Start a new match? This deletes the saved match that could not be read. This cannot be undone.']);
  });

  it('has a question for a save with no turn or version in it', () => {
    expect(replaceQuestion({ status: 'ready', gameState: {} })).toBe('Start a new match? This deletes your match in progress. This cannot be undone.');
    expect(replaceQuestion({ status: 'newer', version: '' })).toMatch(/from a newer version of ChuckleMagic/);
    expect(replaceQuestion(null)).toBeNull();
    expect(replaceQuestion(undefined)).toBeNull();
  });
});

describe('the home screen\'s line', () => {
  it('is there for a save that cannot be resumed, and only then', () => {
    for (const fine of [undefined, null, NONE, READY]) expect(savedMatchProblem(fine)).toBeNull();
    expect(savedMatchProblem(NEWER).text).toBe('It was saved by ChuckleMagic 1.4.0, and this version cannot open it. Update ChuckleMagic to resume it. It has not been changed.');
    expect(savedMatchProblem(DAMAGED)).toEqual({ title: 'Your saved match could not be read', text: 'The file is damaged and there is no good backup, so this match cannot be resumed.' });
    expect(savedMatchProblem(LOCKED)).toMatchObject({ retry: true, text: expect.stringMatching(/^It has not been changed\. Another program/) });
  });

  it('keeps a damaged save on it until the slot is cleared or filled', () => {
    expect(keepFinding(DAMAGED, NONE)).toBe(DAMAGED);
    expect(keepFinding(DAMAGED, READY)).toBe(READY);
    expect(keepFinding(null, NONE)).toBe(NONE);
    expect(keepFinding(READY, NONE)).toBe(NONE);
    expect(keepFinding(undefined, DAMAGED)).toBe(DAMAGED);
  });
});

describe('an autosave that fails', () => {
  it('is said at once, again every two minutes, and once more when it is over', () => {
    const said = [];
    let clock = 0;
    const report = createSaveReporter((text, kind) => said.push([kind, text]), { now: () => clock });
    const full = { ok: false, error: 'Could not write save: ENOSPC' };
    report({ ok: true });
    expect(said).toEqual([]);
    report(full);
    report(full);
    clock = 119999;
    report(full);
    expect(said).toEqual([['warn', 'Your match is not being saved. If you close ChuckleMagic now, your latest moves are lost. There is no storage space left. Free some space, then try again.']]);
    clock = 120000;
    report(full);
    expect(said).toHaveLength(2);
    report({ ok: true });
    report({ ok: true });
    expect(said.slice(2)).toEqual([['success', 'Your match is being saved again.']]);
    report(full);
    expect(said).toHaveLength(4);
  });
});
