// Self-referential continuous abilities. These readers are shared by the
// statics scan, printed-keyword lookup and coverage; no card-name registry.
const COLORS={white:'W',blue:'U',black:'B',red:'R',green:'G'};
const COUNTS={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const KEYWORDS=new Set(['flying','first strike','double strike','deathtouch','lifelink','trample','haste','hexproof','indestructible','vigilance','menace','reach','shroud','infect','wither']);
const clean=text=>String(text||'').replace(/[‘’]/g,"'").replace(/\([^)]*\)/g,'').trim().replace(/\.$/,'');
const self=(text,card)=>/^(?:this creature|this permanent|it)$/i.test(text)||[card?.name,card?.name?.split(',')[0]].filter(Boolean).some(name=>name.toLowerCase()===text.toLowerCase());
export const devotionTypeOf=(card,line)=>{
 const m=clean(line).match(/^as long as your devotion to (white|blue|black|red|green)(?: and (white|blue|black|red|green))? is less than (one|two|three|four|five|six|seven|eight|nine|ten|\d+), (.+?) isn't a creature$/i);
 return m&&self(m[4],card)?{colors:[COLORS[m[1].toLowerCase()],...(m[2]?[COLORS[m[2].toLowerCase()]]:[])],min:COUNTS[m[3].toLowerCase()]??Number(m[3])}:null;
};
export const ownTurnKeywordsOf=(card,line)=>{
 const text=clean(line).replace(/^[A-Z][A-Za-z'!,\- ]{0,44}—\s*/,'');
 // EDHREC cluster 358 — and the leading form with the others beside it:
 // "During your turn, Dion and other Knights you control have flying",
 // "… Yuna and enchantment creatures you control have trample, lifelink, and
 // ward {2}" (a ward cost reads as ward).
 const m=text.match(/^(.+?) has (.+?) during your turn$/i)||text.match(/^during your turn, (.+?) and [^,]+? you control have (.+)$/i);
 if(!m||!self(m[1],card))return null;
 const keywords=m[2].toLowerCase().split(/,\s*(?:and\s+)?|\s+and\s+/).map(k=>k.replace(/^ward \{\d+\}$/,'ward'));
 return keywords.length&&keywords.every(k=>KEYWORDS.has(k)||k==='ward')?keywords:null;
};
export const conditionalPrintedKeyword=(card,keyword)=>{
 if(!/during your turn/i.test(card?.rulesText||''))return false;
 const lines=String(card?.rulesText||'').split('\n');
 if(!lines.some(line=>ownTurnKeywordsOf(card,line)?.includes(keyword)))return false;
 // A separate bare keyword remains unconditional, even if another ability
 // also grants that keyword during the controller's turn.
 return !lines.some(line=>{
  const words=clean(line).toLowerCase().split(/,\s*(?:and\s+)?|\s+and\s+/);
  return words.includes(keyword)&&words.every(word=>KEYWORDS.has(word));
 });
};
