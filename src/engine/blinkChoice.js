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

/**
 * What an engine seat blinks out of the legal targets: its own permanent whose
 * entry fires again, else an opponent's token (it does not come back), else —
 * only when the text demands a target — an opponent's permanent that gains
 * nothing by entering, and at last whatever is legal.
 */
export const chooseBlinkTarget = ({ own = [], theirs = [], mustChoose = false }) => {
  const worth = c => spellManaValue({ ...c, xValue: 0 }) + (Number(c.power) || 0);
  const best = list => [...list].filter(c => !c.phasedOut).sort((a, b) => worth(b) - worth(a))[0] || null;
  const chosen = bestBlinkTarget(own) || best(theirs.filter(c => c.isToken));
  if (chosen || !mustChoose) return chosen;
  return best(theirs.filter(c => !entersAgain(c))) || [...own].filter(c => !c.isToken).sort((a, b) => worth(a) - worth(b))[0] || best(theirs) || best(own);
};
