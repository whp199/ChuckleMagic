import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-emblems-336.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { emitEvent } from '../events';
import { isEliminated } from '../seats';
import { computeStatics } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_em_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const loyalty = c => compileAbilities(c).filter(a => a.kind === 'loyalty');
const activate = (s, who, source, ability, extra = {}) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, ...extra }));
const step = (s, phase, active) => drain(beginPhaseTriggers({ ...s, currentPhase: phase, activePlayer: active, priorityPlayer: active, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const emblemsOf = (s, seat) => (s.emblems || []).filter(e => e.controller === seat && e.kind === 'quoted');

describe('the reads (EDHREC cluster 336)', () => {
  it('reads each emblem', () => {
    expect(loyalty(card('Ob Nixilis Reignited', 'ai'))[2].effects).toMatchObject([{ kind: 'quotedEmblem', who: 'targetOpponent', text: 'Whenever a player draws a card, you lose 2 life.' }]);
    expect(loyalty(card('Chandra, Awakened Inferno', 'ai'))[0].effects).toMatchObject([{ kind: 'quotedEmblem', who: 'eachOpponent' }]);
    expect(loyalty(card('Vraska, Golgari Queen', 'ai'))[2].effects).toMatchObject([{ kind: 'quotedEmblem', text: 'Whenever a creature you control deals combat damage to a player, that player loses the game.' }]);
    expect(loyalty(card('Teferi, Temporal Archmage', 'ai'))[2].effects).toMatchObject([{ kind: 'quotedEmblem' }]);
  });
});

describe('emblems (EDHREC cluster 336)', () => {
  it.each(ENGINE)("%s: Ob Nixilis Reignited's −8 gives the target opponent an emblem that drains them on every draw", who => {
    const [foe, other] = othersOf(who), ob = card('Ob Nixilis Reignited', who, { counters: { loyalty: 8 } });
    const s = activate(board(who, { [who + 'Battlefield']: [ob] }), who, ob, loyalty(ob)[2], { targetCardId: foe });
    expect(emblemsOf(s, foe)).toHaveLength(1);
    expect(emblemsOf(s, who)).toHaveLength(0);
    const life = s[foe + 'Life'];
    const drew = drain(applyMutations(s, [{ type: 'DRAW_CARDS', controller: other, amount: 1 }], other, { forceStackTriggers: true }));
    expect(drew[foe + 'Life']).toBe(life - 2);
    const own = drain(applyMutations(drew, [{ type: 'DRAW_CARDS', controller: foe, amount: 1 }], foe, { forceStackTriggers: true }));
    expect(own[foe + 'Life']).toBe(life - 4);
  });

  it.each(ENGINE)("%s: Chandra, Awakened Inferno's +2 gives each opponent an emblem that burns them at their upkeep", who => {
    const others = othersOf(who), chandra = card('Chandra, Awakened Inferno', who, { counters: { loyalty: 6 } });
    const s = activate(board(who, { [who + 'Battlefield']: [chandra] }), who, chandra, loyalty(chandra)[0]);
    expect(others.map(o => emblemsOf(s, o).length)).toEqual([1, 1, 1]);
    const foe = others[0], life = s[foe + 'Life'];
    const upkeep = step(s, 'upkeep', foe);
    expect(upkeep[foe + 'Life']).toBe(life - 1);
    expect(upkeep[who + 'Life']).toBe(s[who + 'Life']);
  });

  it.each(ENGINE)("%s: Vraska, Golgari Queen's emblem makes a player her controller's creature connects with lose the game", who => {
    const foe = othersOf(who)[0], vraska = card('Vraska, Golgari Queen', who, { counters: { loyalty: 9 } }), bears = card('Grizzly Bears', who);
    const s = activate(board(who, { [who + 'Battlefield']: [vraska, bears] }), who, vraska, loyalty(vraska)[2]);
    expect(emblemsOf(s, who)).toHaveLength(1);
    const hit = drain(emitEvent(s, { type: 'combatDamageToPlayer', controller: who, subject: bears, payload: { damage: 2, defender: foe } }, {}).state);
    expect(isEliminated(hit, foe)).toBe(true);
  });
});

describe("Teferi, Temporal Archmage's emblem (EDHREC cluster 336)", () => {
  it.each(ENGINE)('%s: its planeswalkers activate loyalty abilities on any turn at instant speed', who => {
    const teferi = card('Teferi, Temporal Archmage', who, { counters: { loyalty: 10 } }), jace = card('Jace Beleren', who, { counters: { loyalty: 3 } });
    const s = activate(board(who, { [who + 'Battlefield']: [teferi, jace] }), who, teferi, loyalty(teferi)[2]);
    expect(emblemsOf(s, who)).toHaveLength(1);
    const map = computeStatics(s);
    expect(compileAbilities(jace, map).filter(a => a.kind === 'loyalty').every(a => a.timing === 'instant')).toBe(true);
    // On another player's turn, Jace's +2 resolves for its controller.
    const foe = othersOf(who)[0], theirTurn = { ...s, activePlayer: foe, priorityPlayer: who, currentPhase: 'main1' };
    const plus = compileAbilities(jace, map).find(a => a.kind === 'loyalty');
    const t = drain(act(theirTurn, who, { type: 'ACTIVATE_ABILITY', cardId: jace.instanceId, abilityId: plus.id }));
    expect(t[who + 'Battlefield'].find(c => c.instanceId === jace.instanceId).counters.loyalty).toBe(5);
    // Without the emblem, Jace keeps sorcery timing.
    expect(compileAbilities(jace, computeStatics(board(who, { [who + 'Battlefield']: [jace] }))).filter(a => a.kind === 'loyalty').every(a => a.timing === 'sorcery')).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 336)', () => {
  it("is the opponent who loses life when an engine seat's Ob Nixilis emblem is theirs", () => {
    const ob = card('Ob Nixilis Reignited', 'ai', { counters: { loyalty: 8 } });
    const s = activate(human(board('ai', { aiBattlefield: [ob] }), 'player'), 'ai', ob, loyalty(ob)[2], { targetCardId: 'player' });
    expect(emblemsOf(s, 'player')).toHaveLength(1);
    const life = s.playerLife;
    expect(drain(applyMutations(s, [{ type: 'DRAW_CARDS', controller: 'ai2', amount: 1 }], 'ai2', { forceStackTriggers: true })).playerLife).toBe(life - 2);
  });
});
