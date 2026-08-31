// 0.3.1 S1 — oracle-wording regressions.
//
// Wizards reworded card text in 2024: "CARDNAME enters the battlefield tapped"
// became "This land enters tapped". ChuckleMagic matched only the old form, so
// every triome and check land entered UNTAPPED in online play — behind a fully
// green 492-test suite, because cardDatabase.js (which the fixtures come from)
// still carried the old wording.
//
// EVERY string below is real oracle text. The old-wording cases are what
// Scryfall used to serve and what the local database carried; the new-wording
// cases are what Scryfall serves today. Both must work, permanently: the local
// database is still the offline fallback, and old saves carry old text.
//
// Do not "simplify" these into paraphrases. Paraphrase is what hid the bug.

import { describe, it, expect } from 'vitest';
import {
  entersTappedAlways, isCheckLand, isKarooLand, isScryLand,
  isSurveilLand, isFetchLand, isShockLand, evaluateLandEntry
} from '../landEntry';
import { getManaProduction, formatBundle } from '../../services/rules';

const land = (name, rulesText, over = {}) => ({
  instanceId: over.instanceId || `l_${name.replace(/\W+/g, '_')}`,
  name, typeLine: over.typeLine || 'Land', rulesText, ...over
});

const bundles = (card) =>
  (getManaProduction(card)?.options || []).map(o => formatBundle(o.bundle));

describe('S1 — "enters tapped" in both templatings', () => {
  it.each([
    ['new', 'Mystic Monastery', 'This land enters tapped.\n{T}: Add {U}, {R}, or {W}.'],
    ['new', 'Bojuka Bog', 'This land enters tapped.\nWhen this land enters, exile target player\'s graveyard.'],
    ['old', 'Jungle Hollow', 'Jungle Hollow enters the battlefield tapped.\n{T}: Add {B} or {G}.'],
    ['old', 'Golgari Rot Farm', 'Golgari Rot Farm enters the battlefield tapped.\n{T}: Add {B}{G}.']
  ])('%s wording: %s enters tapped', (_era, name, text) => {
    expect(entersTappedAlways(land(name, text))).toBe(true);
  });

  it('a land with no tapped clause is unaffected', () => {
    expect(entersTappedAlways(land('Island', '({T}: Add {U}.)'))).toBe(false);
  });

  it('shock lands are excluded — they resolve their own untap choice', () => {
    // Modern Scryfall wording for Overgrown Tomb
    const shock = land('Overgrown Tomb',
      '({T}: Add {B} or {G}.)\nAs this land enters, you may pay 2 life. If you don\'t, it enters tapped.');
    expect(isShockLand(shock)).toBe(true);
    expect(entersTappedAlways(shock)).toBe(false);
  });
});

describe('S1 — check lands in both templatings', () => {
  it.each([
    ['new', 'Clifftop Retreat', 'This land enters tapped unless you control a Mountain or a Plains.'],
    ['old', 'Woodland Cemetery', 'Woodland Cemetery enters the battlefield tapped unless you control a Forest or a Swamp.']
  ])('%s wording: %s is a check land', (_era, name, text) => {
    const card = land(name, text);
    expect(isCheckLand(card)).toBe(true);
    expect(entersTappedAlways(card)).toBe(false); // the "unless" form is conditional
  });

  it('enters untapped only when the named subtype is present', () => {
    const retreat = land('Clifftop Retreat',
      'This land enters tapped unless you control a Mountain or a Plains.', { instanceId: 'cr1' });
    const mountain = land('Mountain', '({T}: Add {R}.)', { instanceId: 'm1', typeLine: 'Basic Land — Mountain' });
    const forest = land('Forest', '({T}: Add {G}.)', { instanceId: 'f1', typeLine: 'Basic Land — Forest' });

    const withMountain = evaluateLandEntry(
      { playerBattlefield: [retreat, mountain], playerHand: [], playerLife: 40 }, retreat, 'player');
    expect(withMountain.tapped).toBe(false);

    const withoutMountain = evaluateLandEntry(
      { playerBattlefield: [retreat, forest], playerHand: [], playerLife: 40 }, retreat, 'player');
    expect(withoutMountain.tapped).toBe(true);
  });
});

