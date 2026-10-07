import { effectiveTypeLine } from './replacements';
import { creatureTypeNames } from './creatureTypeEffects';
import { cardColors } from './colors';

// EDHREC cluster 354 — the creature an equip ability may target beyond "a
// creature you control": "Equip legendary creature {N}", a creature type
// ("Equip Wizard {1}", Wizard's Staff), and "Equip worthy {1}" (Mjölnir,
// Hammer of Thor: "A creature is worthy if it's a legendary non-Villain that's
// red and/or white"); EDHREC cluster 359 — a commander (Commander's Plate) and a
// planeswalker (Luxior, Giada's Gift).
export const equipHostAllowed = (effect, card, statics = null) => {
  if (!effect || !card) return !!card;
  const line = effectiveTypeLine(card, statics);
  if (effect.legendary && !/\blegendary\b/i.test(line)) return false;
  if (effect.commander && !card.isCommander) return false;
  if (effect.planeswalker && !/\bplaneswalker\b/i.test(line)) return false;
  if (effect.subtype && !creatureTypeNames(card, statics).includes(effect.subtype)) return false;
  if (effect.worthy) {
    const colors = cardColors(card, statics);
    if (!/\blegendary\b/i.test(line) || creatureTypeNames(card, statics).includes('Villain') || !(colors.has('red') || colors.has('white'))) return false;
  }
  return true;
};
