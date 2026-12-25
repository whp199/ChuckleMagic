// A commander on its way to a hand or a library (CR 903.9b): "If a commander
// would be put into its owner's hand or library from anywhere, its owner may
// put it into the command zone instead." This replaces the move, so it is
// settled before the card moves: no trigger sees it reach the hand, and what
// the effect does next (a shuffle, a card revealed from the top) happens to a
// library it never went to. The appliers ask `commanderDestination` once for
// each such move.
//
// An engine seat answers at once. It takes a commander out of the way of its
// library, where it would be lost, and keeps one that comes to its hand, where
// it is cast without the tax — unless the card works from the command zone.
//
// A person is asked first. The resolution is worked out on a state that is
// then thrown away; where it would move a person's commander, the question is
// put to them and the same item resolves again with their answer
// (`askAboutCommanders`; the 'commanderHome' resumer is in resolution.js). What
// was left to chance before the question comes out the same again: the draws
// are kept with it (`drawn`). A move made
// outside such a resolution (a cost, a draw, a card moved by hand) is asked
// about once it is made, by the table's own watch (commanderReturn.js), as one
// that went to the graveyard or exile is.
import { commanderEntry } from './commandZone';
import { isEliminated, seatIsHuman, zoneKey } from './seats';
import { ownerOf } from './ownership';

const commanderOf = card => (Array.isArray(card?.mergedCards) && card.mergedCards.find(c => c.isCommander)) || (card?.isCommander ? card : null);

// Written so for cards that act there: eminence, "from the command zone".
const worksInCommandZone = card => /\beminence\b|\bcommand zone\b/i.test(String(card.rulesText || ''));

/** An engine seat's answer: 'commandZone', or the zone the card was going to. */
export const commanderHomePolicy = (card, to) => to === 'library' || worksInCommandZone(card) ? 'commandZone' : to;

/** The choice its owner made for this stay in a hand or library, kept on the card. */
export const markCommanderHome = (card, to) => (card.isCommander ? { ...card, zoneChoiceMade: to } : card);

// The resolution being worked out: the answers given so far, the moves nobody has answered for,
// and every random number drawn in it.
let desk = null;

/**
 * Where a card goes that an effect puts into its owner's hand or library:
 * `{ to, settled }`. `settled` says the owner has chosen (or its engine seat
 * has); otherwise the card goes where it was going and the table asks after.
 */
export const commanderDestination = (state, card, to, hint = null) => {
  const piece = (to === 'hand' || to === 'library') && !card?.isToken && !card?.isCopy ? commanderOf(card) : null;
  if (!piece) return { to, settled: false };
  const owner = ownerOf(piece, hint);
  if (isEliminated(state, owner) || !commanderEntry(state[zoneKey(owner, 'CommandZone')], piece)) return { to, settled: false };
  const known = desk?.answers.find(a => a.cardId === piece.instanceId && a.to === to);
  if (known) return { to: known.goes, settled: true };
  if (!seatIsHuman(state, owner)) return { to: commanderHomePolicy(piece, to), settled: true };
  desk?.asked.push({ card: piece, to, owner, drawn: [...desk.drawn] });
  return { to, settled: false };
};

/** The line that says a commander was replaced on its way (CR 903.9b). */
export const commanderHomeLine = (card, to) => `"${card.name}" goes to the Command Zone instead of the ${to}.`;

const atDesk = (answers, run) => {
  const outer = desk, mine = { answers, asked: [], drawn: [] }, random = Math.random;
  // A coin that was flipped, a card picked at random before the question: the same again (CR 608.2).
  const again = answers.at(-1)?.drawn || [];
  Math.random = () => { const n = mine.drawn.length < again.length ? again[mine.drawn.length] : random(); mine.drawn.push(n); return n; };
  desk = mine;
  try { return { result: run(), asked: mine.asked[0] || null }; } finally { desk = outer; Math.random = random; }
};

/**
 * Work something out (`run() → { state, … }`) with the answers known so far.
 * Where it moves a person's commander nobody has asked about, `ask(request)`
 * makes the state that puts the question instead; `ask` returning null keeps
 * the result, and the table asks after the move. Inside another such
 * resolution the outer one asks.
 */
export const askAboutCommanders = (answers, run, ask) => {
  if (desk && !answers.length) return run();
  const { result, asked } = atDesk(answers, run);
  return (asked && ask(asked, result)) || result;
};

/** The question, as the table's own choice window shows it. */
export const commanderHomeRequest = ({ card, to, owner, drawn }, controller, sourceName, payload) => ({
  type: 'resolutionChoice', kind: 'options', controller, who: owner, audience: owner, sourceCardName: sourceName,
  choiceLabel: 'zone for your commander',
  choiceNote: `Your commander "${card.name}" would be put into ${to === 'hand' ? 'your hand' : 'your library'}. You may put it into the command zone instead.`,
  labels: ['Put it into the command zone', to === 'hand' ? 'Let it go to your hand' : 'Let it go to your library'],
  min: 1, max: 1, resumeKey: 'commanderHome', remainingSeats: [], answers: [],
  payload: { ...payload, cardId: card.instanceId, to, drawn }
});

/** The answers with this one added; null for an answer that is not one of the two. */
export const withCommanderAnswer = (data, answer) => (answer !== 0 && answer !== 1 ? null
  : [...(data.known || []).map(({ cardId, to, goes }) => ({ cardId, to, goes })), { cardId: data.cardId, to: data.to, goes: answer === 0 ? 'commandZone' : data.to, drawn: data.drawn }]);
