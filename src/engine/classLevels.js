// Class levels are designations, not counters or copiable characteristics.
export const isClass=card=>/\bClass\b/i.test(card?.typeLine||'');
export const classLevelOf=card=>Math.max(1,Number(card?.classLevel??card?.counters?.level??1)||1);
export const migrateClassCard=card=>{
 if(!isClass(card)||card.classLevel!==undefined||!card.counters?.level)return card;
 const counters={...card.counters};delete counters.level;
 return {...card,counters,classLevel:classLevelOf(card)};
};
export const migrateClassLevels=state=>{
 if(!state)return state;
 let next=state;
 for(const [key,value] of Object.entries(state)){
  if(!/(?:Battlefield|Hand|Graveyard|Exile|Library|PhasedOut)$/.test(key)||!Array.isArray(value))continue;
  const cards=value.map(migrateClassCard);
  if(cards.some((c,i)=>c!==value[i]))next={...next,[key]:cards};
 }
 return next;
};
