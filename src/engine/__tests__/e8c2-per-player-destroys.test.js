// 0.6.0 E8c commit 2 — the per-player choose-and-destroys. Chaos Defiler
// ("enters OR DIES, for each opponent choose a nonland permanent, destroy
// at random" — a controller CHOICE, not a target, degenerating to the
// chosen one in heads-up) and Demonic Junker ("for each player, destroy up
// to one TARGET creature that player controls" — real targets, chained
// picks, and the own-casualty counter rider).
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { compiledTriggerMutations, triggerEventsOf, matchTriggeredAbilities } from '../abilityTriggers';
import {
  compileAbilities, soleChooseDestroy, soleDestroyPerPlayer, decisionServedTrigger,
  compiledSpellEffects, toMutations
} from '../abilities';

const DEFILER_TEXT = 'Trample\nBattle Cannon — When this creature enters or dies, for each opponent, choose a nonland permanent that player controls. Destroy one of them chosen at random.';
const JUNKER_TEXT = 'Affinity for artifacts (This spell costs {1} less to cast for each artifact you control.)\nWhen this Vehicle enters, for each player, destroy up to one target creature that player controls. If a creature you controlled was destroyed this way, put two +1/+1 counters on this Vehicle.\nCrew 2';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `e8c2_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, cmc: over.cmc ?? 3, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const trigItem = (id, original, controller, eventType) => ({
  instanceId: id,
  card: {
    name: `${original.name} Trigger`, typeLine: 'Triggered Ability',
    rulesText: original.rulesText, instanceId: `${id}c`, isTrigger: true,
    originalCard: original
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: {
    eventType, subjectName: original.name, payload: null,
    subject: { name: original.name, typeLine: original.typeLine, power: original.power ?? 4, toughness: original.toughness ?? 4, rulesText: original.rulesText, manaCost: '', cmc: original.cmc ?? 5, color: '' }
  }
});

describe('E8c-2 — the compiled shapes', () => {
  it('Chaos Defiler compiles to choose-and-destroy and listens on BOTH events', () => {
    const trig = compileAbilities(card('Chaos Defiler', 'Artifact Creature — Demon Construct', DEFILER_TEXT))
      .find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['choosePerOpponent', 'destroyChosenRandom']);
    expect(soleChooseDestroy(trig)).toEqual({ filter: 'nonland permanent' });
    expect(decisionServedTrigger(trig)).toBe(true);
    expect(triggerEventsOf(trig.trigger)).toEqual(['etb', 'dies']);
  });

  it('Demonic Junker compiles to the per-player destroy with the counter rider', () => {
    const trig = compileAbilities(card('Demonic Junker', 'Artifact — Vehicle', JUNKER_TEXT))
      .find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['destroyPerPlayer', 'ownCasualtyCounters']);
    expect(soleDestroyPerPlayer(trig)).toEqual({ counters: 2 });
    expect(decisionServedTrigger(trig)).toBe(true);
  });

  it('neither emits inline, and a spell carrying the atoms refuses whole', () => {
    const defiler = card('Chaos Defiler', 'Artifact Creature — Demon Construct', DEFILER_TEXT);
    expect(compiledTriggerMutations(defiler, 'etb', {
      controller: 'player', subjectController: 'player', subject: defiler, state: baseState()
    })).toEqual([]);
    const s = card('Junk Rain', 'Sorcery',
      'For each player, destroy up to one target creature that player controls. If a creature you controlled was destroyed this way, put two +1/+1 counters on this Vehicle.');
    expect(compiledSpellEffects(s)).toEqual([]);
  });
});

describe('E8c-2 — the vehicle-noun widening does not half-read Nautiloid Ship', () => {
  // E8c-2 review, confirmed live: "When this Vehicle enters, exile target
  // player's graveyard." newly STACKS under the widened self-noun list, and
  // the loose exile-target template read the ZONE noun as "any permanent" —
  // the AI then exiled a battlefield card in place of a graveyard. The
  // template now refuses zone nouns whole; the trigger stacks and the
  // enactor reads all of it.
  const NAUTILOID_TEXT = "When this Vehicle enters, exile target player's graveyard.\nWhenever this Vehicle attacks, defending player mills three cards.\nCrew 3";

  // 0.7.13 — REWRITTEN, not deleted. The half that mattered still holds and is
  // still asserted below: the WRONG reading (a zone noun read as "any
  // permanent", which had the AI exiling a battlefield card in place of a
  // graveyard) is refused. What changed is the other half — the clause is no
  // longer left to the enactor, because a template above the loose one now
  // serves the graveyard form directly.
  it('reads the zone, and never as a battlefield permanent', () => {
    const ship = card('Nautiloid Ship', 'Artifact — Vehicle', NAUTILOID_TEXT, { owner: 'ai' });
    const trig = compileAbilities(ship).find(a => a.kind === 'triggered' && /enters/.test(a.trigger || ''));
    // The wrong reading stays refused — this is the assertion E8c-2 was for.
    expect(trig.effects.some(e => e.kind === 'exileTarget')).toBe(false);
    expect(trig.effects.map(e => e.kind)).toEqual(['exileZone']);
    expect(trig.effects[0]).toMatchObject({ zone: 'graveyard', side: 'opponent' });
  });

  it('emits against the OPPONENT\'s graveyard, resolved to a concrete side', () => {
    const ship = card('Nautiloid Ship', 'Artifact — Vehicle', NAUTILOID_TEXT, { owner: 'ai' });
    const trig = compileAbilities(ship).find(a => a.kind === 'triggered' && /enters/.test(a.trigger || ''));
    expect(toMutations(trig, { controller: 'ai', sourceCard: ship, state: baseState() }))
      .toEqual([{ type: 'EXILE_ZONE', zone: 'graveyard', side: 'player' }]);
  });

  it('still refuses every OTHER zone noun', () => {
    // EXILE_ZONE serves the graveyard and nothing else, so a hand or a library
    // must keep falling through rather than being read as a permanent.
    for (const zone of ['hand', 'library']) {
      const fake = card('Not Real', 'Sorcery', `Exile target player's ${zone}.`, { owner: 'ai' });
      const eff = compileAbilities(fake).flatMap(a => a.effects || []);
      expect(eff.some(e => e.kind === 'exileTarget')).toBe(false);
      expect(eff.some(e => e.kind === 'exileZone')).toBe(false);
    }
  });

  it('a real permanent-noun exile target still compiles', () => {
    const rider = card('Ashen Rider', 'Creature — Archon', 'Flying\nWhen this creature enters or dies, exile target permanent.', { owner: 'player' });
    const trig = compileAbilities(rider).find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['exileTarget']);
    expect(triggerEventsOf(trig.trigger)).toEqual(['etb', 'dies']);
  });
});

