// Deck D — the DRAW replacements (CR 614), read per draw event by the one
// draw loop (services/gameEngine.js `drawCards`):
//
//   "If you would draw a card while you have no cards in hand, draw two cards
//    instead."                                        — Phial of Galadriel
//   "If you would draw a card except the first one you draw in each of your
//    draw steps, draw two cards instead."        — Alhammarret's Archive
//   "If you would draw a card while your library has no cards in it, instead
//    return a creature card from your graveyard to the battlefield. If you
//    can't, you lose the game."                       — Out of the Tombs
//   "If you would draw a card while your library has no cards in it, you win
//    the game instead."                               — Laboratory Maniac;
//                                                       Jace, Wielder of Mysteries
//
// The empty-hand shape is applied inside the loop (one more card, once — the
// hand is no longer empty for the next event, CR 614.5). The empty-library
// shapes PARK a resolution choice: the draw loop cannot apply a zone move or
// a game result itself, so the request rides `pendingResolutionChoice` under
// the `emptyLibraryDraw` resumer (engine/drawResolution.js), which answers
// for an AI seat at once and waits for a human. A card that would be
// replaced is not drawn, so nothing is decked out.
//
// The sentence readers are pure; `activeDrawReplacements` reads the board.
import { zoneKey, opponentsOf } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';
import { speedGatedLines, MAX_SPEED_PREFIX } from './speed';

// EDHREC cluster 232 — a "Max speed —" line (Vnwxt, Verbose Host) is read on
// the board only at its controller's max speed; asked of a card alone, it is
// the line it prints.
const lines = (card, state = null, seat = null) => {
  const raw = String(card?.rulesText || '').replace(/\([^)]*\)/g, '').split('\n').map(s => s.trim().replace(/\s+/g, ' ')).filter(Boolean);
  return state ? speedGatedLines(raw, state, seat) : raw.map(line => line.replace(MAX_SPEED_PREFIX, ''));
};

// EDHREC cluster 232 — the unconditional doubler (Thought Reflection; Vnwxt at max speed).
export const DRAW_TWO = /^if you would draw a card, draw two cards instead\.?$/i;
export const EMPTY_HAND_DRAW_TWO = /^if you would draw a card while you have no cards in hand, draw two cards instead\.?$/i;
export const EXCEPT_FIRST_DRAW_TWO = /^if you would draw a card except the first one you draw in each of your draw steps, draw two cards instead\.?$/i;
export const EMPTY_LIBRARY_RETURN = /^if you would draw a card while your library has no cards in it, instead return a creature card from your graveyard to the battlefield\. if you can'?t, you lose the game\.?$/i;
export const EMPTY_LIBRARY_WIN = /^if you would draw a card while your library has no cards in it, you win the game instead\.?$/i;
// EDHREC cluster 160 — Notion Thief, read off every OTHER seat's battlefield
// by the draw loop (`drawStealerFor`), never as a replacement of its own
// controller's draws.
export const OPPONENT_DRAW_STEAL = /^if an opponent would draw a card except the first one they draw in each of their draw steps, instead that player skips that draw and you draw a card\.?$/i;

/** One printed line → `{ kind }` or null. */
export const drawReplacementOf = (line) => {
  const s = String(line || '').trim();
  if (DRAW_TWO.test(s)) return { kind: 'drawTwo' };
  if (EMPTY_HAND_DRAW_TWO.test(s)) return { kind: 'emptyHandDrawTwo' };
  if (EXCEPT_FIRST_DRAW_TWO.test(s)) return { kind: 'exceptFirstDrawTwo' };
  if (EMPTY_LIBRARY_RETURN.test(s)) return { kind: 'emptyLibraryReturn' };
  if (EMPTY_LIBRARY_WIN.test(s)) return { kind: 'emptyLibraryWin' };
  if (OPPONENT_DRAW_STEAL.test(s)) return { kind: 'opponentDrawSteal' };
  return null;
};
export const drawReplacementsOf = (card, state = null, seat = null) => lines(card, state, seat).map(drawReplacementOf).filter(Boolean);
export const hasDrawReplacement = (card) => drawReplacementsOf(card).length > 0;

