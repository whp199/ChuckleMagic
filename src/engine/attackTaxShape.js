export const attackTaxShape = text => {
 // EDHREC cluster 184 — Archangel of Tithes: "As long as this creature is
 // untapped, …" — the tax while its source is untapped.
 const untapped=String(text||'').trim().match(/^as long as this creature is untapped, (.+)$/i);
 if(untapped){const shape=attackTaxShape(untapped[1].charAt(0).toUpperCase()+untapped[1].slice(1));return shape?{...shape,whileUntapped:true}:null;}
 // EDHREC cluster 553 — Dáin, Lord of the Iron Hills: "As long as you have an
 // enduring story, …" — the tax while its controller has one (engine/storied.js).
 const story=String(text||'').trim().match(/^as long as you have an enduring story, (.+)$/i);
 if(story){const shape=attackTaxShape(story[1].charAt(0).toUpperCase()+story[1].slice(1));return shape?{...shape,whileEnduringStory:true}:null;}
 const line=String(text||'').trim();
 const fixed=line.match(/^creatures can['’]?t attack you( or planeswalkers you control)? unless their controller pays \{(\d+)\} for each (?:of those creatures|creature they control that['’]s attacking you)\.?$/i);
 if(fixed)return {amount:Number(fixed[2]),planeswalkers:!!fixed[1]};
 if(/^creatures can['’]?t attack you or planeswalkers you control unless their controller pays \{X\} for each of those creatures, where X is the number of enchantments you control\.?$/i.test(line))return {countEnchantments:true,planeswalkers:true};
 return null;
};

// EDHREC cluster 391 — Archangel of Tithes: "As long as this creature is
// attacking, creatures can't block unless their controller pays {1} for each
// of those creatures." The block tax while its source attacks.
export const blockTaxShape = text => {
 const m=String(text||'').trim().match(/^as long as this creature is attacking, creatures can['’]?t block unless their controller pays \{(\d+)\} for each of those creatures\.?$/i);
 return m?{amount:Number(m[1]),whileAttacking:true}:null;
};
