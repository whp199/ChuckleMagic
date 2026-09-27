// EDHREC cluster 158 — drains and compound riders: "<a sentence> and you
// <a sentence>" read as two (Midnight Reaper, the Swords, Kambal, Consul of
// Allocation), "each player loses N life" (Stormfist Crusader, Summon: Primal
// Odin), "that creature's controller" in a trigger as the event's creature's
// controller (Revenge of Ravens, Parasitic Impetus), "you may have that
// player lose 1 life" (Suture Priest, Blood Seeker), the entering creature's
// toughness (Righteous Valkyrie, Verdant Sun's Avatar, Wolverine Riders),
// Kaervek's damage equal to the cast spell's mana value, and Dark Confidant's
// and Yuriko's reveal. Every oracle string is real Scryfall text
// (fixtures/edhrec-drains-158.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-drains-158.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, soleAnyTargetDamage } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';

const ctx = { forceStackTriggers: true, tokensData: [] };
let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const names = cards => (cards || []).map(c => c.name).sort();
const lifes = s => [s.playerLife, s.aiLife, s.ai2Life, s.ai3Life];
const trig = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger));
const run = (state, ability, source, side, extra = {}) =>
  applyMutations(state, toMutations(ability, { state, controller: side, sourceCard: source, ...extra }), side, ctx);
// Fire an event and resolve whatever it stacked.
const fire = (state, event) => {
  let s = emitEvent(state, event, ctx).state;
  for (let i = 0; i < 6 && s.stack.length; i++) {
    const r = resolveScriptedItem(s, s.stack.at(-1), ctx);
    expect(r.handled).toBe(true);
    s = r.state;
  }
  return s;
};

describe('"… and you …" read as two sentences', () => {
  it('Midnight Reaper: 1 damage to its controller and a card', () => {
    const reaper = card('Midnight Reaper', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [reaper], ai2Library: [card('Island', 'ai2'), card('Opt', 'ai2')] });
    const done = fire(s, { type: 'dies', controller: 'ai2', subject: card('Grizzly Bears', 'ai2') });
    expect(done.ai2Life).toBe(39);
    expect(done.ai2Hand).toHaveLength(1);
    // A token dying is not a nontoken creature.
    const token = fire(s, { type: 'dies', controller: 'ai2', subject: { ...card('Grizzly Bears', 'ai2'), isToken: true } });
    expect(token.ai2Life).toBe(40);
  });
  it('Sword of Fire and Ice: 2 damage to any target, then a card, as one any-target question', () => {
    const sword = card('Sword of Fire and Ice', 'ai2');
    const shape = soleAnyTargetDamage(trig(sword, /combat damage/));
    expect(shape).toMatchObject({ amount: 2, riders: [{ kind: 'draw', amount: 1 }] });
  });
  it('Kambal, Consul of Allocation: the caster loses 2 and Kambal\'s controller gains 2', () => {
    const kambal = card('Kambal, Consul of Allocation', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [kambal] });
    const done = fire(s, { type: 'cast', controller: 'ai3', subject: card('Lightning Bolt', 'ai3') });
    expect(done.ai3Life).toBe(38);
    expect(done.ai2Life).toBe(42);
    // A creature spell is not a noncreature spell.
    expect(fire(s, { type: 'cast', controller: 'ai3', subject: card('Grizzly Bears', 'ai3') }).ai3Life).toBe(40);
  });
  it('Sword of War and Peace: damage equal to the damaged player\'s hand, life for its controller\'s', () => {
    const sword = card('Sword of War and Peace', 'ai2');
    const s = fourSeatState({ ai2Hand: [card('Opt', 'ai2'), card('Island', 'ai2')], aiHand: [card('Opt', 'ai'), card('Opt', 'ai'), card('Opt', 'ai')] });
    const done = run(s, trig(sword, /combat damage/), sword, 'ai2', { damaged: 'ai' });
    expect(done.aiLife).toBe(37);
    expect(done.ai2Life).toBe(42);
  });
});

