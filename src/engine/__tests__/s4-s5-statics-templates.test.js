// 0.3.1 S4 + S5 — cost adjustment, keyword-only grants, and the remaining
// measured templates. All oracle text is real Scryfall text from the two
// playtest decks that scoped this release.

import { describe, it, expect } from 'vitest';
import {
  costAdjustmentFor, adjustCost, effectiveCost, computeStatics, staticsFor, hasKeywordWithStatics
} from '../statics';
import { compileAbilities, compiledSpellTargetSpec, parseEffectAtoms } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { parseManaCost } from '../../services/rules';

const card = (name, rulesText, over = {}) => ({
  instanceId: over.instanceId || `c_${name.replace(/\W+/g, '_')}`,
  name, typeLine: over.typeLine || 'Artifact Creature — Construct',
  rulesText, power: over.power ?? '1', toughness: over.toughness ?? '1', ...over
});

const spell = (name, typeLine, manaCost) => ({ name, typeLine, manaCost, cmc: 4 });

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], activePlayer: 'player', ...over
});

const SCULPTOR = card('Etherium Sculptor', 'Artifact spells you cast cost {1} less to cast.', { instanceId: 'es1' });
const INSPECTOR = card('Foundry Inspector', 'Artifact spells you cast cost {1} less to cast.', { instanceId: 'fi1' });
const GOLEM = card('Lodestone Golem', 'Nonartifact spells cost {1} more to cast.', { instanceId: 'lg1' });

describe('S4 — cost reduction', () => {
  it('discounts a matching spell for its controller', () => {
    const state = baseState({ playerBattlefield: [SCULPTOR] });
    expect(costAdjustmentFor(spell('Sol Ring', 'Artifact', '{1}'), state, 'player')).toBe(-1);
  });

  it('does not discount a spell of the wrong type', () => {
    const state = baseState({ playerBattlefield: [SCULPTOR] });
    expect(costAdjustmentFor(spell('Bear', 'Creature — Bear', '{1}{G}'), state, 'player')).toBe(0);
  });

  it('"you cast" scopes the discount to its own controller', () => {
    // The AI's Sculptor must not make the PLAYER's artifacts cheaper
    const state = baseState({ aiBattlefield: [SCULPTOR] });
    expect(costAdjustmentFor(spell('Sol Ring', 'Artifact', '{1}'), state, 'player')).toBe(0);
    expect(costAdjustmentFor(spell('Sol Ring', 'Artifact', '{1}'), state, 'ai')).toBe(-1);
  });

  it('stacks across multiple reducers', () => {
    const state = baseState({ playerBattlefield: [SCULPTOR, INSPECTOR] });
    expect(costAdjustmentFor(spell('Sol Ring', 'Artifact', '{1}'), state, 'player')).toBe(-2);
  });

  it('a symmetric taxer without "you cast" hits BOTH players', () => {
    // Lodestone Golem taxes nonartifact spells wherever it sits
    const state = baseState({ aiBattlefield: [GOLEM] });
    expect(costAdjustmentFor(spell('Bear', 'Creature — Bear', '{1}{G}'), state, 'player')).toBe(1);
    expect(costAdjustmentFor(spell('Bear', 'Creature — Bear', '{1}{G}'), state, 'ai')).toBe(1);
    // …but not artifact spells, per its "Nonartifact" filter
    expect(costAdjustmentFor(spell('Sol Ring', 'Artifact', '{1}'), state, 'player')).toBe(0);
  });

  it('reductions and taxes net out', () => {
    const state = baseState({ playerBattlefield: [SCULPTOR], aiBattlefield: [GOLEM] });
    expect(costAdjustmentFor(spell('Sol Ring', 'Artifact', '{1}'), state, 'player')).toBe(-1);
    expect(costAdjustmentFor(spell('Bear', 'Creature — Bear', '{2}{G}'), state, 'player')).toBe(1);
  });

  it('only generic mana moves, and it floors at zero', () => {
    const cost = parseManaCost('{1}{U}{U}');
    expect(adjustCost(cost, -1)).toMatchObject({ generic: 0, pips: expect.objectContaining({ U: 2 }) });
    // Cannot go negative, and never eats a coloured pip
    expect(adjustCost(cost, -5)).toMatchObject({ generic: 0, pips: expect.objectContaining({ U: 2 }) });
    expect(adjustCost(cost, 2).generic).toBe(3);
  });

  it('effectiveCost applies the board to a parsed cost', () => {
    const state = baseState({ playerBattlefield: [SCULPTOR, INSPECTOR] });
    const cost = effectiveCost(spell('Wurmcoil Engine', 'Artifact Creature', '{6}'), parseManaCost('{6}'), state, 'player');
    expect(cost.generic).toBe(4);
  });

  it('an empty board changes nothing', () => {
    const cost = parseManaCost('{2}{G}');
    expect(effectiveCost(spell('Bear', 'Creature', '{2}{G}'), cost, baseState(), 'player')).toEqual(cost);
  });
});

