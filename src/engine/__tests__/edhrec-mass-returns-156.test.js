// EDHREC cluster 156 — mass returns and qualified wipes: "Return all <types>
// cards from your graveyard to the battlefield" with several types, legendary,
// a mana-value cap or X (Brilliant Restoration, Resurgent Belief, Primevals'
// Glorious Rebirth, Raise the Past, Ascend from Avernus); Bloodline Bidding's
// chosen type; the wipes qualified by a trailing clause (Damning Verdict,
// Winds of Rath, Force of Despair, Urza's Ruinous Blast) or a comma list
// (Nevinyrral's Disk); and the "each … to its owner's hand" bounces (Wave
// Goodbye, Desynchronization, Scourge of Fleets). Every oracle string is real
// Scryfall text (fixtures/edhrec-mass-returns-156.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mass-returns-156.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { turnOrdinal } from '../phases';

const ctx = { forceStackTriggers: true, tokensData: [] };
let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const names = cards => (cards || []).map(c => c.name).sort();
const cast = (state, name, side, extra = {}) => {
  const spell = card(name, side, extra);
  const item = { instanceId: `stack_${spell.instanceId}`, card: spell, controller: side };
  const r = resolveScriptedItem({ ...state, stack: [item] }, item, ctx);
  expect(r.handled).toBe(true);
  return r.state;
};

describe('the mass returns', () => {
  const yard = () => [card('Sol Ring', 'ai2'), card('Rhystic Study', 'ai2'), card('Grizzly Bears', 'ai2'), card('Colossal Dreadmaw', 'ai2'),
    card('Jace Beleren', 'ai2'), card('Liliana of the Veil', 'ai2'), card('Isamaru, Hound of Konda', 'ai2'), card('Forest', 'ai2')];
  it('Brilliant Restoration: every artifact and enchantment card', () => {
    const done = cast(fourSeatState({ ai2Graveyard: yard() }), 'Brilliant Restoration', 'ai2');
    expect(names(done.ai2Battlefield)).toEqual(['Rhystic Study', 'Sol Ring']);
  });
  it('Resurgent Belief: every enchantment card — an Aura with nothing to enchant stays', () => {
    const done = cast(fourSeatState({ ai2Graveyard: [card('Rhystic Study', 'ai2'), card('Pacifism', 'ai2')] }), 'Resurgent Belief', 'ai2');
    expect(names(done.ai2Battlefield)).toContain('Rhystic Study');
    // The Aura needs something to enchant: never on the battlefield unattached.
    expect(done.ai2Battlefield.filter(c => c.name === 'Pacifism' && !c.attachedTo)).toEqual([]);
  });
  it('Primevals\' Glorious Rebirth: every legendary permanent card', () => {
    const done = cast(fourSeatState({ ai2Graveyard: yard() }), "Primevals' Glorious Rebirth", 'ai2');
    expect(names(done.ai2Battlefield)).toEqual(['Isamaru, Hound of Konda', 'Jace Beleren', 'Liliana of the Veil']);
  });
  it('Raise the Past: creature cards with mana value 2 or less', () => {
    const done = cast(fourSeatState({ ai2Graveyard: yard() }), 'Raise the Past', 'ai2');
    expect(names(done.ai2Battlefield)).toEqual(['Grizzly Bears', 'Isamaru, Hound of Konda']);
  });
  it('Ascend from Avernus: creature and planeswalker cards with mana value X or less, then it exiles itself', () => {
    const done = cast(fourSeatState({ ai2Graveyard: yard() }), 'Ascend from Avernus', 'ai2', { xValue: 3 });
    expect(names(done.ai2Battlefield)).toEqual(['Grizzly Bears', 'Isamaru, Hound of Konda', 'Jace Beleren', 'Liliana of the Veil']);
    expect(names(done.ai2Exile)).toEqual(['Ascend from Avernus']);
  });
  it('Bloodline Bidding: the creature cards of the chosen type', () => {
    const s = fourSeatState({ ai2Graveyard: [card('Llanowar Elves', 'ai2'), card('Elvish Archdruid', 'ai2'), card('Grizzly Bears', 'ai2')] });
    const done = cast(s, 'Bloodline Bidding', 'ai2');
    expect(names(done.ai2Battlefield)).toEqual(['Elvish Archdruid', 'Llanowar Elves']);
    expect(names(done.ai2Graveyard)).toEqual(['Bloodline Bidding', 'Grizzly Bears']);
  });
});

