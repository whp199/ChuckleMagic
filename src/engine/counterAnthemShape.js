export const chosenTypeEntryCounterOf=card=>{
 const line=String(card?.rulesText||'').split(/\.\s*/).find(s=>/^This (?:artifact|creature|enchantment|land|planeswalker|battle|permanent) enters with a [\w+/-]+ counter on it for each creature you control of the chosen type$/i.test(s));
 return line?.match(/with a ([\w+/-]+) counter/i)?.[1].toLowerCase()||null;
};
