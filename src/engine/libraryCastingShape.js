// Whole printed permission clauses; costs and normal timing remain unchanged.
export const libraryCastingOf = line => {
 const text=String(line||'').replace(/\([^()]*\)/g,'').trim();
 if(/^you may cast artifact spells and colorless spells from the top of your library\.?$/i.test(text))return {artifactOrColorless:true};
 const creature=text.match(/^you may cast creature spells( of the chosen type)? from the top of your library\.?$/i);
 return creature?{creature:true,chosenType:!!creature[1]}:null;
};
