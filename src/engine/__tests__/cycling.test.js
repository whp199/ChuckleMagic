// 0.7.19 — Cycling and typecycling, end to end.
//
// The compiler has yielded {kind:'activated', keyword:'cycling'} with a parsed
// mana cost since 0.7.9. Three things were missing and all three were fatal on
// their own: the ability's EFFECT was an inert {kind:'cycling'} atom no emitter
// had a case for, the only activation surface in the app gates on
// zone === 'battlefield', and no `cycle` event existed for the triggers that
// watch it. Measured before this release: every cycling line in the shipped
// decks charged nothing, drew nothing, and scored dead.
//
// Typecycling ("Basic landcycling {1}", "Plainscycling {2}") was worse — it did
// not compile at all, because KEYWORD_COST_RE lists the literal word `cycling`.
//
// THE REFUSAL FENCE IS THE MOST IMPORTANT PART OF THIS FILE. Shark Typhoon
// prints "Cycling {X}{1}{U}" and a cycle trigger that makes an X/X. Nothing on
// the activation path asks the player for X, so offering it would charge
// {1}{U} for a cost printed {X}{1}{U} and hand the trigger an X nobody chose.
// It must refuse WHOLE, and the last describe block is the proof.

import { describe, it, expect } from 'vitest';
import {
  compileAbilities, handActivatableAbilities, activatableAbilities,
  soleSearchSpec, toMutations, matchesSearchFilter
} from '../abilities';
import { costNeeds, validateCosts, payNonManaCosts } from '../abilityCosts';
import { applyMutations } from '../mutations';
import { emitEvent, triggerReachable } from '../events';
import { resolveScriptedItem } from '../resolution';
import { triggerEventOf } from '../abilityTriggers';
import { realCard } from './real-cards';

const mk = (key, id, owner = 'player') => realCard(key, { instanceId: id, owner });

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], activePlayer: 'player', turn: 5, ...over
});

const cycleAbility = (card) => handActivatableAbilities(card)[0];

describe('cycling compiles to a real hand ability', () => {
  it('Forgotten Cave: mana + discard-self, and the effect is a draw', () => {
    const a = cycleAbility(mk('forgotten cave', 'fc'));
    expect(a.keyword).toBe('cycling');
    expect(a.activationZone).toBe('hand');
    expect(a.timing).toBe('instant');
    expect(a.confidence).toBe('exact');
    expect(a.costs.map(c => c.kind)).toEqual(['mana', 'discard']);
    expect(a.costs[0].cost.pips.R).toBe(1);
    expect(a.costs[1].self).toBe(true);
    expect(a.effects).toEqual([{ kind: 'draw', amount: 1, who: 'you', raw: 'Draw a card.' }]);
  });

  it('the effect actually emits — the inert {kind:cycling} atom is retired', () => {
    const a = cycleAbility(mk('forgotten cave', 'fc'));
    expect(toMutations(a, { controller: 'player', sourceCard: mk('forgotten cave', 'fc'), state: state() }))
      .toEqual([{ type: 'DRAW_CARDS', controller: 'player', amount: 1 }]);
  });

  it('carries effectText, or the log and the enactor would read "Cycling {R}"', () => {
    expect(cycleAbility(mk('forgotten cave', 'fc')).effectText).toBe('Draw a card.');
  });

  it('reads a multi-pip cost off the printed line', () => {
    const a = cycleAbility(mk('decree of savagery', 'dos'));
    expect(a.costs[0].cost.generic).toBe(4);
    expect(a.costs[0].cost.pips.G).toBe(2);
  });

  it('is a HAND ability and never appears on the battlefield surface', () => {
    // 0.7.9 put "Cycling {3}" on a Zagoth Triome in play; the two lists are
    // separate on purpose and must stay separate.
    const cave = mk('forgotten cave', 'fc');
    expect(handActivatableAbilities(cave)).toHaveLength(1);
    expect(activatableAbilities(cave).some(a => a.keyword === 'cycling')).toBe(false);
  });

  it('every cycling card in the shipped decks compiles the same way', () => {
    for (const key of ['forgotten cave', 'secluded steppe', 'decree of savagery',
      'fractured sanity', 'reconnaissance mission']) {
      expect(handActivatableAbilities(mk(key, key))).toHaveLength(1);
    }
  });
});

