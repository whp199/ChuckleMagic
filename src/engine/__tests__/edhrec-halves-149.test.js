// EDHREC cluster 149 — halves and life totals. A size halved and rounded as
// printed (resolveXAmount's 'half' over a player's life, a player's library,
// a count or the card's own X), "that player's life total becomes N", and
// Soulgorger Orgg's linked loss and regain. Every oracle string is real
// Scryfall text (fixtures/edhrec-halves-149.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-halves-149.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, resolveXAmount, parseXDescriptor, toMutations, drawLoseAmountsFor } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { declareAttackers, attacksOnlyAlone } from '../attackers';
import { resolveCombatDamage } from '../../services/combatResolve';

const ctx = { forceStackTriggers: true };
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}`,
  owner: side, enteredAt: 1, counters: {}, tapped: false, summoningSickness: false, ...extra });
const lib = (side, n) => Array.from({ length: n }, (_, i) => ({ instanceId: `${side}_lib_${i}`, name: `Card ${i}`, typeLine: 'Creature — Bear', owner: side }));
const resolveTop = state => { const r = resolveScriptedItem(state, state.stack.at(-1), ctx); expect(r.handled).toBe(true); return r; };
const drain = state => { let s = state; for (let i = 0; i < 10 && s.stack.length; i++) s = resolveTop(s).state; return s; };
const triggerOf = (name, re) => compileAbilities(card(name, 'player')).find(a => a.kind === 'triggered' && re.test(a.trigger));
const abilityCtx = (state, source, controller, extra = {}) => ({ state, controller, sourceCard: source, ...extra });

describe('the size vocabulary halves', () => {
  it('rounds as printed, never below zero, and refuses a size it cannot read', () => {
    const s = fourSeatState({ playerLife: 39, aiLife: 7 });
    const up = { kind: 'half', of: { kind: 'playerLife' }, round: 'up' }, down = { ...up, round: 'down' };
    expect(resolveXAmount(up, { state: s, controller: 'player' })).toBe(20);
    expect(resolveXAmount(down, { state: s, controller: 'player' })).toBe(19);
    expect(resolveXAmount(up, { state: s, controller: 'player', subjectSide: 'ai' })).toBe(4);
    expect(resolveXAmount(up, { state: { ...s, aiLife: -3 }, controller: 'player', subjectSide: 'ai' })).toBe(0);
    expect(resolveXAmount({ kind: 'half', of: { kind: 'nonsense' }, round: 'up' }, { state: s })).toBeNull();
    expect(resolveXAmount({ kind: 'half', of: { kind: 'librarySize' }, round: 'down' }, { state: { ...s, ai2Library: lib('ai2', 9) }, subjectSide: 'ai2' })).toBe(4);
    expect(parseXDescriptor('half the number of Zombies you control, rounded down')).toMatchObject({ kind: 'half', round: 'down', of: { kind: 'count' } });
    expect(parseXDescriptor('half of something unreadable, rounded up')).toBeNull();
  });
});

describe('halved life', () => {
  it('Ebonblade Reaper: its controller loses half their life, rounded up, when it attacks', () => {
    const reaper = card('Ebonblade Reaper', 'ai3');
    const s = fourSeatState({ activePlayer: 'ai3', ai3Life: 39, ai3Battlefield: [reaper] });
    const muts = toMutations(triggerOf('Ebonblade Reaper', /attacks/), abilityCtx(s, reaper, 'ai3'));
    expect(muts).toEqual([{ type: 'CHANGE_LIFE', target: 'ai3', amount: -20 }]);
    expect(applyMutations(s, muts, 'ai3', ctx).ai3Life).toBe(19);
  });
  it.each([['Ebonblade Reaper', /combat damage/], ['Unstoppable Slasher', /combat damage/], ['Quietus Spike', /equipped creature deals combat damage/]])(
    '%s: the damaged player loses half their life, rounded up', (name, re) => {
      const source = card(name, 'ai3');
      const s = fourSeatState({ activePlayer: 'ai3', aiLife: 25 });
      const muts = toMutations(triggerOf(name, re), abilityCtx(s, source, 'ai3', { damaged: 'ai' }));
      expect(muts).toEqual([{ type: 'CHANGE_LIFE', target: 'ai', amount: -13 }]);
    });
  it('the combat damage trigger fires off the real event and halves the defender', () => {
    const reaper = card('Ebonblade Reaper', 'ai3');
    const s = fourSeatState({ activePlayer: 'ai3', ai2Life: 31, ai3Battlefield: [reaper] });
    const fired = emitEvent(s, { type: 'combatDamageToPlayer', controller: 'ai3', subject: reaper, payload: { damage: 1, defender: 'ai2' } }, ctx).state;
    expect(fired.stack).toHaveLength(1);
    expect(drain(fired).ai2Life).toBe(15);
  });
});

describe('halved libraries and draws', () => {
  it('Traumatize: target player mills half their library, rounded down', () => {
    const spell = compiledSpellEffects(card('Traumatize', 'player'))[0];
    const s = fourSeatState({ aiLibrary: lib('ai', 11) });
    expect(toMutations(spell, { state: s, controller: 'player', targetId: 'ai' })).toEqual([{ type: 'MILL', controller: 'ai', amount: 5 }]);
  });
  it('Maddening Cacophony: eight unkicked; kicked, half of each opponent\'s library, rounded up', () => {
    const cacophony = card('Maddening Cacophony', 'player');
    const spell = compiledSpellEffects(cacophony)[0];
    const s = fourSeatState({ aiLibrary: lib('ai', 11), ai2Library: lib('ai2', 20), ai3Library: lib('ai3', 1) });
    expect(toMutations(spell, { state: s, controller: 'player', sourceCard: cacophony }).map(m => m.amount)).toEqual([8, 8, 8]);
    const kicked = toMutations(spell, { state: s, controller: 'player', sourceCard: { ...cacophony, isKicked: true } });
    expect(Object.fromEntries(kicked.map(m => [m.controller, m.amount]))).toEqual({ ai: 6, ai2: 10, ai3: 1 });
  });
  it('Peer into the Abyss: the chosen player draws half their library and loses half their life, rounded up', () => {
    const atom = compiledSpellEffects(card('Peer into the Abyss', 'player'))[0].effects[0];
    const s = fourSeatState({ playerLife: 40, playerLibrary: lib('player', 9), aiLife: 7, aiLibrary: lib('ai', 30) });
    expect(drawLoseAmountsFor(s, atom, 'player')).toEqual({ draw: 5, lose: 20 });
    expect(drawLoseAmountsFor(s, atom, 'ai')).toEqual({ draw: 15, lose: 4 });
    // A human caster is asked whom, with each player's own numbers.
    const peer = card('Peer into the Abyss', 'player');
    const human = { ...s, seats: { ...s.seats, player: { kind: 'human' } }, activePlayer: 'player',
      stack: [{ instanceId: 'stack_peer', card: peer, controller: 'player' }] };
    const req = resolveTop(human).requests[0];
    expect(req.labels[0]).toBe('You draw 5 and lose 20 life');
    expect(req.labels.some(l => /draws 15 and loses 4 life/.test(l))).toBe(true);
  });
  it('Wan Shi Tong: X counters and half X cards, rounded down', () => {
    const wan = card('Wan Shi Tong, Librarian', 'ai2', { entryX: 5 });
    const s = fourSeatState({ ai2Battlefield: [wan], ai2Library: lib('ai2', 10) });
    const muts = toMutations(triggerOf('Wan Shi Tong, Librarian', /enters/), abilityCtx(s, wan, 'ai2'));
    expect(muts).toEqual([{ type: 'ADD_COUNTER', cardId: wan.instanceId, counterType: '+1/+1', amount: 5 },
      { type: 'DRAW_CARDS', controller: 'ai2', amount: 2 }]);
  });
});

describe('halved counts', () => {
  it('Endless Ranks of the Dead: half the Zombies you control, rounded down', () => {
    const zombies = Array.from({ length: 5 }, (_, i) => ({ instanceId: `ai_z${i}`, name: 'Zombie', typeLine: 'Token Creature — Zombie', owner: 'ai', isToken: true, power: '2', toughness: '2' }));
    const ranks = card('Endless Ranks of the Dead', 'ai');
    const s = fourSeatState({ aiBattlefield: [ranks, ...zombies] });
    const muts = toMutations(triggerOf('Endless Ranks of the Dead', /upkeep/), abilityCtx(s, ranks, 'ai'));
    expect(muts).toHaveLength(1);
    expect(muts[0]).toMatchObject({ type: 'CREATE_TOKEN', amount: 2 });
  });
  it('The Goose Mother: half X Food tokens, rounded up', () => {
    const goose = card('The Goose Mother', 'ai', { entryX: 3 });
    const s = fourSeatState({ aiBattlefield: [goose] });
    const muts = toMutations(triggerOf('The Goose Mother', /enters/), abilityCtx(s, goose, 'ai'));
    expect(muts[0]).toMatchObject({ type: 'CREATE_TOKEN', amount: 2, name: expect.stringMatching(/Food/) });
  });
});

describe('life totals become', () => {
  it('Master of Cruelties: the defender\'s life total becomes 1, and it assigns no combat damage this combat', () => {
    const master = card('Master of Cruelties', 'ai3', { attacking: true, attackingPlayer: 'ai', blockedBy: [] });
    const s = fourSeatState({ activePlayer: 'ai3', currentPhase: 'declareBlockers', aiLife: 33, ai3Battlefield: [master], combatOrdinal: 1 });
    const fired = emitEvent(s, { type: 'attackUnblocked', controller: 'ai3', subject: master, defender: 'ai' }, ctx).state;
    expect(fired.stack).toHaveLength(1);
    const after = drain(fired);
    expect(after.aiLife).toBe(1);
    expect(after.ai3Battlefield[0].noCombatDamage).toEqual({ turn: expect.any(Number), combat: 1 });
    const combat = resolveCombatDamage({ ...after, currentPhase: 'combatDamage' }).steps[0];
    expect(combat.state.aiLife).toBe(1);
    expect(combat.state.logHistory.some(l => /"Master of Cruelties" assigns no combat damage this combat/.test(l))).toBe(true);
    // At 1 already, nothing changes; a planeswalker attack does not trigger it.
    const walker = { ...master, attackingWalkerId: 'ai_walker' };
    const none = emitEvent({ ...s, ai3Battlefield: [walker] }, { type: 'attackUnblocked', controller: 'ai3', subject: walker, defender: 'ai' }, ctx).state;
    expect(none.stack).toHaveLength(0);
  });
  it('Master of Cruelties can only attack alone', () => {
    const master = card('Master of Cruelties', 'ai3');
    const bear = { instanceId: 'ai3_bear', name: 'Bear', typeLine: 'Creature — Bear', owner: 'ai3', power: '2', toughness: '2', tapped: false, summoningSickness: false };
    expect(attacksOnlyAlone(master)).toBe(true);
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'declareAttackers', ai3Battlefield: [master, bear] });
    const both = declareAttackers(s, 'ai3', [{ cardId: master.instanceId, defender: 'ai' }, { cardId: bear.instanceId, defender: 'ai' }], {});
    expect(both.refused.map(r => r.reason)).toEqual(['"Master of Cruelties" can only attack alone.']);
    expect(both.state.ai3Battlefield.filter(c => c.attacking).map(c => c.name)).toEqual(['Bear']);
    const alone = declareAttackers(s, 'ai3', [{ cardId: master.instanceId, defender: 'ai' }], {});
    expect(alone.state.ai3Battlefield.filter(c => c.attacking).map(c => c.name)).toEqual(['Master of Cruelties']);
  });
  it.each(SEATS)('%s: Soulgorger Orgg takes all but 1 life as it enters and gives that much back as it leaves', side => {
    const orgg = card('Soulgorger Orgg', side);
    const s = fourSeatState({ [`${side}Life`]: 37, [`${side}Battlefield`]: [orgg] });
    const entered = applyMutations(s, toMutations(triggerOf('Soulgorger Orgg', /enters/), abilityCtx(s, orgg, side)), side, ctx);
    expect(entered[`${side}Life`]).toBe(1);
    const stamped = entered[`${side}Battlefield`][0];
    expect(stamped.entryLifeLost).toBe(36);
    const left = applyMutations(entered, toMutations(triggerOf('Soulgorger Orgg', /leaves/), abilityCtx(entered, stamped, side)), side, ctx);
    expect(left[`${side}Life`]).toBe(37);
    // A new object remembers nothing: the stamp does not survive a zone change.
    const moved = applyMutations(entered, [{ type: 'MOVE_CARD', cardId: orgg.instanceId, to: 'hand' }], side, ctx);
    const back = applyMutations(moved, [{ type: 'MOVE_CARD', cardId: orgg.instanceId, to: 'battlefield', controller: side }], side, ctx);
    expect(back[`${side}Battlefield`].find(c => c.name === 'Soulgorger Orgg').entryLifeLost).toBeUndefined();
  });
});
