// Graveyard abilities: Kroxa creates a separate, targeted reflexive trigger.
// Legacy saved wrappers are migrated to that same resolution path.
// Academy Ruins retains its older resolution-pick coverage below.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { compiledTriggerMutations, triggerEventsOf } from '../abilityTriggers';
import { compileAbilities, soleGraveyardGate, soleGyToTop, decisionServedTrigger, decisionServedActivated } from '../abilities';

const KROXA_TEXT = 'Vigilance, menace, lifelink\nWhenever Kroxa and Kunoros enters or attacks, you may exile five cards from your graveyard. When you do, return target creature card from your graveyard to the battlefield.';
const RUINS_TEXT = '{T}: Add {C}.\n{1}{U}, {T}: Put target artifact card from your graveyard on top of your library.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `e11_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, cmc: over.cmc ?? 3, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const kroxaItem = (controller, eventType) => {
  const original = card('Kroxa and Kunoros', 'Legendary Creature — Elder Giant Dog', KROXA_TEXT, { owner: controller, cmc: 6, instanceId: `e11_kk_${controller}` });
  return {
    instanceId: `e11_t_${controller}_${eventType}`,
    card: {
      name: `Kroxa and Kunoros ${eventType} Trigger`, typeLine: 'Triggered Ability',
      rulesText: KROXA_TEXT, instanceId: `e11_tc_${controller}`, isTrigger: true,
      originalCard: original
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    triggerContext: {
      eventType, subjectName: original.name, payload: null,
      subject: { name: original.name, typeLine: original.typeLine, power: 6, toughness: 6, rulesText: KROXA_TEXT, manaCost: '', cmc: 6, color: '' }
    }
  };
};

const gy7 = (side) => [
  card('Swamp', 'Basic Land — Swamp', '', { owner: side, instanceId: `e11g_sw_${side}`, cmc: 0 }),
  card('Mountain', 'Basic Land — Mountain', '', { owner: side, instanceId: `e11g_mt_${side}`, cmc: 0 }),
  card('Doom Blade', 'Instant', '', { owner: side, instanceId: `e11g_db_${side}`, cmc: 2 }),
  card('Thrilling Discovery', 'Sorcery', '', { owner: side, instanceId: `e11g_td_${side}`, cmc: 2 }),
  card('Llanowar Elves', 'Creature — Elf Druid', '', { owner: side, instanceId: `e11g_el_${side}`, cmc: 1 }),
  card('Grizzly Bears', 'Creature — Bear', '', { owner: side, instanceId: `e11g_gb_${side}`, cmc: 2 }),
  card('Archon of Cruelty', 'Creature — Archon', '', { owner: side, instanceId: `e11g_ar_${side}`, cmc: 8 })
];

describe('E11a — the compiled shapes', () => {
  it('Kroxa compiles to the reflexive gate, decision-served, on BOTH events', () => {
    const trig = compileAbilities(card('Kroxa and Kunoros', 'Legendary Creature — Elder Giant Dog', KROXA_TEXT))
      .find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['gyExileGate', 'whenYouDo']);
    expect(soleGraveyardGate(trig)).toEqual({ exileCount: 5, filter: 'creature' });
    expect(decisionServedTrigger(trig)).toBe(true);
    expect(triggerEventsOf(trig.trigger)).toEqual(['etb', 'attack']);
  });

  it('Academy Ruins compiles to soleGyToTop, served through the ACTIVATED shared answer', () => {
    const act = compileAbilities(card('Academy Ruins', 'Legendary Land', RUINS_TEXT))
      .find(a => a.kind === 'activated' && (a.effects || []).some(e => e.kind === 'gyToTop'));
    expect(soleGyToTop(act)).toEqual({ filter: 'artifact' });
    expect(decisionServedActivated(act)).toBe(true);
  });

  it('neither emits inline', () => {
    const kk = card('Kroxa and Kunoros', 'Legendary Creature — Elder Giant Dog', KROXA_TEXT);
    for (const ev of ['etb', 'attack']) {
      expect(compiledTriggerMutations(kk, ev, {
        controller: 'player', subjectController: 'player', subject: kk, state: baseState()
      })).toEqual([]);
    }
  });
});

