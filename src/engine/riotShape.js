import {rememberRules} from './rememberedReads';

const withoutReminder=text=>String(text||'').replace(/\([^)]*\)/g,'').trim();
export const printedRiotCount=card=>withoutReminder(card?.rulesText).split(/[\n,]/).filter(line=>/^riot\.?$/i.test(line.trim())).length;
export const riotGrantOf=text=>{
 const m=withoutReminder(text).match(/^(nontoken )?creatures you control have riot\.?$/i);
 if(m)return {nontoken:!!m[1]};
 // EDHREC cluster 357 — "Other Spiders you control have riot." (Spider-Punk):
 // the entering creature must be of that type.
 const typed=withoutReminder(text).match(/^[Oo]ther ([A-Z][a-z]+?)s? you control have riot\.?$/);
 return typed?{nontoken:false,subtype:typed[1]}:null;
};
export const riotChoices=count=>Array.from({length:count+1},(_,i)=>{
 const counters=count-i,haste=i;
 return [counters?`Add ${counters} +1/+1 counter${counters===1?'':'s'}`:null,
  haste?haste===1?'gain haste':`gain ${haste} instances of haste`:null].filter(Boolean).join(' and ');
});
export const riotAnswerCount=(answer,count)=>{
 const index=riotChoices(count).indexOf(answer);return index<0?count:count-index;
};

// EDHREC cluster 253 — unleash: "You may have this creature enter with a +1/+1
// counter on it. It can't block as long as it has a +1/+1 counter on it."
// The same entry choice as riot (the request, its deferral, its answer), with
// its own two options; the first is the engine seat's default.
export const printedUnleash=rememberRules(text=>withoutReminder(text).split(/[\n,]/).some(line=>/^unleash\.?$/i.test(line.trim())));
export const UNLEASH_CHOICES=['Unleash: enter with a +1/+1 counter (it can\'t block while it has one)','Don\'t unleash'];
