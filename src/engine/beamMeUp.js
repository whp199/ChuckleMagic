// EDHREC cluster 552 — beam me up (Star Trek): "Beam me up {3}{W} (You may
// cast this card from your graveyard for {3}{W} if you also return a creature
// you control to its owner's hand. Then exile this spell.)"
//
// Flashback's shape (abilities.js graveyardCastOptions) with web-slinging's
// second part: a graveyard route for the printed cost, exiled as the spell
// leaves the stack (`exileOnResolve`), whose additional cost is the return of
// a creature its caster controls, chosen like a sacrifice and paid as a
// return (kicker's `returnToHand`), so every seat's cost picker pays it. The
// spell keeps its own timing: a sorcery is cast from the graveyard as a
// sorcery. Scotty, Miracle Worker grants the route, at each spell's mana
// cost, during its controller's main phase. A leaf.

import { candidatesFor } from './abilityCosts';
import { effectiveStats } from './statics';
import { spellManaValue } from './delayedMana';
import { zoneKey } from './seats';
import { normalizeStep } from './phases';

const BEAM_LINE = /^beam me up\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Is this printed line a beam me up line (the compiler and the coverage report)? */
export const isBeamMeUpLine = line => BEAM_LINE.test(stripReminder(line));

/** The printed beam me up cost, or null. */
export const beamMeUpCostOf = (card) => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = BEAM_LINE.exec(stripReminder(line));
    if (m) return m[1].replace(/\s+/g, '');
  }
  return null;
};

export const BEAM_MODE = 'printed-beam-me-up';
const returnAtom = () => ({ kind: 'sacrifice', self: false, count: 1, filter: 'creature', returnToHand: true, beamMeUp: true });

/** The graveyard route (graveyardCastOptions) for a card that prints it, or null. */
export const beamMeUpOption = (card, parseManaCost) => {
  const cost = beamMeUpCostOf(card);
  return cost && /\b(?:instant|sorcery)\b/i.test(card?.typeLine || '')
    ? { id: BEAM_MODE, keyword: 'beam me up', cost: parseManaCost(cost), exileOnResolve: true, alternative: true, additionalCosts: [returnAtom()] } : null;
};

// Scotty, Miracle Worker: "During your main phase, each card in your
// graveyard has beam me up. The beam me up cost is equal to that spell's mana
// cost. Scotty can't be beamed up to cast a spell this way." (Only instants
// and sorceries, its reminder says; the creature returned is another one.)
const GRANT_LINE = /^during your main phase, each card in your graveyard has beam me up\. the beam me up cost is equal to that spell['’]s mana cost\. .+? can['’]t be beamed up to cast a spell this way\.?$/i;
/** Is this printed line Scotty's grant (the compiler and the coverage report)? */
export const isBeamMeUpGrantLine = line => GRANT_LINE.test(stripReminder(line));

/**
 * The route Scotty grants `side` for an instant or sorcery card in its
 * graveyard during its own main phase — the card's mana cost, a creature
 * other than the granting one returned — or null. `active` says whether a
 * source still has its abilities.
 */
export const grantedBeamMeUpOption = (card, state, side, parseManaCost, active = () => true) => {
  if (!state || !side || !card?.manaCost || !/\b(?:instant|sorcery)\b/i.test(card.typeLine || '') || state.activePlayer !== side ||
      !['main1', 'main2'].includes(normalizeStep(state.currentPhase))) return null;
  const grantors = (state[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut && !c.faceDown &&
    String(c.rulesText || '').split('\n').some(isBeamMeUpGrantLine) && active(c));
  return grantors.length ? { id: 'granted-beam-me-up', keyword: 'beam me up', cost: parseManaCost(card.manaCost), exileOnResolve: true, alternative: true,
    sourceName: grantors[0].name, additionalCosts: [{ ...returnAtom(), exceptIds: grantors.map(c => c.instanceId) }] } : null;
};

/** Is this graveyard route beam me up's, printed or granted? */
export const isBeamMeUpMode = mode => mode === BEAM_MODE || mode === 'granted-beam-me-up';

/**
 * The engine seats' return: never a commander, a nontoken creature before a
 * token (a returned token is gone) and a token only at 1 power or less, then
 * the cheapest to cast again, then the least power. Null when none qualifies.
 */
export const bestBeamMeUpReturn = (card, state, side, atom = returnAtom()) => {
  const power = c => Number(effectiveStats(state, c).power) || 0;
  const mv = c => spellManaValue({ ...c, xValue: 0 }) || 0;
  return (state ? candidatesFor(state, side, atom, card) : []).filter(c => !c.isCommander && (!c.isToken || power(c) <= 1))
    .sort((a, b) => Number(!!a.isToken) - Number(!!b.isToken) || mv(a) - mv(b) || power(a) - power(b))[0] || null;
};
