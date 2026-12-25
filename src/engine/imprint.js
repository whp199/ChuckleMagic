import { rememberRules } from './rememberedReads';
// The printed linked characteristic ability, shared by compilation and statics.
const SHAPE=/^as long as a card exiled with this creature is a creature card, this creature has the power, toughness, and creature types of the last creature card exiled with it\. It's still an? ([\w-]+)\.?$/i;
export const imprintCharacteristics=rememberRules(text=>{
 const line=text.split('\n').map(line=>line.trim()).find(line=>SHAPE.test(line));
 return line?{keepType:line.match(SHAPE)[1]}:null;
});
export const imprintKey=source=>`${source?.instanceId}:${source?.enteredAt??'initial'}:imprintCharacteristics`;
// EDHREC — the hand imprint's link (Chrome Mox, Isochron Scepter; engine/imprintHand.js).
export const imprintHandKey=source=>`${source?.instanceId}:${source?.enteredAt??'initial'}:imprintHand`;
export const lastImprintedCreature=(state,source,seats)=>seats.flatMap(side=>state[side+'Exile']||[])
 .filter(card=>card.imprintedBy===imprintKey(source)&&/\bcreature\b/i.test(card.typeLine||''))
 .sort((a,b)=>(b.imprintOrdinal||0)-(a.imprintOrdinal||0))[0]||null;
