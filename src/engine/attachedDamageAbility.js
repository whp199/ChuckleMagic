// A continuous Aura/Equipment grant belongs to the creature it enchants/equips.
// Keep the admitted quotation whole: a condition or extra instruction is not
// a standalone tap-to-damage ability.
export const attachedDamageAbility = text => {
  const raw=String(text||'').trim().replace(/[“”]/g,'"');
  const match=raw.match(/^(?:equipped|enchanted) creature has "(\{T\}: This creature deals (\d+) damage to any target\.?)"\.?$/i);
  return match&&Number(match[2])>0?{raw,text:match[1]}:null;
};
export const attachedDamageAbilities = card => String(card?.rulesText||'').split('\n')
  .map(attachedDamageAbility).filter(Boolean);
