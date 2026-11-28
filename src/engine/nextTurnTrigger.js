// EDHREC cluster 549 — "Until your next turn, whenever <event>, <effect>"
// (Tasha, Unholy Archmage's +1; Tamiyo, Inquisitive Student's +2; Jace,
// Reality Sculptor's −3; Tamiyo Meets the Story Circle's chapter I): a
// delayed triggered ability the resolving ability creates (CR 603.7), which
// triggers each time its event happens until its controller's next turn
// begins (CR 611.2b). It is not the source's: the planeswalker may leave and
// the trigger stands.
//
// Held as a quoted emblem (quotedEmblem.js) whose quote is the trigger
// without its duration, `until` its controller (gameEngine.js ends it as that
// player's turn begins), so the existing trigger and effect readers compile
// the quote and the bus delivers it. The source's own name in the event —
// "attacks you or Tasha, Unholy Archmage", "deals combat damage to Vraska" —
// is that planeswalker alone: the quote reads "a planeswalker you control"
// and the emblem is `guard`ed to the object the source was as it resolved.

const clean = s => String(s || '').replace(/[’]/g, "'");
const escapeRe = s => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const NEXT_TURN_TRIGGER_RE = /^until your next turn, (whenever .+)$/i;

/**
 * A loyalty line's "Until your next turn, whenever …" with the source's own
 * name (in full, before its comma, or its first name) read as "this
 * planeswalker"; any other line unchanged.
 */
export const selfNamedNextTurn = (text, card) => {
  const t = String(text || '');
  if (!/^\s*until your next turn, whenever\b/i.test(t) || !card?.name) return t;
  const full = String(card.name).split(' // ')[0], short = full.split(',')[0], first = short.split(/\s+the\s+/i)[0].split(/\s+/)[0];
  const names = [...new Set([full, short, first].filter(n => n && n.length > 2))].sort((a, b) => b.length - a.length);
  return t.replace(new RegExp(`\\b(?:${names.map(escapeRe).join('|')})(?![\\w'])`, 'g'), 'this planeswalker');
};

/**
 * The quote and its guard for "Until your next turn, whenever …, <effect>."
 * — or null. `served(quote)` is the emblem readers' own test.
 */
export const nextTurnTriggerOf = (sentence, served) => {
  const m = clean(sentence).trim().match(NEXT_TURN_TRIGGER_RE);
  if (!m) return null;
  let body = m[1], guardSelf = false;
  // "attacks you or this planeswalker" / "deals combat damage to this planeswalker".
  const self = body.replace(/^(whenever a creature attacks you or) this planeswalker,/i, '$1 a planeswalker you control,')
    .replace(/^(whenever a creature deals combat damage to) this planeswalker,/i, '$1 a planeswalker you control,');
  if (self !== body) { body = self; guardSelf = true; }
  if (/\bthis planeswalker\b/i.test(body)) return null;
  const text = `${body[0].toUpperCase()}${body.slice(1).replace(/\.?$/, '.')}`;
  return served(text) ? { text, guardSelf } : null;
};
