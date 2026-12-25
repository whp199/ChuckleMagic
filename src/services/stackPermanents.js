// 0.7.13 — identical permanents collapse into one stack, the way Arena does.
//
// Reported from a real board: four Zombie tokens each occupying a full card
// slot, on a battlefield that had already run out of room. Eighteen permanents
// on one side, and the redundant ones were the ones the player could most
// afford to see once. Widened from tokens to ANY permanent on the follow-up
// ask — "just like what MTG Arena does: stacking when possible any permanent to
// save screen space" — and lands are where most of that space actually is:
// five untapped Forests are five slots showing one fact.
//
// THE INVARIANT, written here the way reorderBattlefield.js writes its own:
//
//   A STACK IS A VIEW, NEVER A GAME OBJECT.
//
// Nothing here touches game state. `stackPermanents` takes the same array the
// lane was about to render and returns groups over it; every action the player
// takes resolves to exactly ONE member (`rep`), and the stack then splits by
// itself, because the field that changed is part of the key. There is no split
// code, no merge code, and no new state to keep in sync — which is the whole
// reason this is a pure function over the render input rather than a shape
// stored on the battlefield.
//
// THE KEY IS A DENYLIST AND MUST STAY ONE.
//
// Collapsing is SUBTRACTIVE — it removes something the player could see — and
// 0.7.12's corollary to the governing principle applies: for a subtractive
// operation, silence is the confident wrong answer. A field we forget to
// compare is a permanent we hide. So the key is "every field except
// instanceId", never "name, P/T, tapped, counters". A denylist can only ever
// OVER-split, which is the safe failure and looks exactly like today; an
// allowlist would silently merge a future `damageMarked` or `tempGrants`
// divergence and hide a real difference behind a count badge.
//
// Measured when this was written: four tokens minted in one CREATE_TOKEN batch
// differ in exactly ONE of fifteen keys, `instanceId`. And because every helper
// CardWidget calls is a pure function of `card` alone, two cards that are
// field-equal render pixel-identically — so collapsing them provably loses no
// rendered information. That argument is what licenses the widening past
// tokens: it was never about token-ness, it was about field equality.
//
// WHAT SPLITS A STACK, therefore: everything. Tapping one, attacking with one,
// a +1/+1 counter, marked damage, an until-end-of-turn grant, this turn's mints
// against last turn's (`summoningSickness`, and they re-merge at the untap
// step). Plus the one difference that is not on the card at all — an aura or
// Equipment pointing at it — which is why the host battlefield is a parameter.
//
// WHY NO STATICS IN THE KEY. `computeStatics` is not on the render path today,
// and this component re-renders on every hover. Putting a full board sweep
// there is a real performance hazard. It is also unnecessary: an anthem applies
// uniformly and correctly does not split, and the one per-instance divergence
// that does exist — an equipped member — is already excluded by the attachment
// clause below.

import { IDENTITY_FIELDS } from '../engine/identity';
import { normalizeCounters } from './rules';

/**
 * The identity a card stacks under, or null if it must stand alone.
 *
 * `battlefield` is the whole side, needed only to see attachments pointing AT
 * this card; `hosts`, when given, is what they point at.
 */
export const stackKey = (card, battlefield = [], hosts = null) => {
  if (!card) return null;

  // ANY permanent, not just tokens — and the denylist below is what makes that
  // safe rather than bold. The worry about real cards is that a player tracks
  // them individually (which Equipment is on which, which one is tapped, which
  // one is attacking); every one of those is a FIELD, so every one of them
  // splits the stack on its own. Two permanents that are equal in all fields
  // are interchangeable in the game as well as on screen — there is no
  // question a player can ask that would distinguish them.
  //
  // A commander splits for free: `isCommander` is a field.

  // A host is never collapsed: the attachment is a visible difference that
  // lives on the OTHER card, so no field on this one would reveal it.
  if (hosts ? hosts.has(card.instanceId) : (battlefield || []).some(c => c.attachedTo === card.instanceId)) return null;
  // EDHREC cluster 209 — a face-down permanent stands alone: whether two of
  // them would stack is itself a fact about their hidden fronts.
  if (card.faceDown && card.faceDownFront) return null;

  // The denylist is the IDENTITY FIELDS and nothing else — `instanceId`, and
  // since 0.8.5 `enteredAt`, the entry ordinal the legend rule stamps on every
  // arrival (it says WHEN a permanent came, never what it is; two tokens of
  // one mint always differ in it, and the 0.8.5 gate caught every stack on the
  // table splitting the day the ordinal appeared). The list lives in
  // src/engine/identity.js so the legend rule's "indistinguishable" and this
  // file's "identical" can never drift apart. `counters` is the single
  // deliberate normalisation, because `0`, `{}` and `{'+1/+1': 0}` are the
  // same game state written three ways.
  const rest = { ...card, counters: normalizeCounters(card) };
  IDENTITY_FIELDS.forEach(k => { delete rest[k]; });
  return JSON.stringify(rest);
};

/**
 * Group `cards` into render units, preserving the array order the player
 * arranged (0.7.3 S8) — a group takes the position of its FIRST member.
 *
 * Returns `[{ rep, members, count, key }]`. `rep` is the first member in array
 * order and is the card every interaction resolves against.
 */
export const stackPermanents = (cards, battlefield = []) => {
  const out = [];
  const byKey = new Map(), hosts = new Set((battlefield || []).map(c => c.attachedTo));
  for (const card of cards || []) {
    const key = stackKey(card, battlefield, hosts);
    if (key === null) {
      out.push({ rep: card, members: [card], count: 1, key: null });
      continue;
    }
    const existing = byKey.get(key);
    if (existing) {
      existing.members.push(card);
      existing.count += 1;
      continue;
    }
    const group = { rep: card, members: [card], count: 1, key };
    byKey.set(key, group);
    out.push(group);
  }
  return out;
};
