// EDHREC cluster 123 — toxic (CR 702.180) and the poison family.
//
// "Toxic N (Players dealt combat damage by this creature also get N poison
// counters.)" — Skrelv, Defector Mite, Myr Convert, Bloated Contaminator,
// Venerated Rotpriest, Blightbelly Rat, and the Phyrexian Mite tokens
// (Skrelv's Hive, Mirrex). Beside it: poison counters given outright ("each
// opponent gets a poison counter", "that player gets two poison counters",
// Vraska's −9), corrupted (Glistening Sphere's activation, Skrelv's Hive's
// lifelink), Vraska's Fall's edict, and infect granted until end of turn
// (Tainted Strike, Triumph of the Hordes, Inkmoth Nexus). Every oracle string
// in the fixture is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-toxic.json';
import { fourSeatState, twoSeatState, perm } from './deckd.fixture';
import { compileAbilities, toMutations, sacrificePool } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamageStep } from '../combatDamage';
import { toxicTotal } from '../toxic';
import { activationConditionHolds } from '../abilityCosts';
import { computeStatics, hasKeywordWithStatics, staticClauseServed } from '../statics';
import { playerCountersOf } from '../playerCounters';
import { runStateBasedActions } from '../sba';
import { blockPairError } from '../../services/combat';

let seq = 0;
const card = (name, owner = 'ai', over = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], owner, instanceId: `${owner}_${name.replace(/[^A-Za-z]/g, '')}_${++seq}`, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...over };
};
const bear = (owner, over = {}) => perm(owner, `bear${++seq}`, 'Grizzly Bears', 'Creature — Bear', { power: '2', toughness: '2', manaCost: '{1}{G}', enteredAt: seq, ...over });
const poisonOf = (s, seat) => playerCountersOf(s, seat).poison || 0;
const effectsOf = (name) => compileAbilities(card(name)).flatMap(a => a.effects || []);
const resolveTop = (s) => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };
const castItem = (spell, controller, over = {}) => ({ instanceId: `stack_${++seq}`, controller, card: spell, ...over });
// ai attacks ai2 with `attackers` (no blocks unless given).
const combat = (attackers, blockers = [], over = {}) => fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'combatDamage', attackersDeclared: true,
  blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true },
  aiBattlefield: attackers.map(a => ({ ...a, attacking: true, attackingPlayer: 'ai2', tapped: true, blockedBy: a.blockedBy || [] })),
  ai2Battlefield: blockers, ...over });

describe('the toxic total', () => {
  it('reads the printed keyword line, a Mite token’s line, several instances, and a grant', () => {
    expect(toxicTotal(card('Blightbelly Rat'))).toBe(1);
    expect(toxicTotal(card('Skrelv, Defector Mite'))).toBe(1);
    expect(toxicTotal({ rulesText: 'Toxic 1\nThis token can’t block.' })).toBe(1);
    expect(toxicTotal({ rulesText: 'Toxic 2\nToxic 1' })).toBe(3);
    expect(toxicTotal({ rulesText: '1/1 colorless Phyrexian Mite creature token with toxic 1.' })).toBe(1);
    expect(toxicTotal({ ...card('Blightbelly Rat'), tempToxic: 2 })).toBe(3);
    expect(toxicTotal(card('Grizzly Bears'))).toBe(0);
    expect(toxicTotal({ ...card('Blightbelly Rat'), phasedOut: true })).toBe(0);
  });
});

describe('toxic in combat', () => {
  it('an unblocked toxic creature deals its damage AND gives its poison', () => {
    const rat = card('Blightbelly Rat', 'ai');
    const done = resolveCombatDamageStep(combat([rat]));
    expect(done.ai2Life).toBe(38);
    expect(poisonOf(done, 'ai2')).toBe(1);
    expect(done.logHistory.some(l => /AI2 gets 1 poison counter\(s\) from toxic \("Blightbelly Rat" 1; 1 total\)/.test(l))).toBe(true);
  });
  it('a blocked toxic creature gives no poison; two toxic attackers add up', () => {
    const rat = card('Blightbelly Rat', 'ai');
    const wall = bear('ai2', { blocking: rat.instanceId });
    const blocked = resolveCombatDamageStep(combat([{ ...rat, blockedBy: [wall.instanceId] }], [wall]));
    expect(poisonOf(blocked, 'ai2')).toBe(0);
    const both = resolveCombatDamageStep(combat([card('Blightbelly Rat', 'ai'), card('Myr Convert', 'ai')]));
    expect(poisonOf(both, 'ai2')).toBe(2);
  });
  it('toxic beside infect: the infect damage is poison, the toxic is added', () => {
    const plague = card('Plague Myr', 'ai', { rulesText: 'Infect\nToxic 1\n{T}: Add {C}.' });
    const done = resolveCombatDamageStep(combat([plague]));
    expect(done.ai2Life).toBe(40);
    expect(poisonOf(done, 'ai2')).toBe(2);
  });
});

