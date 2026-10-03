// EDHREC clusters 264/266 — which creature an engine seat blinks when the
// choice is its own ("up to one target creature you own", Sword of Hearth
// and Home; "up to one other target creature you control", Thassa,
// Deep-Dwelling): the most valuable one with an ability that fires as it
// enters, never a token (it would cease to exist), or none at all.
import { compileAbilities } from './abilities';
import { spellManaValue } from './delayedMana';

const entersAgain = (card) => compileAbilities(card).some(a => a.kind === 'triggered' &&
  /\benters\b/i.test(a.trigger || '') && !/\banother\b|\bland\b|\bopponent\b/i.test(a.trigger || ''));

export const bestBlinkTarget = (cards) => [...(cards || [])]
  .filter(c => c && !c.isToken && !c.phasedOut && entersAgain(c))
  .sort((a, b) => spellManaValue({ ...b, xValue: 0 }) - spellManaValue({ ...a, xValue: 0 }))[0] || null;
