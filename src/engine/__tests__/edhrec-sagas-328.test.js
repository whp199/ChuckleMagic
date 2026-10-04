import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-sagas-328.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { costAdjustmentFor } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { computeStatics } from '../statics';
import { progressPhase } from '../../services/gameEngine';
import { ringBearerOf } from '../theRing';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sx_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const foeOf = who => othersOf(who)[0];
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
// The chapter N trigger: N−1 lore counters, then one more.
const chapter = (s, who, saga, n) => drain(applyMutations({ ...s, [who + 'Battlefield']: s[who + 'Battlefield'].map(c => c.instanceId === saga.instanceId ? { ...c, counters: { lore: n - 1 } } : c) },
  [{ type: 'ADD_COUNTER', cardId: saga.instanceId, counterType: 'lore', amount: 1 }], who, { forceStackTriggers: true }));
// A double-faced card's Saga is its back face.
const sagaFace = c => c.cardFaces?.[1] && /\bSaga\b/.test(c.cardFaces[1].typeLine || '') ? { ...c, ...c.cardFaces[1], name: c.cardFaces[1].name, transformed: true, cardFaces: c.cardFaces } : c;
const chapters = name => compileAbilities(sagaFace(card(name, 'ai'))).filter(a => a.kind === 'triggered' && a.stage?.kind === 'chapter');

describe('the reads (EDHREC cluster 328)', () => {
  it('reads each Saga chapter', () => {
    expect(chapters('The Eldest Reborn')[2].effects).toMatchObject([{ kind: 'graveyardReturn', filter: 'creature or planeswalker', anyGraveyard: true }]);
    expect(chapters('Urabrask // The Great Work')[0].effects).toMatchObject([{ kind: 'damage', amount: 3, target: 'target opponent and each creature they control' }]);
    expect(chapters('Fable of the Mirror-Breaker // Reflection of Kiki-Jiki')[1].effects).toMatchObject([{ kind: 'rummageUpTo', max: 2 }]);
    expect(chapters('Summon: Ixion')[1].effects).toMatchObject([{ kind: 'fixedTargets', action: 'counter', max: 2, ownSideOnly: true }, { kind: 'life', amount: 2 }]);
    expect(chapters('Phyrexian Scriptures')[0].effects).toMatchObject([{ kind: 'counter' }, { kind: 'becomeTypes', types: ['Artifact'] }]);
    expect(chapters('One Ring to Rule Them All')[0].effects).toMatchObject([{ kind: 'ringTempts' }, { kind: 'millPlayers', xFrom: { kind: 'ringBearerPower' } }]);
    expect(chapters('Elspeth Conquers Death')[1].effects).toMatchObject([{ kind: 'tempSpellTax', clause: { types: ['noncreature'], who: 'opponents', amount: 2, sign: 1 } }]);
  });
});