describe('E11a — the compiled-ABILITY rung refuses mixed rung-only parses (review pin)', () => {
  it('an activated ability mixing a readable atom with gyToTop falls to the enactor whole', () => {
    // The review's exact probe: pre-guard, the rung emitted the draw,
    // logged full success, and the graveyard half silently vanished.
    const item = {
      instanceId: 'e11_mix',
      card: {
        name: 'Mixed Relic Ability', typeLine: 'Activated Ability',
        rulesText: 'Draw a card, then put target artifact card from your graveyard on top of your library.',
        instanceId: 'e11_mixc', isAbility: true,
        originalCard: card('Mixed Relic', 'Artifact', '{2}, {T}: Draw a card, then put target artifact card from your graveyard on top of your library.')
      },
      controller: 'player', targetCardId: null, countered: false, isAbility: true
    };
    const state = baseState({
      playerGraveyard: [card('Sol Ring', 'Artifact', '', { instanceId: 'e11_mx_sr', cmc: 1 })],
      playerLibrary: [card('Island', 'Basic Land — Island', '', { instanceId: 'e11_mx_is', cmc: 0 })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(false);
  });
});

describe('E11a — the NATURAL paths (both events stack the trigger)', () => {
  it("the etb scan stacks Kroxa's trigger", () => {
    const kk = card('Kroxa and Kunoros', 'Legendary Creature — Elder Giant Dog', KROXA_TEXT, { owner: 'player' });
    const res = emitEvent(baseState({ playerBattlefield: [kk] }), { type: 'etb', controller: 'player', subject: kk }, {});
    expect(res.stacked).toContain('Kroxa and Kunoros');
  });

  it("the ATTACK scan stacks it too — the compound self-noun sits next to 'enters'", () => {
    const kk = card('Kroxa and Kunoros', 'Legendary Creature — Elder Giant Dog', KROXA_TEXT, { owner: 'player' });
    const res = emitEvent(baseState({ playerBattlefield: [kk] }), { type: 'attack', controller: 'player', subject: kk }, {});
    expect(res.stacked).toContain('Kroxa and Kunoros');
  });
});

describe('E11a — Kroxa resolution', () => {
  it('a legacy wrapper migrates to the serializable exact-or-none exile choice', () => {
    const item = kroxaItem('player', 'attack');
    const res = resolveScriptedItem(baseState({ playerGraveyard: gy7('player'), stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.pendingResolutionChoice).toMatchObject({
      kind: 'cards', resumeKey: 'graveyardExileGate', min: 0, max: 5, exactOrNone: true
    });
    expect(res.state.stack[0].card.ability.effects.map(e => e.kind)).toEqual(['gyExileGate', 'whenYouDo']);
  });

  it('fewer than five cards in the graveyard: declined with a log line', () => {
    const item = kroxaItem('player', 'etb');
    const res = resolveScriptedItem(baseState({ playerGraveyard: gy7('player').slice(0, 3), stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    expect(res.state.logHistory.join('\n')).toMatch(/declines the exile/);
  });

  it('the AI pays, preserves its best creature, then announces a separate return trigger', () => {
    const item = kroxaItem('ai', 'attack');
    const res = resolveScriptedItem(baseState({ aiGraveyard: gy7('ai'), stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    // The Archon (8) is preserved and returned; the five cheapest of the
    // rest are exiled (Swamp 0, Mountain 0, Elves 1, Doom Blade 2, one of
    // the 2-drops); the graveyard keeps whatever survived.
    expect(res.state.aiBattlefield).toEqual([]);
    expect(res.state.stack[0]).toMatchObject({targetCardId:'e11g_ar_ai',triggerContext:{eventType:'reflexive'}});
    const returned=resolveScriptedItem(res.state,res.state.stack[0]).state;
    expect(returned.aiBattlefield.map(c=>c.name)).toEqual(['Archon of Cruelty']);
    expect(res.state.aiExile).toHaveLength(5);
    expect(res.state.aiGraveyard).toHaveLength(2);
    expect(res.state.aiExile.map(c => c.name)).not.toContain('Archon of Cruelty');
  });

  it('the AI declines when paying would cost it the only creature worth returning', () => {
    const item = kroxaItem('ai', 'etb');
    const gy = [
      card('Archon of Cruelty', 'Creature — Archon', '', { owner: 'ai', instanceId: 'e11d_ar', cmc: 8 }),
      ...gy7('ai').slice(0, 4)
    ];
    // Only 5 total: exiling five would eat the Archon (pool of 4 < 5).
    const res = resolveScriptedItem(baseState({ aiGraveyard: gy, stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiExile).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/declines the exile/);
  });
});

describe('E11a — Academy Ruins resolution', () => {
  const ruinsWrapper = (controller) => ({
    instanceId: `e11_ru_${controller}`,
    card: {
      name: 'Academy Ruins Ability', typeLine: 'Activated Ability',
      rulesText: 'Put target artifact card from your graveyard on top of your library.',
      instanceId: `e11_ruc_${controller}`, isAbility: true,
      originalCard: card('Academy Ruins', 'Legendary Land', RUINS_TEXT, { owner: controller })
    },
    controller, targetCardId: null, countered: false, isAbility: true
  });

  it('the player gets a graveyard pick over artifacts only', () => {
    const item = ruinsWrapper('player');
    const state = baseState({
      playerGraveyard: [
        card('Sol Ring', 'Artifact', '', { instanceId: 'e11_sr', cmc: 1 }),
        card('Grizzly Bears', 'Creature — Bear', '', { instanceId: 'e11_gb2', cmc: 2 })
      ],
      stack: [item]
    });
    const req = resolveScriptedItem(state, item, {}).requests?.[0];
    expect(req).toMatchObject({ type: 'cardPick', zone: 'playerGraveyard', count: 1, min: 1, action: 'toLibraryTop' });
    expect(req.filterTypes).toEqual(['artifact']);
  });

  it('the AI puts its best artifact on top; an artifact-less graveyard logs', () => {
    const item = ruinsWrapper('ai');
    const state = baseState({
      aiGraveyard: [
        card('Sol Ring', 'Artifact', '', { owner: 'ai', instanceId: 'e11_asr', cmc: 1 }),
        card('Steel Overseer', 'Artifact Creature — Construct', '', { owner: 'ai', instanceId: 'e11_aso', cmc: 2 })
      ],
      aiLibrary: [card('Swamp', 'Basic Land — Swamp', '', { owner: 'ai', instanceId: 'e11_asw', cmc: 0 })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiLibrary[0].name).toBe('Steel Overseer');

    const empty = ruinsWrapper('ai');
    const res2 = resolveScriptedItem(baseState({ stack: [empty] }), empty, {});
    expect(res2.handled).toBe(true);
    expect(res2.state.logHistory.join('\n')).toMatch(/no artifact card in the graveyard/);
  });

  // The filter keeps the capital a creature type is printed with.
  it.each(['player', 'ai'])('Unholy Grotto finds the Zombie card in the graveyard of %s, and nothing else', (seat) => {
    const text = '{T}: Add {C}.\n{B}, {T}: Put target Zombie card from your graveyard on top of your library.';
    const item = {
      instanceId: `e11_ug_${seat}`, controller: seat, targetCardId: null, countered: false, isAbility: true,
      card: {
        name: 'Unholy Grotto Ability', typeLine: 'Activated Ability', instanceId: `e11_ugc_${seat}`, isAbility: true,
        rulesText: 'Put target Zombie card from your graveyard on top of your library.',
        originalCard: card('Unholy Grotto', 'Land', text, { owner: seat })
      }
    };
    const state = baseState({
      [`${seat}Graveyard`]: [
        card('Grizzly Bears', 'Creature — Bear', '', { owner: seat, instanceId: 'e11_ugb', cmc: 2 }),
        card('Gravecrawler', 'Creature — Zombie', '', { owner: seat, instanceId: 'e11_ugz', cmc: 1 })
      ],
      [`${seat}Library`]: [card('Swamp', 'Basic Land — Swamp', '', { owner: seat, instanceId: 'e11_ugs', cmc: 0 })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    if (seat === 'player') expect(res.requests?.[0]).toMatchObject({ type: 'cardPick', zone: 'playerGraveyard', action: 'toLibraryTop' });
    else expect(res.state.aiLibrary[0].name).toBe('Gravecrawler');
  });
});
