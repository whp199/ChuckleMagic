import { describe, it, expect } from 'vitest';
import {
  isAura, enchantScope, canEnchant, attachAuraOnResolve, sweepOrphanedAuras
} from '../auras';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `c_${name.replace(/\W/g, '')}_${Math.random().toString(36).slice(2, 5)}`,
  name,
  typeLine: over.typeLine || 'Creature — Bear',
  rulesText: over.rulesText || '',
  power: over.power ?? '2', toughness: over.toughness ?? '2', cmc: over.cmc ?? 2,
  counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerLibrary: [], playerHand: [], playerBattlefield: [], playerGraveyard: [], playerExile: [],
  aiLibrary: [], aiHand: [], aiBattlefield: [], aiGraveyard: [], aiExile: [],
  playerLife: 40, aiLife: 40, activePlayer: 'player',
  stack: [], logHistory: [], ...over
});

// ---------- detectors ----------
describe('P4 aura detectors', () => {
  it('isAura + enchantScope', () => {
    expect(isAura(card('Rancor', { typeLine: 'Enchantment — Aura' }))).toBe(true);
    expect(isAura(card('Forest', { typeLine: 'Basic Land — Forest' }))).toBe(false);
    expect(enchantScope(card('Rancor', { typeLine: 'Enchantment — Aura', rulesText: 'Enchant creature' }))).toBe('creature');
    expect(enchantScope(card('Curse of Unbinding', { typeLine: 'Enchantment — Aura Curse', rulesText: 'Enchant player' }))).toBe('player');
    expect(enchantScope(card('Curse of Opulence', { typeLine: 'Enchantment — Aura Curse', rulesText: 'Enchant opponent' }))).toBe('player');
  });

  it('canEnchant enforces scope', () => {
    const rancor = card('Rancor', { typeLine: 'Enchantment — Aura', rulesText: 'Enchant creature' });
    expect(canEnchant(rancor, card('Bear', { typeLine: 'Creature — Bear' }))).toBe(true);
    expect(canEnchant(rancor, card('Forest', { typeLine: 'Basic Land — Forest' }))).toBe(false);
    const curse = card('Curse', { typeLine: 'Enchantment — Aura Curse', rulesText: 'Enchant player' });
    expect(canEnchant(curse, card('Bear', { typeLine: 'Creature — Bear' }))).toBe(false);
  });
});

// ---------- attach on resolve ----------
describe('P4 attachAuraOnResolve', () => {
  it('attaches to the cast-time target', () => {
    const bear = card('Bear', { typeLine: 'Creature — Bear' });
    const rancor = card('Rancor', { typeLine: 'Enchantment — Aura', rulesText: 'Enchant creature' });
    const item = { card: rancor, controller: 'player', targetCardId: bear.instanceId };
    const s = baseState({ aiBattlefield: [bear] });
    const out = attachAuraOnResolve(rancor, item, s);
    expect(out.attachedTo).toBe(bear.instanceId);
    expect(out.attachedToName).toBe('Bear');
  });

  it('a Curse with no explicit target attaches to the opposing player', () => {
    const curse = card('Curse of Unbinding', { typeLine: 'Enchantment — Aura Curse', rulesText: 'Enchant player' });
    const item = { card: curse, controller: 'ai', targetCardId: null };
    const out = attachAuraOnResolve(curse, item, baseState());
    expect(out.attachedToPlayer).toBe('player');
    // Four-seat series, step 1D: the badge is the seat's LOG TOKEN
    // (`labelFor` — PLAYER / AI / AI2), the same token every log line uses, so
    // the transposition can relabel it; the capitalised 'Player' was a
    // two-seat spelling nothing could swap.
    expect(out.attachedToName).toBe('PLAYER');
  });

  it('no/vanished target: enters unattached', () => {
    const rancor = card('Rancor', { typeLine: 'Enchantment — Aura', rulesText: 'Enchant creature' });
    const item = { card: rancor, controller: 'player', targetCardId: 'ghost' };
    const out = attachAuraOnResolve(rancor, item, baseState());
    expect(out.attachedTo).toBeUndefined();
  });
});

