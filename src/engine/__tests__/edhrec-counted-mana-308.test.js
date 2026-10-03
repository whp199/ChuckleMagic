import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-counted-mana-308.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, manaAbilityChoices } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { computeStatics } from '../statics';
import { turnOrdinal } from '../phases';
import { emptyManaAtBoundary } from '../manaPool';
import { getManaProduction, manaRestrictionAllows, parseManaCost, solveManaPayment } from '../../services/rules';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const phase = (s, currentPhase) => drain(beginPhaseTriggers({ ...s, currentPhase, phaseTriggersFiredFor: null }));
// What `source` taps for on `who`'s board, as bundles.
const taps = (s, who, source) => (getManaProduction(source, { battlefield: s[who + 'Battlefield'], staticsMap: computeStatics(s),
  opponentBattlefields: othersOf(who).map(seat => s[seat + 'Battlefield']) })?.options || []);
const total = bundle => Object.values(bundle).reduce((n, v) => n + v, 0);
const lands = (who, n, name = 'Wastes') => Array.from({ length: n }, () => card(name, who));

describe('the reads (EDHREC cluster 308)', () => {
  it('reads the counted mana', () => {
    const of = (name, kind) => compileAbilities(card(name, 'ai')).filter(a => a.kind === kind);
    expect(of('Neheb, the Eternal', 'triggered')[1].effects).toMatchObject([{ kind: 'mana', produces: '{R}', xFrom: { kind: 'opponentsLifeLostThisTurn' } }]);
    expect(of('Karn, Legacy Reforged', 'triggered')[0].effects).toMatchObject([{ kind: 'mana', produces: '{C}', retainThroughTurn: true,
      restriction: { types: ['artifact'], abilitiesAllowed: true } }]);
    expect(of('Rousing Refrain', 'spell')[0].effects).toMatchObject([{ kind: 'mana', retainThroughTurn: true, targetPlayer: 'opponent' }, { kind: 'exileSelfSpell', timeCounters: 3 }]);
    expect(of('Shrine of the Forsaken Gods', 'mana')[1]).toMatchObject({ activationCondition: { kind: 'controlsCount', type: 'land', min: 7 },
      effects: [{ kind: 'mana', produces: '{C}{C}', restriction: { colorless: true } }] });
    expect(of('Vivi Ornitier', 'mana')[0]).toMatchObject({ activationLimit: 1, activationTurn: 'own', effects: [{ kind: 'mana', anyCombination: 'X' }] });
    expect(of('Axebane Guardian', 'mana')[0].effects).toMatchObject([{ kind: 'mana', anyCombination: 'X' }]);
    expect(of('Astral Cornucopia', 'mana')[0].effects).toMatchObject([{ kind: 'mana', perCounter: 'charge' }]);
  });
});

