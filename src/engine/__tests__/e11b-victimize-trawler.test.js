// 0.6.0 E11b — the graveyard picks, continued. Victimize (choose two in
// the graveyard, sacrifice, they return tapped — a STASH-chained pick:
// the first pick applies nothing, its ids ride the sacrifice pick) and
// Scrap Trawler (the compound "dies or another artifact … is put into a
// graveyard" self/observer trigger + the lesser-mana-value return, the
// comparison read from the trigger SUBJECT).
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { matchTriggeredAbilities, compiledTriggerMutations } from '../abilityTriggers';
import { matchEffect } from '../effects';
import { compileAbilities, soleGyToHandLesser, decisionServedTrigger } from '../abilities';
import {announceZoneTargets,chooseZoneTriggerTarget} from '../zoneTargets';

const TRAWLER_TEXT = 'Whenever this creature dies or another artifact you control is put into a graveyard from the battlefield, return to your hand target artifact card in your graveyard with lesser mana value.';
const VICTIMIZE_TEXT = 'Choose two target creature cards in your graveyard. Sacrifice a creature. If you do, return the chosen cards to the battlefield tapped.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `e11b_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, cmc: over.cmc ?? 3, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

describe('E11b — Scrap Trawler', () => {
  it('compiles to the lesser-mv shape, decision-served, and matches BOTH halves', () => {
    const trawler = card('Scrap Trawler', 'Artifact Creature — Construct', TRAWLER_TEXT, { owner: 'ai', instanceId: 'e11b_st' });
    const trig = compileAbilities(trawler).find(a => a.kind === 'triggered');
    expect(soleGyToHandLesser(trig)).toEqual({ filter: 'artifact' });
    expect(decisionServedTrigger(trig)).toBe(true);
    // The self half: "another" does NOT exclude the listener when the
    // compound names it first ("dies or another…").
    expect(matchTriggeredAbilities(trawler, 'dies', {
      controller: 'ai', subjectController: 'ai', subject: trawler, state: {}
    })).toHaveLength(1);
    // The observer half: the subject type gate reads the type AFTER
    // "another" — a non-creature artifact qualifies.
    const solring = card('Sol Ring', 'Artifact', '', { owner: 'ai', instanceId: 'e11b_sr0', cmc: 1 });
    expect(matchTriggeredAbilities(trawler, 'dies', {
      controller: 'ai', subjectController: 'ai', subject: solring, state: {}
    })).toHaveLength(1);
    expect(compiledTriggerMutations(trawler, 'dies', {
      controller: 'ai', subjectController: 'ai', subject: solring, state: baseState()
    })).toEqual([]);
  });

  it("plain observers are unchanged: Terror's 'another creature you control enters' still excludes self", () => {
    const terror = card('Terror of the Peaks', 'Creature — Dragon',
      "Whenever another creature you control enters, this creature deals damage equal to that creature's power to any target.");
    expect(matchTriggeredAbilities(terror, 'etb', {
      controller: 'player', subjectController: 'player', subject: terror, state: {}
    })).toHaveLength(0);
  });

  const trawlerItem = (controller, subject) => {
    const original = card('Scrap Trawler', 'Artifact Creature — Construct', TRAWLER_TEXT, { owner: controller, instanceId: `e11b_st_${controller}` });
    return {
      instanceId: `e11b_t_${controller}`,
      card: {
        name: 'Scrap Trawler Death Trigger', typeLine: 'Triggered Ability',
        rulesText: TRAWLER_TEXT, instanceId: `e11b_tc_${controller}`, isTrigger: true,
        originalCard: original, ability:compileAbilities(original).find(a=>a.kind==='triggered')
      },
      controller, targetCardId: null, countered: false, isTrigger: true,
      triggerContext: {
        eventType: 'dies', subjectName: subject.name, payload: null,
        subject: { name: subject.name, typeLine: subject.typeLine, power: null, toughness: null, rulesText: '', manaCost: '', cmc: subject.cmc, color: '' }
      }
    };
  };

  it('the AI returns its biggest STRICTLY-lesser artifact; equals and bigger are excluded', () => {
    const dead = card('Big Golem', 'Artifact Creature — Golem', '', { owner: 'ai', cmc: 3 });
    const item = trawlerItem('ai', dead);
    const state = baseState({
      aiGraveyard: [
        card('Sol Ring', 'Artifact', '', { owner: 'ai', instanceId: 'e11b_g1', cmc: 1 }),
        card('Steel Overseer', 'Artifact Creature — Construct', '', { owner: 'ai', instanceId: 'e11b_g2', cmc: 2 }),
        card('Same Cost Relic', 'Artifact', '', { owner: 'ai', instanceId: 'e11b_g3', cmc: 3 })
      ],
      stack: [item]
    });
    const announced=announceZoneTargets(state);
    const res = resolveScriptedItem(announced, announced.stack[0], {});
    expect(res.handled).toBe(true);
    expect(res.state.aiHand.map(c => c.name)).toEqual(['Steel Overseer']);
  });

  it('the player gets a candidate-filtered pick; no legal card short-circuits', () => {
    const dead = card('Sol Ring', 'Artifact', '', { cmc: 1 });
    const item = trawlerItem('player', dead);
    const state = baseState({
      playerGraveyard: [card('Steel Overseer', 'Artifact Creature — Construct', '', { instanceId: 'e11b_p1', cmc: 2 })],
      stack: [item]
    });
    // cmc 2 is not lesser than 1 — nothing legal.
    expect(announceZoneTargets(state).stack).toEqual([]);

    const dead3 = card('Big Golem', 'Artifact Creature — Golem', '', { cmc: 3 });
    const item2 = trawlerItem('player', dead3);
    let announced=announceZoneTargets(baseState({
      playerGraveyard: [card('Steel Overseer', 'Artifact Creature — Construct', '', { instanceId: 'e11b_p2', cmc: 2 })],
      stack: [item2]
    }));
    expect(announced.pendingZoneTarget?.controller).toBe('player');
    announced=chooseZoneTriggerTarget(announced,'e11b_p2');
    const res2=resolveScriptedItem(announced,announced.stack[0]);
    expect(res2.state.playerHand.map(c=>c.name)).toEqual(['Steel Overseer']);
  });
});

