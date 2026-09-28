// EDHREC cluster 171 — Umbra armor (formerly totem armor, CR 702.89): "If
// enchanted creature would be destroyed, instead remove all damage from it and
// destroy this Aura." A leaf the destruction points ask: a destroy instruction
// (mutations.js MOVE_CARD and DESTROY_ALL) and lethal damage (sba.js).
import { allOf } from './seats';

export const hasUmbraArmor = (card) => /(?:^|\n)(?:umbra|totem) armor\b/i.test(String(card?.rulesText || ''));

/** The umbra-armored Aura attached to `card`, or null. */
export const umbraArmorFor = (state, card) => allOf(state || {}, 'Battlefield')
  .find(a => a && !a.phasedOut && a.attachedTo === card?.instanceId && hasUmbraArmor(a)) || null;

/** The creature as the replacement leaves it: no damage marked. */
export const umbraSaved = (card) => ({ ...card, damageMarked: 0, damageDeathtouch: false });
