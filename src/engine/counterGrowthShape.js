export const graftCount = card => {
  const line=(card?.rulesText||'').split('\n').map(s=>s.trim()).find(s=>/^graft \d+\.?(?:\s+\([^]*\))?$/i.test(s));
  return line ? Number(line.match(/\d+/)[0]) : null;
};
export const counterGrowthAbility = ability => ability?.kind==='triggered' && ['graft','evolve'].includes(ability.keyword) &&
  ability.effects?.length===1 && ability.effects[0].kind===ability.keyword ? ability.keyword : null;
