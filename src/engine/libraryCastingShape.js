// Whole printed permission clauses; costs and normal timing remain unchanged.
export const libraryCastingOf = line => {
 const text=String(line||'').replace(/\([^()]*\)/g,'').trim();
 // EDHREC cluster 219 — "As long as The Reality Chip is attached to a
 // creature, you may play lands and cast spells from the top of your library."
 const attached=text.match(/^as long as .+? is attached to a creature, (you may .+)$/i);
 if(attached){const inner=libraryCastingOf(attached[1].replace(/^./,c=>c.toUpperCase()));return inner?{...inner,whileAttached:true}:null;}
 // EDHREC cluster 176 — "You may play lands and cast spells from the top of
 // your library." (One with the Multiverse — the whole sentence only, so
 // Bolas's Citadel's life-for-mana line is not claimed) and "… cast Bird
 // spells …" (Traveling Chocobo).
 if(/^you may play lands and cast spells from the top of your library\.?$/i.test(text))return {any:true};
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
 const creature=text.match(/^you may cast creature spells( of the chosen type)? from the top of your library\.?$/i);
 return creature?{creature:true,chosenType:!!creature[1]}:null;
};
