// EDHREC cluster 177 — spell sentences the compiler left unread: Price of
// Progress ("twice the number of nonbasic lands"), Disdainful Stroke ("mana
// value 4 or greater"), Loran's Escape ("target artifact or creature gains"),
// Blacksmith's Skill ("If it's an artifact creature, it gets +2/+2"), Chart a
// Course ("unless you attacked this turn"), Beacon of Immortality ("Double
// target player's life total"), Gift of the Viper (three kinds of counter on
// one target), Orim's Chant (one player's cast lock and the kicked attack
// ban) and Temur Battle Rage's Ferocious rider. Every oracle string is real
// Scryfall text (fixtures/edhrec-spells-177.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-spells-177.json';
import { fourSeatState } from './deckd.fixture';
import { compiledSpellEffects } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { effectiveStats, computeStatics, castForbiddenBySource } from '../statics';
import { hasKeywordWithStatics, canDeclareAttacker } from '../../services/rules';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const item = (spell, side, extra = {}) => ({ instanceId: `stack_${spell.instanceId}`, card: spell, controller: side, ...extra });
const cast = (state, spell, side, extra = {}) => {
  const top = item(spell, side, extra);
  const r = resolveScriptedItem({ ...state, stack: [...(state.stack || []), top] }, top, { forceStackTriggers: true });
  expect(r.handled).toBe(true);
  return r.state;
};
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);

describe('damage, life and counters', () => {
  it('Price of Progress deals twice each player\'s nonbasic land count', () => {
    const s = fourSeatState({ aiBattlefield: [card('Command Tower', 'ai'), card('Sol Ring', 'ai')], ai2Battlefield: [card('Command Tower', 'ai2'), card('Command Tower', 'ai2'), card('Forest', 'ai2')], playerBattlefield: [card('Plains', 'player')] });
    const done = cast(s, card('Price of Progress', 'player'), 'player');
    expect([done.playerLife, done.aiLife, done.ai2Life, done.ai3Life]).toEqual([s.playerLife, s.aiLife - 2, s.ai2Life - 4, s.ai3Life]);
  });
  it('Beacon of Immortality doubles the target player\'s life and shuffles itself into the library', () => {
    const beacon = card('Beacon of Immortality', 'player');
    const s = fourSeatState({ ai2Life: 17 });
    const done = cast(s, beacon, 'player', { targetCardId: 'ai2' });
    expect(done.ai2Life).toBe(34);
    expect(done.playerLife).toBe(s.playerLife);
    expect(done.playerLibrary.map(c => c.name)).toContain('Beacon of Immortality');
  });
  it('Gift of the Viper puts a +1/+1, a reach and a deathtouch counter on the target and untaps it', () => {
    const bears = card('Grizzly Bears', 'player', { tapped: true });
    const done = cast(fourSeatState({ playerBattlefield: [bears] }), card('Gift of the Viper', 'player'), 'player', { targetCardId: bears.instanceId });
    const b = live(done, bears), st = computeStatics(done);
    expect(b.counters).toEqual(expect.objectContaining({ '+1/+1': 1, reach: 1, deathtouch: 1 }));
    expect(b.tapped).toBe(false);
    expect(effectiveStats(done, b).power).toBe(3);
    expect([hasKeywordWithStatics(b, 'reach', st), hasKeywordWithStatics(b, 'deathtouch', st)]).toEqual([true, true]);
  });
});

