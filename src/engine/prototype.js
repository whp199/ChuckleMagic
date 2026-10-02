// EDHREC cluster 244 — prototype: "Prototype {cost} — P/T (You
// may cast this spell with different mana cost, color, and size. It keeps its
// abilities and types.)"
//
// A spell cast prototyped has the prototype's mana cost, the color of that
// cost, and the prototype's power and toughness (its mana value follows the
// cost). The permanent it becomes keeps them; in every other zone, and once
// it leaves the battlefield, it is the printed card again —
// restorePrototype, chained into restoreModalFront's zone sweep, which
// restoreCastFace runs for a spell leaving the stack too. The cast paths
// swap the card in with `prototypeCard` (the bestow/face-down precedent),
// so the cost they read is the prototype's. A leaf: no imports.

const PROTOTYPE_LINE = /^prototype\s*((?:\{[^}]+\}\s*)+)\s*[—–-]\s*(\d+)\/(\d+)/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();
const symbols = cost => String(cost || '').match(/\{[^}]+\}/g) || [];
const manaValueOf = cost => symbols(cost).reduce((n, sym) => n + (/^\{\d+\}$/.test(sym) ? Number(sym.slice(1, -1)) : /^\{[XYZ]\}$/i.test(sym) ? 0 : 1), 0);
const colorsOf = cost => ['W', 'U', 'B', 'R', 'G'].filter(c => symbols(cost).some(sym => sym.toUpperCase().includes(c)));

/** The printed prototype: `{ cost, power, toughness }`, or null. */
export const prototypeOf = card => {
  if (!card) return null;
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = PROTOTYPE_LINE.exec(stripReminder(line));
    if (m) return { cost: m[1].replace(/\s+/g, ''), power: m[2], toughness: m[3] };
  }
  return null;
};

/** Is this printed line a prototype line (the compiler and the coverage report)? */
export const isPrototypeLine = line => PROTOTYPE_LINE.test(stripReminder(line));

/** The card as a prototyped spell: the prototype's cost, color and size; the printed values kept to restore. */
export const prototypeCard = card => {
  const p = prototypeOf(card);
  if (!p || card.prototyped === true) return card;
  const original = Object.fromEntries(['manaCost', 'cmc', 'power', 'toughness', 'colors', 'color'].filter(k => Object.hasOwn(card, k)).map(k => [k, card[k]]));
  const colors = colorsOf(p.cost);
  return { ...card, prototyped: true, prototypeOriginal: original, manaCost: p.cost, cmc: manaValueOf(p.cost),
    power: p.power, toughness: p.toughness, colors, color: '' };
};

/** The printed card again (any zone but the battlefield, or the stack it was cast onto). */
export const restorePrototype = card => {
  // EDHREC cluster 248 — a declined prototype (`prototyped: false`) is the
  // cast's answer too: a card that left forgets it, so its next cast asks.
  if (!card?.prototypeOriginal) {
    if (card?.prototyped !== false) return card;
    const plain = { ...card };
    delete plain.prototyped;
    return plain;
  }
  const restored = { ...card };
  for (const k of ['manaCost', 'cmc', 'power', 'toughness', 'colors', 'color']) delete restored[k];
  Object.assign(restored, card.prototypeOriginal);
  delete restored.prototyped; delete restored.prototypeOriginal;
  return restored;
};
