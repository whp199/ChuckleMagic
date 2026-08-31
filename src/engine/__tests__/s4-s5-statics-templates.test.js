// 0.3.1 S4 + S5 — cost adjustment, keyword-only grants, and the remaining
// measured templates. All oracle text is real Scryfall text from the two
// playtest decks that scoped this release.

import { describe, it, expect } from 'vitest';
import {
  costAdjustmentFor, adjustCost, effectiveCost, computeStatics, staticsFor, hasKeywordWithStatics
} from '../statics';
import { matchEffect, parseFilteredWipe, BLINK_RE, MULTI_BLINK_RE } from '../effects';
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
  it('parses both directions', () => {
    expect(parseFilteredWipe('Destroy all creatures with mana value 3 or less'))
      .toEqual({ type: 'creature', value: 3, direction: 'less' });
    expect(parseFilteredWipe('Destroy all creatures with mana value 4 or greater'))
      .toEqual({ type: 'creature', value: 4, direction: 'greater' });
    expect(parseFilteredWipe('Destroy all creatures')).toBeNull();
  });

  it('emits a bounded DESTROY_ALL', () => {
    const command = card('Austere Command', '• Destroy all creatures with mana value 3 or less.',
      { typeLine: 'Sorcery', power: null, toughness: null });
    const entry = matchEffect(command);
    expect(entry.id).toBe('filtered-wipe');
    const res = entry.resolve({ state: baseState(), item: { card: command, controller: 'player' }, controller: 'player' });
    const wipe = res.mutations.find(m => m.type === 'DESTROY_ALL');
    expect(wipe.filter).toMatchObject({ types: ['creature'], mvMax: 3 });
  });

  it('"or greater" uses the lower bound', () => {
    const command = card('Austere Command', '• Destroy all creatures with mana value 4 or greater.',
      { typeLine: 'Sorcery', power: null, toughness: null });
    const res = matchEffect(command).resolve({
      state: baseState(), item: { card: command, controller: 'player' }, controller: 'player'
    });
    expect(res.mutations.find(m => m.type === 'DESTROY_ALL').filter).toMatchObject({ mvMin: 4 });
  });
});

describe('S5 — blink', () => {
  // NOTE: an earlier version of this block filtered the cases by BLINK_RE
  // before asserting, which made it pass vacuously while the regex matched
  // none of them. Assert membership directly — never filter the input to a
  // test by the thing under test.
  it.each([
    ['Felidar Guardian', 'When this creature enters, you may exile another target permanent you control, then return it to the battlefield under its owner\'s control.'],
    ['Flickerwisp', 'Flying\nWhen this creature enters, exile another target permanent. Return that card to the battlefield under its owner\'s control at the beginning of the next end step.'],
    ['Momentary Blink', 'Exile target creature you control, then return it to the battlefield under its owner\'s control.']
  ])('%s is a single-target blink', (_n, text) => {
    expect(BLINK_RE.test(text)).toBe(true);
    expect(MULTI_BLINK_RE.test(text)).toBe(false);
  });

  it.each([
    ['Displace', 'Exile up to two target creatures you control, then return those cards to the battlefield under their owners\' control.'],
    ['Ghostly Flicker', 'Exile two target artifacts, creatures, and/or lands you control, then return those cards to the battlefield under your control.']
  ])('%s is multi-target and is left to the enactor', (name, text) => {
    // Blinking only the first of two would be worse than not reading the card
    expect(MULTI_BLINK_RE.test(text)).toBe(true);
    expect(matchEffect(card(name, text, { typeLine: 'Instant', power: null, toughness: null }))?.id)
      .not.toBe('blink');
  });

  it('exiles and returns, so the ETB fires again', () => {
    const flicker = card('Momentary Blink',
      'Exile target creature you control, then return it to the battlefield under its owner\'s control.',
      { typeLine: 'Instant', power: null, toughness: null });
    const bear = card('Grizzly Bears', 'When this creature enters, draw a card.',
      { instanceId: 'gb1', typeLine: 'Creature — Bear' });
    const state = baseState({ playerBattlefield: [bear] });
    const entry = matchEffect(flicker);
    expect(entry.id).toBe('blink');
    const res = entry.resolve({
      state, item: { card: flicker, controller: 'player', targetCardId: 'gb1' }, controller: 'player'
    });
    const moves = res.mutations.filter(m => m.type === 'MOVE_CARD');
    expect(moves.map(m => m.to)).toEqual(['exile', 'battlefield']);
    expect(moves.every(m => m.cardId === 'gb1')).toBe(true);
  });

  it('resolves harmlessly when the target is gone', () => {
    const flicker = card('Momentary Blink',
      'Exile target creature you control, then return it to the battlefield under its owner\'s control.',
      { typeLine: 'Instant', power: null, toughness: null });
    const res = matchEffect(flicker).resolve({
      state: baseState(), item: { card: flicker, controller: 'player', targetCardId: 'gone' }, controller: 'player'
    });
    expect(res.mutations.every(m => m.type === 'LOG_MESSAGE')).toBe(true);
  });
});
