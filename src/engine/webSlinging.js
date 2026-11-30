// EDHREC cluster 552 — web-slinging (Marvel's Spider-Man): "Web-slinging {U}
// (You may cast this spell for {U} if you also return a tapped creature you
// control to its owner's hand.)"
//
// Sneak's shape without its window (engine/sneak.js): an alternative cost
// with a second, non-mana part, cast whenever the spell could be cast. A cast
// that takes it is stamped `webSlung`, pays the web-slinging cost in place of
// its mana cost, and adds the return of a tapped creature its caster
// controls to its other cast costs (additionalCastCosts), chosen like a
// sacrifice and paid as a return. The cast records the returned creature as
// it last existed (`webSlingReturned`, castPayment.js) for "he enters with X
// +1/+1 counters on him, where X is the mana value of the returned creature"
// (Scarlet Spider, Ben Reilly); the permanent it becomes keeps the stamp for
// "When Spiders-Man enters, if they were cast using web-slinging, …". A leaf
// over the cost helpers.

import { candidatesFor } from './abilityCosts';
import { effectiveStats } from './statics';
import { zoneKey } from './seats';
import { spellManaValue } from './delayedMana';
import { cardColors } from './colors';

const WEB_LINE = /^web-slinging\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Is this printed line a web-slinging line (the compiler and the coverage report)? */
export const isWebSlingingLine = line => WEB_LINE.test(stripReminder(line));

// Amazing Spider-Man (Peter Parker's back face): "Each legendary spell you
// cast that's one or more colors has web-slinging {G}{W}{U}."
const GRANT_LINE = /^each legendary spell you cast that['’]s one or more colors has web-slinging ((?:\{[^}]+\})+)\.?$/i;
/** Is this printed line that grant (the compiler and the coverage report)? */
export const isWebSlingingGrantLine = line => GRANT_LINE.test(stripReminder(line));
const symbols = cost => String(cost || '').match(/\{[^}]+\}/g) || [];
const manaValueOf = cost => symbols(cost).reduce((n, sym) => n + (/^\{\d+\}$/.test(sym) ? Number(sym.slice(1, -1)) : /^\{[XYZ]\}$/i.test(sym) ? 0 : 1), 0);

/**
 * The web-slinging cost `side` may cast `card` for: the printed one, or the
 * one a permanent it controls grants a legendary colored spell, the cheaper
 * when it has both — or null.
 */
export const webSlingingCostOf = (card, state = null, side = null) => {
  if (!card || card.castFaceDown) return null;
  let printed = null;
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = WEB_LINE.exec(stripReminder(line));
    if (m) { printed = m[1].replace(/\s+/g, ''); break; }
  }
  const granted = state && side && /\blegendary\b/i.test(card.typeLine || '') && cardColors(card).size > 0
    ? (state[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut && !c.faceDown)
      .flatMap(c => String(c.rulesText || '').split('\n').map(line => GRANT_LINE.exec(stripReminder(line))?.[1]).filter(Boolean))
      .sort((a, b) => manaValueOf(a) - manaValueOf(b))[0] || null : null;
  return printed && granted ? (manaValueOf(granted) < manaValueOf(printed) ? granted : printed) : printed || granted;
};

const returnAtom = () => ({ kind: 'sacrifice', self: false, count: 1, filter: 'creature', returnToHand: true, tappedOnly: true, webSlinging: true });

/** The tapped creatures `side` could return to cast `card` by web-slinging. */
export const webSlingingCandidates = (card, state, side) => state
  ? candidatesFor(state, side, returnAtom(), card).filter(c => c.instanceId !== card?.instanceId) : [];

/**
 * May `side` cast `card` for its web-slinging cost — from its hand (a
 * commander's from the command zone is not offered), a tapped creature to
 * return? The mana and the timing are the cast's own questions.
 */
export const webSlingingAvailable = (card, state, side) => !!webSlingingCostOf(card, state, side) && !!state &&
  (state[zoneKey(side, 'Hand')] || []).some(c => c.instanceId === card.instanceId) && webSlingingCandidates(card, state, side).length > 0;

/** The cast atoms a web-slung cast adds (additionalCastCosts): the returned creature. */
export const webSlingingCastAtoms = card => card?.webSlung ? [returnAtom()] : [];

/**
 * The engine seats' return: never a commander, a nontoken creature before a
 * token (a returned token is gone) and a token only at 1 power or less, then
 * the cheapest to cast again, then the least power.
 */
export const bestWebSlingingReturn = (card, state, side) => {
  const power = c => Number(effectiveStats(state, c).power) || 0;
  const mv = c => spellManaValue({ ...c, xValue: 0 }) || 0;
  return webSlingingCandidates(card, state, side).filter(c => !c.isCommander && (!c.isToken || power(c) <= 1))
    .sort((a, b) => Number(!!a.isToken) - Number(!!b.isToken) || mv(a) - mv(b) || power(a) - power(b))[0] || null;
};

/** The returned creature's record a cast carries to its permanent (Scarlet Spider). */
export const webSlingReturnedRecord = card => card ? { name: card.name, manaValue: spellManaValue({ ...card, xValue: 0 }) || 0 } : null;

const SAVE_LINE = /^(?:[A-Z][\w' ]+ — )?If ([A-Z][\w ,'-]*?) was cast using web-slinging, (?:he|she|it|they) enters? with X \+1\/\+1 counters on (?:him|her|it|them), where X is the mana value of the returned creature\.?$/;
/** Scarlet Spider's "Sensational Save — If … was cast using web-slinging, he enters with X +1/+1 counters …" line. */
export const isWebSlingingEntryLine = line => SAVE_LINE.test(stripReminder(line));
/** The +1/+1 counters a web-slung permanent enters with: the returned creature's mana value, when it prints that line. */
export const webSlingingEntryCounters = card => card?.webSlung && card.webSlingReturned &&
  String(card.rulesText || '').split('\n').some(isWebSlingingEntryLine) ? Math.max(0, Number(card.webSlingReturned.manaValue) || 0) : 0;