describe('the Phyrexian Mite', () => {
  it('Skrelv’s Hive’s upkeep loses 1 life and makes a Mite with toxic 1 that can’t block', () => {
    const hive = compileAbilities(card("Skrelv's Hive")).find(a => a.kind === 'triggered');
    expect(hive.effects.map(e => e.kind)).toEqual(['life', 'token']);
    const s = fourSeatState({ activePlayer: 'ai' });
    const muts = toMutations(hive, { controller: 'ai', sourceCard: card("Skrelv's Hive"), state: s });
    const after = applyMutations(s, muts, 'ai');
    expect(after.aiLife).toBe(39);
    const mite = after.aiBattlefield.find(c => /Mite/.test(c.name));
    expect(mite).toMatchObject({ isToken: true });
    expect([Number(mite.power), Number(mite.toughness)]).toEqual([1, 1]);
    expect(mite.typeLine).toMatch(/Artifact Creature — Phyrexian Mite/);
    expect(toxicTotal(mite)).toBe(1);
    expect(blockPairError({ ...bear('ai2'), attacking: true }, mite, computeStatics(after))).toBeTruthy();
  });
  it('Mirrex makes the same Mite', () => {
    const ability = compileAbilities(card('Mirrex')).find(a => a.effects?.some(e => e.kind === 'token'));
    expect(ability.effects[0]).toMatchObject({ kind: 'token', subtype: 'Phyrexian Mite', rulesText: "Toxic 1\nThis token can't block." });
  });
});

describe('poison given outright', () => {
  it('each opponent gets a poison counter (Infectious Inquiry, Prologue to Phyresis)', () => {
    expect(effectsOf('Infectious Inquiry').at(-1)).toMatchObject({ kind: 'poison', amount: 1, scope: 'each' });
    const s = resolveTop({ ...fourSeatState({ activePlayer: 'ai', aiLibrary: [bear('ai'), bear('ai')] }), stack: [castItem(card('Infectious Inquiry', 'ai'), 'ai')] });
    expect(['player', 'ai2', 'ai3'].map(seat => poisonOf(s, seat))).toEqual([1, 1, 1]);
    expect(poisonOf(s, 'ai')).toBe(0);
    expect(s.aiLife).toBe(38);
    expect(s.aiHand).toHaveLength(2);
  });
  it('Fynn: "that player gets two poison counters" when a deathtouch creature connects', () => {
    const fynn = card('Fynn, the Fangbearer', 'ai');
    const t = compileAbilities(fynn).find(a => a.kind === 'triggered');
    expect(t.effects).toMatchObject([{ kind: 'poison', amount: 2, scope: 'damaged' }]);
    const snake = bear('ai', { name: 'Deathtouch Snake', rulesText: 'Deathtouch', keywords: ['Deathtouch'] });
    let s = resolveCombatDamageStep({ ...combat([snake]), aiBattlefield: [{ ...snake, attacking: true, attackingPlayer: 'ai2', tapped: true, blockedBy: [] }, fynn] });
    while (s.stack?.length) s = resolveTop(s);
    expect(poisonOf(s, 'ai2')).toBe(2);
    expect(s.ai2Life).toBe(38);
  });
  it('Vraska’s −9 tops a player up to nine, and does nothing at nine', () => {
    const vraska = card("Vraska, Betrayal's Sting", 'ai');
    const nine = compileAbilities(vraska).find(a => a.costs?.some(c => c.amount === -9));
    const s = fourSeatState({ playerCounters: { ai2: { poison: 3 } } });
    expect(toMutations(nine, { controller: 'ai', sourceCard: vraska, state: s, targetId: 'ai2' }))
      .toMatchObject([{ type: 'ADD_PLAYER_COUNTER', target: 'ai2', counterType: 'poison', amount: 6 }]);
    const full = fourSeatState({ playerCounters: { ai2: { poison: 9 } } });
    expect(toMutations(nine, { controller: 'ai', sourceCard: vraska, state: full, targetId: 'ai2' }).some(m => m.type === 'ADD_PLAYER_COUNTER')).toBe(false);
  });
});

describe('corrupted', () => {
  it('Glistening Sphere’s three mana needs an opponent with three poison counters', () => {
    const sphere = compileAbilities(card('Glistening Sphere')).find(a => a.activationCondition);
    expect(sphere.activationCondition).toEqual({ kind: 'opponentPoisonAtLeast', min: 3 });
    expect(activationConditionHolds(sphere.activationCondition, fourSeatState({ playerCounters: { ai2: { poison: 2 } } }), 'ai').ok).toBe(false);
    expect(activationConditionHolds(sphere.activationCondition, fourSeatState({ playerCounters: { ai2: { poison: 3 } } }), 'ai').ok).toBe(true);
    expect(activationConditionHolds(sphere.activationCondition, fourSeatState({ playerCounters: { ai: { poison: 5 } } }), 'ai').ok).toBe(false);
  });
  it('Skrelv’s Hive gives creatures with toxic lifelink while an opponent has three poison', () => {
    const hive = card("Skrelv's Hive", 'ai'), rat = card('Blightbelly Rat', 'ai'), plain = bear('ai');
    const off = fourSeatState({ aiBattlefield: [hive, rat, plain], playerCounters: { ai2: { poison: 2 } } });
    expect(hasKeywordWithStatics(rat, 'lifelink', computeStatics(off))).toBe(false);
    const on = { ...off, playerCounters: { ai2: { poison: 3 } } };
    expect(hasKeywordWithStatics(rat, 'lifelink', computeStatics(on))).toBe(true);
    expect(hasKeywordWithStatics(plain, 'lifelink', computeStatics(on))).toBe(false);
    expect(staticClauseServed(hive, 'Corrupted — As long as an opponent has three or more poison counters, creatures you control with toxic have lifelink.')).toBe(true);
  });
});

