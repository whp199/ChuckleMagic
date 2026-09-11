// 0.7.6 V1 — cards put into EXILE from a library or graveyard are an EVENT.
//
// Reported live: "Laelia isn't getting her 1/1 counter triggers." Her second
// clause compiles perfectly and no event on the bus could ever carry it —
// a dead claim, the fourth instance of the 0.6.2-audit class. The corpus has
// 32 cards that exile from those zones and exactly ONE that listens, which is
// why the event is emitted at the appliers (the choke point) and not on
// Laelia's own rung: her counter has to answer Osgir's activation too.
//
// BATCH by construction: every printed listener says "one or more cards", so
// a three-card impulse is ONE trigger.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';
import { triggerEventsOf } from '../abilityTriggers';
import { applyMutations } from '../mutations';
import { effectiveStats } from '../statics';
import {resolveScriptedItem} from '../resolution';
const resolveExileTrigger=s=>{expect(s.stack).toHaveLength(1);return resolveScriptedItem(s,s.stack[0]).state;};

const LAELIA_TEXT = 'Haste\nWhenever Laelia attacks, exile the top card of your library. You may play that card this turn.\nWhenever one or more cards are put into exile from your library and/or your graveyard, put a +1/+1 counter on Laelia.';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `v1_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
  name, typeLine: over.typeLine || 'Creature — Spirit Warrior', rulesText: over.rulesText || '',
  counters: 0, tapped: false, power: over.power ?? 2, toughness: over.toughness ?? 2, ...over
});

const laelia = (over = {}) => card('Laelia, the Blade Reforged', {
  typeLine: 'Legendary Creature — Spirit Warrior', rulesText: LAELIA_TEXT, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai',
  ...over
});

const lib = (n, side = 'ai') => Array.from({ length: n }, (_, i) =>
  card(`Lib${i}`, { instanceId: `v1_lib_${side}_${i}`, owner: side, typeLine: 'Sorcery' }));

describe('V1 — the clause now reaches an event', () => {
  it('Laelia\'s second ability classifies as cardsExiled (it classified as nothing)', () => {
    const second = compileAbilities(laelia()).find(a => /put into exile/i.test(a.trigger || ''));
    expect(second).toBeTruthy();
    expect(triggerEventsOf(second.trigger)).toContain('cardsExiled');
  });
});

describe('V1 — the counter lands, once per batch', () => {
  it('her own attack exile gives her a counter (the reported repro)', () => {
    const l = laelia();
    const state = baseState({ aiBattlefield: [l], aiLibrary: lib(3) });
    const next = applyMutations(state,
      [{ type: 'EXILE_TOP', from: 'ai', amount: 1,
         castPermission: { by: 'ai', free: false, maxMv: null, includeLands: true, sourceName: 'Laelia, the Blade Reforged' } }],
      'ai', {});
    const after = resolveExileTrigger(next).aiBattlefield.find(c => c.instanceId === l.instanceId);
    expect(after.counters?.['+1/+1'] ?? after.counters).toBe(1);
    expect(effectiveStats(next, after)).toMatchObject({ power: 3, toughness: 3 });
  });

  it('THREE cards exiled at once is ONE counter — "one or more" is a batch', () => {
    const l = laelia();
    const state = baseState({ aiBattlefield: [l], aiLibrary: lib(5) });
    const next = applyMutations(state, [{ type: 'EXILE_TOP', from: 'ai', amount: 3 }], 'ai', {});
    const after = resolveExileTrigger(next).aiBattlefield.find(c => c.instanceId === l.instanceId);
    expect(after.counters?.['+1/+1'] ?? after.counters).toBe(1);
  });

  it('exiling from a GRAVEYARD counts too (Osgir\'s activation shape)', () => {
    const l = laelia();
    const relic = card('Relic', { owner: 'ai', typeLine: 'Artifact', instanceId: 'v1_relic' });
    const state = baseState({ aiBattlefield: [l], aiGraveyard: [relic] });
    const next = applyMutations(state,
      [{ type: 'MOVE_CARD', cardId: relic.instanceId, to: 'exile', controller: 'ai' }], 'ai', {});
    const after = resolveExileTrigger(next).aiBattlefield.find(c => c.instanceId === l.instanceId);
    expect(after.counters?.['+1/+1'] ?? after.counters).toBe(1);
  });

  it('"YOUR library" means yours: the opponent exiling their own gives her nothing', () => {
    const l = laelia();
    const state = baseState({ aiBattlefield: [l], playerLibrary: lib(3, 'player') });
    const next = applyMutations(state, [{ type: 'EXILE_TOP', from: 'player', amount: 2 }], 'ai', {});
    const after = next.aiBattlefield.find(c => c.instanceId === l.instanceId);
    expect(after.counters?.['+1/+1'] ?? after.counters ?? 0).toBe(0);
  });

  it('a permanent exiled off the BATTLEFIELD is not this event', () => {
    const l = laelia();
    const bear = card('Grizzly Bears', { owner: 'ai', typeLine: 'Creature — Bear', instanceId: 'v1_bear' });
    const state = baseState({ aiBattlefield: [l, bear] });
    const next = applyMutations(state,
      [{ type: 'MOVE_CARD', cardId: bear.instanceId, to: 'exile', controller: 'ai' }], 'ai', {});
    const after = next.aiBattlefield.find(c => c.instanceId === l.instanceId);
    expect(after.counters?.['+1/+1'] ?? after.counters ?? 0).toBe(0);
  });

  it('an empty library exiles nothing and triggers nothing', () => {
    const l = laelia();
    const next = applyMutations(baseState({ aiBattlefield: [l], aiLibrary: [] }),
      [{ type: 'EXILE_TOP', from: 'ai', amount: 2 }], 'ai', {});
    const after = next.aiBattlefield.find(c => c.instanceId === l.instanceId);
    expect(after.counters?.['+1/+1'] ?? after.counters ?? 0).toBe(0);
  });
});
