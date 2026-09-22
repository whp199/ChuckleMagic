// EDHREC cluster 121 — banding (CR 702.22), at a user's request: "Any
// creatures with banding, and up to one without, can attack in a band. Bands
// are blocked as a group. If any creatures with banding you control are
// blocking or being blocked by a creature, you divide that creature's combat
// damage, not its controller, among any of the creatures it's being blocked
// by or is blocking." Every card is the fixture's Scryfall record.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-banding.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { declareAttackers, bandProposedAttackers, proposedBandCandidates, toggleProposedAttacker } from '../attackers';
import { propagateBandBlocks, bandProblem, protectiveDivision, hasBanding } from '../banding';
import { resolveCombatDamageStep } from '../combatDamage';
import { generateDummyActions } from '../../services/dummyAi';
import { defaultDamageAssignments } from '../combatDistribution';

let seq = 0;
const card = (name, side, extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`missing fixture card ${name}`);
  return { ...printed, instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side, enteredAt: seq,
    counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const table = (over = {}) => fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'declareAttackers', ...over });
const onField = (s, side, id) => s[`${side}Battlefield`].find(c => c.instanceId === id);
const inCombat = (attackers, blockers, over = {}) => table({ currentPhase: 'combatDamage', attackersDeclared: true,
  blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, aiBattlefield: attackers, ai2Battlefield: blockers, ...over });

describe('the band is declared with the attackers', () => {
  it('any number with banding and at most one without, at one target, attack as a band', () => {
    const hero = card('Benalish Hero', 'ai'), dragon = card('Shivan Dragon', 'ai');
    const res = declareAttackers(table({ aiBattlefield: [hero, dragon] }), 'ai',
      [{ cardId: hero.instanceId, defender: 'ai2', band: '1' }, { cardId: dragon.instanceId, defender: 'ai2', band: '1' }]);
    const a = onField(res.state, 'ai', hero.instanceId), b = onField(res.state, 'ai', dragon.instanceId);
    expect(a.bandId).toBeTruthy();
    expect(b.bandId).toBe(a.bandId);
    expect(res.state.logHistory.some(l => /\[Banding\] "Benalish Hero", "Shivan Dragon" attack as a band\./.test(l))).toBe(true);
  });
  it('refuses a band with two creatures without banding, none with it, or two targets — they attack unbanded', () => {
    const hero = card('Benalish Hero', 'ai'), dragon = card('Shivan Dragon', 'ai'), bears = card('Grizzly Bears', 'ai');
    const two = declareAttackers(table({ aiBattlefield: [hero, dragon, bears] }), 'ai',
      [hero, dragon, bears].map(c => ({ cardId: c.instanceId, defender: 'ai2', band: '1' })));
    expect(two.state.aiBattlefield.every(c => !c.bandId)).toBe(true);
    expect(two.state.aiBattlefield.every(c => c.attacking)).toBe(true);
    expect(two.state.logHistory.some(l => /no band formed — a band may include only one creature without banding/.test(l))).toBe(true);
    const split = declareAttackers(table({ aiBattlefield: [hero, dragon] }), 'ai',
      [{ cardId: hero.instanceId, defender: 'ai2', band: '1' }, { cardId: dragon.instanceId, defender: 'ai3', band: '1' }]);
    expect(split.state.aiBattlefield.every(c => !c.bandId)).toBe(true);
    expect(bandProblem([{ card: dragon, defender: 'ai2' }, { card: bears, defender: 'ai2' }])).toMatch(/needs a creature with banding/);
    expect(hasBanding(card('Mesa Pegasus', 'ai'))).toBe(true);
  });
  it('the human marks attackers, bands them, and the declaration carries the band', () => {
    const hero = card('Benalish Hero', 'player'), dragon = card('Shivan Dragon', 'player'), bears = card('Grizzly Bears', 'player');
    let s = table({ activePlayer: 'player', priorityPlayer: 'player', playerBattlefield: [hero, dragon, bears] });
    s = toggleProposedAttacker(s, 'player', hero.instanceId, { defender: 'ai' });
    s = toggleProposedAttacker(s, 'player', dragon.instanceId, { defender: 'ai' });
    expect(proposedBandCandidates(s, 'player')).toEqual({ ids: [hero.instanceId, dragon.instanceId], problem: null });
    s = bandProposedAttackers(s, 'player');
    s = toggleProposedAttacker(s, 'player', bears.instanceId, { defender: 'ai' });
    // The Bears joins the declaration outside the band.
    expect(proposedBandCandidates(s, 'player').problem).toMatch(/two or more/);
    const entries = s.playerBattlefield.filter(c => c.proposedAttack).map(c => ({ cardId: c.instanceId, defender: c.proposedDefender, ...(c.proposedBandId ? { band: c.proposedBandId } : {}) }));
    const res = declareAttackers(s, 'player', entries);
    const band = res.state.playerBattlefield.filter(c => c.bandId);
    expect(band.map(c => c.name).sort()).toEqual(['Benalish Hero', 'Shivan Dragon']);
    expect(onField(res.state, 'player', bears.instanceId).bandId).toBeUndefined();
    // Unmarking a member takes it out of its band.
    const unmarked = toggleProposedAttacker(bandProposedAttackers(toggleProposedAttacker(toggleProposedAttacker(
      table({ activePlayer: 'player', playerBattlefield: [hero, dragon] }), 'player', hero.instanceId, { defender: 'ai' }), 'player', dragon.instanceId, { defender: 'ai' }), 'player'),
    'player', dragon.instanceId);
    expect(onField(unmarked, 'player', dragon.instanceId).proposedBandId).toBeUndefined();
  });
});

