// A small table for the tests that nothing at it goes on without an end: real
// printed cards, computer seats that decide by themselves, and the turn walked
// step by step. Nothing here looks at the clock: every loop counts.
import cards from './fixtures/r3-freeze-cards.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';
import { declareAttackers } from '../attackers';
import { beginChosenBlocks } from '../blockChoices';
import { runCleanupStep } from '../cleanupStep';
import { resolveCombatDamageStep } from '../combatDamage';
import { finishBlockDeclarations } from '../combatDeclarations';
import { advancePhaseWithDraws } from '../drawResolution';
import { checkGameEnd } from '../elimination';
import { endChain, followStack, NO_CHAINS } from '../endlessChain';
import { consumeDrawEvents } from '../events';
import { fromView, viewFor } from '../mirror';
import { beginPhaseTriggers, fireUpkeepEndTriggers } from '../mutations';
import { declarationPending, phaseTriggerEventFor, phaseTriggerKey } from '../phases';
import { activeForPriority, passPriority, PASS_RESULT } from '../priority';
import { dropQuestions, hasQuestion } from '../recovery';
import { resolveScriptedItem, resolveWithFallback } from '../resolution';
import { runStateBasedActions } from '../sba';
import { zoneKey } from '../seats';
import { blockWindowOf } from '../../services/tableSeats';

const CTX = { tokensData: {} };
const EMPTY = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
let seq = 0;

export const printed = (name) => {
  if (!cards[name]) throw new Error(`no fixture card "${name}"`);
  return cards[name];
};
/** The printed card as an object of `owner`, with the fields of `over` on top. */
export const card = (name, owner = 'ai', over = {}) => ({ keywords: [], colors: [], ...printed(name), instanceId: `${owner}_f${++seq}`, owner, tapped: false, counters: {}, summoningSickness: false, enteredAt: seq, ...over });

/** `table({ ai: { bf: ['Island', …], hand, gy, lib } })`: the main phase of `ai`, no mana floating. A name or a card object. */
export const table = (zones = {}, over = {}) => {
  const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', entryOrdinal: 5000 });
  SEATS.forEach(seat => {
    const z = zones[seat] || {};
    for (const [k, zone] of [['bf', 'Battlefield'], ['hand', 'Hand'], ['gy', 'Graveyard'], ['lib', 'Library']])
      s[zoneKey(seat, zone)] = (z[k] || []).map(x => (typeof x === 'string' ? card(x, seat) : x));
    s[zoneKey(seat, 'ManaPool')] = { ...EMPTY };
  });
  return { ...s, ...over };
};
export const times = (n, name) => Array(n).fill(name);
export const nameIn = (state, id) => SEATS.flatMap(seat => ['Battlefield', 'Hand', 'Graveyard'].flatMap(z => state[zoneKey(seat, z)] || [])).find(c => c.instanceId === id)?.name;

/** One action of `seat` as the table makes it; null when it is refused or changes nothing. */
export const act = (state, seat, action) => {
  const view = viewFor(state, seat), check = validateAiAction(view, action);
  if (!check.ok) return null;
  const after = applyAiAction(view, check.action, CTX).state;
  return after === view ? null : fromView(after, seat);
};
/** The top of the stack resolves for the seat that controls it. */
export const resolveTop = (state) => {
  const item = state.stack.at(-1), view = viewFor(state, item.controller), own = view.stack.at(-1);
  const done = resolveScriptedItem(view, own, { ...CTX, skipTargeting: true });
  const next = done.handled && done.state ? done.state : resolveWithFallback(view, own, CTX);
  const real = runStateBasedActions(fromView(next, item.controller));
  return hasQuestion(real) ? dropQuestions(real) : real;
};
/** The stack until it is empty. Every seat may answer twice at most; a chain without an end is ended. */
export const settle = (state, { answers = false, most = 2000, onEnd = () => {} } = {}) => {
  let s = state, chains = NO_CHAINS;
  const asked = new Map();
  for (let n = 0; ; n++) {
    if (n > most) throw new Error(`the stack never emptied: "${s.stack.at(-1)?.card?.name}" on top of ${s.stack.length}`);
    if (hasQuestion(s)) s = dropQuestions(s);
    chains = followStack(chains, s);
    if (chains.endless !== null) { s = endChain(s, chains); onEnd(s); continue; }
    const end = checkGameEnd(s);
    if (end.over) return { ...s, gameOver: end };
    if (!s.stack.length) return s;
    if (!s.priorityPlayer) s = { ...s, priorityPlayer: activeForPriority(s), passedInSuccession: 0 };
    const seat = s.priorityPlayer, key = `${seat} ${s.stack.map(i => i.instanceId)}`;
    if (answers && (asked.get(key) || 0) < 2) {
      asked.set(key, (asked.get(key) || 0) + 1);
      const answer = generateDummyResponse(viewFor(s, seat)).actions.find(a => a.type !== 'PASS_PHASE'), after = answer && act(s, seat, answer);
      if (after) { s = after; continue; }
    }
    const pass = passPriority(s);
    s = pass.action === PASS_RESULT.RESOLVE ? resolveTop(pass.state) : pass.state;
  }
};

