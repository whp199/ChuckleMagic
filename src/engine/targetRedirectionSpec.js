// This instruction targets a stack object even if none of its targets can
// change. Whether the source is a legal new target is checked on resolution.
export const targetRedirectionShape = ability => ability?.kind==='activated' &&
 ability.effects?.length===1 && ability.effects[0].kind==='redirectTargetToSource' ? ability.effects[0] : null;

export const targetRedirectionSpec = (ability,excludeStackId=null) => targetRedirectionShape(ability)
 ? {zone:'stack',hint:'spell or ability',excludeStackId,
   legal:item=>!!item?.card && !!item.instanceId}
 : null;
