// Split second restricts new spells and nonmana activations, not priority or
// triggered abilities. Read the whole stack, including beneath a trigger.
export const splitSecondLine = text => /^split second\.?$/i.test(String(text||'').trim());
export const hasSplitSecond = card => card?.keywords?.some(k=>String(k).toLowerCase()==='split second') ||
  String(card?.rulesText||'').split('\n').some(line=>splitSecondLine(line.replace(/\([^()]*\)/g,'').trim()));
export const splitSecondSpell = state => (state?.stack||[]).find(item=>
  !item.isAbility&&!item.isTrigger&&!item.card?.isAbility&&!item.card?.isTrigger&&hasSplitSecond(item.card));
export const splitSecondProblem = (state,ability=null) => {
  if(ability?.kind==='mana')return null;
  const spell=splitSecondSpell(state);
  return spell?`"${spell.card.name}" has split second. Players can't cast spells or activate nonmana abilities while it is on the stack.`:null;
};
