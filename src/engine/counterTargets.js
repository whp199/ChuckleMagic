import { spellManaValue } from './delayedMana';
import { zoneKey, seatOfPermanent, findPermanent } from './seats';
import { cardColors } from './colors';

export const withinControllerGraveyard = (state, card, controller = null) => {
  if (!state || !card) return false;
  const side = controller || seatOfPermanent(state, card.instanceId);
  return !!side && spellManaValue(controller ? card : { ...card, xValue:0 }) <= (state[zoneKey(side, 'Graveyard')] || []).length;
};

// EDHREC cluster 130 — everything a stack item aims at: its targets, each
// mode's target, each damage target.
const aimedIdsOf = (item) => {
  const ids = new Set();
  const push = id => { if (id !== null && id !== undefined && id !== '') ids.add(id); };
  (item?.targetCardIds || []).forEach(push);
  (item?.targetGroups || []).forEach(g => push(g?.targetId));
  (item?.modeTargets || []).forEach(t => push(t?.targetId));
  (item?.damageTargets || []).forEach(t => push(t?.targetId));
  push(item?.targetCardId);
  return [...ids];
};

export const matchesCounterFilter = (item, filter = { any:true }, state = null, counterController = null) => {
  const card = item?.card || {};
  const ability = !!(item?.isAbility || item?.isTrigger || card.isAbility || card.isTrigger || /^(?:Activated|Triggered) Ability$/i.test(card.typeLine || ''));
  if (filter.abilityOnly) return ability;
  // EDHREC cluster 130 — "spell that targets you" (Dawn Charm) and "spell that
  // targets a permanent you control" (Rebuff the Wicked): unanswerable without
  // the countering player, so no. EDHREC cluster 182 — asked of an ability
  // too when the filter admits abilities (Siren Stormtamer).
  if (filter.targetsController || filter.targetsControllerPermanent) {
    if (!counterController || !state) return false;
    const ids = aimedIdsOf(item);
    if (filter.targetsController && !ids.includes(counterController)) return false;
    if (filter.targetsControllerPermanent && !ids.some(id => seatOfPermanent(state, id) === counterController)) return false;
  }
  // EDHREC cluster 182 — Siren Stormtamer: "targets you or a creature you control".
  if (filter.targetsYouOrCreature) {
    if (!counterController || !state) return false;
    const ids = aimedIdsOf(item);
    if (!ids.includes(counterController) && !ids.some(id => {
      const hit = findPermanent(state, id);
      return hit && hit.seat === counterController && /\bcreature\b/i.test(String(hit.card.typeLine || ''));
    })) return false;
  }
  // EDHREC cluster 311 — Spider-Sense counters triggered abilities only.
  if (ability) return !!filter.allowAbilities || (!!filter.allowTriggered && !!(item?.isTrigger || card.isTrigger || /^Triggered Ability$/i.test(card.typeLine || '')));
  // EDHREC cluster 311 — Tale's End's legendary spell, Frontline Medic's {X}.
  if (filter.legendary && !/\blegendary\b/i.test(card.typeLine || '')) return false;
  if (filter.hasX && !/\{X\}/i.test(card.manaCost || '')) return false;
  // EDHREC cluster 311 — Spellstutter Sprite: mana value no more than the
  // creatures of a type its controller controls (a changeling is every type).
  if (filter.mvMaxSubtype) {
    if (!state || !counterController) return false;
    const typed = new RegExp(`\\b${filter.mvMaxSubtype}\\b`, 'i');
    const count = (state[zoneKey(counterController, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(c.typeLine || '') &&
      (typed.test(c.typeLine || '') || /(?:^|\n)changeling\b/i.test(c.rulesText || '') || (c.keywords || []).some(k => /^changeling$/i.test(k)))).length;
    if (spellManaValue(card) > count) return false;
  }
  if (filter.color && !cardColors(card).has(filter.color)) return false;
  // EDHREC cluster 130 — "multicolored spell" (Null Elemental Blast),
  // "monocolored", "colorless".
  if (filter.colorCount) {
    const n = cardColors(card).size;
    if (filter.colorCount === 'multicolored' ? n < 2 : filter.colorCount === 'monocolored' ? n !== 1 : n !== 0) return false;
  }
  if (filter.controllerGraveyardCap && !withinControllerGraveyard(state, card, item.controller)) return false;
  // EDHREC cluster 528 — Kozilek, the Great Distortion: "with mana value X",
  // X the mana value of the card its cost discards. The target is chosen
  // before that cost is paid (CR 602.2b), so a spell is a legal target while
  // the activator's hand holds a card of exactly its mana value; the
  // activation then binds X, and the counter applies with that number.
  if (filter.mvExact === 'X') {
    if (!filter.mvFromDiscard || !state || !counterController) return false;
    const mv = spellManaValue(card);
    if (!(state[zoneKey(counterController, 'Hand')] || []).some(c => spellManaValue({ ...c, xValue: 0 }) === mv)) return false;
  }
  // EDHREC — "spell with mana value N" (Mental Misstep): an exact mana value.
  else if (filter.mvExact !== undefined && spellManaValue(card) !== filter.mvExact) return false;
  // EDHREC cluster 177 — "with mana value 4 or greater" (Disdainful Stroke).
  if (filter.mvMin !== undefined && spellManaValue(card) < filter.mvMin) return false;
  if (filter.mvMax !== undefined && spellManaValue(card) > filter.mvMax) return false;
  // EDHREC cluster 248 — Wash Away: "spell that wasn't cast from its owner's
  // hand" (a copy was not cast at all).
  if (filter.notCastFromHand && item?.castFrom === 'hand' && !card.isCopy) return false;
  if (filter.any) return true;
  const typeLine = String(card.typeLine || '').toLowerCase();
  if (filter.include) return filter.include.some(t => typeLine.includes(t));
  if (filter.exclude) return !filter.exclude.some(t => typeLine.includes(t));
  return true;
};

export const counterTargetSpec = (ability, excludeStackId = null) => {
  const effects = ability?.effects || [];
  // EDHREC — the counter-unless-pay tax aims the same way; its rung decides.
  const counters = effects.filter(e => ['counterSpell', 'counterUnlessPay'].includes(e.kind));
  if (counters.length !== 1 || counters[0].optional) return null;
  // What else the text does with it ("You gain 3 life", "Its controller creates
  // two Treasure tokens") changes nothing about what it may be aimed at
  // (CR 601.2c, 602.2b, 603.3d).
  // A mode with more to it stays unread: nobody would shut it without a target (CR 700.2b).
  if (effects.length !== 1 && !['spell', 'activated', 'loyalty', 'triggered'].includes(ability.kind)) return null;
  return stackSpellSpec(counters[0].filter, counters[0].filterText || 'spell', excludeStackId);
};

/** A target on the stack that `filter` admits, asked of a stack object or of a spell's card. */
export const stackSpellSpec = (filter, hint, excludeStackId = null) => ({ zone:'stack', hint, excludeStackId, counterFilter:filter,
  legal:(item, _statics, state, controller = null) => matchesCounterFilter(item?.card ? item : { card:item }, filter, state, controller) });
