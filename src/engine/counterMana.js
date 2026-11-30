// Variable counter payments are chosen together with their mana colors.
// EDHREC cluster 554 — the storage lands: "{T}, Remove any number of storage
// counters from this land: Add {B} for each …" names one colour (or {C}),
// and "{1}, Remove X storage counters from this land: Add X mana in any
// combination of {B} and/or {R}" pays {1} instead of tapping. `palette` is
// the colours the mana may be; `manaCost` the activation's mana, paid as the
// counters are removed (manaAllocation.js).
export const counterManaShape = ability => {
  if(ability?.kind!=='mana'||ability.effects?.length!==1||!ability.effects[0].counterPayment)return null;
  const costs=ability.costs||[],counter=costs.find(c=>c.kind==='removeCounter'&&c.amount==='X');
  const self=counter&&(/^this (?:land|artifact|creature|permanent)$/i.test(counter.from)||counter.from.toLowerCase()===ability.counterSourceName?.toLowerCase());
  const mana=costs.find(c=>c.kind==='mana'&&c.cost),palette=ability.effects[0].palette||null;
  const paid=palette&&mana&&!mana.cost.x&&!mana.cost.hybrid?.length&&!mana.cost.phyrexian?.length;
  return costs.length===2&&self&&(costs.some(c=>c.kind==='tap')||paid)
    ? {counterType:counter.counterType,restriction:ability.effects[0].restriction,...(palette?{palette}:{}),...(paid?{manaCost:mana.cost}:{})} : null;
};

export const bindCounterManaCosts = (ability,amount) => ({...ability,costs:ability.costs.map(c=>
  c.kind==='removeCounter'&&c.amount==='X'?{...c,amount}:c)});
