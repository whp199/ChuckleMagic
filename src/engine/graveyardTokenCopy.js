// These keywords exile their source as a cost. The stack item retains the
// card's copiable characteristics even if it later leaves exile.
export const graveyardTokenCopyShape = ability => ability?.kind==='activated' &&
  ability.activationZone==='graveyard' && ability.effects?.length===1 &&
  ['embalm','eternalize'].includes(ability.keyword) && ability.effects[0].kind===ability.keyword &&
  ability.costs?.some(c=>c.kind==='exileSelf'&&c.zone==='graveyard')
    ? {eternalize:ability.keyword==='eternalize'} : null;
