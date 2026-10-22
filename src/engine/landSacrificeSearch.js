// EDHREC cluster 510 — a spell's own sacrifice of lands before its search:
// "Sacrifice two lands. Search your library for four basic land cards, put
// them onto the battlefield tapped, then shuffle." (Planar Engineering) and
// "Sacrifice any number of lands. Search your library for up to that many
// land cards, …" (Scapeshift). The lands are chosen as the spell resolves
// (CR 608.2d): a human picks them with the spell still on the stack, the
// answer is stamped on the stack item and the search rung resolves it again;
// an engine seat picks by policy. They are sacrificed as the search's first
// pre-atom, and "that many" is how many were. Planar Engineering finds four
// whatever it gave up; with no more lands than it names, it sacrifices them all.
//
// An engine seat's policy: its tapped lands first (they make no more mana
// this turn), basics before the rest. For "any number" it gives up only its
// tapped lands, and no more of them than its library holds land cards to
// replace them with — the board it ends with is never smaller.
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { matchesSearchFilter, sacrificePool } from './abilities';
import { registerResumer } from './resumers';
import { seatIsHuman, zoneKey, labelFor } from './seats';

const KEY = 'landSacrificeSearch';
const STAMP = 'sacrificedLandIds';

/** The lands its controller may sacrifice, the shared keep-sacrifice pool. */
const candidatesOf = (state, seat) => sacrificePool(state[zoneKey(seat, 'Battlefield')] || [], 'land', { staticsMap: computeStatics(state), state });
const required = (count, cands) => count === 'any' ? null : Math.min(count, cands.length);

const policyIds = (state, seat, shape, cands) => {
  const statics = computeStatics(state);
  const basic = c => /\bbasic\b/i.test(effectiveTypeLine(c, statics));
  const ranked = [...cands].sort((a, b) => (Number(!!b.tapped) - Number(!!a.tapped)) || (Number(basic(b)) - Number(basic(a))));
  if (shape.count !== 'any') return ranked.slice(0, shape.count).map(c => c.instanceId);
  const replaceable = (state[zoneKey(seat, 'Library')] || []).filter(c => matchesSearchFilter(c, shape.searchFilter, statics)).length;
  return ranked.filter(c => c.tapped).slice(0, replaceable).map(c => c.instanceId);
};

const ask = (state, item, count, cands) => {
  const name = item.card.name, any = count === 'any', n = any ? cands.length : required(count, cands);
  return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', cards: cands, min: any ? 0 : n, max: n,
    controller: item.controller, who: item.controller, audience: item.controller, sourceCardName: name,
    choiceLabel: any ? 'sacrifice any number of lands' : `sacrifice ${n} lands`,
    prompt: any ? `"${name}": sacrifice any number of lands, then search for up to that many land cards.` : `"${name}": sacrifice ${n} lands.`,
    resumeKey: KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, count } } };
};

/**
 * The lands sacrificed before the search: `{ ids, mutations }` (the
 * sacrifice and its line, the search's first pre-atoms), or `{ state }` with
 * the human's question parked and the spell still on the stack.
 */
export const landSacrificeChoice = (state, item, controller, shape) => {
  const cands = candidatesOf(state, controller), need = required(shape.count, cands);
  const stamped = Array.isArray(item[STAMP]) ? cands.filter(c => item[STAMP].includes(c.instanceId)).map(c => c.instanceId) : null;
  const ids = stamped && (need === null || stamped.length === need) ? stamped
    : !cands.length ? [] : need !== null && cands.length <= shape.count ? cands.map(c => c.instanceId)
      : seatIsHuman(state, controller) ? null : policyIds(state, controller, shape, cands);
  if (!ids) return { state: ask(state, item, shape.count, cands) };
  const gone = cands.filter(c => ids.includes(c.instanceId));
  return { ids, mutations: [{ type: 'LOG_MESSAGE', message: `"${item.card.name}": ${labelFor(controller)} sacrifices ${gone.length ? gone.map(c => `"${c.name}"`).join(', ') : 'no lands'}.` },
    ...(gone.length ? [{ type: 'SACRIFICE_ALL', filter: { cardIds: ids, side: controller } }] : [])] };
};

// The answer: the chosen lands, stamped on the spell for the search rung's
// next pass. An answer that names a land no longer there, or the wrong number
// of them, is asked again.
registerResumer(KEY, request => ({ decide: () => null,
  settle: (state, answers) => {
    const idx = (state.stack || []).findIndex(i => i.instanceId === request.payload?.itemId);
    if (idx < 0) return state;
    const item = state.stack[idx], cands = candidatesOf(state, item.controller);
    const count = request.payload?.count === 'any' ? 'any' : Math.max(1, Math.floor(Number(request.payload?.count) || 1));
    const ids = answers.at(-1)?.answer, need = required(count, cands);
    const valid = Array.isArray(ids) && new Set(ids).size === ids.length && ids.every(id => cands.some(c => c.instanceId === id)) && (need === null || ids.length === need);
    if (!valid) return ask(state, item, count, cands);
    return { ...state, stack: state.stack.map((s, i) => (i === idx ? { ...s, [STAMP]: [...ids] } : s)) };
  } }));
