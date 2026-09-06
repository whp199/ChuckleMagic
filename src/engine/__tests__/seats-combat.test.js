// 2C — the defending player is stored (four-seat series, wave 2; plan §6.1,
// §6.2, §6.5, §0.4 R8, R9, R10, M10).
//
// Each attacking creature attacks ONE player (CR 508.1b), recorded on the
// creature as `attackingPlayer` at declaration and read back only through
// `defenderOf`; the attack tax is solved once per DEFENDER GROUP (CR 508.1c —
// Propaganda taxes creatures attacking ITS controller); a compelled creature
// attacks a seat it CAN attack (508.1d); the blockers window is owed only to
// a seat something is aimed at; and the damage step resolves once per
// (attacking seat, attacked seat) pair, one batch per CR 510 step, with the
// regular step recomputed against whatever state-based actions leave after
// the first-strike step. Every four-seat test here has its two-seat
// regression beside it: the value the two-seat game gets is the value it got.

import { describe, it, expect, vi } from 'vitest';
import {
  declareAttackers, toggleProposedAttacker, clearProposedAttackers,
  defenderOf, defenderFallbackNote, attackersAimedAt, canAttackSeat
} from '../attackers';
import { emitEvent } from '../events';
import { hasTurnBasedAction } from '../stops';
import { computeStatics } from '../statics';
import { turnOrdinal } from '../phases';
import { resolveCombatDamage } from '../../services/combatResolve';

// The attack event is observed through a spy on the bus it goes through —
// the original runs, so nothing else in this file behaves differently.
vi.mock('../events', async (importOriginal) => {
  const mod = await importOriginal();
  return { ...mod, emitEvent: vi.fn(mod.emitEvent) };
});

const TAX_TEXT = "Creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you.";
const SEATS = ['player', 'ai', 'ai2', 'ai3'];

const creature = (seat, id, name, power = 2, toughness = 2, over = {}) => ({
  instanceId: `${seat}_${id}`, owner: seat, name, typeLine: 'Creature — Bear',
  rulesText: '', keywords: [], power: String(power), toughness: String(toughness),
  counters: 0, tapped: false, summoningSickness: false, ...over
});
const bear = (seat, id, over = {}) => creature(seat, id, `Bear ${id}`, 2, 2, over);
const forest = (seat, id) => ({
  instanceId: `${seat}_${id}`, owner: seat, name: 'Forest', typeLine: 'Basic Land — Forest',
  rulesText: '({T}: Add {G}.)', counters: 0, tapped: false
});
const propaganda = (seat, id = 'prop') => ({
  instanceId: `${seat}_${id}`, owner: seat, name: 'Propaganda', typeLine: 'Enchantment',
  manaCost: '{2}{U}', rulesText: TAX_TEXT, counters: 0
});
const walker = (seat, id, name = 'Teferi') => ({
  instanceId: `${seat}_${id}`, owner: seat, name, typeLine: 'Legendary Planeswalker — Teferi',
  rulesText: '', keywords: [], counters: { loyalty: 4 }
});
const attacking = (card, defender, over = {}) => ({ ...card, attacking: true, tapped: true, attackingPlayer: defender, ...over });
const blocking = (card, attackerId) => ({ ...card, blocking: attackerId });

