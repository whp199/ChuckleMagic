import {waterbendWardCost} from './waterbend';
const clean=text=>String(text||'').replace(/\([^)]*\)/g,'').trim();
export const lifeWardCost=text=>{
 const m=clean(text).match(/^ward\s*[—–-]\s*pay (\d+) life\.?$/i);
 return m?Number(m[1]):null;
};
export const lifeWardGrantOf=text=>{
 const m=clean(text).match(/^(other )?creatures you control have ["“]ward\s*[—–-]\s*pay (\d+) life\.["”]\.?$/i);
 return m?{other:!!m[1],amount:Number(m[2])}:null;
};
// EDHREC cluster 126 — ward paid with permanents or cards: "Ward—Sacrifice
// three nonland permanents." (Valgavoth), "Ward—Sacrifice two permanents."
// (Ulamog, the Defiler), "Ward—Sacrifice a Food." (Ygra), "Ward—Sacrifice a
// creature." (Vein Ripper), "Ward—Discard a card." (Maha).
const COUNTS={a:1,an:1,one:1,two:2,three:3,four:4,five:5};
const countOf=word=>COUNTS[String(word).toLowerCase()]??(/^\d+$/.test(word)?Number(word):null);
const singular=noun=>String(noun).trim().replace(/ies$/i,'y').replace(/(s)$/i,'').trim();
export const sacrificeWardCost=text=>{
 const m=clean(text).match(/^ward\s*[—–-]\s*sacrifice (a|an|one|two|three|four|five|\d+) (.+?)\.?$/i);
 const count=m&&countOf(m[1]);
 return count?{count,filter:singular(m[2])}:null;
};
export const discardWardCost=text=>{
 const m=clean(text).match(/^ward\s*[—–-]\s*discard (a|an|one|two|three|\d+) cards?\.?$/i);
 const count=m&&countOf(m[1]);
 return count?{count}:null;
};
// EDHREC cluster 285 — mana and life together: "Ward—{3}, Pay 3 life." (Ovika, Gisa, the Hellraiser).
export const manaLifeWardCost=text=>{
 const m=clean(text).match(/^ward\s*[—–-]\s*\{(\d+)\},? pay (\d+) life\.?$/i);
 return m?{mana:Number(m[1]),life:Number(m[2])}:null;
};
/** Any ward line this engine can charge, printed on one line. */
// EDHREC cluster 557 — and "Ward—Waterbend {4}." (The Unagi of Kyoshi Island).
export const wardLineServed=text=>lifeWardCost(text)!==null||!!sacrificeWardCost(text)||!!discardWardCost(text)||!!manaLifeWardCost(text)||waterbendWardCost(text)!==null;
export const wardPaymentText=ward=>ward.waterbend?`waterbend {${ward.cost}}`:ward.sacrifice?`sacrifice ${ward.sacrifice.count} ${ward.sacrifice.filter}${ward.sacrifice.count===1?'':'s'}`
 :ward.discard?`discard ${ward.discard.count} card${ward.discard.count===1?'':'s'}`
 :ward.lifeCost!==undefined&&ward.cost!==undefined?`{${ward.cost}} and ${ward.lifeCost} life`
 :ward.lifeCost!==undefined?`${ward.lifeCost} life`:`{${ward.cost}}`;
export const wardPaymentLabels=(ward,canPay)=>canPay?[`Pay ${wardPaymentText(ward)}`,'Do not pay']:[`Do not pay (${wardPaymentText(ward)} unavailable)`];
