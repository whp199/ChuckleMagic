// 0.7.12 Z7 — a permanent can stop BEING a creature.
//
// Reported live (debug-2026-08-30T02-33-55-479Z, index 706):
//
//   AI: "Arixmethes, Slumbering Isle" blocks "Fyndhorn Elves" (survival kill).
//
// Arixmethes reads:
//
//   Arixmethes enters tapped with five slumber counters on it.
//   As long as Arixmethes has a slumber counter on it, it's a land.
//   (It's not a creature.)
//
// Three failures stacked, and all three had to be fixed:
//
//   1. `seedEnterCounters` required "with" to follow "enters" immediately, so
//      "enters TAPPED with five slumber counters" matched nothing and the card
//      had no counters at all.
//   2. Every enters-tapped path sat behind a `typeLine.includes('land')` gate,
//      so a creature that says it enters tapped came down untapped — which is
//      what made it eligible to block on the very turn it landed.
//   3. Nothing in the engine could REMOVE a type. `effectiveTypeLine` only
//      added, its statics argument was unused at all six call sites, and the
//      anthem scan refuses any sentence containing "as long as", so every rung
//      correctly stayed silent — and statics has no enactor rung beneath it.
//
// AND THE GOVERNING PRINCIPLE INVERTS HERE, which is why this was built rather
// than deferred. "Silence is the safe answer" is a claim about ADDITIVE
// effects: an anthem nobody can read grants nothing, and nothing is the
// under-claim. A type REMOVAL is subtractive, so silence is the confident wrong
// answer — it leaves a 12/12 on the battlefield that the card says is not a
// creature, blocking, attacking and trading in combat.
//
// The engine and the model disagreed about the same object in that game: at
// index 604 the actor declined to attack with it, reasoning "Arixmethes has
// slumber counters (making it a land, not a creature)". It had no counters, and
// the engine thought it was a 12/12. The model was right by luck.

