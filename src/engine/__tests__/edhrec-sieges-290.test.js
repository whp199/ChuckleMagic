import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-sieges-290.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers, fireUpkeepEndTriggers } from '../mutations';
import { findPermanent } from '../seats';
import { effectiveStats, computeStatics, staticClauseServed } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget && !n.pendingKeepSacrifice && !n.pendingDiscardRequest; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const on = (s, id) => findPermanent(s, id)?.card;
const step = (s, phase, active) => drain(beginPhaseTriggers({ ...s, currentPhase: phase, activePlayer: active, priorityPlayer: active, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const staged = name => compileAbilities(card(name, 'ai')).filter(a => a.stage?.kind === 'mode');

describe('the reads (EDHREC cluster 290)', () => {
  it("reads each Siege's modes", () => {
    const kinds = name => Object.fromEntries(staged(name).map(a => [a.stage.name, (a.effects || []).map(e => e.kind)]));
    expect(kinds('Hollowmurk Siege').sultai).toEqual(['draw']);
    expect(kinds('Frontier Siege').khans).toEqual(['mana']);
    expect(staged('Barrensteppe Siege').find(a => a.stage.name === 'mardu').interveningIf).toEqual({ kind: 'creatureDiedUnderYouThisTurn' });
    expect(kinds('Struggle for Project Purity').brotherhood).toEqual(['draw', 'drawForEachDrawnThisWay']);
    expect(kinds('Monastery Siege').khans).toEqual(['draw', 'discard']);
    expect(staticClauseServed(card('Frostcliff Siege', 'ai'), '• Temur — Creatures you control get +1/+0 and have trample and haste.')).toBe(true);
  });
});

describe('Siege modes (EDHREC cluster 290)', () => {
  it.each(ENGINE)('%s: Frostcliff Siege as Temur; Hollowmurk Siege as Sultai, once each turn', who => {
    const bears = card('Grizzly Bears', who);
    for (const [mode, power, keywords] of [['temur', 3, true], ['jeskai', 2, false]]) {
      const s = board(who, { [who + 'Battlefield']: [card('Frostcliff Siege', who, { chosenMode: mode }), bears] });
      const st = computeStatics(s);
      expect(effectiveStats(s, bears).power).toBe(power);
      expect(['trample', 'haste'].map(k => hasKeywordWithStatics(bears, k, st))).toEqual([keywords, keywords]);
    }
    // Hollowmurk Siege: a counter on a creature you control draws a card, once a turn.
    const h0 = board(who, { [who + 'Battlefield']: [card('Hollowmurk Siege', who, { chosenMode: 'sultai' }), bears] });
    const h1 = drain(applyMutations(h0, [{ type: 'ADD_COUNTER', cardId: bears.instanceId, counterType: '+1/+1', amount: 1 }], who, { forceStackTriggers: true }));
    expect(h1[who + 'Hand'].length - h0[who + 'Hand'].length).toBe(1);
    const h2 = drain(applyMutations(h1, [{ type: 'ADD_COUNTER', cardId: bears.instanceId, counterType: '+1/+1', amount: 1 }], who, { forceStackTriggers: true }));
    expect(h2[who + 'Hand'].length).toBe(h1[who + 'Hand'].length);
  });

  it.each(ENGINE)('%s: Frontier Siege as Khans adds {G}{G} in each main phase; Barrensteppe Siege as Mardu', who => {
    const f0 = board(who, { [who + 'Battlefield']: [card('Frontier Siege', who, { chosenMode: 'khans' })] });
    expect(step(f0, 'main1', who)[who + 'ManaPool'].G).toBe(2);
    expect(step(f0, 'main2', who)[who + 'ManaPool'].G).toBe(2);
    const dragons = board(who, { [who + 'Battlefield']: [card('Frontier Siege', who, { chosenMode: 'dragons' })] });
    expect(step(dragons, 'main1', who)[who + 'ManaPool'].G || 0).toBe(0);
    // Barrensteppe Siege as Mardu: only after a creature of its controller's died this turn.
    const foes = SEATS.filter(s => s !== who);
    const fields = Object.fromEntries(foes.map(s => [s + 'Battlefield', [card('Hill Giant', s)]]));
    const b0 = board(who, { [who + 'Battlefield']: [card('Barrensteppe Siege', who, { chosenMode: 'mardu' })], ...fields });
    const quiet = step(b0, 'end', who);
    expect(foes.every(s => quiet[s + 'Battlefield'].length === 1)).toBe(true);
    const died = step({ ...b0, creatureDiedThisTurn: true, creaturesDiedThisTurn: 1, creatureDeathsBySeatThisTurn: { [who]: 1 } }, 'end', who);
    expect(foes.every(s => died[s + 'Battlefield'].length === 0)).toBe(true);
    // Another seat's creature dying does not count.
    const theirs = step({ ...b0, creatureDiedThisTurn: true, creaturesDiedThisTurn: 1, creatureDeathsBySeatThisTurn: { [foes[0]]: 1 } }, 'end', who);
    expect(foes.every(s => theirs[s + 'Battlefield'].length === 1)).toBe(true);
  });

  it.each(ENGINE)("%s: a creature's death is recorded under its controller; Struggle for Project Purity and Monastery Siege", who => {
    const bears = card('Grizzly Bears', who);
    const d = applyMutations(board(who, { [who + 'Battlefield']: [bears] }), [{ type: 'DAMAGE_CREATURE', cardId: bears.instanceId, amount: 5 }], who, {});
    expect(on(d, bears.instanceId)).toBeFalsy();
    expect(d.creatureDeathsBySeatThisTurn).toEqual({ [who]: 1 });
    // Struggle for Project Purity as Brotherhood: each opponent draws one, its controller one per card drawn.
    const s0 = board(who, { [who + 'Battlefield']: [card('Struggle for Project Purity', who, { chosenMode: 'brotherhood' })] });
    const s1 = step(s0, 'upkeep', who);
    expect(s1[who + 'Hand'].length - s0[who + 'Hand'].length).toBe(3);
    expect(SEATS.filter(s => s !== who).map(s => s1[s + 'Hand'].length - s0[s + 'Hand'].length)).toEqual([1, 1, 1]);
    // Monastery Siege as Khans: draw an additional card, then discard one.
    const m0 = board(who, { [who + 'Battlefield']: [card('Monastery Siege', who, { chosenMode: 'khans' })], [who + 'Hand']: [card('Mountain', who)] });
    const m1 = drain(fireUpkeepEndTriggers({ ...m0, currentPhase: 'draw', stack: [] }, 'drawStep', who, { forceStackTriggers: true }).state);
    expect(m1[who + 'Graveyard'].length - m0[who + 'Graveyard'].length).toBe(1);
    expect(m1[who + 'Hand'].length).toBe(m0[who + 'Hand'].length);
  });
});
