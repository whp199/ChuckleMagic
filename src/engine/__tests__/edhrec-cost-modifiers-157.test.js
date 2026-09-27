// EDHREC cluster 157 — cost modifiers: the spell taxes and discounts COST_RE
// did not read (Grand Arbiter Augustin IV and God-Pharaoh's Statue on the
// opponents, Aura of Silence's types, Aven Interrupter's zones, Emet-Selch and
// Doc Aurlock's graveyard casts, It That Heralds the End's mana value, Ancient
// Cellarspawn's creature types); the self-reductions sized by the board
// (Embercleave, Ancient Stone Idol, Cavern-Hoard Dragon, Metalwork Colossus,
// Emrakul, the Promised End, Bloodsoaked Insight, Hagra Mauling); and the
// activation discounts (Training Grounds, Forensic Gadgeteer, Fighter Class,
// Voldaren Estate). Every oracle string is real Scryfall text
// (fixtures/edhrec-cost-modifiers-157.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-cost-modifiers-157.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, manaCostOf } from '../abilities';
import { effectiveCost, hasCostModifier } from '../statics';
import { parseManaCost } from '../../services/rules';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
// The generic mana a spell costs `side` on this board.
const generic = (state, spell, side) => effectiveCost(spell, parseManaCost(spell.manaCost), state, side).generic;
const activated = (source, pick = a => a.kind === 'activated') => compileAbilities(source).find(pick);

describe('the taxes and discounts on other spells', () => {
  it('Grand Arbiter Augustin IV and God-Pharaoh\'s Statue tax the opponents only', () => {
    const s = fourSeatState({ aiBattlefield: [card('Grand Arbiter Augustin IV', 'ai'), card("God-Pharaoh's Statue", 'ai')] });
    expect(generic(s, card('Grizzly Bears', 'player'), 'player')).toBe(1 + 1 + 2);
    // Its controller: no tax (and not a white or blue spell, so no discount).
    expect(generic(s, card('Grizzly Bears', 'ai'), 'ai')).toBe(1);
    expect(hasCostModifier(card('Grand Arbiter Augustin IV', 'ai'))).toBe(true);
  });
  it('Aura of Silence taxes only artifact and enchantment spells', () => {
    const s = fourSeatState({ aiBattlefield: [card('Aura of Silence', 'ai')] });
    expect(generic(s, card('Sol Ring', 'player'), 'player')).toBe(1 + 2);
    expect(generic(s, card('Rhystic Study', 'player'), 'player')).toBe(2 + 2);
    expect(generic(s, card('Grizzly Bears', 'player'), 'player')).toBe(1);
  });
  it('Aven Interrupter taxes a spell cast from a graveyard, not from a hand', () => {
    const inHand = card('Grizzly Bears', 'player'), inYard = card('Grizzly Bears', 'player');
    const s = fourSeatState({ aiBattlefield: [card('Aven Interrupter', 'ai')], playerHand: [inHand], playerGraveyard: [inYard] });
    expect(generic(s, inHand, 'player')).toBe(1);
    expect(generic(s, inYard, 'player')).toBe(3);
  });
  it('Emet-Selch and Doc Aurlock: spells cast from a graveyard (or exile) cost {2} less', () => {
    const inYard = card('Rhystic Study', 'ai'), inExile = card('Rhystic Study', 'ai'), inHand = card('Rhystic Study', 'ai');
    const s = fourSeatState({ aiBattlefield: [card('Emet-Selch of the Third Seat', 'ai')], aiGraveyard: [inYard], aiExile: [inExile], aiHand: [inHand] });
    expect(generic(s, inYard, 'ai')).toBe(0);
    expect(generic(s, inExile, 'ai')).toBe(2);
    const doc = { ...s, aiBattlefield: [card('Doc Aurlock, Grizzled Genius', 'ai')] };
    expect(generic(doc, inExile, 'ai')).toBe(0);
    expect(generic(doc, inHand, 'ai')).toBe(2);
  });
  it('It That Heralds the End: colorless spells of mana value 7 or greater', () => {
    const s = fourSeatState({ aiBattlefield: [card('It That Heralds the End', 'ai')] });
    expect(generic(s, card("Ulamog's Crusher", 'ai'), 'ai')).toBe(7);
    expect(generic(s, card('Sol Ring', 'ai'), 'ai')).toBe(1);
  });
  it('Ancient Cellarspawn: a Demon, Horror or Nightmare spell', () => {
    const s = fourSeatState({ aiBattlefield: [card('Ancient Cellarspawn', 'ai')] });
    expect(generic(s, card('Rune-Scarred Demon', 'ai'), 'ai')).toBe(4);
    expect(generic(s, card('Grizzly Bears', 'ai'), 'ai')).toBe(1);
  });
});

