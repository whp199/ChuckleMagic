export const cycleCounterShape = ability => {
 const effect=ability?.effects?.length===1&&ability.effects[0];
 return ability?.kind==='triggered'&&/^when(?:ever)? you cycle this card$/i.test(ability.trigger||'')&&effect?.kind==='counter'&&
  Number.isFinite(effect.amount)&&effect.amount>0&&/^target (?:creature|artifact|land|permanent)(?: you control)?$/i.test(effect.target||'')?effect:null;
};