// EDHREC cluster 109 — dredge (Life from the Loam): a draw replacement that
// lives on a card in the GRAVEYARD. "Dredge N (If you would draw a card, you
// may mill N cards instead. If you do, return this card from your graveyard
// to your hand.)" It applies only while N cards are in the library (CR
// 702.52a); the draw loop parks the choice (`dredgeDrawRequest`), an engine
// seat answers by policy, a human through the choice modal.
export const dredgeOf = (card) => {
  const line = lines(card).find(s => /^dredge \d+$/i.test(s));
  const n = line ? parseInt(line.match(/^dredge (\d+)$/i)[1], 10) : null;
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** The dredge offers `seat` has right now: `[{ kind: 'dredge', amount, source }]`, in graveyard order. */
export const dredgeOptions = (state, seat) => {
  const library = state?.[zoneKey(seat, 'Library')] || [];
  return (state?.[zoneKey(seat, 'Graveyard')] || []).flatMap(card => {
    const n = dredgeOf(card);
    return n && library.length >= n ? [{ kind: 'dredge', amount: n, source: card }] : [];
  });
};

/** The parked dredge choice: one option per dredge card, then the draw. */
export const dredgeDrawRequest = ({ controller, options, remainingDraws, stolenDraw = false }) => ({
  type: 'resolutionChoice', controller, who: controller, audience: controller, sourceCardName: 'Dredge',
  resumeKey: 'dredgeDraw', remainingSeats: [], answers: [], kind: 'options',
  labels: [...options.map(o => `Dredge ${o.amount}: mill ${o.amount} cards instead and return "${o.source.name}" to your hand`), 'Draw a card'],
  min: 1, max: 1, choiceNote: 'You would draw a card.',
  payload: { controller, sourceName: 'Dredge', remainingDraws, continuations: [], ...(stolenDraw ? { stolenDraw } : {}),
    dredges: options.map(o => ({ cardId: o.source.instanceId, name: o.source.name, amount: o.amount })) }
});

/** The replacements `seat` controls right now: `[{ kind, source }]`. A phased-out or silenced source counts for nothing. */
export const activeDrawReplacements = (state, seat) => {
  const field = state?.[zoneKey(seat, 'Battlefield')] || [];
  if (field.length === 0) return [];
  let statics = null;
  const out = [];
  for (const card of field) {
    if (!card || card.phasedOut) continue;
    const found = drawReplacementsOf(card, state, seat);
    if (found.length === 0) continue;
    if (statics === null) statics = computeStatics(state);
    if (hasLostAllAbilities(statics, card)) continue;
    found.forEach(r => out.push({ ...r, source: card }));
  }
  return out;
};

/**
 * EDHREC cluster 160 — the Notion Thief that takes `seat`'s draw, or null: the
 * first live opponent in turn order after `seat` controlling one (the drawer
 * would order several; one applies, and the draw it makes is not taken again).
 */
export const drawStealerFor = (state, seat) => {
  let statics = null;
  for (const other of opponentsOf(state, seat)) {
    for (const card of state?.[zoneKey(other, 'Battlefield')] || []) {
      if (!card || card.phasedOut || !drawReplacementsOf(card, state, other).some(r => r.kind === 'opponentDrawSteal')) continue;
      if (statics === null) statics = computeStatics(state);
      if (hasLostAllAbilities(statics, card)) continue;
      return { source: card, seat: other };
    }
  }
  return null;
};

/**
 * The parked request for an empty-library replacement. A win, or a return
 * with nothing to return, is a one-option prompt that says why; a return
 * with candidates is a card pick. `remainingDraws` is what the draw loop
 * still owed after this event; the resumer draws them after settling.
 */
export const emptyLibraryDrawRequest = ({ controller, replacement, candidates, remainingDraws }) => {
  const name = replacement.source.name;
  const base = {
    type: 'resolutionChoice', controller, who: controller, audience: controller, sourceCardName: name,
    resumeKey: 'emptyLibraryDraw', remainingSeats: [], answers: [],
    payload: { controller, kind: replacement.kind, sourceName: name, remainingDraws, continuations: [] }
  };
  if (replacement.kind === 'emptyLibraryWin') {
    return { ...base, kind: 'options', labels: [`Win the game with ${name}`], min: 1, max: 1,
      choiceNote: 'You would draw a card from an empty library.' };
  }
  if (candidates.length === 0) {
    return { ...base, kind: 'options', labels: [`No creature card to return — ${name} loses you the game`], min: 1, max: 1,
      choiceNote: 'You would draw a card from an empty library, and your graveyard holds no creature card.' };
  }
  return { ...base, kind: 'cards', cards: candidates, min: 1, max: 1,
    choiceLabel: 'return a creature card from your graveyard to the battlefield instead of drawing' };
};