/** A four-seat table, mid-declare-attackers on the human's turn, every seat live unless said. */
const fourSeatState = (over = {}) => {
  const s = {
    turnOrder: SEATS,
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    commanderDamage: { player: {}, ai: {}, ai2: {}, ai3: {} },
    lifeLostThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 },
    damageToPlayersThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 },
    stack: [], logHistory: [], turnNumber: 5, activePlayer: 'player', priorityPlayer: 'player',
    currentPhase: 'declareAttackers', passedInSuccession: 0, attackersDeclared: false
  };
  SEATS.forEach(seat => {
    s[`${seat}Battlefield`] = []; s[`${seat}Graveyard`] = []; s[`${seat}Hand`] = []; s[`${seat}Exile`] = [];
    s[`${seat}Library`] = []; s[`${seat}Life`] = 40; s[`${seat}ManaPool`] = {};
    s[`${seat}CommandZone`] = { commander: null, taxCount: 0, inZone: false };
  });
  return { ...s, ...over };
};
/** The two-seat state the same fixtures make: no turnOrder, no extra keys. */
const twoSeatState = (over = {}) => {
  const s = fourSeatState();
  ['ai2', 'ai3'].forEach(seat => Object.keys(s).filter(k => k.startsWith(seat)).forEach(k => delete s[k]));
  delete s.turnOrder;
  s.seats = { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' } };
  s.commanderDamage = { player: {}, ai: {} };
  s.lifeLostThisTurn = { player: 0, ai: 0 };
  s.damageToPlayersThisTurn = { player: 0, ai: 0 };
  return { ...s, ...over };
};
const eliminated = (state, seat, reason = 'life') => ({
  ...state, seats: { ...state.seats, [seat]: { ...state.seats[seat], eliminated: { reason, turn: 9, sweep: 1, by: null } } }
});
const field = (s, seat = 'player') => s[`${seat}Battlefield`];
const byId = (s, seat, id) => field(s, seat).find(c => c.instanceId === id);
const combatLines = (s) => s.logHistory.filter(l => /^Combat:|^\[Attack tax\]/.test(l));
const atBlockers = (s) => ({ ...s, currentPhase: 'declareBlockers', priorityPlayer: 'ai' });

describe('2C — whom each attacker attacks', () => {
  it('player attacks ai2 with one creature and ai3 with another: each is stamped, the log names the seat', () => {
    const s = fourSeatState({ playerBattlefield: [bear('player', 'a'), bear('player', 'b')] });
    const res = declareAttackers(s, 'player', [{ cardId: 'player_a', defender: 'ai2' }, { cardId: 'player_b', defender: 'ai3' }]);
    expect(res.refused).toEqual([]);
    expect(byId(res.state, 'player', 'player_a')).toMatchObject({ attacking: true, tapped: true, attackingPlayer: 'ai2' });
    expect(byId(res.state, 'player', 'player_b')).toMatchObject({ attacking: true, tapped: true, attackingPlayer: 'ai3' });
    expect(combatLines(res.state)).toEqual(['Combat: PLAYER declares attackers: "Bear a" → attacking AI2, "Bear b" → attacking AI3.']);
    // The stored defender is what every reader sees.
    expect(defenderOf(res.state, byId(res.state, 'player', 'player_a'), 'player')).toBe('ai2');
    expect(attackersAimedAt(res.state, 'ai3').map(c => c.instanceId)).toEqual(['player_b']);
    expect(attackersAimedAt(res.state, 'ai2').map(c => c.instanceId)).toEqual(['player_a']);
    expect(attackersAimedAt(res.state, 'ai')).toEqual([]);
    // The blockers window is owed to the seats something is aimed at, and only them.
    const blockers = atBlockers(res.state);
    expect(hasTurnBasedAction(blockers, 'ai')).toBe(false);
    expect(hasTurnBasedAction(blockers, 'ai2')).toBe(true);
    expect(hasTurnBasedAction(blockers, 'ai3')).toBe(true);
    // Who attacked whom, for the grudge knob — the attacked seats only.
    const turn = turnOrdinal(s);
    expect(res.state.seats.ai2).toEqual({ kind: 'ai', personaId: 'liliana', lastAttackedBy: { seat: 'player', turn } });
    expect(res.state.seats.ai3).toEqual({ kind: 'ai', personaId: 'chandra', lastAttackedBy: { seat: 'player', turn } });
    expect(res.state.seats.ai).toEqual({ kind: 'ai', personaId: 'jace' });
    expect(res.state.seats.player).toEqual({ kind: 'human', personaId: null });
  });

  it('two seats: the sole opponent is stamped, and the declaration line is byte-identical', () => {
    const s = twoSeatState({ playerBattlefield: [bear('player', 'a'), bear('player', 'b')] });
    const res = declareAttackers(s, 'player', [{ cardId: 'player_a' }, { cardId: 'player_b' }]);
    expect(res.declared.map(c => c.attackingPlayer)).toEqual(['ai', 'ai']);
    expect(combatLines(res.state)).toEqual(['Combat: PLAYER declares attackers: "Bear a", "Bear b".']);
    expect(res.state.seats.ai.lastAttackedBy).toEqual({ seat: 'player', turn: turnOrdinal(s) });
    // A declaration on a bare two-key fixture (no `seats`) still records it, on a fresh map.
    const bare = { ...s };
    delete bare.seats;
    const res2 = declareAttackers(bare, 'player', [{ cardId: 'player_a' }]);
    expect(res2.state.seats.ai.lastAttackedBy).toEqual({ seat: 'player', turn: turnOrdinal(s) });
    expect(res2.state.seats.player).toBeUndefined();
  });

  it('an entry with neither defender nor walker in a pod is REFUSED with the reason; at two seats it resolves to the sole opponent', () => {
    const pod = fourSeatState({ playerBattlefield: [bear('player', 'a'), bear('player', 'b')] });
    const res = declareAttackers(pod, 'player', [{ cardId: 'player_a' }, { cardId: 'player_b', defender: 'ai' }]);
    expect(res.refused).toHaveLength(1);
    expect(res.refused[0].reason).toBe('"Bear a" — declare whom it attacks (AI, AI2, AI3).');
    expect(res.state.logHistory).toContain('Combat: "Bear a" — declare whom it attacks (AI, AI2, AI3).');
    expect(byId(res.state, 'player', 'player_a')).toMatchObject({ tapped: false });
    expect(byId(res.state, 'player', 'player_a').attacking).toBeFalsy();
    expect(byId(res.state, 'player', 'player_b')).toMatchObject({ attacking: true, attackingPlayer: 'ai' });
    // Nothing is charged and nothing is recorded for a refused entry.
    expect(res.state.seats.ai2).toEqual({ kind: 'ai', personaId: 'liliana' });

    const two = twoSeatState({ playerBattlefield: [bear('player', 'a')] });
    const res2 = declareAttackers(two, 'player', [{ cardId: 'player_a' }]);
    expect(res2.refused).toEqual([]);
    expect(res2.declared[0].attackingPlayer).toBe('ai');
  });

  it('a defender that is not a live opponent is refused with the reason', () => {
    const s = eliminated(fourSeatState({ playerBattlefield: [bear('player', 'a'), bear('player', 'b')] }), 'ai3');
    const res = declareAttackers(s, 'player', [{ cardId: 'player_a', defender: 'ai3' }, { cardId: 'player_b', defender: 'player' }]);
    expect(res.refused.map(r => r.reason)).toEqual([
      '"Bear a" can\'t attack AI3 — that player has left the game.',
      '"Bear b" can\'t attack PLAYER — not an opponent at this table.'
    ]);
    expect(res.declared).toEqual([]);
  });

  it('a walker id on ai3\'s field resolves defender: ai3, and the log names both', () => {
    const s = fourSeatState({ playerBattlefield: [bear('player', 'a')], ai3Battlefield: [walker('ai3', 'pw')] });
    const res = declareAttackers(s, 'player', [{ cardId: 'player_a', walkerId: 'ai3_pw' }]);
    expect(byId(res.state, 'player', 'player_a')).toMatchObject({ attackingPlayer: 'ai3', attackingWalkerId: 'ai3_pw' });
    expect(combatLines(res.state)).toEqual(['Combat: PLAYER declares attackers: "Bear a" → attacking "Teferi" (AI3).']);
    expect(defenderOf(res.state, byId(res.state, 'player', 'player_a'), 'player')).toBe('ai3');
    // A walker that is not on the named defender's field is not attacked.
    const res2 = declareAttackers(s, 'player', [{ cardId: 'player_a', walkerId: 'ai3_pw', defender: 'ai2' }]);
    expect(byId(res2.state, 'player', 'player_a')).toMatchObject({ attackingPlayer: 'ai2' });
    expect(byId(res2.state, 'player', 'player_a').attackingWalkerId).toBeUndefined();
    // Two seats: the walker line is what it was.
    const two = twoSeatState({ playerBattlefield: [bear('player', 'a')], aiBattlefield: [walker('ai', 'pw')] });
    const res3 = declareAttackers(two, 'player', [{ cardId: 'player_a', walkerId: 'ai_pw' }]);
    expect(combatLines(res3.state)).toEqual(['Combat: PLAYER declares attackers: "Bear a" → attacking "Teferi".']);
    expect(byId(res3.state, 'player', 'player_a')).toMatchObject({ attackingPlayer: 'ai', attackingWalkerId: 'ai_pw' });
  });

  it('the attack event carries defender and walkerId per attacker', () => {
    emitEvent.mockClear();
    const s = fourSeatState({ playerBattlefield: [bear('player', 'a'), bear('player', 'b')], ai3Battlefield: [walker('ai3', 'pw')] });
    declareAttackers(s, 'player', [{ cardId: 'player_a', defender: 'ai2' }, { cardId: 'player_b', walkerId: 'ai3_pw' }]);
    const attacks = emitEvent.mock.calls.map(c => c[1]).filter(e => e.type === 'attack');
    expect(attacks).toHaveLength(2);
    expect(attacks[0]).toMatchObject({ controller: 'player', defender: 'ai2', walkerId: null, batchIndex: 0, batchSize: 2 });
    expect(attacks[0].subject.instanceId).toBe('player_a');
    expect(attacks[1]).toMatchObject({ controller: 'player', defender: 'ai3', walkerId: 'ai3_pw', batchIndex: 1, batchSize: 2 });
  });

  it('proposals carry the defender: marked, logged only in a pod, cleared, and read by the declaration', () => {
    const pod = fourSeatState({ playerBattlefield: [bear('player', 'a')] });
    const marked = toggleProposedAttacker(pod, 'player', 'player_a', { defender: 'ai2' });
    expect(byId(marked, 'player', 'player_a')).toMatchObject({ proposedAttack: true, proposedDefender: 'ai2' });
    expect(marked.logHistory.at(-1)).toBe('Combat: PLAYER marks "Bear a" to attack AI2.');
    // An entry that names no defender takes the card's own proposal.
    const res = declareAttackers(marked, 'player', [{ cardId: 'player_a' }]);
    expect(byId(res.state, 'player', 'player_a')).toMatchObject({ attackingPlayer: 'ai2', proposedDefender: undefined });
    // Cleared with the mark.
    const cleared = clearProposedAttackers(marked, 'player');
    expect(byId(cleared, 'player', 'player_a').proposedDefender).toBeUndefined();
    // Unmarking drops it.
    expect(byId(toggleProposedAttacker(marked, 'player', 'player_a'), 'player', 'player_a').proposedDefender).toBeUndefined();
    // Two seats: no defender to record, and the line is what it was.
    const two = twoSeatState({ playerBattlefield: [bear('player', 'a')] });
    const m2 = toggleProposedAttacker(two, 'player', 'player_a');
    expect(m2.logHistory.at(-1)).toBe('Combat: PLAYER marks "Bear a" to attack.');
    expect(byId(m2, 'player', 'player_a').proposedDefender).toBeUndefined();
    // The positional walker argument still works.
    const m3 = toggleProposedAttacker(twoSeatState({ playerBattlefield: [bear('player', 'a')], aiBattlefield: [walker('ai', 'pw')] }), 'player', 'player_a', 'ai_pw');
    expect(m3.logHistory.at(-1)).toBe('Combat: PLAYER marks "Bear a" to attack "Teferi".');
    expect(byId(m3, 'player', 'player_a').proposedWalkerId).toBe('ai_pw');
  });
});

describe('2C — the attack tax is charged per defender group', () => {
  it('Propaganda on ai2 taxes only the creature attacking ai2; the attack on ai3 costs {0}', () => {
    const s = fourSeatState({
      ai2Battlefield: [propaganda('ai2')],
      playerBattlefield: [bear('player', 'a'), bear('player', 'b'), forest('player', 'f1'), forest('player', 'f2')]
    });
    const res = declareAttackers(s, 'player', [{ cardId: 'player_a', defender: 'ai2' }, { cardId: 'player_b', defender: 'ai3' }]);
    expect(res.refused).toEqual([]);
    expect(res.declared.map(c => c.attackingPlayer)).toEqual(['ai2', 'ai3']);
    expect(field(res.state).filter(c => c.name === 'Forest' && c.tapped)).toHaveLength(2);
    expect(res.state.logHistory.filter(l => /^\[Attack tax\]/.test(l))).toEqual([
      '[Attack tax] PLAYER taps "Forest", "Forest" to attack with "Bear a".'
    ]);
  });

  it('a mixed batch pays per attacker per defender: two taxing seats, one free', () => {
    const s = fourSeatState({
      ai2Battlefield: [propaganda('ai2')],
      ai3Battlefield: [{ ...propaganda('ai3', 'gp'), name: 'Ghostly Prison', manaCost: '{2}{W}' }],
      playerBattlefield: [bear('player', 'a'), bear('player', 'b'), bear('player', 'c'), bear('player', 'd'),
        ...['f1', 'f2', 'f3', 'f4', 'f5', 'f6'].map(id => forest('player', id))]
    });
    const res = declareAttackers(s, 'player', [
      { cardId: 'player_a', defender: 'ai2' }, { cardId: 'player_b', defender: 'ai3' },
      { cardId: 'player_c', defender: 'ai2' }, { cardId: 'player_d', defender: 'ai' }
    ]);
    expect(res.refused).toEqual([]);
    expect(res.declared).toHaveLength(4);
    expect(field(res.state).filter(c => c.name === 'Forest' && c.tapped)).toHaveLength(6);
    const taxLines = res.state.logHistory.filter(l => /^\[Attack tax\]/.test(l));
    expect(taxLines).toHaveLength(3);
    expect(taxLines.join('\n')).toMatch(/"Bear a"/);
    expect(taxLines.join('\n')).toMatch(/"Bear b"/);
    expect(taxLines.join('\n')).toMatch(/"Bear c"/);
    expect(taxLines.join('\n')).not.toMatch(/"Bear d"/);
  });

  it('the refusal names the taxing seat\'s sources, and a group the attacker cannot pay for refuses only that group', () => {
    const s = fourSeatState({
      ai2Battlefield: [propaganda('ai2')],
      playerBattlefield: [bear('player', 'a'), bear('player', 'b'), forest('player', 'f1')]
    });
    const res = declareAttackers(s, 'player', [{ cardId: 'player_a', defender: 'ai2' }, { cardId: 'player_b', defender: 'ai3' }]);
    expect(res.refused.map(r => r.reason)).toEqual(['"Bear a" can\'t attack — "Propaganda" taxes each attacker {2}, and PLAYER can\'t pay it.']);
    expect(res.declared.map(c => c.instanceId)).toEqual(['player_b']);
  });

  it('two seats: the one group is today\'s solve — two attackers into Propaganda, four Forests tapped', () => {
    const s = twoSeatState({
      aiBattlefield: [propaganda('ai')],
      playerBattlefield: [bear('player', 'a'), bear('player', 'b'), ...['f1', 'f2', 'f3', 'f4'].map(id => forest('player', id))]
    });
    const res = declareAttackers(s, 'player', [{ cardId: 'player_a' }, { cardId: 'player_b' }]);
    expect(res.declared).toHaveLength(2);
    expect(field(res.state).filter(c => c.name === 'Forest' && c.tapped)).toHaveLength(4);
    expect(res.state.logHistory.filter(l => /^\[Attack tax\]/.test(l))).toHaveLength(2);
  });
});

describe('2C — canAttackSeat and the compelled creatures', () => {
  const compelled = (seat, id) => creature(seat, id, `Berserker ${id}`, 3, 2, { rulesText: 'This creature attacks each combat if able.' });
  const restrict = (state, cardId, seats) => {
    const map = computeStatics(state);
    map.set(cardId, { ...(map.get(cardId) || { powerDelta: 0, toughnessDelta: 0, grantedKeywords: [] }), cantAttackSeats: seats });
    return map;
  };

  it('is true for every seat today, false only for a restriction record or a non-seat', () => {
    const s = fourSeatState({ playerBattlefield: [bear('player', 'a')] });
    const card = byId(s, 'player', 'player_a');
    SEATS.forEach(seat => expect(canAttackSeat(card, seat, computeStatics(s))).toBe(true));
    expect(canAttackSeat(card, 'ai', null)).toBe(true);
    expect(canAttackSeat(card, 'Player', null)).toBe(false);
    expect(canAttackSeat(null, 'ai', null)).toBe(false);
    expect(canAttackSeat(card, 'ai', restrict(s, 'player_a', ['ai']))).toBe(false);
    expect(canAttackSeat(card, 'ai2', restrict(s, 'player_a', ['ai']))).toBe(true);
  });

  it('the human\'s compelled creature takes the declaration\'s default defender when it can attack it', () => {
    const s = fourSeatState({ playerBattlefield: [compelled('player', 'z'), bear('player', 'a')] });
    const res = declareAttackers(s, 'player', [{ cardId: 'player_a', defender: 'ai3' }], { defaultDefender: 'ai3' });
    expect(res.declared.map(c => [c.instanceId, c.attackingPlayer])).toEqual([['player_a', 'ai3'], ['player_z', 'ai3']]);
    expect(res.state.logHistory.some(l => /attacks each combat if able/.test(l))).toBe(false);
  });

  it('a compelled creature that cannot attack the default seat attacks another, and says so', () => {
    const s = fourSeatState({ playerBattlefield: [compelled('player', 'z')] });
    const res = declareAttackers(s, 'player', [], { defaultDefender: 'ai', staticsMap: restrict(s, 'player_z', ['ai']) });
    expect(res.declared.map(c => c.attackingPlayer)).toEqual(['ai2']);
    expect(res.state.logHistory).toContain('Combat: "Berserker z" attacks each combat if able — it attacks AI2.');
    expect(combatLines(res.state).at(-1)).toBe('Combat: PLAYER declares attackers: "Berserker z" → attacking AI2.');
  });

  it('an AI seat\'s compelled creature attacks the seat chooseOpponent names among those it can attack', () => {
    const s = fourSeatState({
      activePlayer: 'ai', priorityPlayer: 'ai',
      aiBattlefield: [compelled('ai', 'z')],
      // ai3 is the softest target — no blockers, lowest life — but ai's
      // creature cannot attack it; ai2 has a blocker that trades, so the
      // human at 40 with no board is where the policy sends it.
      ai3Life: 5, ai2Battlefield: [creature('ai2', 'w', 'Wall', 0, 5)]
    });
    const res = declareAttackers(s, 'ai', [], { staticsMap: restrict(s, 'ai_z', ['ai3']) });
    expect(res.declared).toHaveLength(1);
    expect(['player', 'ai2']).toContain(res.declared[0].attackingPlayer);
    expect(res.declared[0].attackingPlayer).not.toBe('ai3');
    expect(res.state.logHistory.some(l => /attacks each combat if able/.test(l))).toBe(false);
  });

  it('a compelled creature that can attack nobody is refused, naming the seats', () => {
    const s = fourSeatState({ playerBattlefield: [compelled('player', 'z')] });
    const res = declareAttackers(s, 'player', [], { staticsMap: restrict(s, 'player_z', ['ai', 'ai2', 'ai3']) });
    expect(res.declared).toEqual([]);
    expect(res.refused[0].reason).toBe('"Berserker z" attacks each combat if able but can attack none of AI, AI2, AI3.');
  });

  it('two seats: a compelled creature attacks the one opponent silently, as before', () => {
    const s = twoSeatState({ playerBattlefield: [compelled('player', 'z')] });
    const res = declareAttackers(s, 'player', []);
    expect(res.declared.map(c => c.attackingPlayer)).toEqual(['ai']);
    expect(combatLines(res.state)).toEqual(['Combat: PLAYER declares attackers: "Berserker z".']);
  });
});

describe('2C — defenderOf, attackersAimedAt and the blockers window', () => {
  it('reads the stamp first, then the walker, then the sole opponent, then guesses with a note', () => {
    const s = fourSeatState({ ai3Battlefield: [walker('ai3', 'pw')] });
    expect(defenderOf(s, { attacking: true, attackingPlayer: 'ai2' }, 'player')).toBe('ai2');
    // A stamp naming a departed seat is kept: the creature attacks a player who left.
    expect(defenderOf(eliminated(s, 'ai2'), { attacking: true, attackingPlayer: 'ai2' }, 'player')).toBe('ai2');
    expect(defenderOf(s, { attacking: true, attackingWalkerId: 'ai3_pw' }, 'player')).toBe('ai3');
    expect(defenderFallbackNote(s, { name: 'X', attacking: true, attackingWalkerId: 'ai3_pw' }, 'player')).toBeNull();
    // A pod with an unstamped attacker: the next live seat, and the one note.
    expect(defenderOf(s, { name: 'Bear', attacking: true }, 'player')).toBe('ai');
    expect(defenderFallbackNote(s, { name: 'Bear', attacking: true }, 'player'))
      .toBe('Combat: "Bear" carries no defending player — read as attacking AI (scenario/save error).');
    expect(defenderOf(eliminated(s, 'ai'), { name: 'Bear', attacking: true }, 'player')).toBe('ai2');
    // Two seats: the sole opponent, no stamp needed, no note.
    const two = twoSeatState();
    expect(defenderOf(two, { attacking: true }, 'player')).toBe('ai');
    expect(defenderOf(two, { attacking: true }, 'ai')).toBe('player');
    expect(defenderFallbackNote(two, { name: 'Bear', attacking: true }, 'player')).toBeNull();
    expect(defenderOf(two, null, 'player')).toBeNull();
  });

  it('attackersAimedAt reads every live seat\'s field; an eliminated seat owes nothing', () => {
    const s = atBlockers(fourSeatState({
      playerBattlefield: [attacking(bear('player', 'a'), 'ai2'), attacking(bear('player', 'b'), 'ai3'), bear('player', 'c')],
      aiBattlefield: [attacking(bear('ai', 'x'), 'ai2')]
    }));
    expect(attackersAimedAt(s, 'ai2').map(c => c.instanceId)).toEqual(['player_a', 'ai_x']);
    expect(attackersAimedAt(s, 'ai3').map(c => c.instanceId)).toEqual(['player_b']);
    expect(attackersAimedAt(s, 'player')).toEqual([]);
    expect(hasTurnBasedAction(s, 'ai2')).toBe(true);
    expect(hasTurnBasedAction(s, 'ai3')).toBe(true);
    expect(hasTurnBasedAction(s, 'ai')).toBe(false);
    // An eliminated seat never owes a window — even with something aimed at it.
    expect(hasTurnBasedAction(eliminated(s, 'ai3'), 'ai3')).toBe(false);
    expect(attackersAimedAt(eliminated(s, 'ai3'), 'ai3').map(c => c.instanceId)).toEqual(['player_b']);
    // An eliminated seat's own attackers are not read.
    expect(attackersAimedAt(eliminated(s, 'ai'), 'ai2').map(c => c.instanceId)).toEqual(['player_a']);
    // With a spell on the stack the window is a response window, as before.
    expect(hasTurnBasedAction({ ...s, stack: [{ instanceId: 'x' }] }, 'ai2')).toBe(false);
  });

  it('two seats: the defender\'s window opens on the active player\'s attackers, with no stamp', () => {
    const s = atBlockers(twoSeatState({ playerBattlefield: [{ ...bear('player', 'a'), attacking: true, tapped: true }] }));
    expect(attackersAimedAt(s, 'ai').map(c => c.instanceId)).toEqual(['player_a']);
    expect(hasTurnBasedAction(s, 'ai')).toBe(true);
    expect(hasTurnBasedAction(s, 'player')).toBe(false);
    const theirs = atBlockers(twoSeatState({ activePlayer: 'ai', aiBattlefield: [{ ...bear('ai', 'x'), attacking: true, tapped: true }] }));
    expect(hasTurnBasedAction(theirs, 'player')).toBe(true);
    expect(hasTurnBasedAction(theirs, 'ai')).toBe(false);
    expect(hasTurnBasedAction(atBlockers(twoSeatState()), 'ai')).toBe(false);
  });
});

describe('2C — resolveCombatDamage on four seats', () => {
  const combatState = (over = {}) => atBlockers(fourSeatState({
    blocksDeclared: true, attackersDeclared: true,
    commanderDamage: { player: {}, ai: {}, ai2: { player_cmd_k: 10 }, ai3: {} },
    playerBattlefield: [
      // Kefka hits ai2's face; a stolen Bear (ai's) attacks ai2 and trades with its Brute.
      attacking(creature('player', 'cmd_k', 'Kefka', 4, 4, { isCommander: true }), 'ai2'),
      attacking({ ...bear('ai', 'stolen'), name: 'Stolen Bear' }, 'ai2', { blockedBy: ['ai2_brute'] }),
      // A Bear into ai3's Rat, and a lifelinker unblocked into ai3.
      attacking(bear('player', 'b'), 'ai3', { blockedBy: ['ai3_rat'] }),
      attacking(creature('player', 'v', 'Vampire', 3, 3, { keywords: ['Lifelink'] }), 'ai3')
    ],
    ai2Battlefield: [blocking(creature('ai2', 'brute', 'Brute', 2, 2), 'ai_stolen')],
    ai3Battlefield: [blocking(creature('ai3', 'rat', 'Rat', 1, 1), 'player_b')],
    ...over
  }));

  it('credits commander damage per pair, life per seat, casualties to their owners, and the trackers per seat', () => {
    const before = combatState();
    const res = resolveCombatDamage(before);
    expect(res.next).toBeNull();
    expect(res.steps).toHaveLength(1);
    const batch = res.steps[0];
    expect(batch.kind).toBe('normal');
    expect(batch.final).toBe(true);
    expect(batch.pairs.map(p => [p.attackerSeat, p.defenderSeat, p.attackers])).toEqual([
      ['player', 'ai2', ['player_cmd_k', 'ai_stolen']],
      ['player', 'ai3', ['player_b', 'player_v']]
    ]);
    const s = batch.state;
    expect(s.ai2Life).toBe(36);
    expect(s.ai3Life).toBe(37);
    expect(s.aiLife).toBe(40);
    expect(s.playerLife).toBe(43);
    expect(s.commanderDamage).toEqual({ player: {}, ai: {}, ai2: { player_cmd_k: 14 }, ai3: {} });
    expect(s.lifeLostThisTurn).toEqual({ player: 0, ai: 0, ai2: 4, ai3: 3 });
    expect(s.damageToPlayersThisTurn).toEqual({ player: 0, ai: 0, ai2: 4, ai3: 3 });
    // The stolen Bear died under the player's control and went home to ai's graveyard.
    expect(s.aiGraveyard.map(c => c.name)).toEqual(['Stolen Bear']);
    expect(s.playerGraveyard).toEqual([]);
    expect(s.ai2Graveyard.map(c => c.name)).toEqual(['Brute']);
    expect(s.ai3Graveyard.map(c => c.name)).toEqual(['Rat']);
    expect(batch.deadBySeat).toEqual({ player: ['ai_stolen'], ai: [], ai2: ['ai2_brute'], ai3: ['ai3_rat'] });
    expect(batch.casualties.map(c => [c.card.instanceId, c.seat])).toEqual([['ai_stolen', 'player'], ['ai2_brute', 'ai2'], ['ai3_rat', 'ai3']]);
    // Flags cleared, the stamp gone with them.
    s.playerBattlefield.forEach(c => {
      expect(c.attacking).toBe(false);
      expect(c).not.toHaveProperty('attackingPlayer');
      expect(c.blockedBy).toEqual([]);
    });
    expect(s.currentPhase).toBe('combatDamage');
    // The tail's inputs name the pair.
    expect(batch.playerDamageByAttacker.map(h => [h.attackerSeat, h.defenderSeat, h.instanceId, h.amount]))
      .toEqual([['player', 'ai2', 'player_cmd_k', 4], ['player', 'ai3', 'player_v', 3]]);
    expect(batch.batches).toEqual([{ attackerSeat: 'player', defenderSeat: 'ai2' }, { attackerSeat: 'player', defenderSeat: 'ai3' }]);
    expect(batch.unblockedAttackers.map(u => [u.defenderSeat, u.attacker.instanceId])).toEqual([['ai2', 'player_cmd_k'], ['ai3', 'player_v']]);
    expect(batch.commanderDamage).toEqual([{ attackerSeat: 'player', defenderSeat: 'ai2', instanceId: 'player_cmd_k', name: 'Kefka', amount: 4 }]);
    expect(batch.lifelinkBySource).toEqual([{ seat: 'player', instanceId: 'player_v', name: 'Vampire', amount: 3, isAttacker: true }]);
    // The log: pair events in pair order, the ledger per seat (AI seats then you), commander damage, the dead.
    expect(batch.events).toEqual([
      '--- Resolving Combat Damage ---',
      'Combat: Unblocked "Kefka" deals 4 damage to the defending player.',
      'Combat: "Stolen Bear" deals 2 damage to blocker "Brute".',
      'Combat: Blocker "Brute" deals 2 damage to "Stolen Bear".',
      'Combat: "Stolen Bear" takes lethal combat damage and will be destroyed.',
      'Combat: "Brute" takes lethal combat damage and will be destroyed.',
      'Combat: "Bear b" deals 2 damage to blocker "Rat".',
      'Combat: Blocker "Rat" deals 1 damage to "Bear b".',
      'Combat: Unblocked "Vampire" deals 3 damage to the defending player.',
      'Combat: "Rat" takes lethal combat damage and will be destroyed.',
      'Combat: AI2 takes 4 total damage (AI2 life: 36).',
      'Combat: AI3 takes 3 total damage (AI3 life: 37).',
      'Combat: Player gains 3 life from lifelink — "Vampire" (Player life: 43).',
      'Commander damage: "Kefka" has dealt 14/21 total to AI2.',
      'System: "Stolen Bear" dies and is placed in AI\'s Graveyard.',
      'System: "Brute" dies and is placed in AI2\'s Graveyard.',
      'System: "Rat" dies and is placed in AI3\'s Graveyard.',
      'Combat damage resolved. All combat flags cleared.'
    ]);
  });

  it('skips an eliminated defender: no damage, no lifelink, the attackers cleared with the rest', () => {
    const before = eliminated(combatState(), 'ai3');
    const batch = resolveCombatDamage(before).steps[0];
    const s = batch.state;
    expect(s.ai3Life).toBe(40);
    expect(s.playerLife).toBe(40);
    expect(s.ai2Life).toBe(36);
    expect(s.lifeLostThisTurn.ai3).toBe(0);
    expect(s.ai3Battlefield.map(c => c.name)).toEqual(['Rat']);
    expect(batch.pairs.find(p => p.defenderSeat === 'ai3').skipped).toBe(true);
    expect(batch.events).toContain('Combat: AI3 has left the game — "Bear b", "Vampire" deal no combat damage.');
    expect(batch.unblockedAttackers.map(u => u.attacker.instanceId)).toEqual(['player_cmd_k']);
    expect(batch.batches).toEqual([{ attackerSeat: 'player', defenderSeat: 'ai2' }]);
    s.playerBattlefield.forEach(c => expect(c.attacking).toBe(false));
  });

  it('an unstamped attacker in a pod is read as attacking the next live seat, with the one note', () => {
    const before = atBlockers(fourSeatState({
      blocksDeclared: true, attackersDeclared: true,
      playerBattlefield: [{ ...bear('player', 'a'), attacking: true, tapped: true }]
    }));
    const batch = resolveCombatDamage(before).steps[0];
    expect(batch.events[1]).toBe('Combat: "Bear a" carries no defending player — read as attacking AI (scenario/save error).');
    expect(batch.state.aiLife).toBe(38);
    expect(batch.pairs).toHaveLength(1);
    expect(batch.pairs[0]).toMatchObject({ attackerSeat: 'player', defenderSeat: 'ai' });
  });

  it('walker damage lands on the walker\'s controller\'s field, per pair', () => {
    const before = atBlockers(fourSeatState({
      blocksDeclared: true, attackersDeclared: true,
      playerBattlefield: [attacking(bear('player', 'a'), 'ai3', { attackingWalkerId: 'ai3_pw' })],
      ai3Battlefield: [walker('ai3', 'pw')]
    }));
    const batch = resolveCombatDamage(before).steps[0];
    expect(batch.state.ai3Life).toBe(40);
    expect(batch.state.ai3Battlefield[0].counters.loyalty).toBe(2);
    expect(batch.walkerDamage).toEqual([{ defenderSeat: 'ai3', instanceId: 'ai3_pw', amount: 2 }]);
    expect(batch.events).toContain('Combat: "Teferi" loses 2 loyalty (2 remaining).');
  });
});

describe('2C — one batch per combat-damage step across a state-based boundary', () => {
  // The player's first-strike commander takes ai2 to 21 in the first step;
  // the caller's state-based actions (2D's sweep) then take ai2 out before
  // regular damage — simulated here by hand, as the sweep will do it.
  const firstStrikeState = () => atBlockers(fourSeatState({
    blocksDeclared: true, attackersDeclared: true,
    commanderDamage: { player: {}, ai: {}, ai2: { player_cmd_k: 18 }, ai3: {} },
    playerBattlefield: [
      attacking(creature('player', 'cmd_k', 'Kefka', 3, 3, { isCommander: true, keywords: ['First strike'] }), 'ai2'),
      attacking(creature('player', 'o', 'Ogre', 3, 3), 'ai2', { blockedBy: ['ai2_wall'] }),
      attacking(creature('player', 'r', 'Rhino', 5, 5, { keywords: ['Trample'] }), 'ai2', { blockedBy: ['ai2_bear'] }),
      attacking(bear('player', 'b'), 'ai3')
    ],
    ai2Battlefield: [blocking(creature('ai2', 'wall', 'Wall', 0, 4), 'player_o'), blocking(bear('ai2', 'bear'), 'player_r')]
  }));
  const sweepOut = (state, seat) => ({ ...eliminated(state, seat, 'commander'), [`${seat}Battlefield`]: [] });

  it('the first-strike step alone, then the regular step against what survived: no damage to the departed seat, the blocked attacker deals nothing, the trampler assigns nothing', () => {
    const before = firstStrikeState();
    const first = resolveCombatDamage(before);
    expect(first.steps).toHaveLength(1);
    const step1 = first.steps[0];
    expect(step1.kind).toBe('first');
    expect(step1.final).toBe(false);
    expect(first.next).toEqual({ step: 'normal', priorMarked: [], firstStrikeIds: ['player_cmd_k'] });
    expect(step1.state.ai2Life).toBe(37);
    expect(step1.state.commanderDamage.ai2).toEqual({ player_cmd_k: 21 });
    expect(step1.state.ai3Life).toBe(40);
    expect(step1.state.ai2Battlefield.map(c => c.name)).toEqual(['Wall', 'Bear bear']);
    // Everyone is still in combat: flags and the stamp kept for the regular step.
    step1.state.playerBattlefield.forEach(c => expect(c).toMatchObject({ attacking: true, attackingPlayer: c.attackingPlayer }));
    expect(step1.state.playerBattlefield.find(c => c.instanceId === 'player_o').blockedBy).toEqual(['ai2_wall']);
    expect(step1.events).toEqual([
      '--- Resolving Combat Damage ---',
      'Combat: Unblocked "Kefka" deals 3 damage to the defending player.',
      'Combat: AI2 takes 3 total damage (AI2 life: 37).',
      'Commander damage: "Kefka" has dealt 21/21 total to AI2.',
      'First-strike combat damage resolved.'
    ]);

    // The caller applies the batch and runs state-based actions: ai2 leaves.
    const between = sweepOut(step1.state, 'ai2');
    const second = resolveCombatDamage(between, first.next);
    expect(second.next).toBeNull();
    const step2 = second.steps[0];
    expect(step2.kind).toBe('normal');
    expect(step2.final).toBe(true);
    const s = step2.state;
    expect(s.ai2Life).toBe(37);
    expect(s.commanderDamage.ai2).toEqual({ player_cmd_k: 21 });
    expect(s.lifeLostThisTurn.ai2).toBe(3);
    // ai3 takes the Bear's regular damage as normal.
    expect(s.ai3Life).toBe(38);
    // The Ogre stays blocked by a Wall that is gone and deals nothing; the
    // Rhino's trample assigns nothing to a departed player; nobody died.
    expect(s.playerBattlefield.map(c => c.name)).toEqual(['Kefka', 'Ogre', 'Rhino', 'Bear b']);
    expect(s.playerGraveyard).toEqual([]);
    expect(step2.pairs.map(p => [p.defenderSeat, p.skipped])).toEqual([['ai2', true], ['ai3', false]]);
    expect(step2.events).toEqual([
      '--- Regular combat damage ---',
      'Combat: AI2 has left the game — "Kefka", "Ogre", "Rhino" deal no combat damage.',
      'Combat: Unblocked "Bear b" deals 2 damage to the defending player.',
      'Combat: AI3 takes 2 total damage (AI3 life: 38).',
      'Combat damage resolved. All combat flags cleared.'
    ]);
    s.playerBattlefield.forEach(c => {
      expect(c.attacking).toBe(false);
      expect(c).not.toHaveProperty('attackingPlayer');
    });
  });

  it('when nobody leaves between the steps, the first step\'s marks carry into the regular step', () => {
    // A double striker into a 2/2: one damage in each step kills it only if
    // the first step's mark is still counted in the second.
    const before = atBlockers(fourSeatState({
      blocksDeclared: true, attackersDeclared: true,
      playerBattlefield: [attacking(creature('player', 'd', 'Duelist', 1, 1, { keywords: ['Double strike'] }), 'ai2', { blockedBy: ['ai2_bear'] })],
      ai2Battlefield: [blocking(bear('ai2', 'bear'), 'player_d')]
    }));
    const first = resolveCombatDamage(before);
    expect(first.next).toEqual({ step: 'normal', priorMarked: [{ instanceId: 'ai2_bear', total: 1, deathtouch: false }], firstStrikeIds: ['player_d'] });
    expect(first.steps[0].state.ai2Battlefield.map(c => c.name)).toEqual(['Bear bear']);
    const second = resolveCombatDamage(first.steps[0].state, first.next);
    const s = second.steps[0].state;
    expect(s.ai2Graveyard.map(c => c.name)).toEqual(['Bear bear']);
    // The Bear struck back in the regular step: a trade.
    expect(s.playerGraveyard.map(c => c.name)).toEqual(['Duelist']);
    expect(second.steps[0].events).toEqual([
      '--- Regular combat damage ---',
      'Combat: "Duelist" deals 1 damage to blocker "Bear bear".',
      'Combat: Blocker "Bear bear" deals 2 damage to "Duelist".',
      'Combat: "Duelist" takes lethal combat damage and will be destroyed.',
      'Combat: "Bear bear" takes lethal combat damage and will be destroyed.',
      'System: "Duelist" dies and is placed in Player\'s Graveyard.',
      'System: "Bear bear" dies and is placed in AI2\'s Graveyard.',
      'Combat damage resolved. All combat flags cleared.'
    ]);
  });

  it('two seats: a first-strike combat is ONE batch, both steps back to back, never split', () => {
    const before = atBlockers(twoSeatState({
      blocksDeclared: true, attackersDeclared: true,
      playerBattlefield: [attacking(creature('player', 'd', 'Duelist', 1, 1, { keywords: ['Double strike'] }), 'ai', { blockedBy: ['ai_bear'] })],
      aiBattlefield: [blocking(bear('ai', 'bear'), 'player_d')]
    }));
    const res = resolveCombatDamage(before);
    expect(res.next).toBeNull();
    expect(res.steps[0].kind).toBe('both');
    expect(res.steps[0].final).toBe(true);
    expect(res.steps[0].state.aiGraveyard.map(c => c.name)).toEqual(['Bear bear']);
    expect(res.steps[0].state.playerGraveyard.map(c => c.name)).toEqual(['Duelist']);
    // A three-seat table with a departed third is a two-seat game for this purpose too.
    const threeDown = eliminated(atBlockers(fourSeatState({
      blocksDeclared: true, attackersDeclared: true,
      playerBattlefield: [attacking(creature('player', 'd', 'Duelist', 1, 1, { keywords: ['Double strike'] }), 'ai')]
    })), 'ai2');
    expect(resolveCombatDamage(eliminated(threeDown, 'ai3')).next).toBeNull();
  });
});