import { describe, it, expect } from 'vitest';
import { computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { enterBattlefield, seedEnterCounters } from '../mutations';
import { canDeclareAttacker } from '../../services/rules';

const ARIX_TEXT = "Arixmethes enters tapped with five slumber counters on it.\nAs long as Arixmethes has a slumber counter on it, it's a land. (It's not a creature.)\nWhenever you cast a spell, you may remove a slumber counter from Arixmethes.\n{T}: Add {G}{U}.";
// The post-2024 templating of the same clause, which Scryfall also serves.
const ARIX_NEW = "Arixmethes, Slumbering Isle isn't a creature as long as it has a slumber counter on it.";

const arix = (over = {}) => ({
  instanceId: 'z7_arix', owner: 'ai', name: 'Arixmethes, Slumbering Isle',
  typeLine: 'Legendary Creature — Kraken', power: '12', toughness: '12',
  rulesText: ARIX_TEXT, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const staticsFor = (card) => computeStatics({ aiBattlefield: [card], playerBattlefield: [] });

describe('Z7 — the counters land', () => {
  it('seeds five slumber counters through "enters TAPPED with"', () => {
    expect(seedEnterCounters(arix()).counters).toEqual({ slumber: 5 });
  });

  it('seeds them from the post-2024 wording too', () => {
    const modern = arix({ rulesText: 'As Arixmethes, Slumbering Isle enters, put five slumber counters on it.' });
    expect(seedEnterCounters(modern).counters).toEqual({ slumber: 5 });
  });

  it('still refuses impending, whose count is conditional on how it was cast', () => {
    const overlord = arix({
      name: 'Overlord of the Balemurk',
      rulesText: 'If you cast this spell for its impending cost, it enters with four time counters on it.'
    });
    expect(seedEnterCounters(overlord).counters).toBeUndefined();
  });
});

describe('Z7 — it enters TAPPED, though it is not a land', () => {
  it('a non-land permanent that says so comes down tapped', () => {
    const after = enterBattlefield(baseState(), arix(), 'ai', {});
    expect(after.aiBattlefield[0].tapped).toBe(true);
  });

  it('does NOT tap an enchantment whose clause is about OTHER permanents', () => {
    // Kismet / Blind Obedience / Frozen Aether: the sentence is not about it.
    const kismet = {
      instanceId: 'z7_kismet', owner: 'ai', name: 'Kismet',
      typeLine: 'Enchantment', power: null, toughness: null,
      rulesText: 'Artifacts, creatures, and lands your opponents control enter tapped.'
    };
    const after = enterBattlefield(baseState(), kismet, 'ai', {});
    expect(after.aiBattlefield[0].tapped).toBeFalsy();
  });

  it('leaves an ordinary creature untapped', () => {
    const bear = {
      instanceId: 'z7_bear', owner: 'ai', name: 'Bear', typeLine: 'Creature — Bear',
      power: '2', toughness: '2', rulesText: ''
    };
    expect(enterBattlefield(baseState(), bear, 'ai', {}).aiBattlefield[0].tapped).toBeFalsy();
  });
});

describe('Z7 — while it has a slumber counter it is NOT a creature', () => {
  it('the statics record carries the removal and the grant together', () => {
    const asleep = arix({ counters: { slumber: 5 } });
    const rec = staticsFor(asleep).get('z7_arix');
    expect(rec.removedTypes).toEqual(['creature']);
    expect(rec.addedTypes).toEqual(['Land']);
  });

  it('effectiveTypeLine drops Creature and adds Land', () => {
    const asleep = arix({ counters: { slumber: 5 } });
    const line = effectiveTypeLine(asleep, staticsFor(asleep)).toLowerCase();
    expect(line).not.toContain('creature');
    expect(line).toContain('land');
    expect(line).not.toContain('kraken');
    expect(line).toBe('legendary land');
  });

  it('reads the post-2024 wording as well', () => {
    const asleep = arix({ rulesText: ARIX_NEW, counters: { slumber: 1 } });
    expect(effectiveTypeLine(asleep, staticsFor(asleep)).toLowerCase()).not.toContain('creature');
  });

  it('it cannot be declared as an attacker', () => {
    const asleep = arix({ counters: { slumber: 5 }, tapped: false, summoningSickness: false });
    const res = canDeclareAttacker(asleep, staticsFor(asleep));
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/is not a creature/);
  });
});

describe('Z7 — and IS a creature again once the counters are gone', () => {
  const awake = () => arix({ counters: {}, tapped: false, summoningSickness: false });

  it('the type line comes back untouched', () => {
    expect(effectiveTypeLine(awake(), staticsFor(awake()))).toBe('Legendary Creature — Kraken');
  });

  it('and it can attack', () => {
    expect(canDeclareAttacker(awake(), staticsFor(awake())).ok).toBe(true);
  });
});

describe('Z7 — what the scan must REFUSE', () => {
  it('refuses when the parenthetical does not say what it stops being', () => {
    // "It's a land" alone does not say it is not a creature — Dryad Arbor is
    // both — so with no parenthetical there is nothing honest to remove.
    const vague = arix({
      counters: { slumber: 5 },
      rulesText: "As long as Arixmethes has a slumber counter on it, it's a land."
    });
    expect(staticsFor(vague).get('z7_arix')).toBeUndefined();
  });

  it('refuses a clause about ANOTHER object', () => {
    const other = arix({
      counters: { slumber: 5 },
      rulesText: "As long as Bogardan Hellkite has a slumber counter on it, it's a land. (It's not a creature.)"
    });
    expect(staticsFor(other).get('z7_arix')).toBeUndefined();
  });

  it('changes nothing for every permanent with no such clause', () => {
    const bear = { instanceId: 'z7_b', owner: 'ai', name: 'Bear', typeLine: 'Creature — Bear', power: '2', toughness: '2', rulesText: 'Trample' };
    expect(effectiveTypeLine(bear, staticsFor(bear))).toBe('Creature — Bear');
  });
});