describe('each player, and the event\'s player', () => {
  it('Stormfist Crusader: each player draws a card and loses 1 life', () => {
    const crusader = card('Stormfist Crusader', 'ai2');
    const libs = Object.fromEntries(['player', 'ai', 'ai2', 'ai3'].map(seat => [`${seat}Library`, [card('Island', seat)]]));
    const done = run(fourSeatState(libs), trig(crusader), crusader, 'ai2');
    expect(lifes(done)).toEqual([39, 39, 39, 39]);
    expect([done.playerHand, done.aiHand, done.ai2Hand, done.ai3Hand].map(h => h.length)).toEqual([1, 1, 1, 1]);
  });
  it('Revenge of Ravens and Parasitic Impetus: the attacking creature\'s controller loses, the enchantment\'s gains', () => {
    const ravens = card('Revenge of Ravens', 'ai2');
    const attacker = card('Grizzly Bears', 'ai3', { attacking: true, attackingPlayer: 'ai2' });
    const done = run(fourSeatState({ ai2Battlefield: [ravens], ai3Battlefield: [attacker] }), trig(ravens), ravens, 'ai2',
      { subject: attacker, subjectController: 'ai3' });
    expect([done.ai2Life, done.ai3Life]).toEqual([41, 39]);
    const impetus = card('Parasitic Impetus', 'ai2');
    const host = card('Grizzly Bears', 'ai');
    const again = run(fourSeatState({ aiBattlefield: [host], ai2Battlefield: [{ ...impetus, attachedTo: host.instanceId }] }), trig(impetus), impetus, 'ai2',
      { subject: host, subjectController: 'ai' });
    expect([again.aiLife, again.ai2Life]).toEqual([38, 42]);
  });
  it('Blood Seeker: the entering creature\'s controller may be made to lose 1 life', () => {
    const seeker = card('Blood Seeker', 'ai2');
    const ability = trig(seeker);
    expect(ability.effects[0]).toMatchObject({ kind: 'subjectControllerLifeLoss', amount: 1, optional: true });
    const done = run(fourSeatState(), ability, seeker, 'ai2', { subject: card('Grizzly Bears', 'ai'), subjectController: 'ai' });
    expect(done.aiLife).toBe(39);
  });
});

describe('the entering creature\'s toughness', () => {
  it('Righteous Valkyrie gains the Angel\'s toughness; Wolverine Riders an Elf\'s', () => {
    const valkyrie = card('Righteous Valkyrie', 'ai2'), angel = card('Serra Angel', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [valkyrie, angel] });
    expect(run(s, trig(valkyrie, /enters/), valkyrie, 'ai2', { subject: angel }).ai2Life).toBe(44);
    const riders = card('Wolverine Riders', 'ai2'), elf = card('Llanowar Elves', 'ai2');
    expect(run(fourSeatState({ ai2Battlefield: [riders, elf] }), trig(riders, /enters/), riders, 'ai2', { subject: elf }).ai2Life).toBe(41);
  });
});

describe('Kaervek and the reveals', () => {
  it('Kaervek deals damage equal to the cast spell\'s mana value', () => {
    const kaervek = card('Kaervek the Merciless', 'ai2');
    expect(soleAnyTargetDamage(trig(kaervek))).toMatchObject({ subjectMv: true });
    const bolt = card('Lightning Bolt', 'ai3'), maw = card('Colossal Dreadmaw', 'ai3');
    const s = fourSeatState({ ai2Battlefield: [kaervek] });
    const stacked = emitEvent(s, { type: 'cast', controller: 'ai3', subject: maw }, ctx).state;
    expect(stacked.stack).toHaveLength(1);
    // The target announced as the trigger went on the stack.
    const item = { ...stacked.stack[0], targetCardId: 'ai3', zoneTargetAnnounced: true };
    const done = resolveScriptedItem({ ...stacked, stack: [item] }, item, ctx).state;
    expect(done.ai3Life).toBe(34);
    expect(bolt.cmc).toBe(1);
  });
  it('Dark Confidant puts the top card into its controller\'s hand and loses its mana value; Yuriko drains each opponent', () => {
    const bob = card('Dark Confidant', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [bob], ai2Library: [card('Colossal Dreadmaw', 'ai2'), card('Island', 'ai2')] });
    const done = run(s, trig(bob), bob, 'ai2');
    expect(names(done.ai2Hand)).toEqual(['Colossal Dreadmaw']);
    expect(done.ai2Life).toBe(34);
    // Not a draw.
    expect(done.drawsThisTurn?.ai2 || 0).toBe(0);
    const yuriko = card("Yuriko, the Tiger's Shadow", 'ai2');
    const ys = fourSeatState({ ai2Battlefield: [yuriko], ai2Library: [card('Serra Angel', 'ai2')] });
    const yd = run(ys, trig(yuriko, /Ninja/), yuriko, 'ai2');
    expect(lifes(yd)).toEqual([35, 35, 40, 35]);
    expect(names(yd.ai2Hand)).toEqual(['Serra Angel']);
  });
});
