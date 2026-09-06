// Variable counter payments are chosen together with their mana colors.
export const counterManaShape = ability => {
  if(ability?.kind!=='mana'||ability.effects?.length!==1||!ability.effects[0].counterPayment)return null;
  const costs=ability.costs||[],counter=costs.find(c=>c.kind==='removeCounter'&&c.amount==='X');
  const self=counter&&(/^this (?:land|artifact|creature|permanent)$/i.test(counter.from)||counter.from.toLowerCase()===ability.counterSourceName?.toLowerCase());
  return costs.length===2&&costs.some(c=>c.kind==='tap')&&self
    ? {counterType:counter.counterType,restriction:ability.effects[0].restriction} : null;
};

export const bindCounterManaCosts = (ability,amount) => ({...ability,costs:ability.costs.map(c=>
  c.kind==='removeCounter'&&c.amount==='X'?{...c,amount}:c)});