describe('a band is blocked as a group', () => {
  it('a blocker of one member blocks every member', () => {
    const hero = card('Benalish Hero', 'ai', { attacking: true, attackingPlayer: 'ai2', bandId: 'b1', blockedBy: [] });
    const dragon = card('Shivan Dragon', 'ai', { attacking: true, attackingPlayer: 'ai2', bandId: 'b1', blockedBy: [] });
    const angel = card('Serra Angel', 'ai2', { blocking: dragon.instanceId });
    dragon.blockedBy = [angel.instanceId];
    const s = propagateBandBlocks(table({ aiBattlefield: [hero, dragon], ai2Battlefield: [angel] }));
    expect(onField(s, 'ai', hero.instanceId).blockedBy).toEqual([angel.instanceId]);
    expect(s.logHistory.some(l => /\[Banding\] The band of "Benalish Hero", "Shivan Dragon" is blocked as a group\./.test(l))).toBe(true);
    // Nothing banded: unchanged.
    const plain = table({ aiBattlefield: [{ ...dragon, bandId: undefined }], ai2Battlefield: [angel] });
    expect(propagateBandBlocks(plain)).toBe(plain);
  });
});

describe('the banding side divides the damage', () => {
  it('a blocker of the band deals its damage once, divided by the band\'s controller so the fewest die', () => {
    const hero = card('Benalish Hero', 'ai', { attacking: true, attackingPlayer: 'ai2', bandId: 'b1', tapped: true });
    const dragon = card('Shivan Dragon', 'ai', { attacking: true, attackingPlayer: 'ai2', bandId: 'b1', tapped: true });
    const angel = card('Serra Angel', 'ai2', { blocking: dragon.instanceId });
    hero.blockedBy = [angel.instanceId]; dragon.blockedBy = [angel.instanceId];
    const done = resolveCombatDamageStep(inCombat([hero, dragon], [angel]));
    expect(done.ai2Battlefield.find(c => c.name === 'Serra Angel')).toBeUndefined();
    expect(onField(done, 'ai', hero.instanceId)?.damageMarked || 0).toBe(0);
    expect(onField(done, 'ai', dragon.instanceId).damageMarked).toBe(4);
    expect(done.logHistory.some(l => /\[Banding\] The band's controller divides blocker "Serra Angel"'s 4 damage/.test(l))).toBe(true);
  });
  it('an attacker blocked by a creature with banding has its damage divided by the defender — trample stays off the defender', () => {
    const wurm = card('Craw Wurm', 'ai', { attacking: true, attackingPlayer: 'ai2', tapped: true });
    const bearer = card('Shield Bearer', 'ai2', { blocking: wurm.instanceId }), bears = card('Grizzly Bears', 'ai2', { blocking: wurm.instanceId });
    wurm.blockedBy = [bearer.instanceId, bears.instanceId];
    const done = resolveCombatDamageStep(inCombat([wurm], [bearer, bears]));
    // 6 damage: 2 on the Bearer and 1 on the Bears would kill neither; the rest goes on the least valuable.
    expect(done.ai2Battlefield.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(done.ai2Graveyard.map(c => c.name)).toContain('Shield Bearer');
    const dreadmaw = card('Colossal Dreadmaw', 'ai', { attacking: true, attackingPlayer: 'ai2', tapped: true });
    const wall = card('Shield Bearer', 'ai2', { blocking: dreadmaw.instanceId });
    dreadmaw.blockedBy = [wall.instanceId];
    const trampled = resolveCombatDamageStep(inCombat([dreadmaw], [wall]));
    expect(trampled.ai2Life).toBe(40);
    expect(trampled.logHistory.some(l => /\[Banding\] The defending player divides "Colossal Dreadmaw"'s 6 damage/.test(l))).toBe(true);
  });
  it('the division that loses the least: under lethal where it can, one creature where it cannot', () => {
    expect(protectiveDivision(4, [{ cardId: 'a', lethal: 1, value: 2 }, { cardId: 'b', lethal: 5, value: 10 }])).toEqual([{ cardId: 'a', amount: 0 }, { cardId: 'b', amount: 4 }]);
    expect(protectiveDivision(6, [{ cardId: 'a', lethal: 3, value: 5 }, { cardId: 'b', lethal: 2, value: 6 }])).toEqual([{ cardId: 'a', amount: 5 }, { cardId: 'b', amount: 1 }]);
    expect(protectiveDivision(9, [{ cardId: 'a', lethal: 1, value: 2, indestructible: true }, { cardId: 'b', lethal: 2, value: 6 }])).toEqual([{ cardId: 'a', amount: 9 }, { cardId: 'b', amount: 0 }]);
  });
  it('the human divides: a blocker of their band, and an attacker their banding creature blocks', () => {
    const hero = card('Benalish Hero', 'player', { attacking: true, attackingPlayer: 'ai', bandId: 'b1', tapped: true });
    const dragon = card('Shivan Dragon', 'player', { attacking: true, attackingPlayer: 'ai', bandId: 'b1', tapped: true });
    const angel = card('Serra Angel', 'ai', { blocking: dragon.instanceId });
    hero.blockedBy = [angel.instanceId]; dragon.blockedBy = [angel.instanceId];
    const human = { seats: { ...fourSeatState().seats, player: { kind: 'human' } } };
    const asked = resolveCombatDamageStep(table({ ...human, activePlayer: 'player', currentPhase: 'combatDamage', attackersDeclared: true,
      blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, playerBattlefield: [hero, dragon], aiBattlefield: [angel] }));
    const request = asked.pendingResolutionChoice;
    expect(request).toMatchObject({ kind: 'damage', controller: 'player' });
    const row = request.assignments.find(r => r.attacker.instanceId === angel.instanceId);
    expect(row).toMatchObject({ power: 4, trample: false, note: expect.stringMatching(/Banding/) });
    expect(row.blockers.map(b => b.card.name).sort()).toEqual(['Benalish Hero', 'Shivan Dragon']);
    // The Dragon's own damage to the Angel is not a division (one blocker, no trample).
    expect(request.assignments.some(r => r.attacker.instanceId === dragon.instanceId)).toBe(false);
    // As the defender: the human's Shield Bearer blocks, the human divides the Wurm's damage.
    const wurm = card('Craw Wurm', 'ai', { attacking: true, attackingPlayer: 'player', tapped: true });
    const bearer = card('Shield Bearer', 'player', { blocking: wurm.instanceId }), bears = card('Grizzly Bears', 'player', { blocking: wurm.instanceId });
    wurm.blockedBy = [bearer.instanceId, bears.instanceId];
    const defending = resolveCombatDamageStep(table({ ...human, currentPhase: 'combatDamage', attackersDeclared: true,
      blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, aiBattlefield: [wurm], playerBattlefield: [bearer, bears] }));
    expect(defending.pendingResolutionChoice).toMatchObject({ kind: 'damage', controller: 'player' });
    expect(defending.pendingResolutionChoice.assignments).toEqual([expect.objectContaining({ power: 6, note: expect.stringMatching(/your blockers/) })]);
    // Both modals open on the split that loses the least for the human.
    expect(defaultDamageAssignments(request.assignments).find(a => a.cardId === angel.instanceId).blockers)
      .toEqual([{ cardId: hero.instanceId, amount: 0 }, { cardId: dragon.instanceId, amount: 4 }]);
    expect(defaultDamageAssignments(defending.pendingResolutionChoice.assignments)[0].blockers)
      .toEqual([{ cardId: bearer.instanceId, amount: 5 }, { cardId: bears.instanceId, amount: 1 }]);
  });
});

describe('the engine seat bands', () => {
  it('attacking with a creature with banding, the practice seat bands it with its biggest other attacker', () => {
    const hero = card('Benalish Hero', 'ai'), dragon = card('Shivan Dragon', 'ai'), bears = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'declareAttackers', turnNumber: 6,
      aiBattlefield: [hero, dragon, bears], aiLibrary: [card('Plains', 'ai')] });
    const plan = generateDummyActions(s);
    const attacks = plan.actions.filter(a => a.type === 'DECLARE_ATTACK');
    expect(attacks.map(a => a.cardId).sort()).toEqual([hero, dragon, bears].map(c => c.instanceId).sort());
    expect(attacks.filter(a => a.band === '1').map(a => a.cardId).sort()).toEqual([hero.instanceId, dragon.instanceId].sort());
    expect(plan.thoughtProcess).toMatch(/Banding "Benalish Hero", "Shivan Dragon"/);
  });
  it.each(SEATS.filter(x => x !== 'ai'))('a seat banding at %s still declares a legal band', defender => {
    const hero = card('Benalish Hero', 'ai'), pegasus = card('Mesa Pegasus', 'ai'), dragon = card('Shivan Dragon', 'ai');
    const res = declareAttackers(table({ aiBattlefield: [hero, pegasus, dragon] }), 'ai',
      [hero, pegasus, dragon].map(c => ({ cardId: c.instanceId, defender, band: '1' })));
    expect(new Set(res.state.aiBattlefield.map(c => c.bandId)).size).toBe(1);
    expect(res.state.aiBattlefield[0].bandId).toBeTruthy();
  });
});
