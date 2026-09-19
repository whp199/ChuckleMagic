// Targets are announced; the kind of counter is a resolution-time choice.
export const counterMovementShape = ability => ability?.kind==='activated' && ability.effects?.length===1 &&
  ability.effects[0].kind==='moveCounter' ? ability.effects[0] : null;

// A policy score, not a restriction on which kinds may legally move.
export const counterUtility = (kind,card,typeLine=card?.typeLine||'') => {
  const creature=/\bcreature\b/i.test(typeLine);
  if(kind==='+1/+1')return creature?2+Math.max(0,Number(card.power)||0)*0.05:0;
  if(kind==='-1/-1')return creature?-3:0;
  if(kind==='loyalty')return /\bplaneswalker\b/i.test(typeLine)?3:0;
  if(kind==='stun')return -2;
  if(kind==='flying'||kind==='double strike'||kind==='deathtouch'||kind==='lifelink')return creature?3:0;
  if(kind==='hexproof'||kind==='indestructible'||kind==='shield')return 2;
  if(kind==='trample'||kind==='haste'||kind==='vigilance'||kind==='reach'||kind==='menace'||kind==='first strike')return creature?2:0;
  return 0;
};
