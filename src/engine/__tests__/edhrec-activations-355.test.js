import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-activations-355.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { emitActivatedAbility } from '../events';
import { computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveCombatDamageStep } from '../combatDamage';
import { activationTriggerOf } from '../abilityTriggers';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_act_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, (_, i) => card(i % 2 ? 'Island' : 'Hill Giant', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const triggers = c => compileAbilities(c).filter(a => a.kind === 'triggered');
// `side` activates the ability of `source` whose effects include `kind`, as an engine seat does.
const activate = (s, side, source, kind) => {
  const live = s[side + 'Battlefield'].find(c => c.instanceId === source.instanceId);
  const ability = [...activatableAbilities(live, computeStatics(s)), ...compileAbilities(live)].find(a => kind === 'mana' ? a.kind === 'mana' : a.effects?.some(e => e.kind === kind));
  const action = { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id };
  return drain(fromView(applyAiAction(viewFor(s, side), swapAction(action, side, 'ai')).state, side));
};
// `who` attacks `foe` with `attackers` (no blocks).
const combat = (who, foe, attackers, over = {}) => board(who, { currentPhase: 'combatDamage', attackersDeclared: true,
  blocksDeclaredBy: Object.fromEntries(SEATS.map(s => [s, true])), ...over,
  [who + 'Battlefield']: [...(over[who + 'Battlefield'] || []), ...attackers.map(a => ({ ...a, attacking: true, attackingPlayer: foe, tapped: true, blockedBy: [] }))] });

describe('the reads (EDHREC cluster 355)', () => {
  it('reads the activation watchers and the combat-damage effects', () => {
    expect(activationTriggerOf(triggers(card('Runic Armasaur', 'ai'))[0].trigger)).toEqual({ who: 'opponent', types: ['creature', 'land'], keyword: null });
    const mentor = triggers(card('Harsh Mentor', 'ai'))[0];
    expect(activationTriggerOf(mentor.trigger)).toEqual({ who: 'opponent', types: ['artifact', 'creature', 'land'], keyword: null });
    expect(mentor.effects).toMatchObject([{ kind: 'damage', amount: 2, target: 'that player' }]);
    expect(activationTriggerOf(triggers(card('Satoru Umezawa', 'ai'))[0].trigger)).toEqual({ who: 'you', types: null, keyword: 'ninjutsu' });
    expect(triggers(card('The Cabbage Merchant', 'ai'))[1].effects).toMatchObject([{ kind: 'keepSacrifice', sacrifice: 1, filter: 'food token', scope: 'own' }]);
    expect(triggers(card('Gix, Yawgmoth Praetor', 'ai'))[0].effects).toMatchObject([{ kind: 'offeredLifeDraw', life: 1, amount: 1 }]);
    expect(triggers(card('Vincent, Vengeful Atoner', 'ai'))[1].effects).toMatchObject([{ kind: 'damage', amount: 'thatMuch', target: 'each other opponent', minSourcePower: 7 }]);
  });
});

describe('activation watchers (EDHREC cluster 355)', () => {
  it.each(ENGINE)("%s: Harsh Mentor deals 2 damage to an opponent who activates Mind Stone's draw, and not for its mana ability", who => {
    const foe = othersOf(who)[0], stone = card('Mind Stone', foe);
    const s = activate(board(foe, { [who + 'Battlefield']: [card('Harsh Mentor', who)], [foe + 'Battlefield']: [stone], [foe + 'ManaPool']: pool({ C: 1 }) }), foe, stone, 'draw');
    expect(s[foe + 'Life']).toBe(38);
    expect(s[foe + 'Graveyard'].some(c => c.name === 'Mind Stone')).toBe(true);
    const t = activate(board(foe, { [who + 'Battlefield']: [card('Harsh Mentor', who)], [foe + 'Battlefield']: [stone] }), foe, stone, 'mana');
    expect(t[foe + 'Life']).toBe(40);
    const mine = card('Mind Stone', who);
    const u = activate(board(who, { [who + 'Battlefield']: [card('Harsh Mentor', who), mine], [who + 'ManaPool']: pool({ C: 1 }) }), who, mine, 'draw');
    expect(u[who + 'Life']).toBe(40);
  });

  it.each(ENGINE)("%s: Runic Armasaur draws when an opponent activates a creature's ability, not an artifact's", who => {
    const foe = othersOf(who)[0], sorcerer = card('Prodigal Sorcerer', foe), stone = card('Mind Stone', foe);
    const hand = s => s[who + 'Hand'].length;
    const s0 = board(foe, { [who + 'Battlefield']: [card('Runic Armasaur', who)], [foe + 'Battlefield']: [sorcerer, stone], [foe + 'ManaPool']: pool({ C: 1 }) });
    const s = drain(emitActivatedAbility(s0, { instanceId: 'stack_x', controller: foe, isAbility: true,
      card: { isAbility: true, originalCard: sorcerer, ability: compileAbilities(sorcerer).find(a => a.kind === 'activated') } }));
    expect(hand(s)).toBe(1);
    const t = activate(s0, foe, stone, 'draw');
    expect(hand(t)).toBe(0);
  });

  it.each(ENGINE)("%s: Satoru Umezawa digs three when its controller activates ninjutsu, once each turn", who => {
    const ninja = card('Ninja of the Deep Hours', who), ninjutsu = compileAbilities(ninja).find(a => a.keyword === 'ninjutsu');
    const item = n => ({ instanceId: `stack_n${n}`, controller: who, isAbility: true, card: { isAbility: true, originalCard: ninja, ability: ninjutsu } });
    const s = drain(emitActivatedAbility(board(who, { [who + 'Battlefield']: [card('Satoru Umezawa', who)] }), item(1)));
    expect(s[who + 'Hand']).toHaveLength(1);
    expect(s[who + 'Library']).toHaveLength(9);
    const again = drain(emitActivatedAbility(s, item(2)));
    expect(again[who + 'Hand']).toHaveLength(1);
    const foe = othersOf(who)[0];
    const theirs = drain(emitActivatedAbility(board(foe, { [who + 'Battlefield']: [card('Satoru Umezawa', who)] }), { ...item(3), controller: foe }));
    expect(theirs[who + 'Hand']).toHaveLength(0);
  });
});

describe('combat damage to a player (EDHREC cluster 355)', () => {
  it.each(ENGINE)("%s: The Cabbage Merchant's controller sacrifices a Food when a creature deals them combat damage", who => {
    const foe = othersOf(who)[0];
    const s = drain(resolveCombatDamageStep(combat(foe, who, [card('Grizzly Bears', foe)],
      { [who + 'Battlefield']: [card('The Cabbage Merchant', who), card('Food', who, { isToken: true }), card('Food', who, { isToken: true })] })));
    expect(s[who + 'Life']).toBe(38);
    expect(s[who + 'Battlefield'].filter(c => c.name === 'Food')).toHaveLength(1);
  });

  it.each(ENGINE)("%s: Gix offers the damaging creature's controller a card for 1 life — its own, and another opponent's", who => {
    const [foe, other] = othersOf(who);
    const gix = card('Gix, Yawgmoth Praetor', who);
    const s = drain(resolveCombatDamageStep(combat(who, foe, [card('Grizzly Bears', who)], { [who + 'Battlefield']: [gix] })));
    expect(s[foe + 'Life']).toBe(38);
    expect(s[who + 'Life']).toBe(39);
    expect(s[who + 'Hand']).toHaveLength(1);
    const t = drain(resolveCombatDamageStep(combat(other, foe, [card('Grizzly Bears', other)], { [who + 'Battlefield']: [gix] })));
    expect(t[other + 'Life']).toBe(39);
    expect(t[other + 'Hand']).toHaveLength(1);
    const u = drain(resolveCombatDamageStep(combat(foe, who, [card('Grizzly Bears', foe)], { [who + 'Battlefield']: [gix] })));
    expect(u[foe + 'Hand']).toHaveLength(0);
    const low = drain(resolveCombatDamageStep(combat(who, foe, [card('Grizzly Bears', who)], { [who + 'Life']: 10, [who + 'Battlefield']: [gix] })));
    expect(low[who + 'Life']).toBe(10);
    expect(low[who + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Vincent's Chaos deals its damage to each other opponent at power 7 or greater", who => {
    const [foe, ...rest] = othersOf(who);
    const big = card('Vincent, Vengeful Atoner', who, { counters: { '+1/+1': 4 } });
    const s = drain(resolveCombatDamageStep(combat(who, foe, [big])));
    expect(s[foe + 'Life']).toBe(33);
    rest.forEach(seat => expect(s[seat + 'Life']).toBe(33));
    const small = drain(resolveCombatDamageStep(combat(who, foe, [card('Vincent, Vengeful Atoner', who)])));
    expect(small[foe + 'Life']).toBe(37);
    rest.forEach(seat => expect(small[seat + 'Life']).toBe(40));
  });
});
