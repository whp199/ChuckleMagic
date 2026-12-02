// EDHREC cluster 561 — Haunt (CR 702.55):
// - On a creature permanent: "When this permanent is put into a graveyard from
//   the battlefield, exile it haunting target creature."
// - On an instant or sorcery spell: "When this spell is put into a graveyard
//   during its resolution, exile it haunting target creature." (Not if
//   countered, fizzled, or exiled instead of going to a graveyard.)
// - Linked tracking: the exiled card carries `haunting: { targetId,
//   targetEnteredAt, targetName, controller }`. When the haunted creature leaves
//   the battlefield, the link ends (CR 702.55c); if it died (put into a
//   graveyard from the battlefield), the haunting card's "When this creature
//   enters or the creature it haunts dies" / "When the creature this card
//   haunts dies" ability triggers from exile under its owner's control.
import { zoneKey, labelFor, findPermanent, liveSeats, asSeat } from './seats';
import { ownerOf } from './ownership';
import { effectiveTypeLine } from './replacements';
import { computeStatics, hasLostAllAbilities } from './statics';
import { canTarget } from './targeting';
import { compileAbilities, triggerTargetSpec } from './abilities';
import { applyMutations } from './mutations';

export const HAUNT_LINE_RE = /^haunt(?:\s*\([^)]*\))?\.?$/i;

/** True when `card` prints the Haunt keyword ability (excluding reminder-free name matches). */
export const hasHaunt = card => !!card && !card.isToken && (
  String(card.rulesText || '').split('\n').some(l => HAUNT_LINE_RE.test(l.trim())) ||
  (Array.isArray(card.keywords) && card.keywords.some(k => /^haunt$/i.test(String(k || '').trim())))
);

/** Trigger-condition matcher for Haunt's linked death trigger on creatures and spells. */
export const isHauntDiesTriggerCondition = text =>
  /^when (?:this creature enters or the creature it haunts dies|the creature this card haunts dies)$/i.test(String(text || '').trim());

/** Find the compiled triggered ability on `card` that fires when its haunted creature dies. */
export const hauntDiesAbilityOf = card => {
  if (!hasHaunt(card)) return null;
  return compileAbilities(card).find(a => a.kind === 'triggered' && isHauntDiesTriggerCondition(a.trigger)) || null;
};

/** Target spec for Haunt's exile trigger ("exile it haunting target creature"). */
export const hauntExileTargetSpec = (sourceCard = null) => ({
  zone: 'battlefield',
  hint: 'creature',
  label: 'creature to haunt',
  entryIdentity: true,
  sourceCard,
  legal: (card, statics) => /\bcreature\b/i.test(effectiveTypeLine(card, statics))
});

/** Build the Haunt exile trigger stack item for a dying creature or resolved instant/sorcery. */
export const makeHauntExileTrigger = (card, controller, makeId) => {
  const owner = ownerOf(card, controller);
  const seat = asSeat(controller, owner);
  return {
    instanceId: makeId('stack'),
    controller: seat,
    isTrigger: true,
    card: {
      instanceId: makeId('trigger'),
      owner,
      name: `${card.name} — Haunt`,
      typeLine: 'Triggered Ability',
      isTrigger: true,
      originalCard: card,
      hauntTrigger: { cardId: card.instanceId, owner, sourceName: card.name },
      rulesText: /\b(?:instant|sorcery)\b/i.test(card.typeLine || '')
        ? 'When this spell card is put into a graveyard after resolving, exile it haunting target creature.'
        : 'When this creature dies, exile it haunting target creature.'
    }
  };
};

/**
 * Trigger items raised when a creature permanent with Haunt dies (CR 702.55a).
 * Checks abilities on `beforeBattlefield` so a creature that lost all abilities
 * before dying does not trigger Haunt.
 */
export const hauntCreatureDeathTriggers = (state, deadCard, controller, beforeState, makeId) => {
  if (!deadCard || deadCard.isToken || !hasHaunt(deadCard)) return [];
  const before = beforeState ? findPermanent(beforeState, deadCard.instanceId)?.card : null;
  const statics = beforeState ? computeStatics(beforeState) : computeStatics(state);
  if (before && hasLostAllAbilities(statics, before)) return [];
  if (!/\bcreature\b/i.test(deadCard.lastKnownTypeLine || effectiveTypeLine(before || deadCard, statics))) return [];
  return [makeHauntExileTrigger(deadCard, controller, makeId)];
};

/**
 * Clear `haunting` links pointing to `departedCard` across all Exile zones, and
 * when `toGraveyard` is true (it died), return the "when the creature it haunts dies"
 * triggered abilities from those haunting cards in Exile.
 */
