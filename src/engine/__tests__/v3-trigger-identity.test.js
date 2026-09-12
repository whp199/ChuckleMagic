// 0.7.6 V3 — a trigger wrapper now says WHICH ability fired.
//
// Reported live: "opponents solemn simulacrum dying ramped them rather than
// drew them a card." The wrapper carried no `ability`, so registryTextOf fell
// back to the WHOLE card's text and the land-ramp entry matched Solemn's
// ENTERS sentence while resolving its DEATH trigger. The same fallback is why
// Sheoldred's upkeep and The Cruelty of Gix's early chapters resolve as
// reanimations — named in the docs since 0.7.0.
//
// registryTextOf has always preferred `card.ability`; the fix is to make the
// funnel stamp the matching clause. Multiple abilities each get their own
// stamped trigger, so neither one can resolve the other's text.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { emitEvent } from '../events';
import { registryTextOf, matchEffect } from '../effects';
import { resolveScriptedItem } from '../resolution';

const SOLEMN_TEXT = 'When this creature enters, you may search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.\nWhen this creature dies, you may draw a card.';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `v3_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
  name, typeLine: over.typeLine || 'Artifact Creature — Golem', rulesText: over.rulesText || '',
  counters: 0, tapped: false, power: over.power ?? 2, toughness: over.toughness ?? 2, ...over
});

const solemn = () => card('Solemn Simulacrum', { rulesText: SOLEMN_TEXT, cmc: 4 });

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai',
  ...over
});

const basics = (n) => Array.from({ length: n }, (_, i) =>
  card(`Plains${i}`, { instanceId: `v3_pl_${i}`, typeLine: 'Basic Land — Plains', power: null, toughness: null }));

const wrapperFor = (state, subject, type) => {
  const res = emitEvent(state, { type, controller: 'ai', subject }, {});
  return { res, item: (res.state.stack || []).find(i => i.card?.originalCard?.instanceId === subject.instanceId) };
};

describe('V3 — the wrapper names the ability that fired', () => {
  it("Solemn's DEATH wrapper reads only its death clause, not the whole card", () => {
    const s0 = solemn();
    const { item } = wrapperFor(baseState({ aiGraveyard: [s0], aiLibrary: basics(3) }), s0, 'dies');
    expect(item).toBeTruthy();
    expect(item.card.ability?.raw).toMatch(/dies, you may draw a card/i);
    expect(registryTextOf(item.card)).toMatch(/draw a card/i);
    expect(registryTextOf(item.card)).not.toMatch(/search your library/i);
  });

  it('…so the land-ramp entry no longer claims a death trigger (the reported ramp)', () => {
    const s0 = solemn();
    const { item } = wrapperFor(baseState({ aiGraveyard: [s0], aiLibrary: basics(3) }), s0, 'dies');
    expect(matchEffect(item.card)?.id).not.toBe('land-ramp-search');
  });

  it("resolving it does NOT put a land onto the battlefield", () => {
    const s0 = solemn();
    const state = baseState({ aiGraveyard: [s0], aiLibrary: basics(3) });
    const { res, item } = wrapperFor(state, s0, 'dies');
    const out = resolveScriptedItem(res.state, item, {});
    const landsOut = (out.state?.aiBattlefield || []).filter(c => /land/i.test(c.typeLine || ''));
    expect(landsOut).toHaveLength(0);
  });

  it("Solemn's ENTERS wrapper still ramps — the working half is untouched", () => {
    const s0 = solemn();
    const state = baseState({ aiBattlefield: [s0], aiLibrary: basics(3) });
    const { res, item } = wrapperFor(state, s0, 'etb');
    expect(item.card.ability?.raw).toMatch(/search your library/i);
    expect(matchEffect(item.card)?.id).toBe('land-ramp-search');
    const out = resolveScriptedItem(res.state, item, {});
    expect((out.state?.aiBattlefield || []).some(c => /land/i.test(c.typeLine || ''))).toBe(true);
  });

  it('two death abilities become separately stamped triggers and each resolves its own clause', () => {
    const twin = card('Twin Trigger Probe', {
      typeLine: 'Creature — Horror',
      rulesText: 'When this creature dies, draw a card.\nWhen this creature dies, you gain 1 life.'
    });
    const { res } = wrapperFor(baseState({ aiGraveyard: [twin], aiLibrary: basics(2) }), twin, 'dies');
    expect(res.state.stack).toHaveLength(2);
    expect(res.state.stack.map(item=>item.card.ability.effects[0].kind)).toEqual(['draw','life']);
    let state=res.state;
    while(state.stack.length) {
      const result=resolveScriptedItem(state,state.stack.at(-1));
      expect(result.handled).toBe(true);state=result.state;
    }
    expect(state.aiHand).toHaveLength(1);expect(state.aiLife).toBe(41);
  });
});
