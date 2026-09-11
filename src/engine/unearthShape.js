export const isUnearthAbility = ability => ability?.kind==='activated'&&ability.keyword==='unearth'&&
 ability.activationZone==='graveyard'&&ability.effects?.length===1&&ability.effects[0].kind==='unearth';
