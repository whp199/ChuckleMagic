import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-treasure-329.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { pushSpellToStack } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const foeOf = who => othersOf(who)[0];
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const treasures = (s, seat) => s[seat + 'Battlefield'].filter(c => c.isToken && /Treasure/.test(c.name));
const enter = (s, who, c) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true });
const attack = (s, who, attackers) => drain(act({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }, who, { type: 'DECLARE_ATTACKERS', attackers }));
const triggered = name => compileAbilities(card(name, 'ai')).filter(a => a.kind === 'triggered');
const lands = (seat, n) => Array.from({ length: n }, () => card('Forest', seat));

describe('the reads (EDHREC cluster 329)', () => {
  it('reads each Treasure maker', () => {
    expect(triggered('Bloodroot Apothecary')[0].effects).toMatchObject([{ kind: 'token', subtype: 'Treasure', who: 'selfAndTarget' }]);
    expect(triggered('Ancient Adamantoise').at(-1).effects).toMatchObject([{ kind: 'exileTarget', target: 'that' }, { kind: 'token', subtype: 'Treasure', amount: 10, tapped: true }]);
    expect(compiledSpellEffects(card('Bottle-Cap Blast', 'ai')).flatMap(a => a.effects)).toMatchObject([{ kind: 'damage', amount: 5, target: 'any target', excessTokens: { subtype: 'Treasure', tapped: true } }]);
    expect(triggered('Beza, the Bounding Spring')[0].effects.map(e => e.condition?.what)).toEqual(['lands', 'life', 'creatures', 'hand']);
    expect(triggered('Cloud, Ex-SOLDIER')[0].effects).toMatchObject([{ kind: 'attachTargetToSelf', targetMin: 0 }]);
    expect(triggered('Cloud, Ex-SOLDIER')[1].effects).toMatchObject([{ kind: 'draw', xFrom: { kind: 'equippedAttackingCreatures' } }, { kind: 'conditional', condition: { kind: 'sourcePowerAtLeast', min: 7 } }]);
    expect(triggered('Jolene, the Plunder Queen')[0].effects).toMatchObject([{ kind: 'token', subtype: 'Treasure', who: 'subjectController' }]);
  });
});

