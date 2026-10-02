import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-gift-240.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { restoreCastFace } from '../castFaces';
import { aiGiftPromise } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_gf_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, cards = [], over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: cards,
  ...Object.fromEntries(['player', 'ai', 'ai2', 'ai3'].map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const live = (s, who, id) => s[who + 'Battlefield'].find(c => c.instanceId === id);
const cast = (s, who, c, action = {}) => drain(act({ ...s, [who + 'Hand']: [c] }, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...action }));

describe('gift, the remaining forms (EDHREC cluster 240)', () => {
  it('compiles the unpromised gates, the permanent gifts, the cast lock and Wildfire Howl', () => {
    const spell = name => compileAbilities(card(name, 'ai')).find(a => a.kind === 'spell' && !a.effects.some(e => e.kind === 'gift')).effects;
    expect(spell('Nocturnal Hunger')[1]).toMatchObject({ kind: 'giftGate', notPromised: true, then: [{ kind: 'life', amount: -2 }] });
    expect(spell('Parting Gust')[1]).toMatchObject({ kind: 'giftGate', notPromised: true, then: [{ kind: 'returnTargetNextEndStep', entryCounters: { '+1/+1': 1 } }] });
    expect(spell("Bilbo's Gambit")[1]).toMatchObject({ kind: 'giftGate', then: [{ kind: 'forbidAllCasts' }] });
    expect(spell('Wildfire Howl')[1].then.map(e => e.kind)).toEqual(['damage', 'massDamage']);
    for (const name of ['Scrapshooter', 'Kitnap', 'Starforged Sword', 'Octomancer'])
      expect(compileAbilities(card(name, 'ai')).find(a => a.keyword === 'gift'), name).toMatchObject({ kind: 'triggered', interveningIf: { kind: 'giftPromised' }, effects: [{ kind: 'giftDelivery' }] });
    expect(compileAbilities(card('Scrapshooter', 'ai')).find(a => a.kind === 'triggered' && !a.keyword)).toMatchObject({ interveningIf: { kind: 'giftPromised' }, effects: [{ kind: 'destroy' }] });
    expect(compileAbilities(card('Starforged Sword', 'ai')).find(a => a.kind === 'triggered' && !a.keyword)).toMatchObject({ interveningIf: { kind: 'giftPromised' }, effects: [{ kind: 'equip' }] });
  });

  it('Nocturnal Hunger: unpromised, its caster loses 2 life; promised, the opponent gets a Food instead', () => {
    const victim = card('Grizzly Bears', 'ai3');
    const s = board('ai', [], { ai3Battlefield: [victim], aiManaPool: pool({ B: 1, C: 2 }) });
    const plain = cast(s, 'ai', card('Nocturnal Hunger', 'ai'), { targetCardId: victim.instanceId, giftPromised: false });
    expect(plain.ai3Battlefield).toHaveLength(0);
    expect(plain.aiLife).toBe(38);
    const promised = cast(s, 'ai', card('Nocturnal Hunger', 'ai'), { targetCardId: victim.instanceId, giftPromised: 'ai2' });
    expect(promised.ai3Battlefield).toHaveLength(0);
    expect(promised.aiLife).toBe(40);
    expect(promised.ai2Battlefield.some(c => /Food/.test(c.name))).toBe(true);
  });

  it('Parting Gust: unpromised, the creature returns at the end step with a +1/+1 counter; promised, it stays exiled', () => {
    const angel = card('Serra Angel', 'ai3');
    const s = board('ai2', [], { ai3Battlefield: [angel], ai2ManaPool: pool({ W: 2 }) });
    const plain = cast(s, 'ai2', card('Parting Gust', 'ai2'), { targetCardId: angel.instanceId, giftPromised: false });
    expect(plain.ai3Exile.map(c => c.instanceId)).toContain(angel.instanceId);
    expect(plain.delayedDepartures).toEqual([expect.objectContaining({ cardId: angel.instanceId, action: 'returnFromExile', entryCounters: { '+1/+1': 1 } })]);
    const record = plain.delayedDepartures[0];
    const item = { instanceId: 'stack_gust', controller: 'ai2', isTrigger: true,
      card: { instanceId: 'trig_gust', name: 'Parting Gust Delayed Return', isTrigger: true, typeLine: 'Triggered Ability', delayedDeparture: record, rulesText: "Return that card to the battlefield under its owner's control." } };
    const back = resolveScriptedItem({ ...plain, delayedDepartures: [], stack: [item] }, item).state;
    const returned = live(back, 'ai3', angel.instanceId);
    expect(returned?.counters?.['+1/+1']).toBe(1);
    const promised = cast(s, 'ai2', card('Parting Gust', 'ai2'), { targetCardId: angel.instanceId, giftPromised: 'player' });
    expect(promised.delayedDepartures || []).toHaveLength(0);
    expect(promised.playerBattlefield.some(c => /Fish/.test(c.name) && c.tapped)).toBe(true);
  });

  it("Bilbo's Gambit: promised, it bounces the spell and no player can cast spells this turn", () => {
    const bolt = card('Lightning Bolt', 'ai3');
    const base = board('ai', [], { aiManaPool: pool({ W: 1, C: 1 }), stack: [{ instanceId: 'stack_bolt', controller: 'ai3', card: bolt, targetCardId: 'ai' }] });
    const gambit = card("Bilbo's Gambit", 'ai');
    const promised = drain(act({ ...base, aiHand: [gambit] }, 'ai', { type: 'CAST_SPELL', cardId: gambit.instanceId, targetCardId: 'stack_bolt', giftPromised: 'ai3' }));
    expect(promised.ai3Hand.map(c => c.instanceId)).toContain(bolt.instanceId);
    expect(promised.castLockThisTurn).toEqual(expect.arrayContaining([expect.objectContaining({ seat: 'ai', self: true }), expect.objectContaining({ seat: 'ai' })]));
    expect(promised.logHistory.join('\n')).toMatch(/Players can't cast spells this turn/);
    const gambit2 = card("Bilbo's Gambit", 'ai');
    const plain = drain(act({ ...base, aiHand: [gambit2] }, 'ai', { type: 'CAST_SPELL', cardId: gambit2.instanceId, targetCardId: 'stack_bolt', giftPromised: false }));
    expect(plain.castLockThisTurn || []).toHaveLength(0);
  });

  it('Wildfire Howl: promised, 1 damage to any target and 2 to each creature', () => {
    const giant = card('Hill Giant', 'ai3'), bears = card('Grizzly Bears', 'ai2');
    const s = board('ai', [], { ai3Battlefield: [giant], ai2Battlefield: [bears], aiManaPool: pool({ R: 2, C: 1 }) });
    const promised = cast(s, 'ai', card('Wildfire Howl', 'ai'), { targetCardId: giant.instanceId, giftPromised: 'ai2' });
    expect(promised.ai3Battlefield).toHaveLength(0);
    expect(promised.ai2Battlefield.some(c => c.instanceId === bears.instanceId)).toBe(false);
    const plain = cast(s, 'ai', card('Wildfire Howl', 'ai'), { giftPromised: false });
    expect(plain.ai3Battlefield.map(c => c.instanceId)).toEqual([giant.instanceId]);
    expect(live(plain, 'ai3', giant.instanceId).damageMarked).toBe(2);
  });

  it.each(['ai', 'ai3'])('%s: Scrapshooter promised draws its opponent a card and destroys their artifact; unpromised, neither', who => {
    const ring = card('Sol Ring', 'ai2');
    const s = board(who, [], { ai2Battlefield: [ring], [who + 'ManaPool']: pool({ G: 3 }) });
    const promised = cast(s, who, card('Scrapshooter', who), { giftPromised: 'ai2' });
    expect(promised[who + 'Battlefield'].some(c => c.name === 'Scrapshooter')).toBe(true);
    expect(promised.ai2Battlefield.some(c => c.instanceId === ring.instanceId)).toBe(false);
    expect(promised.ai2Hand).toHaveLength(1);
    const plain = cast(s, who, card('Scrapshooter', who), { giftPromised: false });
    expect(plain.ai2Battlefield.some(c => c.instanceId === ring.instanceId)).toBe(true);
    expect(plain.ai2Hand).toHaveLength(0);
    expect(live(plain, who, plain[who + 'Battlefield'].find(c => c.name === 'Scrapshooter').instanceId).giftPromised).toBe(undefined);
  });

  it('Kitnap taps its creature, and stuns it only when the gift was not promised', () => {
    const angel = card('Serra Angel', 'ai3');
    const s = board('ai', [], { ai3Battlefield: [angel], aiManaPool: pool({ U: 2, C: 2 }) });
    const plain = cast(s, 'ai', card('Kitnap', 'ai'), { targetCardId: angel.instanceId, giftPromised: false });
    const host = [...plain.ai3Battlefield, ...plain.aiBattlefield].find(c => c.instanceId === angel.instanceId);
    expect(host.tapped).toBe(true);
    expect(host.counters?.stun).toBe(3);
    const promised = cast(s, 'ai', card('Kitnap', 'ai'), { targetCardId: angel.instanceId, giftPromised: 'ai2' });
    const promisedHost = [...promised.ai3Battlefield, ...promised.aiBattlefield].find(c => c.instanceId === angel.instanceId);
    expect(promisedHost.tapped).toBe(true);
    expect(promisedHost.counters?.stun || 0).toBe(0);
    expect(promised.ai2Hand).toHaveLength(1);
  });

  it('Starforged Sword attaches itself when promised; Octomancer gives its opponent an 8/8 Octopus', () => {
    const bears = card('Grizzly Bears', 'ai2');
    const s = board('ai2', [bears], { ai2ManaPool: pool({ C: 4 }) });
    const sword = cast(s, 'ai2', card('Starforged Sword', 'ai2'), { giftPromised: 'ai' });
    expect(sword.ai2Battlefield.find(c => c.name === 'Starforged Sword').attachedTo).toBe(bears.instanceId);
    expect(sword.aiBattlefield.some(c => /Fish/.test(c.name) && c.tapped)).toBe(true);
    const unattached = cast(s, 'ai2', card('Starforged Sword', 'ai2'), { giftPromised: false });
    expect(unattached.ai2Battlefield.find(c => c.name === 'Starforged Sword').attachedTo).toBeFalsy();
    const octo = cast(board('ai', [], { aiManaPool: pool({ G: 1, U: 1, C: 3 }) }), 'ai', card('Octomancer', 'ai'), { giftPromised: 'ai3' });
    expect(octo.ai3Battlefield.find(c => /Octopus/.test(c.name))).toMatchObject({ power: '8', toughness: '8' });
  });

  it('the practice AI promises a permanent gift only when it buys something; a spell leaving the stack forgets its promise', () => {
    const scrap = card('Scrapshooter', 'ai');
    expect(aiGiftPromise(board('ai', [], { ai2Battlefield: [card('Sol Ring', 'ai2')] }), scrap)).toBeTruthy();
    expect(aiGiftPromise(board('ai'), scrap)).toBe(false);
    expect(aiGiftPromise(board('ai', [], { ai2Battlefield: [card('Sol Ring', 'ai2')] }), card('Octomancer', 'ai'))).toBe(false);
    expect(aiGiftPromise(board('ai', [], { ai3Battlefield: [card('Serra Angel', 'ai3')] }), card('Kitnap', 'ai'))).toBeTruthy();
    expect(restoreCastFace({ ...card('Nocturnal Hunger', 'ai'), giftPromised: 'ai2' })).not.toHaveProperty('giftPromised');
  });
});
