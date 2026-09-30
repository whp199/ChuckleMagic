// These keywords exile their source as a cost. The stack item retains the
// card's copiable characteristics even if it later leaves exile.
export const graveyardTokenCopyShape = ability => ability?.kind==='activated' &&
  ability.activationZone==='graveyard' && ability.effects?.length===1 &&
  ['embalm','eternalize','encore'].includes(ability.keyword) && ability.effects[0].kind===ability.keyword &&
  ability.costs?.some(c=>c.kind==='exileSelf'&&c.zone==='graveyard')
    ? {eternalize:ability.keyword==='eternalize',...(ability.keyword==='encore'?{encore:true}:{})} : null;

// EDHREC cluster 218 — encore (CR 702.141): "For each opponent, create a
// token that's a copy of it that attacks that opponent this turn if able.
// They gain haste. Sacrifice them at the beginning of the next end step."
// One plain token copy per opponent at resolution, each tied to its seat.
export const encoreTokenRecipes=(copy,opponents,sourceName)=>copy?opponents.map(seat=>({...copy,
  permanentKeywords:[...new Set([...(copy.permanentKeywords||[]),'haste'])],mustAttackSeat:seat,
  delayedDeparture:{action:'sacrifice',sourceName}})):[];
