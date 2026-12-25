import { rememberText } from './rememberedReads';

// Whole printed permission clauses; costs and normal timing remain unchanged.
export const libraryCastingOf = rememberText(line => {
 const text=String(line||'').replace(/\([^()]*\)/g,'').trim();
 // EDHREC cluster 219 — "As long as The Reality Chip is attached to a
 // creature, you may play lands and cast spells from the top of your library."
 const attached=text.match(/^as long as .+? is attached to a creature, (you may .+)$/i);
 if(attached){const inner=libraryCastingOf(attached[1].replace(/^./,c=>c.toUpperCase()));return inner?{...inner,whileAttached:true}:null;}
 // EDHREC cluster 176 — "You may play lands and cast spells from the top of
 // your library." (One with the Multiverse) and "… cast Bird spells …"
 // (Traveling Chocobo).
 if(/^you may play lands and cast spells from the top of your library\.?$/i.test(text))return {any:true};
 // CR 118.9 — Bolas's Citadel: the same, each spell for life instead of its mana cost.
 if(/^you may play lands and cast spells from the top of your library\. if you cast a spell this way, pay life equal to its mana value rather than pay its mana cost\.?$/i.test(text))return {any:true,forLife:true};
 const typed=text.match(/^[Yy]ou may play lands and cast ([A-Z][a-z]+) spells from the top of your library\.?$/);
 if(typed)return {subtype:typed[1].toLowerCase()};
 if(/^you may cast artifact spells and colorless spells from the top of your library\.?$/i.test(text))return {artifactOrColorless:true};
 // EDHREC cluster 262 — Crystal Skull, Isu Spyglass: historic lands and spells
 // (artifacts, legendaries and Sagas).
 if(/^you may play historic lands and cast historic spells from the top of your library\.?$/i.test(text))return {historic:true};
 // EDHREC cluster 262 — Augur of Autumn: "Coven — As long as you control three
 // or more creatures with different powers, you may cast creature spells …".
 const coven=text.match(/^coven\s*[—–-]\s*as long as you control three or more creatures with different powers, (you may .+)$/i);
 if(coven){const inner=libraryCastingOf(coven[1].replace(/^./,c=>c.toUpperCase()));return inner?{...inner,coven:true}:null;}
 // EDHREC cluster 304 — the typed permissions without lands: "You may cast
 // Goblin spells …" (Conspicuous Snoop), "… Angel spells and Human spells …"
 // (Sigarda, Font of Blessings), "… artifact spells …" (Mm'menon); creature
 // spells by power, with Thundermane Dragon's haste or Assemble the Players'
 // once each turn; Glarb's mana value; Fortune Teller's Talent's cards once a
 // spell was cast this turn.
 const subtypes=text.match(/^[Yy]ou may cast ([A-Z][a-z]+) spells(?: and ([A-Z][a-z]+) spells)? from the top of your library\.?$/);
 if(subtypes)return {subtypes:[subtypes[1],subtypes[2]].filter(Boolean).map(s=>s.toLowerCase())};
 const cardType=text.match(/^you may cast (artifact|enchantment|instant|sorcery|planeswalker) spells from the top of your library\.?$/i);
 if(cardType)return {cardType:cardType[1].toLowerCase()};
 const power=text.match(/^you may cast creature spells with power (\d+) or greater from the top of your library\.(?: if you cast a creature spell this way, it gains haste until end of turn\.?)?$/i);
 if(power)return {creature:true,minPower:Number(power[1]),...(/gains haste/i.test(text)?{haste:true}:{})};
 const mv=text.match(/^you may play lands and cast spells with mana value (\d+) or greater from the top of your library\.?$/i);
 if(mv)return {any:true,minMv:Number(mv[1])};
 const once=text.match(/^once each turn, you may cast a creature spell with power (\d+) or less from the top of your library\.?$/i);
 if(once)return {creature:true,maxPower:Number(once[1]),oncePerTurn:true};
 if(/^as long as you['’]ve cast a spell this turn, you may play cards from the top of your library\.?$/i.test(text))return {any:true,ifCastThisTurn:true};
 const creature=text.match(/^you may (?:play lands and )?cast creature spells( of the chosen type)? from the top of your library\.?$/i);
 return creature?{creature:true,chosenType:!!creature[1]}:null;
});
