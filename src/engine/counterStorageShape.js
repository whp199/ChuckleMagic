const escape = text => String(text||'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export const parseCounterStorage = (text,card) => {
  const self=`(?:${escape(card?.name)}|this (?:artifact|permanent))`;
  if(new RegExp(`^Whenever a creature you control leaves the battlefield, if it had counters on it, put those counters on ${self}\\.?$`,'i').test(text))
    return {kind:'triggered',trigger:'Whenever a creature you control leaves the battlefield',interveningIf:{kind:'departedCounters'},
      effects:[{kind:'storeDepartedCounters'}],costs:[],effectText:text,confidence:'exact'};
  if(new RegExp(`^At the beginning of combat on your turn, if ${self} has counters on it, you may move all counters from ${self} onto target creature\\.?$`,'i').test(text))
    return {kind:'triggered',trigger:'At the beginning of combat on your turn',interveningIf:{kind:'sourceHasCounters'},
      effects:[{kind:'moveSelfCounters',target:'creature'}],costs:[],effectText:text,confidence:'exact'};
  return null;
};
export const counterStorageShape = ability => ability?.kind==='triggered'&&ability.effects?.length===1&&
  ['storeDepartedCounters','moveSelfCounters'].includes(ability.effects[0].kind)?ability.effects[0]:null;
