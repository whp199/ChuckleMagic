// EDHREC cluster 219 — reconfigure (CR 702.151): "[Cost]: Attach this
// permanent to another target creature you control. Activate only as a
// sorcery." and "[Cost]: Unattach this permanent. Activate only if it's
// attached to a creature and only as a sorcery." While it is attached it is
// an Equipment that is not a creature (CR 702.151b).
//
// The not-a-creature part is a STAMP, as earthbend's is (engine/earthbend.js):
// attaching writes the type line without Creature and records the printed
// line in `reconfiguredOf`; detaching (equipment.js detachEquipment, every
// unattach path and the orphan sweep) and any zone change (modalFaces.js
// restoreModalFront, mutations.js freshOnEntry) put it back.
//
// A leaf: equipment.js, modalFaces.js and mutations.js import it.
import catalog from './creatureTypes.json';

export const hasReconfigure = card => (card?.keywords || []).some(k => String(k).toLowerCase() === 'reconfigure') ||
  /(?:^|\n)reconfigure\s*[—-]?\s*\{/i.test(String(card?.rulesText || ''));

// Its creature subtypes go with the card type (CR 205.1a): Lizard Blades is an
// Artifact — Equipment then, and no Lizard.
const CREATURE_WORDS = new Set(catalog.types.map(t => t.toLowerCase()));
const withoutCreature = line => {
  const text = String(line || '');
  const dash = text.search(/\s[—–]\s|—/);
  const head = dash === -1 ? text : text.slice(0, dash);
  const kept = dash === -1 ? [] : text.slice(dash).split(/\s+/).filter(w => w && !/^[—–]$/.test(w) && !CREATURE_WORDS.has(w.toLowerCase()));
  const tail = kept.length ? ` — ${kept.join(' ')}` : '';
  return `${head.split(/\s+/).filter(w => w && !/^creature$/i.test(w)).join(' ')}${tail}`;
};

/** The reconfigured Equipment attached: not a creature, recorded once. */
export const stampReconfigured = card => {
  if (!hasReconfigure(card) || card.reconfiguredOf || !/\bcreature\b/i.test(card.typeLine || '')) return card;
  return { ...card, reconfiguredOf: { typeLine: card.typeLine }, typeLine: withoutCreature(card.typeLine) };
};

/** The card with its creature type line back (a no-op without a stamp). */
export const restoreReconfigured = card => {
  if (!card?.reconfiguredOf) return card;
  const clean = { ...card, typeLine: card.reconfiguredOf.typeLine };
  delete clean.reconfiguredOf;
  return clean;
};