describe('more Saga chapters (EDHREC cluster 328)', () => {
  it.each(ENGINE)("%s: The Eldest Reborn's third chapter puts an opponent's planeswalker card onto the battlefield under its control", who => {
    const saga = card('The Eldest Reborn', who), foe = foeOf(who), jace = card('Jace Beleren', foe);
    const s = chapter(board(who, { [who + 'Battlefield']: [saga], [foe + 'Graveyard']: [jace] }), who, saga, 3);
    expect(on(s, who, jace)?.counters?.loyalty).toBe(3);
    expect(s[foe + 'Graveyard']).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Urabrask's first chapter deals 3 to one opponent and each creature that player controls", who => {
    const saga = sagaFace(card('Urabrask // The Great Work', who));
    const foes = othersOf(who), bears = Object.fromEntries(foes.map(f => [f, card('Grizzly Bears', f)]));
    const s0 = board(who, { [who + 'Battlefield']: [saga, card('Hill Giant', who)], ...Object.fromEntries(foes.map(f => [f + 'Battlefield', [bears[f]]])) });
    const s = chapter(s0, who, saga, 1);
    const hit = foes.filter(f => s[f + 'Life'] === s0[f + 'Life'] - 3);
    expect(hit).toHaveLength(1);
    expect(on(s, hit[0], bears[hit[0]])).toBeUndefined();
    foes.filter(f => f !== hit[0]).forEach(f => { expect(s[f + 'Life']).toBe(s0[f + 'Life']); expect(on(s, f, bears[f])).toBeTruthy(); });
    expect(s[who + 'Battlefield'].some(c => c.name === 'Hill Giant' && !c.damageMarked)).toBe(true);
  });

  it.each(ENGINE)("%s: Fable's second chapter discards up to two cards and draws that many", who => {
    const fable = card('Fable of the Mirror-Breaker // Reflection of Kiki-Jiki', who);
    const s0 = board(who, { [who + 'Battlefield']: [fable], [who + 'Hand']: [card('Hill Giant', who), card('Island', who), card('Lightning Bolt', who)] });
    const s = chapter(s0, who, fable, 2);
    expect(s[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Island', 'Lightning Bolt']);
    expect(s[who + 'Hand']).toHaveLength(3);
    expect(s[who + 'Library']).toHaveLength(s0[who + 'Library'].length - 2);
  });

  it.each(ENGINE)("%s: Summon: Ixion's second chapter puts a counter on each of two creatures and gains 2", who => {
    const saga = card('Summon: Ixion', who), bears = card('Grizzly Bears', who), elves = card('Llanowar Elves', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Battlefield']: [saga, bears, elves, giant], [foeOf(who) + 'Battlefield']: [card('Hill Giant', foeOf(who))] });
    const s = chapter(s0, who, saga, 2);
    // Summon: Ixion is a creature too: two of its controller's creatures, one counter each.
    expect(s[who + 'Battlefield'].map(c => c.counters?.['+1/+1'] || 0).filter(Boolean)).toEqual([1, 1]);
    expect(s[foeOf(who) + 'Battlefield'][0].counters?.['+1/+1'] || 0).toBe(0);
    expect(s[who + 'Life']).toBe(s0[who + 'Life'] + 2);
  });

  it.each(ENGINE)("%s: Phyrexian Scriptures' first chapter grows its own creature and makes it an artifact", who => {
    const saga = card('Phyrexian Scriptures', who), bears = card('Grizzly Bears', who);
    const s = chapter(board(who, { [who + 'Battlefield']: [saga, bears], [foeOf(who) + 'Battlefield']: [card('Hill Giant', foeOf(who))] }), who, saga, 1);
    expect(on(s, who, bears).counters['+1/+1']).toBe(1);
    expect(effectiveTypeLine(on(s, who, bears), computeStatics(s))).toMatch(/^Artifact Creature — Bear$/);
  });

  it.each(ENGINE)("%s: One Ring's first chapter tempts, then each player mills the Ring-bearer's power", who => {
    const ring = card('One Ring to Rule Them All', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Battlefield']: [ring, giant] });
    const s = chapter(s0, who, ring, 1);
    expect(ringBearerOf(s, who)?.instanceId).toBe(giant.instanceId);
    SEATS.forEach(seat => expect(s[seat + 'Library']).toHaveLength(s0[seat + 'Library'].length - 3));
    // No creature to bear the Ring: the Ring tempts all the same, and nobody mills.
    const lone = card('One Ring to Rule Them All', who), e0 = board(who, { [who + 'Battlefield']: [lone] });
    const empty = chapter(e0, who, lone, 1);
    expect(empty.emblems.find(e => e.kind === 'theRing' && e.controller === who)?.tempted).toBe(1);
    SEATS.forEach(seat => expect(empty[seat + 'Library']).toHaveLength(e0[seat + 'Library'].length));
  });

  it.each(ENGINE)("%s: Elspeth Conquers Death's second chapter taxes opponents' noncreature spells until its controller's next turn", who => {
    const saga = card('Elspeth Conquers Death', who), foe = foeOf(who);
    const s = chapter(board(who, { [who + 'Battlefield']: [saga] }), who, saga, 2);
    expect(costAdjustmentFor(card('Divination', foe), s, foe)).toBe(2);
    expect(costAdjustmentFor(card('Grizzly Bears', foe), s, foe)).toBe(0);
    expect(costAdjustmentFor(card('Divination', who), s, who)).toBe(0);
    const before = SEATS[(SEATS.indexOf(who) + SEATS.length - 1) % SEATS.length];
    const next = progressPhase({ ...s, activePlayer: before, priorityPlayer: before, currentPhase: 'cleanup', stack: [] });
    expect(next.activePlayer).toBe(who);
    expect(costAdjustmentFor(card('Divination', foe), next, foe)).toBe(0);
  });
});

describe('the human decides (EDHREC cluster 328)', () => {
  it("chooses Fable's discards, up to two", () => {
    const fable = card('Fable of the Mirror-Breaker // Reflection of Kiki-Jiki', 'player');
    const s = chapter(human(board('player', { playerBattlefield: [fable], playerHand: [card('Hill Giant', 'player'), card('Island', 'player')] }), 'player'), 'player', fable, 2);
    expect(s.pendingResolutionChoice).toMatchObject({ resumeKey: 'loyaltyCardChoice', min: 0, max: 2, who: 'player' });
  });

  it("is taxed by an engine seat's Elspeth Conquers Death", () => {
    const saga = card('Elspeth Conquers Death', 'ai');
    const s = chapter(human(board('ai', { aiBattlefield: [saga] }), 'player'), 'ai', saga, 2);
    expect(costAdjustmentFor(card('Divination', 'player'), s, 'player')).toBe(2);
  });
});