describe('S4 — keyword-only grants (no P/T)', () => {
  it('grants a keyword to non-creature permanents', () => {
    // Padeem, Consul of Innovation: "Artifacts you control have hexproof."
    const padeem = card('Padeem, Consul of Innovation',
      'Artifacts you control have hexproof.', { instanceId: 'pd1' });
    const rock = card('Sol Ring', '{T}: Add {C}{C}.',
      { instanceId: 'sr1', typeLine: 'Artifact', power: null, toughness: null });
    const statics = computeStatics(baseState({ playerBattlefield: [padeem, rock] }));
    expect(staticsFor(statics, rock).grantedKeywords).toContain('hexproof');
  });

  // 0.6.3 H3 — this case CHANGED, deliberately. It used to assert that Bronze
  // Guardian's "Other artifacts you control have ward {2}" granted `ward`, and
  // it did — a bare keyword with no cost attached, which nothing in the engine
  // ever charges: targeting.js wardCost (targeting.js:15-18) parses "ward {N}"
  // off the TARGET's own printed rules text and never off grantedKeywords. An
  // empty claim is worse than no claim, because the coverage report counts it.
  // Same call unclaimedStaticRestriction has made on the attach side since
  // 0.6.0 E1, now made on the anthem side too. "Other" is asserted here so the
  // shape this test was written for is still covered.
  it('refuses a keyword whose COST it cannot carry, and still honours "Other"', () => {
    const guardian = card('Bronze Guardian',
      'Double strike\nWard {2}\nOther artifacts you control have ward {2}.', { instanceId: 'bg1' });
    const rock = card('Sol Ring', '{T}: Add {C}{C}.',
      { instanceId: 'sr1', typeLine: 'Artifact', power: null, toughness: null });
    const other = card('Padeem, Consul of Innovation',
      'Artifacts you control have hexproof.', { instanceId: 'pd2' });
    const statics = computeStatics(baseState({ playerBattlefield: [guardian, rock, other] }));
    expect(staticsFor(statics, rock).grantedKeywords).not.toContain('ward');
    expect(staticsFor(statics, guardian).powerDelta).toBe(0);
    // The sibling grant on the same board is unaffected — this refuses one
    // sentence, not the layer.
    expect(staticsFor(statics, rock).grantedKeywords).toContain('hexproof');
  });

  it('grants a keyword to matching creatures and no P/T', () => {
    // Cyberdrive Awakener: "Other artifact creatures you control have flying"
    const awakener = card('Cyberdrive Awakener',
      'Flying\nOther artifact creatures you control have flying.', { instanceId: 'ca1' });
    const drone = card('Drone', '', { instanceId: 'd1', typeLine: 'Artifact Creature — Construct' });
    const statics = computeStatics(baseState({ playerBattlefield: [awakener, drone] }));
    expect(staticsFor(statics, drone)).toMatchObject({ powerDelta: 0, toughnessDelta: 0 });
    expect(hasKeywordWithStatics(drone, 'flying', statics)).toBe(true);
  });

  it('a clause with no recognised keyword grants nothing', () => {
    const weird = card('Odd Engine', 'Other artifacts you control have inscrutable relevance.', { instanceId: 'oe1' });
    const rock = card('Sol Ring', '', { instanceId: 'sr2', typeLine: 'Artifact' });
    const statics = computeStatics(baseState({ playerBattlefield: [weird, rock] }));
    expect(staticsFor(statics, rock).grantedKeywords).toEqual([]);
  });
});

