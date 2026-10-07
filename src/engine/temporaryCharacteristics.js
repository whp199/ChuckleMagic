import catalog from './creatureTypes.json';

// These are characteristic changes, not granted abilities. Losing abilities
// does not remove them; a later type-setting effect can replace their types.
export const temporaryTypeLine=(card,line,after=-1,cardTypeAfter=after,grants=[])=>{
 const cutoff=Math.max(after,card?.vanillaOf?.abilityLossAt??-1),cardCutoff=Math.max(cardTypeAfter,card?.vanillaOf?.abilityLossAt??-1);
 for(const effect of [...(card?.tempCharacteristics||[]),...grants].sort((a,b)=>a.timestamp-b.timestamp)){
  let [head,tail='']=line.split(/\s*[—–]\s*/);
  const types=new Set(head.trim().split(/\s+/)),subtypes=new Set(tail.trim().split(/\s+/).filter(Boolean));
  if(effect.timestamp>=cardCutoff)for(const type of effect.addTypes||[])types.add(type);
  // Land subtypes survive an effect setting only creature subtypes.
  if(effect.timestamp>=cardCutoff&&types.has('Land'))for(const type of effect.addSubtypes||[])subtypes.add(type);
  if(effect.timestamp>=cutoff&&['Creature','Kindred','Tribal'].some(type=>types.has(type))){
   // EDHREC cluster 354 — an attachment SETS the creature types (Nim
   // Deathmantle's Zombie); other subtypes and the card types stay.
   if(effect.setCreatureSubtypes?.length){for(const type of [...subtypes])if(catalog.types.includes(type))subtypes.delete(type);for(const type of effect.setCreatureSubtypes)subtypes.add(type);}
   for(const type of effect.addCreatureSubtypes||[])subtypes.add(type);
   if(effect.allCreatureTypes)for(const type of catalog.types)subtypes.add(type);
  }
  line=[...types].join(' ')+(subtypes.size?' — '+[...subtypes].join(' '):'');
 }
 return line;
};

export const temporaryBaseStats=(card,record)=>{
 // EDHREC cluster 216 — an earthbent land's 0/0 beats an older base set.
 const cutoff=Math.max(record?.baseSetAt??-1,card?.vanillaOf?.abilityLossAt??-1,card?.earthbentOf?.at??-1);
 return (card?.tempCharacteristics||[]).filter(e=>e.timestamp>=cutoff&&Number.isFinite(e.power)&&Number.isFinite(e.toughness)).at(-1)||null;
};
