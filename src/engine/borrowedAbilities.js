import {allOf} from './seats';
import {effectiveTypeLine} from './replacements';

// A resolving grant snapshots abilities, not a continuing link to their donor.
// The controller permission belongs to the player who resolved the grant.
export const borrowedArtifactShape = text => /^each Horror you control gains all activated abilities of target artifact an opponent controls until end of turn\. You may spend blue mana as though it were mana of any color to activate those abilities\.?$/i.test(String(text || '').trim());

export const borrowedArtifactSpec = (ability, sourceCard) => ability?.effects?.length === 1 &&
  ability.effects[0].kind === 'borrowArtifactAbilities' ? {
    zone: 'battlefield', opponentOnly: true, entryIdentity: true, sourceCard,
    hint: "artifact an opponent controls",
    legal: (card, statics) => /\bartifact\b/i.test(effectiveTypeLine(card, statics))
  } : null;

export const temporaryAbilitySurvives = (grant, card, statics) => {
  if (!card || card.phasedOut) return false;
  const loss = statics?.get(card.instanceId);
  return !loss?.losesAbilities || (loss.abilityLossSources?.length > 0 &&
    loss.abilityLossSources.every(id => loss.printedAbilityLossSources?.includes(id) || grant.afterAbilityLossIds?.includes(id) ||
      loss.counterAbilityLossSources?.includes(id) && grant.timestamp > loss.counterAbilityLossAt));
};

export const activeBorrowedAbilities = (card, statics) => [
  // Older captured temporary grants are Grell Philosopher grants and predate
  // the explicit spending permission. Permanent chapter grants never confer it.
  ...(card?.tempActivatedAbilities || []).map(g => ({...g,duration:'turn',blueAsAnyColor:g.blueAsAnyColor ?? true})),
  ...(card?.permanentActivatedAbilities || []).map(g => ({...g,duration:'permanent',blueAsAnyColor:false}))]
  .filter(grant => temporaryAbilitySurvives(grant, card, statics))
  .map(grant => {
    const ability = grant.ability;
    // Structured effects already bind self references to their activation's
    // source. Rebind display/enactor text and the one named counter binding.
    const selfText = text => String(text || '').split(grant.donorName).join(card.name);
    return {...ability, id: `${card.instanceId}#borrow${grant.timestamp}.${grant.index}`,
      source: card.instanceId, raw: selfText(ability.raw),
      ...(ability.effectText ? {effectText: selfText(ability.effectText)} : {}),
      ...(ability.counterSourceName ? {counterSourceName: card.name} : {}),
      borrowedGrant: grant};
  });

export const activationAbilityExists = (card, ability, statics, state) => {
  if(ability?.equipGrant){
    const live=state?allOf(state,'Battlefield').find(c=>c.instanceId===card?.instanceId):card,g=ability.equipGrant;
    return !!live&&!live.phasedOut&&(live.enteredAt??null)===g.hostEnteredAt&&
      (statics?.get(live.instanceId)?.equipGrants||[]).some(now=>now.sourceId===g.sourceId&&
        now.sourceEnteredAt===g.sourceEnteredAt&&now.index===g.index&&now.cost===g.cost);
  }
  if(ability?.attachmentGrant){
    const live=state?allOf(state,'Battlefield').find(c=>c.instanceId===card?.instanceId):card;
    const grant=ability.attachmentGrant;
    return !!live&&!live.phasedOut&&(live.enteredAt??null)===grant.hostEnteredAt&&
      (statics?.get(live.instanceId)?.attachedDamageGrants||[]).some(g=>
        g.sourceId===grant.sourceId&&g.sourceEnteredAt===grant.sourceEnteredAt&&g.index===grant.index&&g.text===grant.text);
  }
  // EDHREC cluster 143 — a quoted activated grant: while the stamp holds.
  if(ability?.activationGrant){
    const live=state?allOf(state,'Battlefield').find(c=>c.instanceId===card?.instanceId):card,g=ability.activationGrant;
    return !!live&&!live.phasedOut&&(live.enteredAt??null)===g.hostEnteredAt&&
      (statics?.get(live.instanceId)?.grantedActivations||[]).some(now=>now.sourceId===g.sourceId&&
        now.sourceEnteredAt===g.sourceEnteredAt&&now.index===g.index&&now.text===g.text);
  }
  if (!ability?.borrowedGrant) return !statics?.get(card?.instanceId)?.losesAbilities;
  const live = state ? allOf(state,'Battlefield').find(c => c.instanceId === card?.instanceId &&
    (c.enteredAt ?? null) === (card.enteredAt ?? null)) : card;
  return activeBorrowedAbilities(live, statics).some(a => a.id === ability.id);
};
