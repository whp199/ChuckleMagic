const withoutReminder=text=>String(text||'').replace(/\([^)]*\)/g,'').trim();
export const printedRiotCount=card=>withoutReminder(card?.rulesText).split(/[\n,]/).filter(line=>/^riot\.?$/i.test(line.trim())).length;
export const riotGrantOf=text=>{
 const m=withoutReminder(text).match(/^(nontoken )?creatures you control have riot\.?$/i);
 return m?{nontoken:!!m[1]}:null;
};
export const riotChoices=count=>Array.from({length:count+1},(_,i)=>{
 const counters=count-i,haste=i;
 return [counters?`Add ${counters} +1/+1 counter${counters===1?'':'s'}`:null,
  haste?haste===1?'gain haste':`gain ${haste} instances of haste`:null].filter(Boolean).join(' and ');
});
export const riotAnswerCount=(answer,count)=>{
 const index=riotChoices(count).indexOf(answer);return index<0?count:count-index;
};