describe('Treasure makers (EDHREC cluster 329)', () => {
  it.each(ENGINE)('%s: Bloodroot Apothecary gives a Treasure to its controller and to one opponent', who => {
    const apothecary = card('Bloodroot Apothecary', who);
    const s = drain(enter(board(who, { [who + 'Hand']: [apothecary] }), who, apothecary));
    expect(treasures(s, who)).toHaveLength(1);
    expect(othersOf(who).map(f => treasures(s, f).length).sort()).toEqual([0, 0, 1]);
  });

  it.each(ENGINE)('%s: Ancient Adamantoise dies into exile and leaves ten tapped Treasures', who => {
    const turtle = card('Ancient Adamantoise', who);
    const s = drain(applyMutations(board(who, { [who + 'Battlefield']: [turtle] }), [{ type: 'MOVE_CARD', cardId: turtle.instanceId, to: 'graveyard', destroy: true }], who, { forceStackTriggers: true }));
    expect(s[who + 'Exile'].some(c => c.instanceId === turtle.instanceId)).toBe(true);
    expect(treasures(s, who)).toHaveLength(10);
    expect(treasures(s, who).every(c => c.tapped)).toBe(true);
  });

  it.each(ENGINE)("%s: Bottle-Cap Blast's excess over a creature becomes tapped Treasures, not over a face", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', foe);
    const blast = card('Bottle-Cap Blast', who);
    const s = drain(pushSpellToStack(board(who, { [foe + 'Battlefield']: [bears] }), { ...spellItem(blast, who), targetCardId: bears.instanceId }).state);
    expect(on(s, foe, bears)).toBeUndefined();
    expect(treasures(s, who)).toHaveLength(3);
    expect(treasures(s, who).every(c => c.tapped)).toBe(true);
    const t0 = board(who), t = drain(pushSpellToStack(t0, { ...spellItem(card('Bottle-Cap Blast', who), who), targetCardId: foe }).state);
    expect(t[foe + 'Life']).toBe(t0[foe + 'Life'] - 5);
    expect(treasures(t, who)).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Beza makes each catch-up its comparison earns, and none when it is ahead', who => {
    const foe = foeOf(who), beza = card('Beza, the Bounding Spring', who);
    const s0 = board(who, { [who + 'Hand']: [beza], [foe + 'Battlefield']: [...lands(foe, 2), card('Grizzly Bears', foe), card('Hill Giant', foe)],
      [foe + 'Hand']: [card('Island', foe), card('Island', foe)], [foe + 'Life']: 45 });
    const s = drain(enter(s0, who, beza));
    expect(treasures(s, who)).toHaveLength(1);
    expect(s[who + 'Life']).toBe(s0[who + 'Life'] + 4);
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Fish/.test(c.name))).toHaveLength(2);
    expect(s[who + 'Hand']).toHaveLength(1);
    const ahead = board(who, { [who + 'Hand']: [card('Beza, the Bounding Spring', who), card('Island', who)], [who + 'Battlefield']: [...lands(who, 3), card('Hill Giant', who)], [who + 'Life']: 50 });
    const t = drain(enter(ahead, who, ahead[who + 'Hand'][0]));
    expect(treasures(t, who)).toHaveLength(0);
    expect(t[who + 'Life']).toBe(50);
    expect(t[who + 'Hand']).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Cloud takes an Equipment as it enters, then draws and makes Treasures at power 7', who => {
    const cloud = card('Cloud, Ex-SOLDIER', who), blade = card('Bonesplitter', who);
    const entered = drain(enter(board(who, { [who + 'Hand']: [cloud], [who + 'Battlefield']: [blade] }), who, cloud));
    expect(on(entered, who, blade).attachedTo).toBe(cloud.instanceId);
    const six = attack(entered, who, [{ cardId: cloud.instanceId, defender: foeOf(who) }]);
    expect(six[who + 'Hand']).toHaveLength(1);
    expect(treasures(six, who)).toHaveLength(0);
    const grown = { ...entered, [who + 'Battlefield']: entered[who + 'Battlefield'].map(c => c.instanceId === cloud.instanceId ? { ...c, counters: { '+1/+1': 1 } } : c) };
    const seven = attack(grown, who, [{ cardId: cloud.instanceId, defender: foeOf(who) }]);
    expect(seven[who + 'Hand']).toHaveLength(1);
    expect(treasures(seven, who)).toHaveLength(2);
  });

  it.each(ENGINE)("%s: Jolene gives the attacking player a Treasure when an opponent of hers is attacked", who => {
    const jolene = card('Jolene, the Plunder Queen', who), bears = card('Grizzly Bears', who);
    const s = attack(board(who, { [who + 'Battlefield']: [jolene, bears] }), who, [{ cardId: bears.instanceId, defender: foeOf(who) }]);
    // Her own replacement adds one to the Treasures her controller makes.
    expect(treasures(s, who)).toHaveLength(2);
    const [a, b] = othersOf(who), giant = card('Hill Giant', a);
    const t = attack(board(who, { [who + 'Battlefield']: [card('Jolene, the Plunder Queen', who)], [a + 'Battlefield']: [giant] }), a, [{ cardId: giant.instanceId, defender: b }]);
    expect(treasures(t, a)).toHaveLength(1);
    const elves = card('Llanowar Elves', a);
    const u = attack(board(who, { [who + 'Battlefield']: [card('Jolene, the Plunder Queen', who)], [a + 'Battlefield']: [elves] }), a, [{ cardId: elves.instanceId, defender: who }]);
    expect(treasures(u, a)).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Kheru Goldkeeper makes a Treasure when cards leave its graveyard during its turn only', who => {
    const kheru = card('Kheru Goldkeeper', who), bears = card('Grizzly Bears', who);
    const leave = (s) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'exile' }], who, { forceStackTriggers: true }));
    const mine = leave(board(who, { [who + 'Battlefield']: [kheru], [who + 'Graveyard']: [bears] }));
    expect(treasures(mine, who)).toHaveLength(1);
    const theirs = leave({ ...board(who, { [who + 'Battlefield']: [kheru], [who + 'Graveyard']: [bears] }), activePlayer: foeOf(who) });
    expect(treasures(theirs, who)).toHaveLength(0);
  });
});

describe('the human decides (EDHREC cluster 329)', () => {
  it("chooses Bloodroot Apothecary's opponent", () => {
    const apothecary = card('Bloodroot Apothecary', 'player');
    const s = drain(enter(human(board('player', { playerHand: [apothecary] }), 'player'), 'player', apothecary));
    expect(s.pendingPlayerChoice).toMatchObject({ type: 'choosePlayer', who: 'player', among: ['ai', 'ai2', 'ai3'] });
  });
});