describe('counters and grants', () => {
  it('Disdainful Stroke counters a spell of mana value 4 or more and nothing cheaper', () => {
    const sphinx = item(card('Consecrated Sphinx', 'ai'), 'ai');
    const hit = cast(fourSeatState({ stack: [sphinx] }), card('Disdainful Stroke', 'player'), 'player', { targetCardId: sphinx.instanceId });
    expect(hit.stack.some(i => i.instanceId === sphinx.instanceId)).toBe(false);
    expect(hit.aiGraveyard.map(c => c.name)).toContain('Consecrated Sphinx');
    const bolt = item(card('Lightning Bolt', 'ai'), 'ai', { targetCardId: 'player' });
    const miss = cast(fourSeatState({ stack: [bolt] }), card('Disdainful Stroke', 'player'), 'player', { targetCardId: bolt.instanceId });
    expect(miss.stack.some(i => i.instanceId === bolt.instanceId)).toBe(true);
  });
  it('Loran\'s Escape gives an artifact hexproof and indestructible', () => {
    const ring = card('Sol Ring', 'player');
    const done = cast(fourSeatState({ playerBattlefield: [ring], playerLibrary: [card('Forest', 'player')] }), card('Loran\'s Escape', 'player'), 'player', { targetCardId: ring.instanceId });
    const st = computeStatics(done);
    expect([hasKeywordWithStatics(live(done, ring), 'hexproof', st), hasKeywordWithStatics(live(done, ring), 'indestructible', st)]).toEqual([true, true]);
  });
  it('Blacksmith\'s Skill pumps an artifact creature and not a plain creature', () => {
    const thopter = card('Ornithopter', 'player'), bears = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [thopter, bears] });
    const pumped = cast(s, card('Blacksmith\'s Skill', 'player'), 'player', { targetCardId: thopter.instanceId });
    expect(effectiveStats(pumped, live(pumped, thopter))).toEqual(expect.objectContaining({ power: 2, toughness: 4 }));
    expect(hasKeywordWithStatics(live(pumped, thopter), 'indestructible', computeStatics(pumped))).toBe(true);
    const plain = cast(s, card('Blacksmith\'s Skill', 'player'), 'player', { targetCardId: bears.instanceId });
    expect(effectiveStats(plain, live(plain, bears)).power).toBe(2);
  });
  it('Temur Battle Rage adds trample only with a creature of power 4 or greater', () => {
    const bears = card('Grizzly Bears', 'player');
    const small = cast(fourSeatState({ playerBattlefield: [bears] }), card('Temur Battle Rage', 'player'), 'player', { targetCardId: bears.instanceId });
    const sb = live(small, bears), st = computeStatics(small);
    expect([hasKeywordWithStatics(sb, 'double strike', st), hasKeywordWithStatics(sb, 'trample', st)]).toEqual([true, false]);
    const sphinx = card('Consecrated Sphinx', 'player');
    const big = cast(fourSeatState({ playerBattlefield: [bears, sphinx] }), card('Temur Battle Rage', 'player'), 'player', { targetCardId: bears.instanceId });
    expect(hasKeywordWithStatics(live(big, bears), 'trample', computeStatics(big))).toBe(true);
  });
});

describe('turn conditions and locks', () => {
  it('Chart a Course discards unless its caster attacked this turn', () => {
    const lib = () => [card('Forest', 'ai2'), card('Plains', 'ai2')];
    const idle = cast(fourSeatState({ ai2Library: lib(), ai2Hand: [] }), card('Chart a Course', 'ai2'), 'ai2');
    expect(idle.ai2Hand).toHaveLength(1);
    expect(idle.ai2Graveyard.map(c => c.name).sort()).toEqual(expect.arrayContaining(['Chart a Course']));
    expect(idle.ai2Graveyard).toHaveLength(2);
    const raided = cast(fourSeatState({ ai2Library: lib(), ai2Hand: [], attackedWithThisTurn: { player: 0, ai: 0, ai2: 1, ai3: 0 } }), card('Chart a Course', 'ai2'), 'ai2');
    expect(raided.ai2Hand).toHaveLength(2);
  });
  it('Orim\'s Chant locks the target player alone; kicked, no creature attacks this turn', () => {
    const bears = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ aiBattlefield: [bears] });
    const chant = cast(s, card('Orim\'s Chant', 'player'), 'player', { targetCardId: 'ai' });
    expect(castForbiddenBySource(chant, 'ai', card('Lightning Bolt', 'ai'))).toBeTruthy();
    expect(castForbiddenBySource(chant, 'ai2', card('Lightning Bolt', 'ai2'))).toBeFalsy();
    expect(castForbiddenBySource(chant, 'player', card('Lightning Bolt', 'player'))).toBeFalsy();
    expect(canDeclareAttacker(live(chant, bears), computeStatics(chant)).ok).toBe(true);
    const kicked = cast(s, card('Orim\'s Chant', 'player', { isKicked: true }), 'player', { targetCardId: 'ai' });
    expect(canDeclareAttacker(live(kicked, bears), computeStatics(kicked)).ok).toBe(false);
  });
  it('every spell compiles whole', () => {
    for (const name of ['Price of Progress', 'Disdainful Stroke', 'Loran\'s Escape', 'Blacksmith\'s Skill', 'Chart a Course', 'Beacon of Immortality', 'Gift of the Viper', 'Orim\'s Chant', 'Temur Battle Rage'])
      expect(compiledSpellEffects(card(name, 'player')).length, name).toBeGreaterThan(0);
  });
});
