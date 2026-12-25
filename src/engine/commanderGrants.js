// EDHREC cluster 365 — the Backgrounds' "Commander creatures you own have
// "…"" (Inspiring Leader, Agent of the Iron Throne, Guild Artisan, Folk Hero,
// Passionate Archaeologist): each commander creature its controller owns has
// the quoted abilities. A quoted trigger is compiled onto the Background as a
// derived ability scoped to those commanders (abilities.js, abilityTriggers.js);
// any other quote is read as a line of each such commander by the statics view
// below. Haunted One's grant keeps its own reader (tappedTriggers.js).
// A LEAF but for seats.js, ownership.js and rememberedReads.js.
import { zoneKey, seatsOf } from './seats';
import { ownerOf } from './ownership';
import { rememberRules, withFields } from './rememberedReads';

const GRANT_RE = /^commander creatures you own have ("[^"]+"(?:,? and "[^"]+")*)\.?$/i;
const HAUNTED_ONE_QUOTE = /^Whenever this creature becomes tapped, it and other creatures you control that share a creature type with it/i;

/** The quoted abilities a line grants to its controller's commanders, or []. */
export const commanderGrantQuotes = (line) => {
  const m = String(line || '').replace(/[“”]/g, '"').replace(/\s*\([^()"]*\)\s*$/, '').trim().match(GRANT_RE);
  return m ? [...m[1].matchAll(/"([^"]+)"/g)].map(x => x[1].trim()).filter(q => !HAUNTED_ONE_QUOTE.test(q)) : [];
};
export const isTriggerQuote = quote => /^(?:when|whenever|at the beginning)\b/i.test(String(quote || '').trim());

const grantQuotesOf = rememberRules(text => text.split('\n').flatMap(commanderGrantQuotes));

/** The commander creatures `seat` owns and controls on the battlefield. */
export const ownCommanderCreatures = (state, seat) => (state?.[zoneKey(seat, 'Battlefield')] || [])
  .filter(c => c && !c.phasedOut && c.isCommander && ownerOf(c, seat) === seat && /\bcreature\b/i.test(String(c.typeLine || '')));

/**
 * The board as the statics layer reads it: each commander creature a seat
 * owns and controls carries the non-trigger quotes its Backgrounds grant as
 * lines of its own. The same state when nothing is granted.
 */
export const commanderGrantView = (state) => {
  if (!state || typeof state !== 'object') return state;
  const boards = {};
  for (const seat of seatsOf(state)) {
    const field = state[zoneKey(seat, 'Battlefield')] || [];
    const quotes = field.filter(c => c && !c.phasedOut).flatMap(grantQuotesOf)
      .filter(q => !isTriggerQuote(q));
    if (!quotes.length) continue;
    const ids = new Set(ownCommanderCreatures(state, seat).map(c => c.instanceId));
    if (!ids.size) continue;
    boards[zoneKey(seat, 'Battlefield')] = field.map(c => ids.has(c.instanceId)
      ? { ...c, rulesText: [String(c.rulesText || '').trim(), ...quotes].filter(Boolean).join('\n') } : c);
  }
  return Object.keys(boards).length ? withFields(state, boards) : state;
};
