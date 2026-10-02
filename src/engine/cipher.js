// EDHREC cluster 259 — cipher: "Cipher (Then you may exile this spell card
// encoded on a creature you control. Whenever that creature deals combat
// damage to a player, its controller may cast a copy of the encoded card
// without paying its mana cost.)"
//
// As the spell finishes resolving (mutations.js disposal), its card is
// exiled encoded on a creature its controller controls instead of going to
// the graveyard: the human picks the creature or declines (the card then goes
// to the graveyard as it would have), an engine seat encodes on the creature
// most likely to connect. The exiled card carries `encodedOn` — the creature's
// id and entry — so a creature that leaves the battlefield and returns is a
// new object with nothing encoded on it (CR 702.99c). When that creature
// deals combat damage to a player, a trigger (events.js) lets its controller
// cast a copy of the card for free through the resolution-cast window, as
// Isochron Scepter's copy is cast (resolution.js). A leaf.

import { zoneKey, seatsOf } from './seats';

const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();
const isCreatureLine = typeLine => /\bcreature\b/i.test(String(typeLine || ''));
const has = (card, word) => new RegExp(`\\b${word}\\b`, 'i').test(`${card?.rulesText || ''} ${(card?.keywords || []).join(' ')} ${(card?.permanentKeywords || []).join(' ')}`);

/** Does the card print cipher? */
export const printedCipher = card => String(card?.rulesText || '').split('\n').some(line => /^cipher\.?$/i.test(stripReminder(line)));

/** The creatures `controller` could encode the card on. */
export const cipherHostCandidates = (state, controller, typeLineOf = c => c.typeLine) =>
  (state?.[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut && isCreatureLine(typeLineOf(c)));

/**
 * An engine seat's creature: the one most likely to deal combat damage to a
 * player — unblockable, then flying, then menace or trample — and the
 * strongest among equals.
 */
export const bestCipherHost = (state, controller, typeLineOf, powerOf = c => Number(c.power) || 0) => {
  const evasion = c => /can't be blocked/i.test(c.rulesText || '') ? 3 : has(c, 'flying') ? 2 : has(c, 'menace') || has(c, 'trample') ? 1 : 0;
  return [...cipherHostCandidates(state, controller, typeLineOf)]
    .sort((a, b) => evasion(b) - evasion(a) || powerOf(b) - powerOf(a))[0] || null;
};

/** The exiled card, encoded on `host`. */
export const encodeOn = (card, host) => ({ ...card, encodedOn: { id: host.instanceId, enteredAt: host.enteredAt ?? null, name: host.name } });

/** Every card encoded on this creature as it is now (its id and its entry). */
export const encodedCardsOn = (state, creature) => !creature ? [] : seatsOf(state).flatMap(seat => state?.[zoneKey(seat, 'Exile')] || [])
  .filter(c => c.encodedOn?.id === creature.instanceId && (c.encodedOn.enteredAt ?? null) === (creature.enteredAt ?? null));

/** The cipher triggers of a creature that dealt combat damage to a player: one per encoded card. */
export const cipherTriggersFor = (state, event, makeId) => {
  if (event?.type !== 'combatDamageToPlayer' || !event.subject) return { state, items: [] };
  const items = encodedCardsOn(state, event.subject).map(encoded => ({
    instanceId: makeId('trigger'), controller: event.controller, isTrigger: true,
    card: { instanceId: makeId('trigger_card'), name: `${event.subject.name} — Cipher`, typeLine: 'Triggered Ability', isTrigger: true,
      originalCard: event.subject, cipherCast: { cardId: encoded.instanceId, name: encoded.name },
      rulesText: `You may cast a copy of "${encoded.name}" without paying its mana cost.` }
  }));
  return { state, items };
};