/** Everybody has passed on an empty stack: the step ends, or what the rules do in it is done. */
const passStep = (state) => {
  let s = runStateBasedActions(state);
  const step = s.currentPhase, height = s.stack.length;
  if (step === 'declareAttackers' && declarationPending(s, s.activePlayer)) {
    const none = declareAttackers(s, s.activePlayer, [], CTX);
    if (none.declared.length || none.state.stack.length) return none.state;
    s = none.state;
  }
  if (step === 'declareBlockers') {
    const seat = blockWindowOf(s).pendingSeat;
    if (seat) return beginChosenBlocks(s, seat, CTX);
    const blocked = finishBlockDeclarations({ ...s, blocksDeclared: true }, CTX);
    return s.blockTriggersFired ? resolveCombatDamageStep(s, {}, CTX) : blocked;
  }
  if (s.pendingCombatDamage) return resolveCombatDamageStep(s, {}, CTX);
  if (s.pendingTurnDrawEvent) {
    s = consumeDrawEvents(s, CTX);
    if (s.stack.length > height) return s;
  }
  const event = phaseTriggerEventFor(step), key = phaseTriggerKey(s);
  if (event && s.phaseTriggersFiredFor !== key) {
    s = { ...fireUpkeepEndTriggers(s, event, s.activePlayer, CTX).state, phaseTriggersFiredFor: key };
    if (s.stack.length > height) return s;
  }
  return step === 'cleanup' || (event === 'endStep' && !s.extraEndSteps) ? runCleanupStep(s, CTX) : advancePhaseWithDraws(s, CTX);
};

/** Whole turns of a table of computer seats; `onTurn(state, plays)` as each one ends. */
export const playTurns = (state, turns, onTurn = () => {}) => {
  let s = state, plays = 0, attacked = false, steps = 0;
  const turnOf = (x) => `${x.turnNumber} ${x.activePlayer} ${x.currentExtraTurn?.id || ''}`, refused = new Set();
  for (let done = 0, turn = turnOf(s); done < turns && !s.gameOver;) {
    if (++steps > 600) throw new Error(`the turn ${turn} does not end: ${s.currentPhase}, ${plays} plays, ${s.logHistory.slice(-3).join(' | ')}`);
    s = settle(finishBlockDeclarations(beginPhaseTriggers(s, CTX), CTX), { answers: true });
    if (s.gameOver) return s;
    if (turnOf(s) !== turn) { onTurn(s, plays); done += 1; turn = turnOf(s); plays = 0; attacked = false; steps = 0; refused.clear(); continue; }
    const seat = s.activePlayer, own = { ...s, priorityPlayer: seat, passedInSuccession: 0 };
    if (['main1', 'main2'].includes(s.currentPhase)) {
      const play = generateDummyActions(viewFor(own, seat)).actions.find(a => a.type !== 'PASS_PHASE' && !refused.has(`${s.currentPhase}${JSON.stringify(a)}`));
      if (play) {
        const after = act(own, seat, play);
        if (after) { s = after; plays += 1; } else refused.add(`${s.currentPhase}${JSON.stringify(play)}`);
        continue;
      }
    }
    if (s.currentPhase === 'declareAttackers' && !attacked) {
      attacked = true;
      const view = viewFor(own, seat), attackers = generateDummyActions(view).actions.filter(a => a.type === 'DECLARE_ATTACK').map(a => validateAiAction(view, a)).filter(v => v.ok)
        .map(({ action: { cardId, target, defender, walkerId } }) => ({ cardId, target, defender, walkerId }));
      if (attackers.length) { s = fromView(applyAiAction(view, { type: 'DECLARE_ATTACKERS', attackers }, CTX).state, seat); continue; }
    }
    const next = passStep(s);
    if (next === s) throw new Error(`the step ${s.currentPhase} could not be left`);
    s = next;
  }
  return s;
};
