import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-fights-320.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compiledSpellEffects, fightSpellShape, sequencedSpellTargetSpecs } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { manaRetentionFor } from '../manaRetention';
import { aiFightSpellTargets } from '../fight';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_fi_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const fight = (s0, who, spell, mine, theirs, extra = {}) => drain(act(s0, who, { type: 'CAST_SPELL', cardId: spell.instanceId,
  targetCardIds: theirs ? [mine.instanceId, theirs.instanceId] : [mine.instanceId], targetCardId: mine.instanceId, ...extra }));

describe('the reads (EDHREC cluster 320)', () => {
  it("reads each fight with its riders, and asks the fight's two targets", () => {
    const shape = name => fightSpellShape(compiledSpellEffects(card(name, 'ai')));
    expect(shape('Prizefight')).toMatchObject({ kind: 'fightPump', after: [{ kind: 'token', subtype: 'Treasure' }] });
    expect(shape('Smell Fear')).toMatchObject({ secondOptional: true, before: [{ kind: 'proliferate' }] });
    expect(shape('Primal Might')).toMatchObject({ power: 'X', toughness: 'X', secondOptional: true });
    expect(shape('Ancient Animus')).toMatchObject({ counterIfLegendary: '+1/+1', targets: ['creature you control', 'creature an opponent controls'] });
    expect(shape('Tail Swipe')).toMatchObject({ mainPhasePump: { power: 1, toughness: 1 } });
    expect(shape('Windswift Slice')).toMatchObject({ oneSided: true, excessTokens: { subtype: 'Elf Warrior', power: 1, toughness: 1 } });
    expect(shape('The Last Agni Kai')).toMatchObject({ excessMana: 'R', after: [{ kind: 'manaRetentionUntilEOT', retention: { colors: ['R'] } }] });
    for (const name of ['Prizefight', 'Smell Fear', 'Primal Might', 'Ancient Animus', 'Tail Swipe', 'Windswift Slice', 'The Last Agni Kai'])
      expect(sequencedSpellTargetSpecs(card(name, 'ai'))).toHaveLength(2);
  });
});

