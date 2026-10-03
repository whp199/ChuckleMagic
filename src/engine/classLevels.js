// Class levels are designations, not counters or copiable characteristics.
export const isClass=card=>/\bClass\b/i.test(card?.typeLine||'');
export const classLevelOf=card=>Math.max(1,Number(card?.classLevel??card?.counters?.level??1)||1);
// EDHREC cluster 304 — a card's printed lines up to its Class level (the
// "Level N" headers dropped), as the permissions that read lines see them.
export const classGatedLines=card=>{
 const out=[];let gated=false;
 for(const raw of String(card?.rulesText||'').split('\n')){
  const line=raw.trim(),level=isClass(card)?line.match(/:\s*Level\s+(\d+)\s*$/i):null;
  if(level){gated=classLevelOf(card)<Number(level[1]);continue;}
  if(!gated&&line)out.push(line);
 }
 return out;
};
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