// ---------- resolution integration ----------
describe('P4 aura resolution', () => {
  it('an Aura cast at a target resolves attached to it on the battlefield', () => {
    const bear = card('Bear', { typeLine: 'Creature — Bear' });
    const rancor = card('Rancor', { typeLine: 'Enchantment — Aura', rulesText: 'Enchant creature\nEnchanted creature gets +2/+0 and has trample.' });
    const item = { instanceId: 'stack_r', card: rancor, controller: 'player', targetCardId: bear.instanceId, countered: false };
    const s = baseState({ stack: [item], playerBattlefield: [bear] });
    const r = resolveScriptedItem(s, item, {});
    const placed = r.state.playerBattlefield.find(c => c.name === 'Rancor');
    expect(placed).toBeTruthy();
    expect(placed.attachedTo).toBe(bear.instanceId);
  });
});

// ---------- orphan sweep ----------
describe('P4 sweepOrphanedAuras', () => {
  it('an aura whose host left goes to the graveyard', () => {
    const rancor = { ...card('Rancor', { typeLine: 'Enchantment — Aura' }), attachedTo: 'ghost', attachedToName: 'Ghost' };
    const s = baseState({ playerBattlefield: [rancor] });
    const next = sweepOrphanedAuras(s);
    expect(next.playerBattlefield).toHaveLength(0);
    expect(next.playerGraveyard.map(c => c.name)).toContain('Rancor');
    expect(next.playerGraveyard[0].attachedTo).toBeUndefined();
  });

  it('an aura with a living host stays', () => {
    const bear = card('Bear', { typeLine: 'Creature — Bear' });
    const rancor = { ...card('Rancor', { typeLine: 'Enchantment — Aura', rulesText: 'Enchant creature' }), attachedTo: bear.instanceId };
    const s = baseState({ playerBattlefield: [bear, rancor] });
    const next = sweepOrphanedAuras(s);
    expect(next.playerBattlefield).toHaveLength(2);
  });

  it('Curses (attachedToPlayer) never orphan', () => {
    const curse = { ...card('Curse', { typeLine: 'Enchantment — Aura Curse' }), attachedToPlayer: 'player' };
    const s = baseState({ aiBattlefield: [curse] });
    const next = sweepOrphanedAuras(s);
    expect(next.aiBattlefield).toHaveLength(1);
  });
});

// ---------- Curse cross-side upkeep scan (the bus) ----------
describe('P4 Curse upkeep via the bus', () => {
  it('an enemy Curse attached to you fires a stack trigger on YOUR upkeep', () => {
    const curse = {
      ...card('Curse of Unbinding', {
        typeLine: 'Enchantment — Aura Curse',
        rulesText: 'Enchant player\nAt the beginning of enchanted player\'s upkeep, that player exiles a permanent they control.'
      }),
      attachedToPlayer: 'player'
    };
    const s = baseState({ aiBattlefield: [curse] });
    const { stacked, state } = emitEvent(s, { type: 'upkeep', controller: 'player' }, {});
    expect(stacked).toContain('Curse of Unbinding');
    expect(state.stack.some(i => (i.card.name || '').includes('Curse of Unbinding'))).toBe(true);
  });

  it('a Curse attached to the OTHER player does not fire on your upkeep', () => {
    const curse = {
      ...card('Curse of Unbinding', {
        typeLine: 'Enchantment — Aura Curse',
        rulesText: 'Enchant player\nAt the beginning of enchanted player\'s upkeep, that player exiles a permanent.'
      }),
      attachedToPlayer: 'ai'
    };
    const s = baseState({ aiBattlefield: [curse] });
    const { stacked } = emitEvent(s, { type: 'upkeep', controller: 'player' }, {});
    expect(stacked).not.toContain('Curse of Unbinding');
  });
});
