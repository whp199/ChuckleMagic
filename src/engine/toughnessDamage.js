// EDHREC cluster 360 — creatures that assign combat damage equal to their
// toughness (CR 510.1a): Assault Formation and Felothar the Steadfast ("Each
// creature you control …"), Bedrock Tortoise (only those with toughness
// greater than power), Baldin, Century Herdmaster ("During your turn, each
// creature …", every player's); and Felothar's "Creatures you control can
// attack as though they didn't have defender". Read by statics.js, which
// stamps `assignsByToughness` ('always' | 'greater') and
// `attacksDespiteDefender` on the creatures, and by combat.js.
export const toughnessDamageOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  if (/^each creature you control assigns combat damage equal to its toughness rather than its power$/i.test(s)) return { scope: 'own', when: 'always' };
  if (/^each creature you control with toughness greater than its power assigns combat damage equal to its toughness rather than its power$/i.test(s)) return { scope: 'own', when: 'greater' };
  if (/^each creature assigns combat damage equal to its toughness rather than its power$/i.test(s)) return { scope: 'all', when: 'always' };
  return null;
};
export const defenderAttackOf = (sentence) =>
  /^creatures you control can attack as though they didn['’]t have defender\.?$/i.test(String(sentence || '').trim());

/** The combat damage a creature assigns: its toughness where a static or a grant says so. */
export const assignedCombatDamage = (card, stats, rec = null) => {
  const mode = card?.assignsByToughness ? 'always' : rec?.assignsByToughness;
  return mode === 'always' || (mode === 'greater' && stats.toughness > stats.power) ? stats.toughness : stats.power;
};
