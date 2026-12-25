import printedCards from './fixtures/aim-cards.json';
import { fourSeatState } from './deckd.fixture';
import { validateAiAction } from '../../services/aiValidation';
import { applyAiAction } from '../aiExecutor';
import { fromView, swapAction, viewFor } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities } from '../abilities';
import { SEATS } from './deckd.fixture';

let seq = 0;
/** A card with its printed text (fixtures/aim-cards.json). */
export const card = (name, owner = 'ai', extra = {}) => {
  const printed = printedCards.find(c => c.name === name);
  if (!printed) throw new Error(`No printed text for ${name}`);
  return { ...printed, instanceId: `${owner}_${name.replace(/\W+/g, '')}_${++seq}`, owner, counters: {}, summoningSickness: false, enteredAt: seq, ...extra };
};
export const MANA = { W: 9, U: 9, B: 9, R: 9, G: 9, C: 9 };
/** Four seats, `who`'s main phase, mana for anything, and the zones given. */
export const table = (who, zones = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [`${who}ManaPool`]: { ...MANA }, ...zones });
export const onStack = (spell, controller, extra = {}) => ({ instanceId: `st_${spell.instanceId}`, card: spell, controller, ...extra });
/** What the check of a computer seat's play says. */
export const check = (state, who, action) => validateAiAction(viewFor(state, who), swapAction(action, who, 'ai'));
export const play = (state, who, action) => fromView(applyAiAction(viewFor(state, who), swapAction(action, who, 'ai')).state, who);
/** Both the check and the applier refuse the play: nothing is spent, nothing cast. */
export const refused = (state, who, action) => {
  const next = play(state, who, action);
  return !check(state, who, action).ok && next.stack.length === state.stack.length && next[`${who}Hand`].length === state[`${who}Hand`].length &&
    JSON.stringify(next[`${who}ManaPool`]) === JSON.stringify(state[`${who}ManaPool`]);
};
/** The play passes the check and is on the stack. */
export const accepted = (state, who, action) => check(state, who, action).ok && play(state, who, action).stack.length === state.stack.length + 1;
/** An activated ability of `source`: the one whose text `pick` matches, or its first. */
export const activation = (source, targetCardId = null, pick = null, more = {}) => ({ type: 'ACTIVATE_ABILITY', cardId: source.instanceId,
  abilityId: compileAbilities(source).find(a => a.kind === 'activated' && !a.isManaAbility && (!pick || pick.test(a.raw))).id, ...(targetCardId ? { targetCardId: targetCardId.instanceId || targetCardId } : {}), ...more });
/** The names of everything on the table (permanents, cards in graveyards, spells, players) that `legal` takes, sorted. */
export const aimed = (state, legal) => [...SEATS.flatMap(seat => ['Battlefield', 'Graveyard'].flatMap(zone => state[`${seat}${zone}`])), ...state.stack.map(i => ({ ...i.card, instanceId: i.instanceId })), ...SEATS.map(seat => ({ instanceId: seat, name: seat }))]
  .filter(c => legal(c.instanceId)).map(c => c.name).sort();
/** Everything on the stack resolves, until a question is asked. */
export const drain = state => {
  let next = state;
  for (let i = 0; i < 40 && next.stack.length && !next.pendingResolutionChoice && !next.pendingZoneTarget && !next.pendingResolutionCast; i++) {
    const result = resolveScriptedItem(next, next.stack.at(-1));
    if (!result.handled || !result.state) return next;
    next = result.state;
  }
  return next;
};
export const names = cards => cards.map(c => c.name).sort();
