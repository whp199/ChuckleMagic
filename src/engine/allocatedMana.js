// A bounded shape for mana whose amount is read after its activation costs.
export const allocatedManaShape = ability => ability?.kind==='mana' && ability.effects?.length===1 &&
  ability.effects[0].variable==='greatestCreaturePower' && ability.costs?.some(c=>c.kind==='tap') &&
  ability.costs.every(c=>['tap','mana'].includes(c.kind));