describe('fights and bites with riders (EDHREC cluster 320)', () => {
  it.each(ENGINE)("%s: Prizefight's Hill Giant kills the Grizzly Bears, and a Treasure follows — even with the fight gone", who => {
    const foe = foeOf(who), giant = card('Hill Giant', who), bears = card('Grizzly Bears', foe), prize = card('Prizefight', who);
    const s = fight(board(who, { [who + 'Battlefield']: [giant], [foe + 'Battlefield']: [bears], [who + 'Hand']: [prize], [who + 'ManaPool']: pool({ G: 1, C: 1 }) }), who, prize, giant, bears);
    expect(on(s, foe, bears)).toBeUndefined();
    expect(on(s, who, giant)?.damageMarked).toBe(2);
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Treasure/.test(c.name))).toHaveLength(1);
    // The first target gone before it resolves: no fight, still a Treasure.
    const p2 = card('Prizefight', who), g2 = card('Hill Giant', who), b2 = card('Grizzly Bears', foe);
    const cast = act(board(who, { [who + 'Battlefield']: [g2], [foe + 'Battlefield']: [b2], [who + 'Hand']: [p2], [who + 'ManaPool']: pool({ G: 1, C: 1 }) }), who,
      { type: 'CAST_SPELL', cardId: p2.instanceId, targetCardIds: [g2.instanceId, b2.instanceId], targetCardId: g2.instanceId });
    const gone = drain({ ...cast, [who + 'Battlefield']: cast[who + 'Battlefield'].filter(c => c.instanceId !== g2.instanceId) });
    expect(on(gone, foe, b2)?.damageMarked || 0).toBe(0);
    expect(gone[who + 'Battlefield'].filter(c => c.isToken && /Treasure/.test(c.name))).toHaveLength(1);
  });

  it.each(ENGINE)("%s: Smell Fear proliferates first, so its grown Grizzly Bears survive the Hill Giant", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } }), giant = card('Hill Giant', foe), fear = card('Smell Fear', who);
    const s = fight(board(who, { [who + 'Battlefield']: [bears], [foe + 'Battlefield']: [giant], [who + 'Hand']: [fear], [who + 'ManaPool']: pool({ G: 1, C: 1 }) }), who, fear, bears, giant);
    expect(on(s, who, bears)?.counters['+1/+1']).toBe(2);
    expect(on(s, foe, giant)).toBeUndefined();
    expect(on(s, who, bears)?.damageMarked).toBe(3);
    // "Up to one": no second target, only the proliferate.
    const b2 = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } }), f2 = card('Smell Fear', who);
    const t = fight(board(who, { [who + 'Battlefield']: [b2], [who + 'Hand']: [f2], [who + 'ManaPool']: pool({ G: 1, C: 1 }) }), who, f2, b2, null);
    expect(on(t, who, b2)?.counters['+1/+1']).toBe(2);
  });

  it.each(ENGINE)("%s: Primal Might for X=3 makes the Grizzly Bears a 5/5 that kills the Hill Giant", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', foe), might = card('Primal Might', who);
    const s = fight(board(who, { [who + 'Battlefield']: [bears], [foe + 'Battlefield']: [giant], [who + 'Hand']: [might], [who + 'ManaPool']: pool({ G: 1, C: 3 }) }), who, might, bears, giant, { xValue: 3 });
    expect(on(s, foe, giant)).toBeUndefined();
    expect(on(s, who, bears)).toMatchObject({ damageMarked: 3 });
  });

  it.each(ENGINE)("%s: Ancient Animus counts its counter only on a legendary fighter", who => {
    const foe = foeOf(who), isamaru = card('Isamaru, Hound of Konda', who), bears = card('Grizzly Bears', foe), animus = card('Ancient Animus', who);
    const s = fight(board(who, { [who + 'Battlefield']: [isamaru], [foe + 'Battlefield']: [bears], [who + 'Hand']: [animus], [who + 'ManaPool']: pool({ G: 1, C: 1 }) }), who, animus, isamaru, bears);
    expect(on(s, who, isamaru)?.counters['+1/+1']).toBe(1);
    expect(on(s, foe, bears)).toBeUndefined();
    const mine = card('Grizzly Bears', who), theirs = card('Grizzly Bears', foe), a2 = card('Ancient Animus', who);
    const t = fight(board(who, { [who + 'Battlefield']: [mine], [foe + 'Battlefield']: [theirs], [who + 'Hand']: [a2], [who + 'ManaPool']: pool({ G: 1, C: 1 }) }), who, a2, mine, theirs);
    expect(on(t, who, mine)).toBeUndefined();
    expect(on(t, foe, theirs)).toBeUndefined();
  });

  it.each(ENGINE)("%s: Tail Swipe pumps only when cast in its controller's main phase", who => {
    const foe = foeOf(who), mine = card('Grizzly Bears', who), theirs = card('Grizzly Bears', foe), swipe = card('Tail Swipe', who);
    const s = fight(board(who, { [who + 'Battlefield']: [mine], [foe + 'Battlefield']: [theirs], [who + 'Hand']: [swipe], [who + 'ManaPool']: pool({ G: 1 }) }), who, swipe, mine, theirs);
    expect(on(s, who, mine)).toBeTruthy();
    expect(on(s, foe, theirs)).toBeUndefined();
    const m2 = card('Grizzly Bears', who), t2 = card('Grizzly Bears', foe), s2 = card('Tail Swipe', who);
    const t = fight(board(who, { currentPhase: 'end', [who + 'Battlefield']: [m2], [foe + 'Battlefield']: [t2], [who + 'Hand']: [s2], [who + 'ManaPool']: pool({ G: 1 }) }), who, s2, m2, t2);
    expect(on(t, who, m2)).toBeUndefined();
    expect(on(t, foe, t2)).toBeUndefined();
  });

  it.each(ENGINE)("%s: Windswift Slice makes an Elf Warrior for each point of excess damage", who => {
    const foe = foeOf(who), wurm = card('Craw Wurm', who), bears = card('Grizzly Bears', foe), slice = card('Windswift Slice', who);
    const s = fight(board(who, { [who + 'Battlefield']: [wurm], [foe + 'Battlefield']: [bears], [who + 'Hand']: [slice], [who + 'ManaPool']: pool({ G: 1, C: 2 }) }), who, slice, wurm, bears);
    expect(on(s, foe, bears)).toBeUndefined();
    expect(on(s, who, wurm)?.damageMarked || 0).toBe(0);
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Elf Warrior/.test(c.name))).toHaveLength(4);
  });

  it.each(ENGINE)("%s: The Last Agni Kai adds the excess as red mana, which stays this turn", who => {
    const foe = foeOf(who), wurm = card('Craw Wurm', who), bears = card('Grizzly Bears', foe), kai = card('The Last Agni Kai', who);
    const s = fight(board(who, { [who + 'Battlefield']: [wurm], [foe + 'Battlefield']: [bears], [who + 'Hand']: [kai], [who + 'ManaPool']: pool({ R: 1, C: 1 }) }), who, kai, wurm, bears);
    expect(on(s, foe, bears)).toBeUndefined();
    expect(on(s, who, wurm)?.damageMarked).toBe(2);
    expect(s[who + 'ManaPool'].R).toBe(4);
    expect([...(manaRetentionFor(s, who)?.colors || [])]).toEqual(['R']);
    expect(manaRetentionFor(s, foe)).toBeNull();
  });

  it.each(ENGINE)("%s: the practice policy casts Primal Might for its X, and Ancient Animus with a legendary's counter", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', foe), might = card('Primal Might', who);
    const s = board(who, { [who + 'Battlefield']: [bears], [foe + 'Battlefield']: [giant] });
    expect(aiFightSpellTargets(s, who, { ...might, xValue: 0 })).toBeNull();
    expect(aiFightSpellTargets(s, who, { ...might, xValue: 2 })).toEqual([bears.instanceId, giant.instanceId]);
    const isamaru = card('Isamaru, Hound of Konda', who), theirs = card('Grizzly Bears', foe);
    expect(aiFightSpellTargets(board(who, { [who + 'Battlefield']: [isamaru], [foe + 'Battlefield']: [theirs] }), who, card('Ancient Animus', who))).toEqual([isamaru.instanceId, theirs.instanceId]);
  });
});