describe('E11b review — whose permanent died, and which types count', () => {
  const trawlerOn = (side) => card('Scrap Trawler', 'Artifact Creature — Construct', TRAWLER_TEXT, { owner: side, instanceId: `e11r_st_${side}`, cmc: 3 });

  it("an OPPONENT's artifact creature dying does NOT fire your Trawler", () => {
    // The high-severity find: the rung assumed the subject was its own
    // controller's, so "another artifact YOU CONTROL" fired cross-side.
    const trawler = trawlerOn('player');
    const theirs = card('Steel Overseer', 'Artifact Creature — Construct', '', { owner: 'ai', instanceId: 'e11r_theirs', cmc: 2 });
    const state = baseState({
      playerBattlefield: [trawler],
      aiBattlefield: [theirs],
      playerGraveyard: [card('Sol Ring', 'Artifact', '', { instanceId: 'e11r_sr', cmc: 1 })]
    });
    // The observer scan must not even stack it (the side words live in the
    // compound's second clause).
    const res = emitEvent(state, { type: 'dies', controller: 'ai', subject: theirs }, {});
    expect(res.stacked).not.toContain('Scrap Trawler');

    // And if such an item is somehow built, the rung refuses it.
    const item = {
      instanceId: 'e11r_x', controller: 'player', targetCardId: null, countered: false, isTrigger: true,
      card: {
        name: 'Scrap Trawler Death Trigger', typeLine: 'Triggered Ability',
        rulesText: TRAWLER_TEXT, instanceId: 'e11r_xc', isTrigger: true, originalCard: trawler
      },
      triggerContext: {
        eventType: 'dies', subjectName: theirs.name, subjectController: 'ai', payload: null,
        subject: { name: theirs.name, typeLine: theirs.typeLine, cmc: 2, power: null, toughness: null, rulesText: '', manaCost: '', color: '' }
      }
    };
    expect(resolveScriptedItem({ ...state, stack: [item] }, item, {}).handled).toBe(false);
  });

  it('a NON-creature artifact dying reaches the trigger — the bus reports every permanent now', () => {
    // The undeliverable-headline find: MOVE_CARD gated `dies` on creatures
    // while DESTROY_ALL never did, so Trawler's own archetype (Signets,
    // Treasures, Wellsprings) was silent through a sacrifice.
    const trawler = trawlerOn('player');
    const rock = card('Dimir Signet', 'Artifact', '', { instanceId: 'e11r_rock', cmc: 2 });
    const state = baseState({
      playerBattlefield: [trawler, rock],
      playerGraveyard: [card('Sol Ring', 'Artifact', '', { instanceId: 'e11r_sr2', cmc: 1 })]
    });
    const next = applyMutations(state, [{ type: 'MOVE_CARD', cardId: 'e11r_rock', to: 'graveyard', controller: 'player' }], 'player', {});
    expect((next.stack || []).some(i => i.card?.name?.includes('Scrap Trawler'))).toBe(true);
  });

  it("a creature-death listener does NOT wake for an artifact's death (the type gate)", () => {
    const artist = card('Blood Artist', 'Creature — Vampire',
      'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.',
      { instanceId: 'e11r_ba' });
    const rock = card('Dimir Signet', 'Artifact', '', { instanceId: 'e11r_rock2', cmc: 2 });
    const state = baseState({ playerBattlefield: [artist, rock], playerLife: 40, aiLife: 40 });
    const next = applyMutations(state, [{ type: 'MOVE_CARD', cardId: 'e11r_rock2', to: 'graveyard', controller: 'player' }], 'player', {});
    // No life swing, no stacked trigger: an artifact is not a creature.
    expect(next.aiLife).toBe(40);
    expect(next.playerLife).toBe(40);
    expect((next.stack || []).some(i => i.card?.name?.includes('Blood Artist'))).toBe(false);
  });

  it('a creature death still fires a creature-death listener (the gate is not a mute)', () => {
    const artist = card('Blood Artist', 'Creature — Vampire',
      'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.',
      { instanceId: 'e11r_ba2' });
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { instanceId: 'e11r_bear', cmc: 2 });
    const state = baseState({ playerBattlefield: [artist, bear] });
    const next = applyMutations(state, [{ type: 'MOVE_CARD', cardId: 'e11r_bear', to: 'graveyard', controller: 'player' }], 'player', {});
    expect(next.aiLife).toBe(39);
    expect(next.playerLife).toBe(41);
  });
});

