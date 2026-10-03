// EDHREC cluster 268 — Time Wipe's SHAPE, as a leaf abilities.js can import
// (the rung is engine/timeWipe.js).
export const TIME_WIPE_RE = /^return a creature you control to its owner['’]s hand, then destroy all creatures\.?$/i;

export const soleTimeWipe = (abilities) => {
  const all = (abilities || []).flatMap(a => a.effects || []);
  return all.length === 1 && all[0].kind === 'timeWipe' ? all[0] : null;
};