describe('the self-reductions', () => {
  it('Embercleave counts the caster\'s attacking creatures; Ancient Stone Idol every attacking creature', () => {
    const s = fourSeatState({ aiBattlefield: [card('Grizzly Bears', 'ai', { attacking: true }), card('Llanowar Elves', 'ai', { attacking: true })],
      playerBattlefield: [card('Grizzly Bears', 'player', { attacking: true })] });
    expect(generic(s, card('Embercleave', 'ai'), 'ai')).toBe(4 - 2);
    expect(generic(s, card('Ancient Stone Idol', 'ai'), 'ai')).toBe(10 - 3);
  });
  it('Cavern-Hoard Dragon and Metalwork Colossus size X off the board', () => {
    const s = fourSeatState({ aiBattlefield: [card('Sol Ring', 'ai'), card('Mind Stone', 'ai')],
      playerBattlefield: [card('Sol Ring', 'player'), card('Mind Stone', 'player'), card("Wayfarer's Bauble", 'player')] });
    expect(generic(s, card('Cavern-Hoard Dragon', 'ai'), 'ai')).toBe(7 - 3);
    // Sol Ring (1) and Mind Stone (2): noncreature artifacts of total mana value 3.
    expect(generic(s, card('Metalwork Colossus', 'ai'), 'ai')).toBe(11 - 3);
  });
  it('Emrakul, the Promised End, Bloodsoaked Insight and Hagra Mauling', () => {
    const s = fourSeatState({ aiGraveyard: [card('Grizzly Bears', 'ai'), card('Lightning Bolt', 'ai'), card('Forest', 'ai'), card('Sol Ring', 'ai')],
      lifeLostThisTurn: { player: 3, ai: 5, ai2: 0, ai3: 1 } });
    expect(generic(s, card('Emrakul, the Promised End', 'ai'), 'ai')).toBe(13 - 4);
    // The opponents lost 3 + 0 + 1.
    expect(generic(s, card('Bloodsoaked Insight // Sanguine Morass', 'ai'), 'ai')).toBe(Math.max(0, 5 - 4));
    const basics = { ...s, playerBattlefield: [card('Forest', 'player')], ai2Battlefield: [card('Plains', 'ai2')], ai3Battlefield: [card('Island', 'ai3')] };
    const mauling = card('Hagra Mauling // Hagra Broodpit', 'ai');
    expect(generic(basics, mauling, 'ai')).toBe(2);
    expect(generic({ ...basics, ai3Battlefield: [] }, mauling, 'ai')).toBe(1);
  });
});

describe('the activation discounts', () => {
  it('Training Grounds takes {2} off a creature\'s ability, never below one mana', () => {
    const tracker = card('Ulvenwald Tracker', 'ai');
    const s = fourSeatState({ aiBattlefield: [tracker, card('Training Grounds', 'ai')] });
    const cost = manaCostOf(activated(tracker), s, 'ai');
    expect(cost.generic).toBe(0);
    expect(cost.pips.G).toBe(1);
    // An opponent's Training Grounds does nothing for it.
    expect(manaCostOf(activated(tracker), fourSeatState({ aiBattlefield: [tracker], playerBattlefield: [card('Training Grounds', 'player')] }), 'ai').generic).toBe(1);
  });
  it('Forensic Gadgeteer takes {1} off an artifact\'s ability', () => {
    const bauble = card("Wayfarer's Bauble", 'ai');
    const s = fourSeatState({ aiBattlefield: [bauble, card('Forensic Gadgeteer', 'ai')] });
    expect(manaCostOf(activated(bauble), s, 'ai').generic).toBe(1);
  });
  it('Fighter Class discounts equip from level 2', () => {
    const blade = card('Bonesplitter', 'ai');
    const equip = activated(blade, a => (a.effects || []).some(e => e.kind === 'equip'));
    const one = fourSeatState({ aiBattlefield: [blade, card('Fighter Class', 'ai')] });
    expect(manaCostOf(equip, one, 'ai').generic).toBe(1);
    const two = fourSeatState({ aiBattlefield: [blade, card('Fighter Class', 'ai', { classLevel: 2 })] });
    expect(manaCostOf(equip, two, 'ai').generic).toBe(0);
  });
  it('Voldaren Estate\'s Blood costs {1} less for each Vampire you control', () => {
    const estate = card('Voldaren Estate', 'ai');
    const blood = activated(estate, a => a.kind === 'activated' && (a.effects || []).some(e => e.kind === 'token'));
    expect(blood.activationReduction).toMatchObject({ amount: 1, per: { kind: 'count' } });
    const s = fourSeatState({ aiBattlefield: [estate, card('Vampire Nighthawk', 'ai'), card('Vampire Nighthawk', 'ai')] });
    expect(manaCostOf(blood, s, 'ai').generic).toBe(3);
  });
});