describe('E11b — Victimize', () => {
  const victimize = () => card('Victimize', 'Sorcery', VICTIMIZE_TEXT, { instanceId: 'e11b_vic' });

  it('the registry claims it', () => {
    expect(matchEffect(victimize())?.id).toBe('victimize');
  });

  it('the player gets the STASH chain: choose two, then the sacrifice applies both halves', () => {
    const entry = matchEffect(victimize());
    const state = baseState({
      playerGraveyard: [
        card('Grizzly Bears', 'Creature — Bear', '', { instanceId: 'e11b_v1', cmc: 2 }),
        card('Archon of Cruelty', 'Creature — Archon', '', { instanceId: 'e11b_v2', cmc: 8 })
      ],
      playerBattlefield: [card('Llanowar Elves', 'Creature — Elf Druid', '', { instanceId: 'e11b_v3', cmc: 1 })]
    });
    const { requests } = entry.resolve({ state, item: { card: victimize(), controller: 'player' }, controller: 'player', ctx: {} });
    const req = requests?.[0];
    expect(req).toMatchObject({ type: 'cardPick', zone: 'playerGraveyard', count: 2, min: 2, action: 'stash' });
    expect(req.then).toMatchObject({ zone: 'playerBattlefield', count: 1, min: 1, action: 'sacrificeThenReturn', tapped: true });
    // Cancelling a MANDATORY own-board pick must give up the cheapest, not
    // the best — the opponent-facing destroys keep biggest-first.
    expect(req.then.autoPick).toBe('smallest');
  });

  it('the AI sacrifices its worst creature and returns its two biggest, tapped', () => {
    const entry = matchEffect(victimize());
    const state = baseState({
      aiGraveyard: [
        card('Grizzly Bears', 'Creature — Bear', '', { owner: 'ai', instanceId: 'e11b_a1', cmc: 2 }),
        card('Archon of Cruelty', 'Creature — Archon', '', { owner: 'ai', instanceId: 'e11b_a2', cmc: 8 }),
        card('Llanowar Elves', 'Creature — Elf Druid', '', { owner: 'ai', instanceId: 'e11b_a3', cmc: 1 })
      ],
      aiBattlefield: [
        card('Goblin Guide', 'Creature — Goblin Scout', '', { owner: 'ai', instanceId: 'e11b_a4', cmc: 1 }),
        card('Serra Angel', 'Creature — Angel', '', { owner: 'ai', instanceId: 'e11b_a5', cmc: 5 })
      ]
    });
    const { mutations } = entry.resolve({ state, item: { card: victimize(), controller: 'ai' }, controller: 'ai', ctx: {} });
    const next = applyMutations(state, mutations, 'ai', {});
    expect(next.aiGraveyard.map(c => c.name).sort()).toEqual(['Goblin Guide', 'Llanowar Elves']);
    const returned = next.aiBattlefield.filter(c => ['Archon of Cruelty', 'Grizzly Bears'].includes(c.name));
    expect(returned).toHaveLength(2);
    expect(returned.every(c => c.tapped)).toBe(true);
  });

  it('an empty graveyard or an empty board whiffs with a log line', () => {
    const entry = matchEffect(victimize());
    const { mutations } = entry.resolve({
      state: baseState({ playerBattlefield: [card('Llanowar Elves', 'Creature — Elf Druid', '')] }),
      item: { card: victimize(), controller: 'player' }, controller: 'player', ctx: {}
    });
    expect(mutations[0].message).toMatch(/no creature card in the graveyard/);
  });
});
