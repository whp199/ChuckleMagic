// src/services/savedMatch.js — what the app says about the one saved match, and
// when it has to ask first (0.101.0).
//
// There is one slot. Starting a match empties it, and "Start match" is the
// largest button on the home screen, so one click used to end a long game
// without a word. A save this version cannot open — made by a newer one, or
// damaged — was worse: the screen said nothing at all, and the same click
// deleted it. The answers of `readMatch` (matchPersistence.js) are put into
// words here, in one place, and nothing here touches storage or the screen.

import { storageAdvice } from './savedData';

const NONE = { status: 'none' };

/**
 * What is known about the saved match after reading it again. A damaged save is
 * moved aside by the read that finds it, so the read after that finds nothing;
 * the player has still not been told, so the finding stands until the slot is
 * cleared (`null`) or holds a match again.
 */
export const keepFinding = (before, now) => (now.status === 'none' && before?.status === 'unreadable' ? before : now);

const madeBy = ({ version }) => (version ? `ChuckleMagic ${version}` : 'a newer version of ChuckleMagic');

/**
 * The home screen's line about a save that cannot be resumed, `{ title, text }`,
 * or null. `retry` when reading it again may be all it takes.
 */
export const savedMatchProblem = (saved) => {
  if (saved?.status === 'newer') {
    return {
      title: 'Your saved match is from a newer version',
      text: `It was saved by ${madeBy(saved)}, and this version cannot open it. Update ChuckleMagic to resume it. It has not been changed.`
    };
  }
  if (saved?.status === 'unreadable') {
    const title = 'Your saved match could not be read';
    return saved.damaged
      ? { title, text: 'The file is damaged and there is no good backup, so this match cannot be resumed.' }
      : { title, text: `It has not been changed. ${storageAdvice(saved.error)}`, retry: true };
  }
  return null;
};

const turnOf = ({ gameState }) => (gameState?.turnNumber ? ` (turn ${gameState.turnNumber})` : '');

/** The question to ask before a new match takes the slot, or null when nothing is in it. */
export const replaceQuestion = (saved) => {
  const which = {
    ready: () => `your match in progress${turnOf(saved)}`,
    newer: () => `the saved match from ${madeBy(saved)}`,
    unreadable: () => 'the saved match that could not be read'
  }[(saved || NONE).status];
  return which ? `Start a new match? This deletes ${which()}. This cannot be undone.` : null;
};

/**
 * Whether a new match may start. Reads the slot as it is NOW — the home screen
 * may not have finished looking when the button is pressed — and asks when there
 * is something in it. `{ start, saved }`; nothing is changed either way.
 */
export const mayStartMatch = async ({ before, readMatch, ask }) => {
  const saved = keepFinding(before, await readMatch());
  const question = replaceQuestion(saved);
  return { start: !question || Boolean(ask(question)), saved };
};

/**
 * Tells the player when the match stops being saved. An autosave runs every few
 * seconds and nobody waits for it, so a full disk went unnoticed until the match
 * was gone. Said at once, again every two minutes for as long as it lasts, and
 * once more when it is over. `say(text, kind)` is the toast.
 */
export const createSaveReporter = (say, { now = Date.now, every = 120000 } = {}) => {
  let saidAt = null;
  return (result) => {
    if (result?.ok) {
      if (saidAt !== null) say('Your match is being saved again.', 'success');
      saidAt = null;
      return;
    }
    if (saidAt !== null && now() - saidAt < every) return;
    saidAt = now();
    say(`Your match is not being saved. If you close ChuckleMagic now, your latest moves are lost. ${storageAdvice(result?.error)}`, 'warn');
  };
};