describe('the qualified wipes', () => {
  it('Damning Verdict spares a creature with a counter', () => {
    const s = fourSeatState({ aiBattlefield: [card('Grizzly Bears', 'ai', { counters: { '+1/+1': 1 } }), card('Colossal Dreadmaw', 'ai')] });
    expect(names(cast(s, 'Damning Verdict', 'ai2').aiBattlefield)).toEqual(['Grizzly Bears']);
  });
  it('Winds of Rath spares an enchanted creature', () => {
    const bears = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ aiBattlefield: [bears, card('Colossal Dreadmaw', 'ai')], ai3Battlefield: [card('Pacifism', 'ai3', { attachedTo: bears.instanceId })] });
    const done = cast(s, 'Winds of Rath', 'ai2');
    expect(names(done.aiBattlefield)).toEqual(['Grizzly Bears']);
  });
  it('Force of Despair destroys only what entered this turn', () => {
    const s = fourSeatState({ turnNumber: 9 });
    const now = turnOrdinal(s);
    const board = { ...s, aiBattlefield: [card('Grizzly Bears', 'ai', { enteredTurn: now }), card('Colossal Dreadmaw', 'ai', { enteredTurn: now - 1 })] };
    expect(names(cast(board, 'Force of Despair', 'ai2').aiBattlefield)).toEqual(['Colossal Dreadmaw']);
  });
  it('Urza\'s Ruinous Blast exiles the nonland permanents that aren\'t legendary', () => {
    const s = fourSeatState({ aiBattlefield: [card('Grizzly Bears', 'ai'), card('Isamaru, Hound of Konda', 'ai'), card('Sol Ring', 'ai'), card('Mox Amber', 'ai'), card('Forest', 'ai')] });
    const done = cast(s, "Urza's Ruinous Blast", 'ai2');
    expect(names(done.aiBattlefield)).toEqual(['Forest', 'Isamaru, Hound of Konda', 'Mox Amber']);
    expect(names(done.aiExile)).toEqual(['Grizzly Bears', 'Sol Ring']);
  });
  it('Nevinyrral\'s Disk destroys artifacts, creatures and enchantments — itself too, lands spared', () => {
    const disk = card("Nevinyrral's Disk", 'ai2');
    const s = fourSeatState({ ai2Battlefield: [disk, card('Forest', 'ai2')], aiBattlefield: [card('Grizzly Bears', 'ai'), card('Rhystic Study', 'ai'), card('Jace Beleren', 'ai')] });
    const ability = compileAbilities(disk).find(a => a.kind === 'activated');
    const done = applyMutations(s, toMutations(ability, { state: s, controller: 'ai2', sourceCard: disk }), 'ai2', ctx);
    expect(names(done.ai2Battlefield)).toEqual(['Forest']);
    expect(names(done.aiBattlefield)).toEqual(['Jace Beleren']);
  });
});

describe('the "each … to its owner\'s hand" bounces', () => {
  it('Wave Goodbye: each creature without a +1/+1 counter', () => {
    const s = fourSeatState({ aiBattlefield: [card('Grizzly Bears', 'ai', { counters: { '+1/+1': 2 } }), card('Colossal Dreadmaw', 'ai')] });
    const done = cast(s, 'Wave Goodbye', 'ai2');
    expect(names(done.aiBattlefield)).toEqual(['Grizzly Bears']);
    expect(names(done.aiHand)).toEqual(['Colossal Dreadmaw']);
  });
  it('Desynchronization: each nonland permanent that\'s not historic', () => {
    const s = fourSeatState({ aiBattlefield: [card('Grizzly Bears', 'ai'), card('Isamaru, Hound of Konda', 'ai'), card('Sol Ring', 'ai'),
      card('The Eldest Reborn', 'ai'), card('Rhystic Study', 'ai'), card('Forest', 'ai')] });
    const done = cast(s, 'Desynchronization', 'ai2');
    expect(names(done.aiBattlefield)).toEqual(['Forest', 'Isamaru, Hound of Konda', 'Sol Ring', 'The Eldest Reborn']);
    expect(names(done.aiHand)).toEqual(['Grizzly Bears', 'Rhystic Study']);
  });
  it('Scourge of Fleets: each opposing creature with toughness at most its controller\'s Islands', () => {
    const scourge = card('Scourge of Fleets', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [scourge, card('Island', 'ai2'), card('Island', 'ai2'), card('Island', 'ai2')],
      aiBattlefield: [card('Grizzly Bears', 'ai'), card('Colossal Dreadmaw', 'ai')], ai3Battlefield: [card('Serra Angel', 'ai3')] });
    const trig = compileAbilities(scourge).find(a => a.kind === 'triggered');
    const done = applyMutations(s, toMutations(trig, { state: s, controller: 'ai2', sourceCard: scourge }), 'ai2', ctx);
    expect(names(done.aiBattlefield)).toEqual(['Colossal Dreadmaw']);
    expect(names(done.aiHand)).toEqual(['Grizzly Bears']);
    // Toughness 4 against three Islands: the Angel stays.
    expect(names(done.ai3Battlefield)).toEqual(['Serra Angel']);
    expect(names(done.ai2Battlefield)).toContain('Scourge of Fleets');
  });
});
