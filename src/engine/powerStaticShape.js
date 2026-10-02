const number = text => ({one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10})[text.toLowerCase()] ?? Number(text);
export const counterAnthemOf = text => {
 const m = /^as long as this (?:permanent|creature|artifact|enchantment) has (one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more ([\w+/-]+) counters on it, (creatures you control get [+-]\d+\/[+-]\d+)\.?$/i.exec(text);
 return m ? {count:number(m[1]),counterType:m[2].toLowerCase(),text:m[3]} : null;
};
export const powerBlockRestrictionOf = text => {
 if(/^creatures with power less than this creature['’]s power can't block creatures you control\.?$/i.test(text))return {kind:'sourcePower'};
 // EDHREC cluster 250 — the creature's own form (Battering Wurm, Skarrgan Pit-Skulk).
 if(/^creatures with power less than this creature['’]s power can't block it\.?$/i.test(text))return {kind:'sourcePower',selfOnly:true};
 const m=/^creatures you control with power (\d+) or less can't be blocked by creatures with power (\d+) or greater\.?$/i.exec(text);
 return m ? {kind:'powerPair',attackerMax:Number(m[1]),blockerMin:Number(m[2])} : null;
};
export const powerTriggerDoublerOf = text => {
 const m=/^if a triggered ability of a creature you control with power (\d+) or less triggers, that ability triggers an additional time\.?$/i.exec(text);
 return m ? {maxPower:Number(m[1])} : null;
};

export const sharedCreatureTypeAnthemOf = text => {
 const match=/^each creature gets ([+-]\d+)\/([+-]\d+) for each other creature on the battlefield that shares at least one creature type with it\.?$/i.exec(String(text||'').replace(/\([^)]*\)/g,'').trim());
 return match?{power:Number(match[1]),toughness:Number(match[2])}:null;
};