describe('S5 — filtered board wipes', () => {
  const wipe = text => parseEffectAtoms(text)[0];

  it('parses both directions', () => {
    expect(wipe('Destroy all creatures with mana value 3 or less')).toMatchObject({ kind: 'wipe', filter: 'creature', mvMax: 3 });
    expect(wipe('Destroy all creatures with mana value 4 or greater')).toMatchObject({ kind: 'wipe', filter: 'creature', mvMin: 4 });
    expect(wipe('Destroy all creatures').mvMax ?? wipe('Destroy all creatures').mvMin).toBeUndefined();
  });

  it('destroys only what the bound admits', () => {
    const command = text => card('Austere Command', text, { typeLine: 'Sorcery', power: null, toughness: null });
    const small = card('Small', '', { instanceId: 'small', cmc: 3 }), big = card('Big', '', { instanceId: 'big', cmc: 4 });
    const left = text => { const item = { id: 's', card: command(text), controller: 'player' };
      return resolveScriptedItem(baseState({ stack: [item], aiBattlefield: [small, big] }), item, {}).state.aiBattlefield.map(c => c.name); };
    expect(left('Destroy all creatures with mana value 3 or less.')).toEqual(['Big']);
    expect(left('Destroy all creatures with mana value 4 or greater.')).toEqual(['Small']);
  });
});

describe('S5 — blink', () => {
  const FLICKER = "Exile target creature you control, then return it to the battlefield under its owner's control.";
  const flicker = card('Momentary Blink', FLICKER, { typeLine: 'Instant', power: null, toughness: null });
  const atomsOf = text => compileAbilities(card('Any', text, text.startsWith('Exile') ? { typeLine: 'Instant', power: null, toughness: null } : {}))
    .flatMap(a => a.effects || []).map(e => e.kind);
  it.each([
    ['Felidar Guardian', 'When this creature enters, you may exile another target permanent you control, then return it to the battlefield under its owner\'s control.'],
    ['Flickerwisp', 'Flying\nWhen this creature enters, exile another target permanent. Return that card to the battlefield under its owner\'s control at the beginning of the next end step.'],
    ['Momentary Blink', FLICKER]
  ])('%s is a single-target blink', (_n, text) => {
    expect(atomsOf(text)).toContain('blinkTarget');
  });

  it.each([
    ['Displace', 'Exile up to two target creatures you control, then return those cards to the battlefield under their owners\' control.'],
    ['Ghostly Flicker', 'Exile two target artifacts, creatures, and/or lands you control, then return those cards to the battlefield under your control.']
  ])('%s is multi-target, never the first of two', (_n, text) => {
    expect(atomsOf(text)).not.toContain('blinkTarget');
  });

  it('exiles and returns, so the ETB fires again', () => {
    const bear = card('Grizzly Bears', 'When this creature enters, draw a card.', { instanceId: 'gb1', typeLine: 'Creature — Bear' });
    expect(compiledSpellTargetSpec(flicker)).toMatchObject({ ownSideOnly: true });
    const item = { id: 's', card: flicker, controller: 'player', targetCardId: 'gb1' };
    const out = resolveScriptedItem(baseState({ stack: [item], playerBattlefield: [bear], playerExile: [], aiExile: [] }), item, { forceStackTriggers: true }).state;
    expect(out.playerBattlefield.map(c => c.instanceId)).toEqual(['gb1']);
    expect(out.playerExile).toEqual([]);
    expect(out.stack.map(i => i.card.originalCard?.name)).toEqual(['Grizzly Bears']);
  });

  it('resolves harmlessly when the target is gone', () => {
    const item = { id: 's', card: flicker, controller: 'player', targetCardId: 'gone' };
    const out = resolveScriptedItem(baseState({ stack: [item], playerExile: [], aiExile: [] }), item, {}).state;
    expect([out.stack.length, out.playerBattlefield.length, out.playerExile.length]).toEqual([0, 0, 0]);
  });
});
