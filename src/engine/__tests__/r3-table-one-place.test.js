// A card is one object and in one zone at a time (CR 400.1, 400.7). Seeded
// games of four computer seats, every card dealt looked for after every step:
// none may be there twice, none may be missing.
// The shared test table (play-table.fixture.js) looks after every spell it
// resolves in the same way.
import { afterEach, describe, it, expect, vi } from 'vitest';
import { card, names, SEATS, settle, table } from './r3-table.fixture';
import { sameCards } from './play-table.fixture';
import { cardPlaces, doubledCards } from '../onePlace';
import { generateDummyActions } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';
import { hasPendingSlot, blockWindowOf } from '../../services/tableSeats';
import { initializeGameFromSeats } from '../../services/gameEngine';
import { applyAiAction } from '../aiExecutor';
import { answerResolutionChoice } from '../resolutionChoices';
import { beginChosenBlocks } from '../blockChoices';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { runCleanupStep } from '../cleanupStep';
import { advancePhaseWithDraws } from '../drawResolution';
import { checkGameEnd } from '../elimination';
import { fromView, viewFor } from '../mirror';
import { beginPhaseTriggers } from '../mutations';
import { passPriority } from '../priority';
import { resolveAutomaticCastChoice, resolveScriptedItem, resolveWithFallback } from '../resolution';
import { runStateBasedActions } from '../sba';
import { zoneKey } from '../seats';

afterEach(() => vi.restoreAllMocks());

const CTX = { tokensData: {} };
const LANDS = { ai: ['Island', 'Swamp'], ai2: ['Swamp', 'Mountain'], ai3: ['Forest', 'Swamp'], player: ['Plains', 'Island'] };
const SPELLS = {
  ai: ['Divination', 'Golgari Grave-Troll', 'Stinkweed Imp', "Night's Whisper", 'Windfall', 'Words of Wisdom', 'Reanimate', 'Notion Thief', 'Dakmor Salvage', "Stitcher's Supplier", 'Narcomoeba', 'Counsel of the Soratami'],
  ai2: ['Faithless Looting', 'Wheel of Fortune', 'Tormenting Voice', 'Stinkweed Imp', 'Lightning Bolt', 'Shock', 'Murder', 'Gravedigger', 'Flametongue Kavu', 'Village Rites', 'Phyrexian Rager', 'Golgari Grave-Troll'],
  ai3: ['Life from the Loam', 'Golgari Grave-Troll', 'Rampant Growth', 'Llanowar Elves', 'Gravedigger', 'Regrowth', 'Elvish Visionary', 'Gemrazer', 'Blood Artist', 'Persist', 'Murder', 'Solemn Simulacrum'],
  player: ['Divination', 'Cloudshift', 'Unsummon', 'Oblivion Ring', 'Serra Angel', 'Mulldrifter', 'Solemn Simulacrum', 'Counsel of the Soratami', 'Twincast', 'Laboratory Maniac', 'Windfall', 'Grizzly Bears']
};
const seeded = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
/** Four decks of sixty, opening hands kept. */
const deal = () => {
  const deckOf = seat => [...SPELLS[seat], ...SPELLS[seat], ...SPELLS[seat], ...Array.from({ length: 24 }, (_, i) => LANDS[seat][i % 2])].map(n => card(n, seat));
  const s = initializeGameFromSeats({ pod: { seats: ['ai', 'ai2', 'ai3', 'player'].map(id => ({ id, kind: 'ai', personaId: 'jace', deck: deckOf(id), commander: null, startingLife: 40 })), firstSeat: 'ai' } });
  return { ...s, ...Object.fromEntries(SEATS.map(seat => [zoneKey(seat, 'MulliganState'), 'kept'])), mulliganPhase: false };
};
/**
 * What is wrong with the cards of `state`: doubled ones, and ones that were
 * dealt and are nowhere. (While a question is open the resolving spell waits
 * with the question.)
 */
const wrong = (state, dealt) => {
  const now = cardPlaces(state);
  return [...doubledCards(state).map(c => `${c.name} is in ${c.places.join(' and ')}`),
    ...(hasPendingSlot(state) ? [] : [...dealt]).filter(([id, at]) => !now.has(id) && !state.seats[at.owner].eliminated).map(([, at]) => `${at.name} of ${at.owner} is nowhere`)];
};

