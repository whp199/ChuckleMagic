/** Regeneration replaces one destruction, without a zone change (CR 701.19). */
export const canRegenerate = (card, prohibited = false) => !prohibited && (card?.regenerationShields || 0) > 0;
export const regenerateCard = card => {
  const next = {...card,regenerationShields:Math.max(0,(card.regenerationShields||0)-1),tapped:true,
    attacking:false,blocking:null,blockedBy:[],damageMarked:0,damageDeathtouch:false,regeneratedThisTurn:true};
  delete next.attackingPlayer;delete next.attackingWalkerId;delete next.proposedAttack;delete next.proposedWalkerId;
  return next;
};
