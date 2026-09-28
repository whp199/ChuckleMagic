export const attackTaxShape = text => {
 // EDHREC cluster 184 — Archangel of Tithes: "As long as this creature is
 // untapped, …" — the tax while its source is untapped.
 const untapped=String(text||'').trim().match(/^as long as this creature is untapped, (.+)$/i);
 if(untapped){const shape=attackTaxShape(untapped[1].charAt(0).toUpperCase()+untapped[1].slice(1));return shape?{...shape,whileUntapped:true}:null;}
 const line=String(text||'').trim();
 const fixed=line.match(/^creatures can['’]?t attack you( or planeswalkers you control)? unless their controller pays \{(\d+)\} for each (?:of those creatures|creature they control that['’]s attacking you)\.?$/i);
 if(fixed)return {amount:Number(fixed[2]),planeswalkers:!!fixed[1]};
 if(/^creatures can['’]?t attack you or planeswalkers you control unless their controller pays \{X\} for each of those creatures, where X is the number of enchantments you control\.?$/i.test(line))return {countEnchantments:true,planeswalkers:true};
 return null;
};