/** A question the engine leaves for a computer seat, answered with the first thing allowed. */
const answer = (s) => {
  const q = s.pendingResolutionChoice;
  if (s.pendingResolutionCast) return resolveAutomaticCastChoice(s, CTX);
  if (!q) throw new Error(`a question nobody answers: ${Object.keys(s).filter(k => /^pending/.test(k) && s[k] && (!Array.isArray(s[k]) || s[k].length))}`);
  return answerResolutionChoice(s, q.kind === 'cards' ? q.cards.slice(0, q.min || 0).map(c => c.instanceId) : q.multiple ? [] : 0, CTX);
};
/** The stack emptied, the state-based actions and the triggers of the step with it. */
const calm = (s, look) => {
  for (let i = 0; i < 400 && !s.gameOver; i++) {
    s = finishBlockDeclarations(beginPhaseTriggers(s, CTX), CTX);
    if (!hasPendingSlot(s)) s = runStateBasedActions(s);
    look(s);
    const end = checkGameEnd(s);
    if (end.over) return { ...s, gameOver: end };
    if (hasPendingSlot(s)) { s = answer(s); continue; }
    if (!s.stack.length) return s;
    const r = passPriority(s);
    if (r.action !== 'RESOLVE') { s = r.state; continue; }
    const seat = r.state.stack.at(-1).controller, v = viewFor(r.state, seat), item = v.stack.at(-1);
    const done = resolveScriptedItem(v, item, { ...CTX, skipTargeting: true });
    s = fromView(done.handled && done.state ? done.state : resolveWithFallback(v, item, { ...CTX, reason: 'noAi' }), seat);
  }
  if (!s.gameOver) throw new Error(`the stack never emptied: ${s.stack.at(-1)?.card.name}`);
  return s;
};
const leave = (s) => {
  if (s.currentPhase === 'declareBlockers') {
    const seat = blockWindowOf(s).pendingSeat;
    return seat ? beginChosenBlocks(s, seat, CTX) : resolveCombatDamageStep(s, {}, CTX);
  }
  if (s.pendingCombatDamage) return resolveCombatDamageStep(s, {}, CTX);
  return s.currentPhase === 'end' || s.currentPhase === 'cleanup' ? runCleanupStep(s, CTX) : advancePhaseWithDraws(s, CTX);
};
const play = (turns) => {
  let s = deal(), steps = 0, refused = new Set(), attacked = '';
  const dealt = cardPlaces(s), cast = [], faults = new Set();
  const look = state => wrong(state, dealt).forEach(w => faults.add(w));
  for (; steps < turns * 60 && s.turnNumber <= turns && !s.gameOver; steps++) {
    s = calm(s, look);
    if (s.gameOver) break;
    const seat = s.activePlayer, at = `${s.turnNumber} ${seat} ${s.currentPhase}`;
    const v = viewFor(s, seat);
    if (['main1', 'main2'].includes(s.currentPhase)) {
      const action = (generateDummyActions(v).actions || []).find(a => a.type !== 'PASS_PHASE' && !refused.has(at + JSON.stringify(a)));
      const check = action && validateAiAction(v, action);
      if (action) refused.add(at + JSON.stringify(action));
      if (check?.ok) { s = fromView(applyAiAction(v, check.action, { ...CTX, sandboxMode: false }).state, seat); cast.push(action.type); }
      if (action) continue;
    }
    if (s.currentPhase === 'declareAttackers' && attacked !== at) {
      attacked = at;
      const attackers = (generateDummyActions(v).actions || []).filter(a => a.type === 'DECLARE_ATTACK' && validateAiAction(v, a).ok).map(a => ({ cardId: a.cardId, target: a.target, defender: a.defender }));
      if (attackers.length) { s = fromView(applyAiAction(v, { type: 'DECLARE_ATTACKERS', attackers }, { ...CTX, sandboxMode: false }).state, seat); continue; }
    }
    s = leave(s);
  }
  look(s);
  return { state: s, cast, faults: [...faults], dredged: s.logHistory.filter(l => /^\[Dredge\]/.test(l)).length };
};

describe('every card is in one place', () => {
  it.each([1, 2])('a seeded game of four computer seats, seed %i', (seed) => {
    vi.spyOn(Math, 'random').mockImplementation(seeded(seed));
    const game = play(10);
    expect(game.faults).toEqual([]);
    expect(game.cast.filter(t => t === 'CAST_SPELL').length).toBeGreaterThan(20);
    expect(game.dredged).toBeGreaterThan(0);
  }, 60000);
  it('a doubled card is found, wherever its other half lies', () => {
    const bear = card('Grizzly Bears'), s = table({ ai: { bf: [bear], gy: [bear] } });
    expect(doubledCards(s)).toEqual([{ id: bear.instanceId, name: 'Grizzly Bears', places: ['ai Battlefield', 'ai Graveyard'] }]);
    expect(doubledCards({ ...s, aiGraveyard: [], stack: [{ instanceId: 's', controller: 'ai', card: bear }] })[0].places).toEqual(['ai Battlefield', 'the stack']);
    expect(doubledCards(null)).toEqual([]); // the table is drawn before a match is dealt
  });
  it('a copy, a token and an ability of a card are not the card', () => {
    const bear = card('Grizzly Bears'), s = table({ ai: { bf: [bear, { ...bear, isToken: true }] } });
    expect(doubledCards({ ...s, stack: [{ controller: 'ai', isCopy: true, card: bear }, { controller: 'ai', card: { ...bear, isAbility: true } }] })).toEqual([]);
  });
  it('the shared test table stops on a card that leaves the game by a fault, and on a second copy of one', () => {
    const spell = card('Divination'), bear = card('Grizzly Bears', 'ai'), s = table({ ai: { bf: [bear], lib: ['Forest', 'Forest'] } });
    const on = (item) => settle({ ...s, stack: [{ instanceId: 's', controller: 'ai', ...item }] });
    expect(names(on({ card: spell }), 'ai', 'gy')).toEqual(['Divination']);
    expect(() => sameCards(s, { ...s, aiGraveyard: [bear] })).toThrow('"Grizzly Bears" is in 2 places: ai Battlefield, ai Graveyard');
    expect(() => sameCards(s, { ...s, aiBattlefield: [] })).toThrow('"Grizzly Bears" was in ai Battlefield and is nowhere now');
    expect(() => sameCards({ ...s, aiGraveyard: [bear] }, { ...s, aiGraveyard: [bear] })).not.toThrow(); // written down twice by the test
  });
});