describe('S1 — count-based entry conditions (slow and battle lands)', () => {
  const slow = land('Haunted Ridge',
    'This land enters tapped unless you control two or more other lands.', { instanceId: 'hr1' });
  const battle = land('Prairie Stream',
    'This land enters tapped unless you control two or more basic lands.', { instanceId: 'ps1' });
  const basic = (id) => land('Island', '({T}: Add {U}.)', { instanceId: id, typeLine: 'Basic Land — Island' });
  const nonbasic = (id) => land('Command Tower', '{T}: Add one mana of any color.', { instanceId: id });

  it('a slow land counts OTHER lands, excluding itself', () => {
    // Only itself on the battlefield -> tapped
    expect(evaluateLandEntry(
      { playerBattlefield: [slow], playerHand: [], playerLife: 40 }, slow, 'player').tapped).toBe(true);
    // Itself + one other -> still tapped (needs two others)
    expect(evaluateLandEntry(
      { playerBattlefield: [slow, nonbasic('a')], playerHand: [], playerLife: 40 }, slow, 'player').tapped).toBe(true);
    // Itself + two others -> untapped
    expect(evaluateLandEntry(
      { playerBattlefield: [slow, nonbasic('a'), nonbasic('b')], playerHand: [], playerLife: 40 },
      slow, 'player').tapped).toBe(false);
  });

  it('a battle land counts only BASIC lands', () => {
    expect(evaluateLandEntry(
      { playerBattlefield: [battle, nonbasic('a'), nonbasic('b')], playerHand: [], playerLife: 40 },
      battle, 'player').tapped).toBe(true);
    expect(evaluateLandEntry(
      { playerBattlefield: [battle, basic('a'), basic('b')], playerHand: [], playerLife: 40 },
      battle, 'player').tapped).toBe(false);
  });

  it('"two or more opponents" is never satisfiable in 1v1, so it stays tapped', () => {
    const suite = land('Luxury Suite',
      'This land enters tapped unless you have two or more opponents.', { instanceId: 'ls1' });
    expect(evaluateLandEntry(
      { playerBattlefield: [suite, basic('a'), basic('b'), basic('c')], playerHand: [], playerLife: 40 },
      suite, 'player').tapped).toBe(true);
  });
});

describe('S1 — multi-colour mana clauses are a CHOICE, not a bundle', () => {
  it('a triome offers three separate colours', () => {
    // Splitting on "or" alone read this as the bundle {W}{R} plus {B} —
    // one land tapping for two mana, in every deck running triomes.
    expect(bundles(land('Savai Triome',
      '({T}: Add {R}, {W}, or {B}.)\nSavai Triome enters tapped.\nCycling {3}')))
      .toEqual(['{R}', '{W}', '{B}']);
  });

  it('a two-colour land still offers two', () => {
    expect(bundles(land('Jungle Hollow', 'Jungle Hollow enters the battlefield tapped.\n{T}: Add {B} or {G}.')))
      .toEqual(['{B}', '{G}']);
  });

  it('adjacent symbols with no separator still produce TOGETHER', () => {
    // The distinction the comma fix must preserve
    expect(bundles(land('Golgari Rot Farm', '{T}: Add {B}{G}.'))).toEqual(['{B}{G}']);
    expect(bundles(land('Sol Ring', '{T}: Add {C}{C}.', { typeLine: 'Artifact' }))).toEqual(['{C}{C}']);
  });
});

describe('S1 — wording-independent detectors stay correct', () => {
  it('karoo, scry, surveil and fetch do not depend on the entry phrasing', () => {
    expect(isKarooLand(land('Azorius Chancery',
      'This land enters tapped.\nWhen this land enters, return a land you control to its owner\'s hand.\n{T}: Add {W}{U}.'))).toBe(true);
    expect(isScryLand(land('Temple of Enlightenment',
      'This land enters tapped.\nWhen this land enters, scry 1.'))).toBe(true);
    expect(isSurveilLand(land('Hedge Maze',
      'This land enters tapped.\nWhen this land enters, surveil 1.'))).toBe(true);
    // Modern fetch wording says "Sacrifice this land", not the card's name
    expect(isFetchLand(land('Misty Rainforest',
      '{T}, Pay 1 life, Sacrifice this land: Search your library for a Forest or Island card, put it onto the battlefield, then shuffle.'))).toBe(true);
  });
});
