export const everyCreatureTypeGrantOf=text=>
 /^creatures you control are every creature type\. The same is true for creature spells you control and creature cards you own that aren't on the battlefield\.?$/i.test(String(text||'').trim());

// Layer-four effects are established before layer-six ability removal.
// Oko's stored pre-transformation text is therefore still relevant here.
export const typeEffectText=card=>card?.vanillaOf?.rulesText??card?.rulesText??'';
export const everyCreatureTypeSource=card=>String(typeEffectText(card)).split('\n').some(everyCreatureTypeGrantOf);

export const creatureLandGrantOf=text=>{
 const m=/^(nontoken )?creatures you control are (Plains|Island|Swamp|Mountain|Forest) lands in addition to their other types\.?$/i.exec(String(text||'').replace(/\([^)]*\)/g,'').trim());
 return m?{nontoken:!!m[1],addTypes:['Land'],addSubtypes:[m[2][0].toUpperCase()+m[2].slice(1).toLowerCase()]}:null;
};
export const creatureLandGrants=card=>String(typeEffectText(card)).split('\n').map(creatureLandGrantOf).filter(Boolean);
