import { rememberText } from './rememberedReads';

export const everyCreatureTypeGrantOf=text=>
 /^creatures you control are every creature type\. The same is true for creature spells you control and creature cards you own that aren't on the battlefield\.?$/i.test(String(text||'').trim());

// Layer-four effects are established before layer-six ability removal.
// Oko's stored pre-transformation text is therefore still relevant here.
export const typeEffectText=card=>card?.vanillaOf?.rulesText??card?.rulesText??'';
const grantsEveryCreatureType=rememberText(text=>text.split('\n').some(everyCreatureTypeGrantOf));
export const everyCreatureTypeSource=card=>grantsEveryCreatureType(String(typeEffectText(card)));

export const creatureLandGrantOf=text=>{
 const line=String(text||'').replace(/\([^)]*\)/g,'').trim();
 // EDHREC cluster 544 — Awakened Skyclave: "As long as this creature is on
 // the battlefield, it's a land in addition to its other types." — itself only.
 if(/^as long as this creature is on the battlefield, it['’]s a land in addition to its other types\.?$/i.test(line))return {self:true,addTypes:['Land'],addSubtypes:[]};
 // "Each creature you control is the chosen type in addition to its other types." (Xenograft): the type its source chose.
 if(/^each creature you control is the chosen type in addition to its other types\.?$/i.test(line))return {chosen:true};
 const m=/^(nontoken )?creatures you control are (Plains|Island|Swamp|Mountain|Forest) lands in addition to their other types\.?$/i.exec(line);
 return m?{nontoken:!!m[1],addTypes:['Land'],addSubtypes:[m[2][0].toUpperCase()+m[2].slice(1).toLowerCase()]}:null;
};
const creatureLandGrantsIn=rememberText(text=>text.split('\n').map(creatureLandGrantOf).filter(Boolean));
export const creatureLandGrants=card=>{
 const grants=creatureLandGrantsIn(String(typeEffectText(card)));
 return grants.some(g=>g.chosen)?grants.filter(g=>!g.chosen||card.chosenType).map(g=>g.chosen?{addCreatureSubtypes:[card.chosenType]}:g):grants;
};