describe('the discard-SELF cost atom', () => {
  it('needs no picker — the card names itself', () => {
    const cave = mk('forgotten cave', 'fc');
    expect(costNeeds(cycleAbility(cave), cave)).toHaveLength(0);
  });

  it('an ORDINARY discard cost still opens its picker (the additive guard)', () => {
    // The `self` branch must never generalise: every other discard cost in the
    // game is paid with a card the player chooses.
    const ability = { costs: [{ kind: 'discard', amount: 2 }] };
    const needs = costNeeds(ability, mk('sol ring', 'sr'));
    expect(needs).toHaveLength(1);
    expect(needs[0].count).toBe(2);
  });

  it('is payable only while the card is IN HAND, re-checked at payment', () => {
    const cave = mk('forgotten cave', 'fc');
    const a = cycleAbility(cave);
    expect(validateCosts(a, cave, state({ playerHand: [cave] }), 'player').ok).toBe(true);
    // In the graveyard, with a full hand of OTHER cards: a hand-SIZE check
    // would pass this on the strength of a card that is not the source.
    const inGrave = state({ playerGraveyard: [cave], playerHand: [mk('sol ring', 'sr')] });
    expect(validateCosts(a, cave, inGrave, 'player').ok).toBe(false);
  });

  it('discards the SOURCE, not some other card in hand', () => {
    const cave = mk('forgotten cave', 'fc');
    const other = mk('sol ring', 'sr');
    const s = state({ playerHand: [other, cave] });
    const paid = payNonManaCosts(s, cycleAbility(cave), cave, 'player', {});
    // EDHREC cluster 165 — marked a discard, so the discard triggers see it.
    expect(paid.mutations).toEqual([
      { type: 'MOVE_CARD', cardId: 'fc', to: 'graveyard', controller: 'player', discarded: true }
    ]);
  });

  it('the discard goes through applyMutations, so the graveyard arrival is real', () => {
    const cave = mk('forgotten cave', 'fc');
    const s = state({ playerHand: [cave], playerLibrary: [mk('sol ring', 'l1')] });
    const a = cycleAbility(cave);
    const paid = payNonManaCosts(s, a, cave, 'player', {});
    let next = applyMutations(paid.state, paid.mutations, 'player', {});
    expect(next.playerHand.map(c => c.instanceId)).not.toContain('fc');
    expect(next.playerGraveyard.map(c => c.instanceId)).toContain('fc');
    // …and then the ability resolves into the draw.
    next = applyMutations(next, toMutations(a, { controller: 'player', sourceCard: cave, state: next }), 'player', {});
    expect(next.playerHand.map(c => c.name)).toContain('Sol Ring');
  });
});

describe('typecycling searches instead of drawing', () => {
  it('Ash Barrens: basic landcycling reads a basic-land filter', () => {
    const a = cycleAbility(mk('ash barrens', 'ab'));
    expect(a.keyword).toBe('landcycling');
    expect(a.activationZone).toBe('hand');
    expect(a.costs.map(c => c.kind)).toEqual(['mana', 'discard']);
    expect(a.effects[0].kind).toBe('search');
    expect(a.effects[0].filter).toEqual({ types: ['land'], basicOnly: true });
    expect(a.effects[0].destination).toBe('hand');
  });

  it('Angel of the Ruins: plainscycling narrows to the land SUBTYPE', () => {
    const a = cycleAbility(mk('angel of the ruins', 'aotr'));
    expect(a.effects[0].filter).toEqual({ subtypes: ['plains'], types: ['land'], basicOnly: false });
  });

  it('Ruin Grinder: mountaincycling, same shape', () => {
    expect(cycleAbility(mk('ruin grinder', 'rg')).effects[0].filter)
      .toEqual({ subtypes: ['mountain'], types: ['land'], basicOnly: false });
  });

  it('the filter accepts a real Plains and rejects a nonbasic', () => {
    const f = cycleAbility(mk('angel of the ruins', 'aotr')).effects[0].filter;
    expect(matchesSearchFilter({ typeLine: 'Basic Land — Plains' }, f)).toBe(true);
    expect(matchesSearchFilter({ typeLine: 'Land' }, f)).toBe(false);
    expect(matchesSearchFilter({ typeLine: 'Basic Land — Mountain' }, f)).toBe(false);
  });

  it('the search rung owns it — soleSearchSpec is the shared answer', () => {
    // This is the predicate resolution.js consults for an ability stack item,
    // and the one coverage-report was taught. All three ask the same function.
    expect(soleSearchSpec([cycleAbility(mk('ash barrens', 'ab'))])).toBeTruthy();
  });

  it('does not claim to emit — it resolves by asking the library modal', () => {
    const a = cycleAbility(mk('ash barrens', 'ab'));
    expect(toMutations(a, { controller: 'player', sourceCard: mk('ash barrens', 'ab'), state: state() })).toEqual([]);
  });
});