describe('infect granted until end of turn', () => {
  it('Tainted Strike’s creature deals poison instead of damage', () => {
    const strike = compileAbilities(card('Tainted Strike')).find(a => a.kind === 'spell');
    expect(strike.effects).toMatchObject([{ kind: 'targetPumpGrant', keywords: ['infect'], power: 1 }]);
    const b = bear('ai');
    const board = fourSeatState({ aiBattlefield: [b] });
    const s = applyMutations(board, toMutations(strike, { controller: 'ai', sourceCard: card('Tainted Strike'), state: board, targetId: b.instanceId }), 'ai');
    const pumped = s.aiBattlefield[0];
    const done = resolveCombatDamageStep(combat([pumped]));
    expect(done.ai2Life).toBe(40);
    expect(poisonOf(done, 'ai2')).toBe(3);
  });
  it('Triumph of the Hordes and Inkmoth Nexus read infect', () => {
    expect(effectsOf('Triumph of the Hordes')).toMatchObject([{ kind: 'massPump', power: 1, toughness: 1, keywords: ['trample', 'infect'] }]);
    const inkmoth = card('Inkmoth Nexus', 'ai');
    const nexus = compileAbilities(inkmoth).find(a => a.kind === 'activated');
    expect(nexus.effects[0]).toMatchObject({ kind: 'animateSelf', keywords: ['flying', 'infect'], subtypes: ['Phyrexian', 'Blinkmoth'] });
    const s = fourSeatState({ aiBattlefield: [inkmoth] });
    const animated = applyMutations(s, toMutations(nexus, { controller: 'ai', sourceCard: inkmoth, state: s }), 'ai').aiBattlefield[0];
    const statics = computeStatics({ ...s, aiBattlefield: [animated] });
    expect(hasKeywordWithStatics(animated, 'infect', statics)).toBe(true);
    expect(hasKeywordWithStatics(animated, 'flying', statics)).toBe(true);
    const done = resolveCombatDamageStep(combat([{ ...animated, summoningSickness: false }]));
    expect(done.ai2Life).toBe(40);
    expect(poisonOf(done, 'ai2')).toBe(1);
  });
});

describe('Vraska’s Fall', () => {
  it('each opponent sacrifices a creature or planeswalker and gets a poison counter', () => {
    expect(effectsOf("Vraska's Fall")).toMatchObject([{ kind: 'keepSacrifice', filter: 'creature or planeswalker', poison: 1 }]);
    const walker = perm('ai3', 'walker', 'Some Walker', 'Legendary Planeswalker — Test', { counters: { loyalty: 3 } });
    expect(sacrificePool([walker, bear('ai3')], 'creature or planeswalker')).toHaveLength(2);
    const s = fourSeatState({ activePlayer: 'ai', ai2Battlefield: [bear('ai2')], ai3Battlefield: [walker] });
    const done = resolveTop({ ...s, stack: [castItem(card("Vraska's Fall", 'ai'), 'ai')] });
    expect(done.ai2Battlefield).toHaveLength(0);
    expect(done.ai3Battlefield).toHaveLength(0);
    expect(['player', 'ai2', 'ai3'].map(seat => poisonOf(done, seat))).toEqual([1, 1, 1]);
  });
});

describe('ten poison ends a seat', () => {
  it('toxic that brings a player to ten removes them', () => {
    const rat = card('Blightbelly Rat', 'ai');
    const done = runStateBasedActions(resolveCombatDamageStep(combat([rat], [], { playerCounters: { ai2: { poison: 9 } } })));
    expect(poisonOf(done, 'ai2')).toBe(10);
    expect(done.seats.ai2.eliminated).toMatchObject({ reason: 'poison' });
  });
});

describe('Venerated Rotpriest', () => {
  it('a spell targeting its controller\u2019s creature gives an opponent a poison counter', () => {
    const priest = card('Venerated Rotpriest', 'player');
    const t = compileAbilities(priest).find(a => a.kind === 'triggered');
    expect(t.effects).toMatchObject([{ kind: 'poison', amount: 1, scope: 'target' }]);
    const s = twoSeatState({ playerBattlefield: [priest] });
    const muts = toMutations(t, { controller: 'player', sourceCard: priest, state: s });
    expect(muts).toMatchObject([{ type: 'ADD_PLAYER_COUNTER', target: 'ai', counterType: 'poison', amount: 1 }]);
  });
});