describe('the practice seat (EDHREC cluster 320)', () => {
  it('casts Primal Might for the X it can pay, at the kill its creature survives', () => {
    const might = card('Primal Might', 'ai'), bears = card('Grizzly Bears', 'ai'), giant = card('Hill Giant', 'ai2');
    const s = board('ai', { aiHand: [might], aiBattlefield: [bears, ...Array.from({ length: 4 }, () => card('Forest', 'ai'))], ai2Battlefield: [giant] });
    const cast = (generateDummyActions(viewFor(s, 'ai')).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === might.instanceId);
    expect(cast).toMatchObject({ xValue: 3, targetCardIds: [bears.instanceId, giant.instanceId] });
    const done = drain(fromView(applyAiAction(viewFor(s, 'ai'), cast).state, 'ai'));
    expect(on(done, 'ai2', giant)).toBeUndefined();
    expect(on(done, 'ai', bears)).toMatchObject({ damageMarked: 3 });
  });
});

describe('the human decides (EDHREC cluster 320)', () => {
  it("chooses Smell Fear's proliferate, then their grown creature fights", () => {
    const bears = card('Grizzly Bears', 'player', { counters: { '+1/+1': 1 } }), giant = card('Hill Giant', 'ai'), fear = card('Smell Fear', 'player');
    const s0 = human(board('player', { playerBattlefield: [bears], aiBattlefield: [giant], playerHand: [fear], playerManaPool: pool({ G: 1, C: 1 }) }), 'player');
    const cast = act(s0, 'player', { type: 'CAST_SPELL', cardId: fear.instanceId, targetCardIds: [bears.instanceId, giant.instanceId], targetCardId: bears.instanceId });
    const asked = resolveScriptedItem(cast, cast.stack.at(-1)).state;
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'proliferate' });
    expect(on(asked, 'ai', giant)).toBeTruthy();
    const done = resumeRequest(asked, asked.pendingResolutionChoice, [bears.instanceId], { tokensData: [] }).state;
    expect(on(done, 'player', bears)).toMatchObject({ counters: { '+1/+1': 2 }, damageMarked: 3 });
    expect(on(done, 'ai', giant)).toBeUndefined();
    expect(done.stack).toHaveLength(0);
    expect(done.playerGraveyard.some(c => c.instanceId === fear.instanceId)).toBe(true);
  });
});