describe('mana that counts (EDHREC cluster 308)', () => {
  it.each(ENGINE)("%s: Neheb, the Eternal adds {R} for each life the opponents lost this turn", who => {
    const [a, b] = othersOf(who);
    const s = phase(board(who, { [who + 'Battlefield']: [card('Neheb, the Eternal', who)], lifeLostThisTurn: { [a]: 3, [b]: 2 } }), 'main2');
    expect(s[who + 'ManaPool'].R).toBe(5);
  });

  it.each(ENGINE)("%s: Karn, Legacy Reforged's upkeep mana stays all turn and pays only for artifacts and abilities", who => {
    const karn = card('Karn, Legacy Reforged', who), stone = card('Mind Stone', who);
    const s = phase(board(who, { [who + 'Battlefield']: [karn, stone, card('Sol Ring', who)] }), 'upkeep');
    const kept = s[who + 'ManaPool'];
    expect(kept.C).toBe(3);
    expect(kept.lots).toHaveLength(1);
    // Kept as the steps end, this turn.
    expect(emptyManaAtBoundary(kept, turnOrdinal(s), null).C).toBe(3);
    const pay = (cost, ctx) => solveManaPayment(parseManaCost(cost), kept, [], 0, ctx).ok;
    expect(pay('{2}', { spell: card('Hill Giant', who) })).toBe(false);
    expect(pay('{1}', { spell: card('Sol Ring', who) })).toBe(true);
    expect(pay('{1}', { abilitySource: stone, battlefield: s[who + 'Battlefield'] })).toBe(true);
  });

  it.each(ENGINE)("%s: Rousing Refrain adds {R} for each card in the opponent's hand, kept all turn, and suspends itself", who => {
    const foe = othersOf(who)[0], refrain = card('Rousing Refrain', who);
    const s0 = board(who, { [who + 'Hand']: [refrain], [who + 'ManaPool']: pool({ R: 2, C: 3 }), [foe + 'Hand']: Array.from({ length: 4 }, () => card('Island', foe)) });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: refrain.instanceId, targetCardId: foe }));
    expect(s[who + 'ManaPool'].R).toBe(4);
    expect(emptyManaAtBoundary(s[who + 'ManaPool'], turnOrdinal(s), null).R).toBe(4);
    const exiled = s[who + 'Exile'].find(c => c.instanceId === refrain.instanceId);
    expect(exiled?.counters?.time).toBe(3);
    expect(s[who + 'Graveyard'].some(c => c.instanceId === refrain.instanceId)).toBe(false);
  });

  it.each(ENGINE)("%s: Shrine of the Forsaken Gods taps for {C}{C} at seven lands, for colorless spells only", who => {
    const shrine = card('Shrine of the Forsaken Gods', who);
    const six = board(who, { [who + 'Battlefield']: [shrine, ...lands(who, 5)] });
    const seven = board(who, { [who + 'Battlefield']: [shrine, ...lands(who, 6)] });
    expect(taps(six, who, shrine).map(o => o.bundle.C)).toEqual([1]);
    const two = taps(seven, who, shrine).find(o => o.bundle.C === 2);
    expect(two?.restriction).toMatchObject({ colorless: true });
    expect(manaRestrictionAllows(two.restriction, card('Sol Ring', who))).toBe(true);
    expect(manaRestrictionAllows(two.restriction, card('Lightning Bolt', who))).toBe(false);
  });

  it.each(ENGINE)("%s: Astral Cornucopia taps for one mana of a chosen colour per charge counter", who => {
    const cornucopia = card('Astral Cornucopia', who, { counters: { charge: 3 } });
    const s = board(who, { [who + 'Battlefield']: [cornucopia] });
    const options = taps(s, who, cornucopia);
    expect(options).toHaveLength(5);
    expect(options.every(o => total(o.bundle) === 3 && Object.values(o.bundle).some(v => v === 3))).toBe(true);
  });

  it.each(ENGINE)("%s: Mirrex taps for any colour the turn it entered; Glistening Sphere for three once an opponent has three poison", who => {
    const fresh = s => card('Mirrex', who, { enteredTurn: turnOrdinal(s) });
    const s0 = board(who);
    const mirrex = fresh(s0), old = card('Mirrex', who, { enteredTurn: turnOrdinal(s0) - 4 });
    const now = board(who, { [who + 'Battlefield']: [mirrex] }), then = board(who, { [who + 'Battlefield']: [old] });
    expect(taps(now, who, mirrex).some(o => o.bundle.G === 1)).toBe(true);
    expect(taps(then, who, old).every(o => o.bundle.C === 1)).toBe(true);
    const sphere = card('Glistening Sphere', who), foe = othersOf(who)[0];
    const plain = board(who, { [who + 'Battlefield']: [sphere] });
    const corrupted = { ...plain, playerCounters: { [foe]: { poison: 3 } } };
    expect(Math.max(...taps(plain, who, sphere).map(o => total(o.bundle)))).toBe(1);
    expect(Math.max(...taps(corrupted, who, sphere).map(o => total(o.bundle)))).toBe(3);
  });

  it.each(ENGINE)("%s: Axebane Guardian taps for X in any combination, X its controller's creatures with defender", who => {
    const axebane = card('Axebane Guardian', who);
    const s = board(who, { [who + 'Battlefield']: [axebane, card('Wall of Omens', who), card('Wall of Omens', who), card('Grizzly Bears', who)] });
    const options = taps(s, who, axebane);
    expect(options.every(o => total(o.bundle) === 3)).toBe(true);
    expect(options.some(o => o.bundle.W === 1 && o.bundle.U === 1 && o.bundle.B === 1)).toBe(true);
    expect(options.some(o => o.bundle.G === 3)).toBe(true);
  });

  it.each(ENGINE)("%s: Vivi Ornitier adds its power in blue and red, once each turn and only on its controller's turn", who => {
    const vivi = card('Vivi Ornitier', who, { counters: { '+1/+1': 3 } });
    const ability = compileAbilities(vivi).find(a => a.kind === 'mana');
    const s0 = board(who, { [who + 'Battlefield']: [vivi] });
    expect(manaAbilityChoices(ability, { source: vivi, state: s0, side: who }).map(c => c.key).sort()).toEqual(['RRR', 'URR', 'UUR', 'UUU']);
    const s = act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: vivi.instanceId, abilityId: ability.id, manaColors: 'UUR' });
    expect(s[who + 'ManaPool']).toMatchObject({ U: 2, R: 1 });
    const again = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: vivi.instanceId, abilityId: ability.id, manaColors: 'RRR' });
    expect(again[who + 'ManaPool']).toMatchObject({ U: 2, R: 1 });
    const theirs = board(who, { activePlayer: othersOf(who)[0], [who + 'Battlefield']: [vivi] });
    expect(act(theirs, who, { type: 'ACTIVATE_ABILITY', cardId: vivi.instanceId, abilityId: ability.id, manaColors: 'UUR' })[who + 'ManaPool']).toMatchObject({ U: 0, R: 0 });
  });

  it("the practice seat taps Vivi Ornitier's free mana for the spell its lands can't pay for", () => {
    const vivi = card('Vivi Ornitier', 'ai', { counters: { '+1/+1': 2 } }), dragon = card('Shivan Dragon', 'ai');
    const s = board('ai', { aiHand: [dragon], aiBattlefield: [vivi, ...lands('ai', 4, 'Mountain')] });
    const plan = generateDummyActions(viewFor(s, 'ai'));
    const actions = plan.actions || [];
    const tap = actions.findIndex(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === vivi.instanceId);
    expect(tap).toBeGreaterThanOrEqual(0);
    let next = viewFor(s, 'ai');
    for (const action of actions.slice(0, actions.findIndex(a => a.type === 'CAST_SPELL' && a.cardId === dragon.instanceId) + 1)) next = applyAiAction(next, action).state;
    expect(fromView(next, 'ai').stack.some(i => i.card?.instanceId === dragon.instanceId)).toBe(true);
  });
});
