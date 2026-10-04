import { selfNamesOf } from './cardNames';
import creatureTypeCatalog from './creatureTypes.json';
const number = text => ({one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10})[text.toLowerCase()] ?? Number(text);
export const counterAnthemOf = text => {
 const m = /^as long as this (?:permanent|creature|artifact|enchantment) has (one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more ([\w+/-]+) counters on it, (creatures you control get [+-]\d+\/[+-]\d+)\.?$/i.exec(text);
 return m ? {count:number(m[1]),counterType:m[2].toLowerCase(),text:m[3]} : null;
};
export const powerBlockRestrictionOf = (text, card = null) => {
 if(/^creatures with power less than this creature['’]s power can't block creatures you control\.?$/i.test(text))return {kind:'sourcePower'};
 // EDHREC cluster 282 — the creature's own floor, by its name or "this
 // creature" (Questing Beast): blockers need power N+1 or more.
 const floor=/^(.+?) can['’]t be blocked by creatures with power (\d+) or less\.?$/i.exec(String(text||'').trim());
 if(floor&&(/^this creature$/i.test(floor[1])||selfNamesOf(card).some(n=>n.toLowerCase()===floor[1].trim().toLowerCase().replace(/[‘’]/g,"'"))))
  return {kind:'floor',min:Number(floor[2])+1,selfOnly:true};
 // EDHREC cluster 330 — the other edges a creature prints on itself: "can't be
 // blocked by creatures with power 2 or greater" (Azure Beastbinder), "… with
 // greater power" (Locke, Treasure Hunter) and "… by more than one creature"
 // (Hungering Hydra).
 const own=phrase=>/^this creature$/i.test(phrase)||selfNamesOf(card).some(n=>n.toLowerCase()===String(phrase).trim().toLowerCase().replace(/[‘’]/g,"'"));
 const ceiling=/^(.+?) can['’]t be blocked by creatures with power (\d+) or greater\.?$/i.exec(String(text||'').trim());
 if(ceiling&&own(ceiling[1]))return {kind:'ceiling',max:Number(ceiling[2])-1,selfOnly:true};
 const greater=/^(.+?) can['’]t be blocked by creatures with greater power\.?$/i.exec(String(text||'').trim());
 if(greater&&own(greater[1]))return {kind:'notGreater',selfOnly:true};
 const single=/^(.+?) can['’]t be blocked by more than one creature\.?$/i.exec(String(text||'').trim());
 if(single&&own(single[1]))return {kind:'maxBlockers',max:1,selfOnly:true};
 // EDHREC cluster 333 — a typed lord's "can't be blocked except by …":
 // every Sliver (Shifting Sliver), or its controller's (Serpent of Yawning
 // Depths' Krakens, Leviathans, Octopuses, and Serpents).
 const typed=/^((?:[A-Z][a-z]+, )*(?:[A-Z][a-z]+,? and )?[A-Z][a-z]+)( you control)? can['’]t be blocked except by ((?:[A-Z][a-z]+, )*(?:[A-Z][a-z]+,? and )?[A-Z][a-z]+)\.?$/.exec(String(text||'').trim());
 if(typed){
  const subjects=pluralTypes(typed[1]),blockers=pluralTypes(typed[3]);
  if(subjects&&blockers)return {kind:'typedExcept',subjects,blockers,own:!!typed[2]};
 }
 // EDHREC cluster 250 — the creature's own form (Battering Wurm, Skarrgan Pit-Skulk).
 if(/^creatures with power less than this creature['’]s power can't block it\.?$/i.test(text))return {kind:'sourcePower',selfOnly:true};
 const m=/^creatures you control with power (\d+) or less can't be blocked by creatures with power (\d+) or greater\.?$/i.exec(text);
 return m ? {kind:'powerPair',attackerMax:Number(m[1]),blockerMin:Number(m[2])} : null;
};
// EDHREC cluster 333 — "Krakens, Leviathans, Octopuses, and Serpents": each
// plural a creature type of the catalog, or no list at all.
const pluralTypes = list => {
 const words=String(list).split(/,\s*(?:and\s+)?|\s+and\s+/).filter(Boolean);
 const types=words.map(w=>[w.replace(/ves$/,'f'),w.replace(/ies$/,'y'),w.replace(/es$/,''),w.replace(/s$/,''),w].find(t=>creatureTypeCatalog.types.includes(t)));
 return words.length&&words.every(w=>/s$/.test(w))&&types.every(Boolean)?types:null;
};
// EDHREC cluster 335 — Sliver Legion: "All Sliver creatures get +1/+1 for
// each other Sliver on the battlefield." — every seat's, counted on every
// battlefield.
export const typedCountAnthemOf = text => {
 const m=/^[Aa]ll ([A-Z][a-z]+) creatures get ([+-]\d+)\/([+-]\d+) for each other ([A-Z][a-z]+) on the battlefield\.?$/.exec(String(text||'').trim());
 return m&&m[1]===m[4]?{type:m[1],power:Number(m[2]),toughness:Number(m[3])}:null;
};
// EDHREC cluster 335 — Diffusion Sliver: "Whenever a Sliver creature you
// control becomes the target of a spell or ability an opponent controls,
// counter that spell or ability unless its controller pays {2}." — a ward
// on its controller's creatures of that type (statics.js `wardCosts`).
export const typedWardTriggerOf = text => {
 const m=/^[Ww]henever an? ([A-Z][a-z]+) creature you control becomes the target of a spell or ability an opponent controls, counter that spell or ability unless its controller pays \{(\d+)\}\.?$/.exec(String(text||'').trim());
 return m?{type:m[1],cost:Number(m[2])}:null;
};
export const powerTriggerDoublerOf = text => {
 const m=/^if a triggered ability of a creature you control with power (\d+) or less triggers, that ability triggers an additional time\.?$/i.exec(text);
 return m ? {maxPower:Number(m[1])} : null;
};

export const sharedCreatureTypeAnthemOf = text => {
 const match=/^each creature gets ([+-]\d+)\/([+-]\d+) for each other creature on the battlefield that shares at least one creature type with it\.?$/i.exec(String(text||'').replace(/\([^)]*\)/g,'').trim());
 return match?{power:Number(match[1]),toughness:Number(match[2])}:null;
};