describe('the landcycling ability RESOLVES through the search rung', () => {
  const abilityItem = (card, controller) => {
    const ability = handActivatableAbilities(card)[0];
    return {
      instanceId: 'st1', controller, countered: false, isAbility: true,
      card: {
        name: `${card.name} Ability`, typeLine: 'Activated Ability',
        rulesText: ability.effectText, instanceId: `${card.instanceId}_ability`,
        isAbility: true, originalCard: card, ability
      }
    };
  };

  it('the player gets a search REQUEST, filtered to basics, one slot to hand', () => {
    const ab = mk('ash barrens', 'ab');
    const item = abilityItem(ab, 'player');
    const s = state({
      stack: [item], playerGraveyard: [ab],
      playerLibrary: [
        { instanceId: 'b1', name: 'Forest', typeLine: 'Basic Land — Forest', owner: 'player', counters: {} },
        { instanceId: 's1', name: 'Sol Ring', typeLine: 'Artifact', owner: 'player', counters: {} }
      ]
    });
    const r = resolveScriptedItem(s, item, {});
    expect(r.handled).toBe(true);
    const req = r.requests[0];
    expect(req.type).toBe('search');
    expect(req.who).toBe('player');
    expect(req.cardFilter).toEqual({ types: ['land'], basicOnly: true });
    expect(req.slotConfig).toEqual([
      { id: 'hand', label: expect.any(String), count: 1, tapped: false }
    ]);
  });

  it('the AI resolves it deterministically and takes a basic land', () => {
    const ab = mk('ash barrens', 'ab', 'ai');
    const item = abilityItem(ab, 'ai');
    const s = state({
      stack: [item], aiGraveyard: [ab],
      aiLibrary: [
        { instanceId: 'b1', name: 'Forest', typeLine: 'Basic Land — Forest', owner: 'ai', counters: {} },
        { instanceId: 's1', name: 'Sol Ring', typeLine: 'Artifact', owner: 'ai', counters: {} }
      ]
    });
    const r = resolveScriptedItem(s, item, {});
    expect(r.handled).toBe(true);
    expect(r.state.aiHand.map(c => c.name)).toEqual(['Forest']);
    // The nonbasic was never a candidate.
    expect(r.state.aiLibrary.map(c => c.name)).toEqual(['Sol Ring']);
  });

  it('Plainscycling takes a Plains and not some other basic', () => {
    const angel = mk('angel of the ruins', 'aotr', 'ai');
    const item = abilityItem(angel, 'ai');
    const s = state({
      stack: [item], aiGraveyard: [angel],
      aiLibrary: [
        { instanceId: 'f1', name: 'Forest', typeLine: 'Basic Land — Forest', owner: 'ai', counters: {} },
        { instanceId: 'p1', name: 'Plains', typeLine: 'Basic Land — Plains', owner: 'ai', counters: {} }
      ]
    });
    expect(resolveScriptedItem(s, item, {}).state.aiHand.map(c => c.name)).toEqual(['Plains']);
  });

  it('plain cycling resolves as a DRAW, not a search', () => {
    const cave = mk('forgotten cave', 'fc', 'ai');
    const item = abilityItem(cave, 'ai');
    const s = state({
      stack: [item], aiGraveyard: [cave],
      aiLibrary: [{ instanceId: 'l1', name: 'Sol Ring', typeLine: 'Artifact', owner: 'ai', counters: {} }]
    });
    const r = resolveScriptedItem(s, item, {});
    expect(r.handled).toBe(true);
    expect(r.state.aiHand.map(c => c.name)).toEqual(['Sol Ring']);
  });
});

