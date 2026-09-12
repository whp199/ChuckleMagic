import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { goadersOf } from '../goad';
import { attackOptionsFor, declareAttackers } from '../attackers';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { computeStatics, effectiveStats } from '../statics';
import { viewFor, fromView } from '../mirror';
import { progressPhase } from '../../services/gameEngine';
import { validateAiAction } from '../../services/aiValidation';

const goad = (s, ids, controller = 'ai2') => applyMutations(s, [{ type: 'GOAD', cardIds: ids, controller }], controller);
const walker = (owner, id = `${owner}_walker`) => ({ instanceId: id, name: 'Walker', owner,
  typeLine: 'Legendary Planeswalker', loyalty: '5', counters: { loyalty: 5 } });
const prison = owner => ({ instanceId: `${owner}_prison`, name: 'Ghostly Prison', owner,
  typeLine: 'Enchantment', rulesText: "Creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you." });

describe('goad in four-player precons', () => {
  it.each(seats)('Disrupt Decorum goads every other seat’s creatures for %s', side => {
    const s = podState(); s.activePlayer = side;
    for (const seat of seats) s[`${seat}Battlefield`] = [creature(`${seat}_bear`, { owner: seat }), card('Sol Ring', seat)];
    const spell = card('Disrupt Decorum', side); const item = { instanceId: 'spell', controller: side, card: spell }; s.stack = [item];
    const result = resolveScriptedItem(s, item, {}); expect(result.handled).toBe(true);
    for (const seat of seats) {
      expect(goadersOf(result.state, result.state[`${seat}Battlefield`][0])).toEqual(seat === side ? [] : [side]);
      expect(goadersOf(result.state, result.state[`${seat}Battlefield`][1])).toEqual([]);
    }
  });

  it('forces an able creature to attack another player and keeps the status through loss of abilities', () => {
    const s = podState(); s.activePlayer = 'ai3'; s.currentPhase = 'declareAttackers';
    s.ai3Battlefield = [creature('bear', { owner: 'ai3' })]; s.ai2Battlefield = [walker('ai2')];
    const marked = goad(s, ['bear']);
    const statics = computeStatics(marked); statics.set('bear', { losesAbilities: true });
    expect(attackOptionsFor(marked, 'ai3', marked.ai3Battlefield[0], statics).map(o => o.defender)).toEqual(['player', 'ai']);
    const done = declareAttackers(marked, 'ai3', [], { staticsMap: statics });
    expect(done.declared).toHaveLength(1); expect(['player', 'ai']).toContain(done.declared[0].attackingPlayer);
    const invalid = declareAttackers(marked, 'ai3', [{ cardId: 'bear', defender: 'ai2' }]);
    expect(invalid.declared).toHaveLength(1); expect(invalid.declared[0].attackingPlayer).not.toBe('ai2');
  });

  it('does not require tapped, summoning-sick, or defender creatures to attack', () => {
    const s = podState(); s.activePlayer = 'ai3';
    s.ai3Battlefield = [creature('tapped', { tapped: true }), creature('sick', { summoningSickness: true }), creature('wall', { keywords: ['Defender'] })];
    expect(declareAttackers(goad(s, ['tapped', 'sick', 'wall']), 'ai3', []).declared).toEqual([]);
  });

  it('maximizes requirements from multiple goading players without duplicating one player', () => {
    const s = podState(); s.ai3Battlefield = [creature('bear')];
    s.playerBattlefield = [walker('player')];
    let marked = goad(goad(goad(s, ['bear'], 'ai2'), ['bear'], 'ai2'), ['bear'], 'ai');
    expect(goadersOf(marked, marked.ai3Battlefield[0])).toEqual(['ai2', 'ai']);
    expect(attackOptionsFor(marked, 'ai3', marked.ai3Battlefield[0]).map(o => o.defender)).toEqual(['player']);
    marked = goad(marked, ['bear'], 'player');
    expect(attackOptionsFor(marked, 'ai3', marked.ai3Battlefield[0]).map(o => [o.defender, o.walkerId])).toEqual([
      ['player', null], ['ai', null], ['ai2', null]
    ]);
  });

  it('in a two-player endgame it must attack but may choose the goader or their planeswalker', () => {
    const s = podState(); s.seats.ai.eliminated = true; s.seats.player.eliminated = true;
    s.ai3Battlefield = [creature('bear')]; s.ai2Battlefield = [walker('ai2')];
    const marked = goad(s, ['bear']);
    expect(attackOptionsFor(marked, 'ai3', marked.ai3Battlefield[0])).toHaveLength(2);
    expect(declareAttackers(marked, 'ai3', []).declared).toHaveLength(1);
  });

  it('never forces payment of attack taxes, and permits attacking a planeswalker without its controller’s tax', () => {
    const s = podState(); s.activePlayer = 'ai3'; s.ai3ManaPool = { C: 10 }; s.ai3Battlefield = [creature('bear')];
    for (const side of ['player', 'ai', 'ai2']) s[`${side}Battlefield`] = [prison(side)];
    let marked = goad(s, ['bear']);
    const declined = declareAttackers(marked, 'ai3', []); expect(declined.declared).toEqual([]); expect(declined.state.ai3ManaPool.C).toBe(10);
    marked.playerBattlefield.push(walker('player'));
    const done = declareAttackers(marked, 'ai3', []);
    expect(done.declared[0].attackingWalkerId).toBe('player_walker'); expect(done.state.ai3ManaPool.C).toBe(10);
    marked = { ...marked, ai2Battlefield: [] };
    expect(attackOptionsFor(marked, 'ai3', marked.ai3Battlefield[0]).some(o => o.defender === 'ai2')).toBe(true);
  });

  it('expires at the goader’s next turn, survives extra combat and control changes, and ends on blink', () => {
    const s = podState(); s.ai3Battlefield = [creature('bear', { owner: 'ai3' })];
    const marked = goad(s, ['bear']);
    expect(goadersOf({ ...marked, currentPhase: 'main2' }, marked.ai3Battlefield[0])).toEqual(['ai2']);
    const stolen = applyMutations(marked, [{ type: 'GAIN_CONTROL', cardId: 'bear', controller: 'player' }], 'player');
    expect(goadersOf(stolen, stolen.playerBattlefield[0])).toEqual(['ai2']);
    const nextTurn = progressPhase({ ...marked, activePlayer: 'ai', currentPhase: 'end', turnNumber: 5 });
    expect(nextTurn.activePlayer).toBe('ai2'); expect(goadersOf(nextTurn, nextTurn.ai3Battlefield[0])).toEqual([]);
    const blinked = applyMutations(marked, [{ type: 'MOVE_CARD', cardId: 'bear', to: 'exile' },
      { type: 'MOVE_CARD', cardId: 'bear', to: 'battlefield', controller: 'ai3' }], 'ai2');
    expect(goadersOf(blinked, blinked.ai3Battlefield[0])).toEqual([]);
    expect(fromView(viewFor(marked, 'ai3'), 'ai3')).toEqual(marked);
  });

  it('Shiny Impetus continuously goads its host for the Aura controller and stops when removed', () => {
    const s = podState(); s.ai3Battlefield = [creature('bear')];
    const aura = card('Shiny Impetus', 'ai2', { attachedTo: 'bear' }); s.ai2Battlefield = [aura];
    expect(goadersOf(s, s.ai3Battlefield[0])).toEqual(['ai2']);
    expect(effectiveStats(s, s.ai3Battlefield[0])).toMatchObject({ power: 5, toughness: 5 });
    const removed = applyMutations(s, [{ type: 'MOVE_CARD', cardId: aura.instanceId, to: 'graveyard' }], 'ai2');
    expect(goadersOf(removed, removed.ai3Battlefield[0])).toEqual([]);
  });

  it('Vengeful Ancestor targets a creature on entry and a goaded attacker damages its own controller', () => {
    const s = podState(); const ancestor = card('Vengeful Ancestor'); s.ai2Battlefield = [ancestor];
    s.ai3Battlefield = [creature('bear', { owner: 'ai3' })];
    const entered = emitEvent(s, { type: 'etb', controller: 'ai2', subject: ancestor }).state;
    const item = entered.stack[0];
    expect(item.targetCardId).toBe('bear');
    expect(item.zoneTargetAnnounced).toBe(true);
    const result = resolveScriptedItem({ ...entered, stack: [item] }, item, {});
    expect(result.handled).toBe(true); expect(goadersOf(result.state, result.state.ai3Battlefield[0])).toEqual(['ai2']);
    const attacks = declareAttackers({ ...result.state, activePlayer: 'ai3', currentPhase: 'declareAttackers' }, 'ai3', []).state;
    expect(attacks.stack).toHaveLength(1); expect(attacks.ai3Life).toBe(40);
    // Goad can end before the triggered damage resolves; the attack already happened.
    const later = { ...attacks, turnNumber: 5, activePlayer: 'ai2' };
    const damaged = resolveScriptedItem(later, later.stack[0], {});
    expect(damaged.handled).toBe(true); expect(damaged.state.ai3Life).toBe(39); expect(damaged.state.ai2Life).toBe(40);
  });

  it('the AI validator refuses attacking the goader while other players can be attacked', () => {
    const s = podState(); s.aiBattlefield = [creature('bear')]; s.activePlayer = 'ai'; s.currentPhase = 'declareAttackers';
    const marked = goad(s, ['bear']);
    expect(validateAiAction(marked, { type: 'DECLARE_ATTACK', cardId: 'bear', target: 'ai2' }).ok).toBe(false);
    expect(validateAiAction(marked, { type: 'DECLARE_ATTACK', cardId: 'bear', target: 'ai3' }).ok).toBe(true);
  });

  it('a goaded Vengeful Ancestor stacks its own attack ability separately from its damage trigger', () => {
    const s = podState(); s.ai2Battlefield = [card('Vengeful Ancestor')];
    const marked = goad(s, [s.ai2Battlefield[0].instanceId], 'ai3');
    const attacks = declareAttackers(marked, 'ai2', []).state;
    expect(attacks.stack).toHaveLength(2);
    expect(attacks.stack.map(i => i.card.ability.effects[0].kind)).toEqual(['goad', 'attackerDamagesController']);
    const damaged = resolveScriptedItem(attacks, attacks.stack.at(-1), {}).state;
    expect(damaged.ai2Life).toBe(39); expect(damaged.stack).toHaveLength(1);
  });

  it.each(seats)('Karazikar controlled by %s triggers once per player attacked, with targets bound to that player', side => {
    const s = podState(); s.activePlayer = side; s.currentPhase = 'declareAttackers';
    const [first, second, third] = seats.filter(x => x !== side);
    s[`${side}Battlefield`] = [card('Karazikar, the Eye Tyrant', side), ...['one', 'two', 'three', 'four'].map(id => creature(id, { owner: side }))];
    for (const seat of [first, second, third]) s[`${seat}Battlefield`] = [creature(`${seat}_victim`, { owner: seat })];
    s[`${third}Battlefield`].push(walker(third));
    const attacks = declareAttackers(s, side, [
      { cardId: 'one', defender: first }, { cardId: 'two', defender: first },
      { cardId: 'three', defender: second }, { cardId: 'four', defender: third, walkerId: `${third}_walker` }
    ]).state;
    expect(attacks.stack).toHaveLength(2);
    expect(attacks.stack.map(i => i.card.ability.targetSeat)).toEqual([first, second]);
    const item = attacks.stack.at(-1);
    const done = resolveScriptedItem(attacks, item, {});
    expect(done.handled).toBe(true);
    expect(done.state[`${second}Battlefield`][0].tapped).toBe(true);
    expect(goadersOf(done.state, done.state[`${second}Battlefield`][0])).toEqual([side]);
    expect(done.state[`${first}Battlefield`][0].tapped).not.toBe(true);
    const wrong = { ...item, targetCardId: `${third}_victim` };
    const refused = resolveScriptedItem({ ...attacks, stack: [wrong] }, wrong, {});
    expect(refused.handled).toBe(true); expect(refused.state[`${third}Battlefield`][0].tapped).not.toBe(true);
    expect(fromView(viewFor(attacks, first), first)).toEqual(attacks);
  });

  it('Karazikar rewards an opponent attacking another opponent once per attacked player', () => {
    const s = podState(); s.ai2Battlefield = [card('Karazikar, the Eye Tyrant')];
    s.activePlayer = 'ai3'; s.ai3Battlefield = ['one', 'two', 'three'].map(id => creature(id, { owner: 'ai3' }));
    for (const seat of seats) s[`${seat}Library`] = [card('Forest', seat), card('Island', seat)];
    let attacks = declareAttackers(s, 'ai3', [{ cardId: 'one', defender: 'player' }, { cardId: 'two', defender: 'player' }, { cardId: 'three', defender: 'ai2' }]).state;
    expect(attacks.stack).toHaveLength(1);
    attacks = resolveScriptedItem(attacks, attacks.stack[0], {}).state;
    for (const side of ['ai2', 'ai3']) { expect(attacks[`${side}Hand`]).toHaveLength(1); expect(attacks[`${side}Life`]).toBe(39); }
    expect(attacks.playerHand).toEqual([]); expect(attacks.playerLife).toBe(40);
  });
});
