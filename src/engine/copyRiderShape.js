// EDHREC cluster 67 — Chain of Vapor's shape. A LEAF (imports nothing), read
// by abilities.js (the spell-effects gate), by the rung in
// engine/copyRiders.js and by the coverage report — one answer each.
//
// "Return target nonland permanent to its owner's hand. Then that
// permanent's controller may sacrifice a land of their choice. If the player
// does, they may copy this spell and may choose a new target for that copy."
// compiles as ONE ability of three effects: the bounce, the sacrifice gate
// and the copy. The shape is the trio and nothing else; a bounce alone is the
// plain emitter's, and either rider without its bounce re-reads unparsed.
export const chainCopySpellShape = (abilities) => {
  if (!Array.isArray(abilities) || abilities.length !== 1) return null;
  const effects = abilities[0]?.effects || [];
  if (effects.length !== 3) return null;
  const [bounce, gate, copy] = effects;
  if (bounce.kind !== 'bounce' || !bounce.target || gate.kind !== 'chainSacrifice' || copy.kind !== 'chainCopy') return null;
  return { target: bounce.target, sacrifice: gate.what, mayRetarget: !!copy.mayRetarget };
};