describe('the cycle event', () => {
  it('"When you cycle this card" now classifies as an event at all', () => {
    const trig = compileAbilities(mk('fractured sanity', 'fs'))
      .find(a => a.kind === 'triggered');
    expect(triggerEventOf(trig.trigger)).toBe('cycle');
    expect(triggerReachable(mk('fractured sanity', 'fs'), trig)).toBe(true);
  });

  it('Fractured Sanity mills the opponent 4 INLINE (deterministic atom)', () => {
    const card = mk('fractured sanity', 'fs');
    const s = state({
      playerGraveyard: [card],
      aiLibrary: [1, 2, 3, 4, 5].map(n => mk('sol ring', `ring${n}`, 'ai'))
    });
    const r = emitEvent(s, { type: 'cycle', controller: 'player', subject: card }, {});
    expect(r.fired).toContain('Fractured Sanity');
    expect(r.stacked).toHaveLength(0);
    expect(r.state.aiLibrary).toHaveLength(1);
    expect(r.state.aiGraveyard).toHaveLength(4);
  });

  it('Decree of Savagery STACKS instead — a targeted trigger cannot apply inline', () => {
    const card = mk('decree of savagery', 'dos');
    const s = state({
      playerGraveyard: [card],
      playerBattlefield: [mk('grizzly bears', 'bear')]
    });
    const r = emitEvent(s, { type: 'cycle', controller: 'player', subject: card }, {});
    expect(r.stacked).toContain('Decree of Savagery');
    expect(r.state.stack).toHaveLength(1);
    expect(r.state.stack[0].card.name).toBe('Decree of Savagery Cycle Trigger');
    // The counters are NOT applied yet — the stacked wrapper asks for a target.
    expect(r.state.playerBattlefield[0].counters['+1/+1']).toBeUndefined();
  });

  it('fires for a subject sitting in the GRAVEYARD, where cycling leaves it', () => {
    // The cost discards the card before the trigger reads it, so a
    // battlefield-scanning event mode would have found nothing at all.
    const card = mk('fractured sanity', 'fs');
    const s = state({ playerGraveyard: [card], aiLibrary: [mk('sol ring', 'a1', 'ai')] });
    expect(emitEvent(s, { type: 'cycle', controller: 'player', subject: card }, {}).fired)
      .toContain('Fractured Sanity');
  });

  it('a card with no cycle trigger emits nothing and errors nowhere', () => {
    const cave = mk('forgotten cave', 'fc');
    const r = emitEvent(state({ playerGraveyard: [cave] }),
      { type: 'cycle', controller: 'player', subject: cave }, {});
    expect(r.fired).toHaveLength(0);
    expect(r.stacked).toHaveLength(0);
  });
});

describe('the spell half survives — CASTING_MODIFIER_KEYWORDS', () => {
  it('Fractured Sanity still compiles its printed mill-14', () => {
    // Regression pin: rule 9 refuses a whole card for one unread line, and a
    // cycling line is not something the SPELL does.
    const spell = compileAbilities(mk('fractured sanity', 'fs'))
      .find(a => a.kind === 'spell');
    expect(spell.confidence).toBe('parsed');
    expect(spell.effects[0].kind).toBe('millPlayers');
  });

  it('a typecycling line does not refuse the card around it either', () => {
    const abilities = compileAbilities(mk('ash barrens', 'ab'));
    expect(abilities.some(a => a.kind === 'mana')).toBe(true);
    expect(abilities.some(a => a.effects?.some(e => e.kind === 'unparsed'))).toBe(false);
  });
});

describe('REFUSAL FENCE — a cycling cost this engine cannot charge', () => {
  it('Shark Typhoon\'s "Cycling {X}{1}{U}" is refused WHOLE', () => {
    const shark = mk('shark typhoon', 'st');
    // Nothing asks for X on the activation path, so the ability must not be
    // offered at all — not offered cheaply, not offered with X assumed 0.
    expect(handActivatableAbilities(shark)).toHaveLength(0);
    expect(activatableAbilities(shark)).toHaveLength(0);
  });

  it('…and it claims no draw it cannot deliver', () => {
    const a = compileAbilities(mk('shark typhoon', 'st'))
      .find(x => x.keyword === 'cycling');
    expect(a.effects.every(e => e.kind === 'unparsed')).toBe(true);
    expect(a.effects.some(e => e.kind === 'draw')).toBe(false);
  });

  it('…so its X/X cycle trigger can never be handed an X nobody chose', () => {
    // The event row exists and its pattern matches, but the card has no way to
    // BE cycled, so the trigger is unreachable in fact even though the bus
    // would deliver it. The engine is silent rather than confidently wrong.
    expect(handActivatableAbilities(mk('shark typhoon', 'st'))).toHaveLength(0);
  });

  it('a typecycling variant the search vocabulary cannot express refuses', () => {
    // A typecycling word the search vocabulary cannot read as a land type or
    // a creature subtype must fall through to silence, not compile a tutor
    // for a pool the search modal would show empty. (EDHREC cluster 181 —
    // "Slivercycling {2}" and "Wizardcycling {2}" read now: "a Sliver card"
    // is a subtype search, edhrec-spells-181.)
    const fake = { ...mk('ash barrens', 'ab'), rulesText: 'Artifactcycling {2}' };
    expect(handActivatableAbilities(fake)).toHaveLength(0);
    expect(handActivatableAbilities({ ...mk('ash barrens', 'ab'), rulesText: 'Slivercycling {2}' })).toHaveLength(1);
  });
});