export const hauntLinkedTriggersForDeparture = (state, departedCard, subjectController, toGraveyard, makeId) => {
  if (!departedCard?.instanceId) return { state, items: [] };
  const targetEnteredAt = departedCard.enteredAt ?? null;
  let next = state;
  const items = [];
  for (const seat of liveSeats(state)) {
    const exKey = zoneKey(seat, 'Exile');
    const pile = next[exKey] || [];
    let changed = false;
    const updatedPile = pile.map(exiled => {
      const h = exiled.haunting;
      if (!h || h.targetId !== departedCard.instanceId || (h.targetEnteredAt ?? null) !== targetEnteredAt) return exiled;
      changed = true;
      const clean = { ...exiled };
      delete clean.haunting;
      if (toGraveyard) {
        const ability = hauntDiesAbilityOf(exiled);
        if (ability) {
          const triggerController = ownerOf(exiled, h.controller || seat);
          const triggerAbility = { ...ability, hauntedDies: true };
          items.push({
            instanceId: makeId('stack'),
            controller: triggerController,
            isTrigger: true,
            card: {
              instanceId: makeId('trigger'),
              owner: triggerController,
              name: `${exiled.name} — Haunted Creature Dies`,
              typeLine: 'Triggered Ability',
              isTrigger: true,
              originalCard: exiled,
              ability: triggerAbility,
              rulesText: ability.raw || exiled.rulesText
            },
            triggerContext: {
              eventType: 'hauntedDies',
              subjectController,
              subject: departedCard,
              sourceLastKnown: exiled
            }
          });
        }
      }
      return clean;
    });
    if (changed) next = { ...next, [exKey]: updatedPile };
  }
  return { state: next, items };
};

/**
 * Resolve a Haunt exile trigger (`item.card.hauntTrigger`).
 * Exiles the haunting card from its owner's graveyard haunting the target
 * creature, if both are still in their expected zones/objects.
 */
export const resolveHauntExile = (state, item, ctx = {}) => {
  const ht = item?.card?.hauntTrigger;
  if (!ht) return { handled: false };
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  if (item.countered) {
    return { handled: true, state: { ...popped, logHistory: [...(popped.logHistory || []), `[Haunt] "${ht.sourceName}" haunt trigger was countered.`] } };
  }
  const targetHit = item.targetCardId ? findPermanent(popped, item.targetCardId) : null;
  const statics = computeStatics(popped);
  const spec = hauntExileTargetSpec(item.card.originalCard || item.card);
  const targetOk = !!targetHit && !targetHit.card.phasedOut &&
    (item.targetEnteredAt === undefined || (targetHit.card.enteredAt ?? null) === item.targetEnteredAt) &&
    spec.legal(targetHit.card, statics, popped) &&
    canTarget(item.card.originalCard || item.card, item.controller, targetHit.card, targetHit.seat, statics);
  if (!targetOk) {
    return {
      handled: true,
      state: {
        ...popped,
        logHistory: [...(popped.logHistory || []), `[Fizzle] "${ht.sourceName}" haunt trigger has no legal target creature.`]
      }
    };
  }
  const graveKey = zoneKey(ht.owner, 'Graveyard');
  const grave = popped[graveKey] || [];
  const inGrave = grave.find(c => c.instanceId === ht.cardId);
  if (!inGrave) {
    return {
      handled: true,
      state: {
        ...popped,
        logHistory: [...(popped.logHistory || []), `[Haunt] "${ht.sourceName}" is no longer in ${labelFor(ht.owner)}'s graveyard — nothing is exiled.`]
      }
    };
  }
  const exKey = zoneKey(ht.owner, 'Exile');
  const moved = applyMutations({
    ...popped,
    logHistory: [...(popped.logHistory || []), `[Haunt] "${inGrave.name}" is exiled haunting "${targetHit.card.name}".`]
  }, [{ type: 'MOVE_CARD', cardId: ht.cardId, to: 'exile' }], item.controller, { ...ctx, resolvingCard: null });
  const stamped = (moved[exKey] || []).map(c => c.instanceId === ht.cardId
    ? {
      ...c,
      haunting: {
        targetId: targetHit.card.instanceId,
        targetEnteredAt: targetHit.card.enteredAt ?? null,
        targetName: targetHit.card.name,
        controller: ht.owner
      }
    }
    : c);
  return { handled: true, state: { ...moved, [exKey]: stamped } };
};

/** Helper for coverage-report: true when a trigger is Haunt's linked-death ability. */
export const hauntTriggerTargetSpec = (ability, source) =>
  isHauntDiesTriggerCondition(ability?.trigger) ? triggerTargetSpec(ability, source) : null;