describe('E8c-2 — the event bus reaches both cards', () => {
  it("Defiler's DEATH stacks its trigger (the compound self-noun sits next to 'enters')", () => {
    const defiler = card('Chaos Defiler', 'Artifact Creature — Demon Construct', DEFILER_TEXT, { owner: 'player' });
    const res = emitEvent(baseState(), { type: 'dies', controller: 'player', subject: defiler }, {});
    expect(res.stacked).toContain('Chaos Defiler');
    expect((res.state.stack || []).some(i => i.card?.name?.includes('Chaos Defiler'))).toBe(true);
  });

  it("Junker's ETB stacks its trigger ('this Vehicle' is a self-noun now)", () => {
    const junker = card('Demonic Junker', 'Artifact — Vehicle', JUNKER_TEXT, { owner: 'player' });
    const res = emitEvent(baseState(), { type: 'etb', controller: 'player', subject: junker }, {});
    expect(res.stacked).toContain('Demonic Junker');
  });

  it('the dies half matches through matchTriggeredAbilities too', () => {
    const defiler = card('Chaos Defiler', 'Artifact Creature — Demon Construct', DEFILER_TEXT);
    for (const ev of ['etb', 'dies']) {
      const hits = matchTriggeredAbilities(defiler, ev, {
        controller: 'player', subjectController: 'player', subject: defiler, state: baseState()
      });
      expect(hits.some(a => soleChooseDestroy(a)), ev).toBe(true);
    }
  });
});

