// EDHREC cluster 152 — a permanent's restrictions on ITSELF, read off its own
// printed sentence (Alexios, Deimos of Kosmos: "Alexios attacks each combat
// if able, can't be sacrificed, and can't attack its owner."):
//   "can't be sacrificed"   — the sacrifice pools (costs, edicts) never offer
//                             it, and a sacrifice named by id leaves it where
//                             it is (mutations.js MOVE_CARD);
//   "can't attack its owner" — its owner is no legal defending PLAYER for it
//                             (engine/attackers.js canAttackSeat); the owner's
//                             planeswalkers stay attackable.
// Only the card's OWN subject counts: an Equipment's "Equipped creature …
// can't be sacrificed" (Assault Suit) says it of another permanent. A card
// that lost its abilities carries no printed text (engine/vanilla.js), so it
// loses these with them.
import { selfNamesOf } from './cardNames';

const sentencesOf = card => String(card?.rulesText || '').replace(/\([^()]*\)/g, '')
  .split(/\n|(?<=\.)\s+/).map(s => s.trim()).filter(Boolean);

const isSelf = (card, subject) => {
  const p = String(subject || '').trim().toLowerCase().replace(/[‘’]/g, "'");
  return /^(?:this creature|this permanent|this artifact|~)$/.test(p) || selfNamesOf(card).some(n => n.toLowerCase() === p);
};

// "<subject> [other restrictions, ][and ]can't …" — the subject is the
// sentence's first words, the restriction one item of its list.
const restriction = phrase => new RegExp(`^(.+?) (?:[^.]*?, )?(?:and )?can['’]t ${phrase}\\b`, 'i');
const CANT_BE_SACRIFICED = restriction('be sacrificed');
const CANT_ATTACK_OWNER = restriction('attack its owner');

const saysOfItself = (card, re) => sentencesOf(card).some(s => {
  const m = s.match(re);
  return !!m && isSelf(card, m[1]);
});

export const cantBeSacrificed = card => !!card && saysOfItself(card, CANT_BE_SACRIFICED);
export const cantAttackItsOwner = card => !!card && saysOfItself(card, CANT_ATTACK_OWNER);

/** The sibling restrictions this module serves, for the claim that reads the list. */
export const SERVED_SELF_RESTRICTIONS = ["can't be sacrificed", "can't attack its owner"];
