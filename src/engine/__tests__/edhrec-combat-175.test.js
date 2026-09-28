// EDHREC cluster 175 — attack and combat-damage payoffs: Drana's counter on
// each attacking creature, Nature's Will's tap-their-lands-untap-yours,
// Generous Plunderer's damage by the defender's artifacts, Otharri's attacking
// Rebels per experience counter (the one it just gave included), The Goose
// Mother's "you may sacrifice a Food. If you do, draw a card" (the sacrifice
// gate now names its type), and Ancient Gold Dragon's d20 Faerie Dragons
// with flying. Every oracle string is real Scryfall text
// (fixtures/edhrec-combat-175.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-combat-175.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { playerCountersOf } from '../playerCounters';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const trig = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger || ''));
const run = (s, c, re, extra = {}) => applyMutations(s, toMutations(trig(c, re), { state: s, controller: c.owner, sourceCard: c, ...extra }), c.owner, ctx);

describe('the payoffs', () => {
  it('Drana puts a counter on each attacking creature its controller controls', () => {
    const drana = card('Drana, Liberator of Malakir', 'player', { attacking: true }), atk = card('Grizzly Bears', 'player', { attacking: true }), home = card('Grizzly Bears', 'player');
    const s = run(fourSeatState({ playerBattlefield: [drana, atk, home] }), drana, /combat damage/);
    const by = id => s.playerBattlefield.find(c => c.instanceId === id).counters['+1/+1'] ?? 0;
    expect([by(drana.instanceId), by(atk.instanceId), by(home.instanceId)]).toEqual([1, 1, 0]);
  });
  it('Nature\'s Will taps the damaged player\'s lands and untaps its controller\'s', () => {
    const will = card('Nature\'s Will', 'player'), mine = card('Forest', 'player', { tapped: true }), theirs = card('Island', 'ai');
    const s = run(fourSeatState({ playerBattlefield: [will, mine], aiBattlefield: [theirs] }), will, /combat damage/, { damaged: 'ai' });
    expect(s.playerBattlefield.find(c => c.instanceId === mine.instanceId).tapped).toBe(false);
    expect(s.aiBattlefield.find(c => c.instanceId === theirs.instanceId).tapped).toBe(true);
  });
  it('Generous Plunderer deals the defender damage equal to their artifacts', () => {
    const plunderer = card('Generous Plunderer', 'player');
    const s = fourSeatState({ playerBattlefield: [plunderer], aiBattlefield: [card('Sol Ring', 'ai'), card('Sol Ring', 'ai')] });
    const done = run(s, plunderer, /attacks/, { defender: 'ai' });
    expect(done.aiLife).toBe(s.aiLife - 2);
  });
  it('Otharri makes one attacking Rebel per experience counter, the new one counted', () => {
    const otharri = card('Otharri, Suns\' Glory', 'player');
    const s = fourSeatState({ playerBattlefield: [otharri], playerCounters: { player: { experience: 2 } }, activePlayer: 'player', currentPhase: 'declareAttackers' });
    const done = run(s, otharri, /attacks/, { defender: 'ai' });
    expect(playerCountersOf(done, 'player').experience).toBe(3);
    const rebels = done.playerBattlefield.filter(c => /Rebel/.test(c.name));
    expect(rebels).toHaveLength(3);
    expect(rebels.every(r => r.attacking && r.tapped)).toBe(true);
  });
});

describe('the gates and the dice', () => {
  it('The Goose Mother sacrifices a Food to draw (an engine seat)', () => {
    const goose = card('The Goose Mother', 'ai');
    const gate = trig(goose, /attacks/);
    expect(gate.effects).toEqual([expect.objectContaining({ kind: 'sacrificeGate', filter: 'food', another: false, optional: true })]);
    const food = { instanceId: 'food1', owner: 'ai', name: 'Food Token', typeLine: 'Token Artifact — Food', isToken: true, rulesText: '{2}, {T}, Sacrifice this token: You gain 3 life.', counters: {} };
    const s = fourSeatState({ aiBattlefield: [goose, food], aiLibrary: [card('Forest', 'ai')] });
    const item = { instanceId: 'gm', controller: 'ai', isTrigger: true, card: { name: 'The Goose Mother Attack Trigger', isTrigger: true, typeLine: 'Triggered Ability', originalCard: goose, ability: gate },
      triggerContext: { eventType: 'attack', subject: goose, subjectController: 'ai' } };
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, ctx);
    expect(r.handled).toBe(true);
    expect(r.state.aiBattlefield.some(c => c.instanceId === 'food1')).toBe(false);
    expect(r.state.aiHand).toHaveLength(1);
  });
  it('Ancient Gold Dragon\'s tokens have flying', () => {
    const dragon = trig(card('Ancient Gold Dragon', 'player'), /combat damage/);
    expect(dragon.effects[1]).toMatchObject({ kind: 'resultTokens', fromResult: 'rolled', spec: expect.objectContaining({ subtype: 'Faerie Dragon', keywords: expect.stringMatching(/flying/) }) });
  });
});