describe('E8c-2 — Chaos Defiler resolution', () => {
  const aiBoard = () => [
    card('Mountain', 'Basic Land — Mountain', '', { owner: 'ai', instanceId: 'e8c2_mtn', cmc: 0 }),
    card('Sol Ring', 'Artifact', '', { owner: 'ai', instanceId: 'e8c2_sol', cmc: 1 }),
    card('Serra Angel', 'Creature — Angel', 'Flying, vigilance', { owner: 'ai', instanceId: 'e8c2_serra', cmc: 5, power: 4, toughness: 4 })
  ];

  it('the player controller gets a MANDATORY cardPick over nonland permanents only', () => {
    const defiler = card('Chaos Defiler', 'Artifact Creature — Demon Construct', DEFILER_TEXT);
    const item = trigItem('e8c2_t1', defiler, 'player', 'etb');
    const res = resolveScriptedItem(baseState({ aiBattlefield: aiBoard(), stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0];
    expect(req).toMatchObject({ type: 'cardPick', zone: 'aiBattlefield', count: 1, min: 1, action: 'destroy' });
    expect(req.candidateIds.sort()).toEqual(['e8c2_serra', 'e8c2_sol']);
  });

  it('the AI controller destroys the highest-mana-value nonland permanent', () => {
    const defiler = card('Chaos Defiler', 'Artifact Creature — Demon Construct', DEFILER_TEXT, { owner: 'ai' });
    const item = trigItem('e8c2_t2', defiler, 'ai', 'dies');
    const playerBoard = [
      card('Forest', 'Basic Land — Forest', '', { instanceId: 'e8c2_for', cmc: 0 }),
      card('Llanowar Elves', 'Creature — Elf Druid', '', { instanceId: 'e8c2_elf', cmc: 1, power: 1, toughness: 1 }),
      card('Ghalta, Primal Hunger', 'Legendary Creature — Elder Dinosaur', 'Trample', { instanceId: 'e8c2_gha', cmc: 12, power: 12, toughness: 12 })
    ];
    const res = resolveScriptedItem(baseState({ playerBattlefield: playerBoard, stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerGraveyard.map(c => c.name)).toEqual(['Ghalta, Primal Hunger']);
    expect(res.state.playerBattlefield.map(c => c.name).sort()).toEqual(['Forest', 'Llanowar Elves']);
  });

  it('an opponent with only lands short-circuits with a log line', () => {
    const defiler = card('Chaos Defiler', 'Artifact Creature — Demon Construct', DEFILER_TEXT);
    const item = trigItem('e8c2_t3', defiler, 'player', 'etb');
    const res = resolveScriptedItem(baseState({
      aiBattlefield: [card('Swamp', 'Basic Land — Swamp', '', { owner: 'ai', cmc: 0 })], stack: [item]
    }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    expect(res.state.logHistory.join('\n')).toMatch(/controls no nonland permanent/);
  });
});

describe('E8c-2 — Demonic Junker resolution', () => {
  const junker = (owner) => card('Demonic Junker', 'Artifact — Vehicle', JUNKER_TEXT, { owner, instanceId: 'e8c2_junker' });

  it('the player controller gets a CHAINED pick: own side (with the rider) then the AI side', () => {
    const item = trigItem('e8c2_t4', junker('player'), 'player', 'etb');
    const state = baseState({
      playerBattlefield: [
        junker('player'),
        card('Llanowar Elves', 'Creature — Elf Druid', '', { instanceId: 'e8c2_pelf', cmc: 1, power: 1, toughness: 1 })
      ],
      aiBattlefield: [card('Serra Angel', 'Creature — Angel', 'Flying', { owner: 'ai', instanceId: 'e8c2_aserra', cmc: 5, power: 4, toughness: 4 })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    const req = res.requests?.[0];
    expect(req).toMatchObject({ type: 'cardPick', zone: 'playerBattlefield', count: 1, min: 0, action: 'destroy' });
    expect(req.candidateIds).toEqual(['e8c2_pelf']);
    expect(req.rider).toEqual({ counters: 2, sourceId: 'e8c2_junker' });
    expect(req.then).toMatchObject({ type: 'cardPick', zone: 'aiBattlefield', min: 0, action: 'destroy' });
    expect(req.then.candidateIds).toEqual(['e8c2_aserra']);
  });

  it('with no own creature the chain starts on the AI side, riderless', () => {
    const item = trigItem('e8c2_t5', junker('player'), 'player', 'etb');
    const state = baseState({
      playerBattlefield: [junker('player')],
      aiBattlefield: [card('Serra Angel', 'Creature — Angel', 'Flying', { owner: 'ai', instanceId: 'e8c2_aserra2', cmc: 5, power: 4, toughness: 4 })],
      stack: [item]
    });
    const req = resolveScriptedItem(state, item, {}).requests?.[0];
    expect(req.zone).toBe('aiBattlefield');
    expect(req.rider ?? null).toBeNull();
    expect(req.then ?? null).toBeFalsy();
  });

  it("the AI controller destroys the player's biggest creature and declines its own side", () => {
    const item = trigItem('e8c2_t6', junker('ai'), 'ai', 'etb');
    const state = baseState({
      aiBattlefield: [junker('ai'), card('Goblin Guide', 'Creature — Goblin Scout', 'Haste', { owner: 'ai', instanceId: 'e8c2_gob', cmc: 1, power: 2, toughness: 2 })],
      playerBattlefield: [
        card('Llanowar Elves', 'Creature — Elf Druid', '', { instanceId: 'e8c2_pelf2', cmc: 1, power: 1, toughness: 1 }),
        card('Ghalta, Primal Hunger', 'Legendary Creature — Elder Dinosaur', 'Trample', { instanceId: 'e8c2_gha2', cmc: 12, power: 12, toughness: 12 })
      ],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerGraveyard.map(c => c.name)).toEqual(['Ghalta, Primal Hunger']);
    expect(res.state.aiBattlefield.map(c => c.name).sort()).toEqual(['Demonic Junker', 'Goblin Guide']);
    expect(res.state.logHistory.join('\n')).toMatch(/declines to destroy its own/);
  });

  it('a WARDED cross-side creature is withheld from the candidates (the tax cannot be charged)', () => {
    // E8c-2 review: the pick channel has no ward prompt, so offering a ward
    // creature would destroy it without the tax. Withheld instead — never
    // cheaty. Own-side picks owe no ward (it triggers on opponents only).
    const item = trigItem('e8c2_t8', junker('player'), 'player', 'etb');
    const state = baseState({
      playerBattlefield: [junker('player'), card('Llanowar Elves', 'Creature — Elf Druid', 'Ward {9}', { instanceId: 'e8c2_welf', cmc: 1, power: 1, toughness: 1 })],
      aiBattlefield: [
        card('Iymrith, Desert Doom', 'Legendary Creature — Dragon', 'Flying\nWard {4}', { owner: 'ai', instanceId: 'e8c2_iym', cmc: 5, power: 5, toughness: 5 }),
        card('Grizzly Bears', 'Creature — Bear', '', { owner: 'ai', instanceId: 'e8c2_bear', cmc: 2, power: 2, toughness: 2 })
      ],
      stack: [item]
    });
    const req = resolveScriptedItem(state, item, {}).requests?.[0];
    // Own side: the player's own warded Elves ARE offered (no ward owed).
    expect(req.zone).toBe('playerBattlefield');
    expect(req.candidateIds).toEqual(['e8c2_welf']);
    // Cross side: Iymrith withheld, the Bears offered.
    expect(req.then.candidateIds).toEqual(['e8c2_bear']);
  });

  it('a hexproof creature is not a legal target for the AI (canTarget applies)', () => {
    const item = trigItem('e8c2_t7', junker('ai'), 'ai', 'etb');
    const state = baseState({
      aiBattlefield: [junker('ai')],
      playerBattlefield: [card('Carnage Tyrant', 'Creature — Dinosaur', "This spell can't be countered.\nHexproof, trample", { instanceId: 'e8c2_tyr', cmc: 6, power: 7, toughness: 6 })],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerBattlefield.map(c => c.name)).toEqual(['Carnage Tyrant']);
    expect(res.state.logHistory.join('\n')).toMatch(/finds no creature of yours to target/);
  });
});
