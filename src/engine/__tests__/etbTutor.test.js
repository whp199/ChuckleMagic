import { describe, it, expect } from 'vitest';
import { matchEffect } from '../effects';
import { resolveScriptedItem } from '../resolution';

const harbinger = (over = {}) => ({
  instanceId: 'eh1', name: 'Elvish Harbinger', typeLine: 'Creature — Elf Druid',
  rulesText: "When Elvish Harbinger enters, you may search your library for an Elf card, reveal it, put it into your hand, then shuffle.\n{T}: Add one mana of any color.",
  cmc: 3, power: '1', toughness: '1', counters: 0, tapped: false, ...over
});

const triggerFor = (card) => ({
  instanceId: `${card.instanceId}_trigger`,
  name: `${card.name} ETB Trigger`,
  typeLine: 'Triggered Ability',
  isTrigger: true,
  originalCard: card,
  rulesText: card.rulesText
});

const stackItem = (card, controller = 'player') => ({
  instanceId: `stack_${card.instanceId}`,
  card, controller, targetCardId: null, countered: false, isTrigger: !!card.isTrigger
});

const baseState = (over = {}) => ({
  playerLibrary: [], playerHand: [], playerBattlefield: [], playerGraveyard: [], playerExile: [],
  aiLibrary: [], aiHand: [], aiBattlefield: [], aiGraveyard: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], ...over
});

describe('ETB tutor (Elvish Harbinger)', () => {
  // 0.7.0 P2 — the creature no longer matches at CARD level, and that is the
  // fix rather than a regression. An ETB tutor is a TRIGGER; the creature's own
  // resolution is it entering the battlefield. The scripted rung sits ABOVE the
  // compiled one in resolution.js and answers `handled: true`, so while the
  // creature matched, casting it ran the tutor and — on the player's side,
  // where the entry returns a REQUEST rather than mutations — the creature
  // never arrived at all. The trigger wrapper still matches, which is the path
  // the tutor genuinely resolves through.
  it('the ETB TRIGGER matches the tutor entry; the creature itself does not', () => {
    const h = harbinger();
    expect(matchEffect(h)).toBeNull();
    expect(matchEffect(triggerFor(h))?.id).toBe('etb-tutor-to-hand');
  });

  it('an instant or sorcery with the same words still matches at card level', () => {
    // The gate is about PERMANENTS. A spell's own resolution IS its effect.
    expect(matchEffect(harbinger({
      name: 'Harbinger Ritual', typeLine: 'Sorcery'
    }))?.id).toBe('etb-tutor-to-hand');
  });

  it('non-tutor cards do not match', () => {
    expect(matchEffect({ name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid', rulesText: '{T}: Add {G}.' })).toBeNull();
  });

  it('player resolution yields a search request filtered to the subtype, without mutating', () => {
    const h = harbinger();
    const item = stackItem(triggerFor(h), 'player');
    const res = resolveScriptedItem(baseState({ stack: [item], playerBattlefield: [h] }), item, { tokensData: {} });
    expect(res.handled).toBe(true);
    expect(res.state).toBeUndefined();
    expect(res.requests?.[0]?.type).toBe('search');
    expect(res.requests?.[0]?.subtype).toBe('elf');
  });

  it('AI resolution tutors an Elf to hand and shuffles', () => {
    const h = harbinger();
    const item = stackItem(triggerFor(h), 'ai');
    const elf = { instanceId: 'a1', name: 'Elvish Mystic', typeLine: 'Creature — Elf Druid' };
    const land = { instanceId: 'a2', name: 'Forest', typeLine: 'Basic Land — Forest' };
    const res = resolveScriptedItem(
      baseState({ stack: [item], aiBattlefield: [h], aiLibrary: [elf, land] }),
      item, { tokensData: {} });
    expect(res.handled).toBe(true);
    expect(res.state.aiHand.map(c => c.name)).toEqual(['Elvish Mystic']);
    expect(res.state.aiLibrary).toHaveLength(1);
    expect(res.state.stack).toHaveLength(0);
  });

  it('AI with no matching card fails to find but still shuffles', () => {
    const h = harbinger();
    const item = stackItem(triggerFor(h), 'ai');
    const land = { instanceId: 'a2', name: 'Forest', typeLine: 'Basic Land — Forest' };
    const res = resolveScriptedItem(
      baseState({ stack: [item], aiBattlefield: [h], aiLibrary: [land] }),
      item, { tokensData: {} });
    expect(res.handled).toBe(true);
    expect(res.state.aiHand).toHaveLength(0);
    expect(res.state.stack).toHaveLength(0);
  });
});
