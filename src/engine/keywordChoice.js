// EDHREC cluster 463 — a keyword of the controller's choice, granted until end
// of turn: Orcish Medicine ("Target creature gains your choice of lifelink or
// indestructible until end of turn. Amass Orcs 1.") and Angelic Skirmisher
// ("At the beginning of each combat, choose first strike, vigilance, or
// lifelink. Creatures you control gain that ability until end of turn.").
// A human is asked through the chooseOne request with each keyword's grant
// as its option; an engine seat takes indestructible for a target something
// on the stack aims at, and otherwise the first printed keyword.
import { findPermanent, zoneKey } from './seats';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';

const RIDERS = new Set(['amass', 'draw', 'scry', 'life']);

/** The choice first, then only riders that emit on their own. */
export const keywordChoiceShape = (abilities) => {
  const effects = (abilities || []).flatMap(a => a?.effects || []);
  if (!effects.length || effects[0].kind !== 'keywordChoice') return null;
  const riders = effects.slice(1);
  return riders.every(e => RIDERS.has(e.kind) && !e.target) ? { choice: effects[0], riders } : null;
};

/** Who gets the keyword: the source itself, the target (still there), or each creature its controller controls. */
export const keywordChoiceRecipients = (state, item, choice) => {
  if (choice.self) {
    const orig = item.card?.originalCard;
    const found = orig?.instanceId ? findPermanent(state, orig.instanceId) : null;
    return found && !found.card.phasedOut && (found.card.enteredAt ?? null) === (orig?.enteredAt ?? null)
      ? [found.card.instanceId] : null;
  }
  if (choice.mass) {
    const statics = computeStatics(state);
    return (state[zoneKey(item.controller, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics))).map(c => c.instanceId);
  }
  const found = item.targetCardId ? findPermanent(state, item.targetCardId) : null;
  return found && !found.card.phasedOut ? [found.card.instanceId] : null;
};

/** An engine seat's keyword: indestructible for a target the stack threatens, else the first printed. */
export const policyKeyword = (state, item, choice, ids) => {
  const threatened = (state.stack || []).some(i => i.instanceId !== item.instanceId &&
    [i.targetCardId, ...(i.targetCardIds || [])].some(id => ids.includes(id)));
  return threatened && choice.options.includes('indestructible') ? 'indestructible' : choice.options[0];
};

export const keywordGrantMutations = (ids, keyword, choice = null, sourceName = null) => {
  if (!ids.length) return [];
  const rampage = String(keyword || '').match(/^rampage (\d+)$/i);
  if (choice?.untilNextUpkeep) {
    return [{
      type: 'GRANT_UNTIL_NEXT_TURN',
      cardIds: ids,
      ...(rampage ? { rampage: Number(rampage[1]) } : { flags: [keyword] }),
      ...(sourceName ? { sourceName } : {})
    }];
  }
  return [{ type: 'GRANT_TEMP', cardIds: ids, ...(rampage ? { rampage: Number(rampage[1]) } : { flags: [keyword] }) }];
};
