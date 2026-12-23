import { describe, it, expect } from 'vitest';
import { hiddenCardsIn, namesAny, namesOfCard, publicNamesIn, publicText, secretNames, withoutNames } from '../hiddenInfo';
import { faceDownObject } from '../../engine/faceDown';
import { bears, bolt, card, forest, fourSeatState, murder, swamp } from './seats-prompts.fixture';

const atraxa = (id, owner) => card(id, owner, "Atraxa, Praetors' Voice", 'Legendary Creature — Phyrexian Angel Horror');
const ring = (id, owner) => card(id, owner, 'Sol Ring', 'Artifact');
const one = (id, owner, name, over = {}) => card(id, owner, name, 'Sorcery', over);
const hold = (...cards) => fourSeatState({ ai2Hand: cards });

describe('names of a card', () => {
  it('reads each half of a two-part name and the short form of a legend', () => {
    expect(namesOfCard(card('x', 'ai', 'Wear // Tear', 'Instant'))).toEqual(['Wear // Tear', 'Wear', 'Tear']);
    expect(namesOfCard(atraxa('x', 'ai'))).toEqual(["Atraxa, Praetors' Voice", 'Atraxa']);
    // A short form that is an everyday word is not one.
    expect(namesOfCard(card('x', 'ai', 'Life, Interrupted', 'Legendary Creature'))).toEqual(['Life, Interrupted']);
  });
});

describe('a hidden name in a sentence becomes "a card"', () => {
  const masked = (text, ...names) => publicText(hold(...names.map((n, i) => (typeof n === 'string' ? one(`h${i}`, 'ai2', n) : n))), text);

  it('keeps the grammar around it', () => {
    expect(masked('Liliana holds a Sol Ring.', ring('r', 'ai2'))).toBe('Liliana holds a card.');
    expect(masked('She reveals "Sol Ring" and smiles.', ring('r', 'ai2'))).toBe('She reveals a card and smiles.');
    expect(masked('Sol Ring enters.', ring('r', 'ai2'))).toBe('A card enters.');
    expect(masked("Your Sol Ring's glow fades.", ring('r', 'ai2'))).toBe("Your card's glow fades.");
    expect(masked('Two Sol Rings wait.', ring('r', 'ai2'))).toBe('Two cards wait.');
    expect(masked('He takes an Esper Charm.', 'Esper Charm')).toBe('He takes a card.');
    expect(masked('Atraxa is coming, and so is Atraxa, Praetors\u2019 Voice!', atraxa('a', 'ai2'))).toBe('A card is coming, and so is a card!');
  });

  it('leaves everyday words alone', () => {
    const words = ['Shock', 'Opt', 'Terror', 'Fear', 'Exile', 'Sacrifice', 'Swords to Plowshares', 'Storm Crow', 'Life // Death', forest('f', 'ai2')];
    for (const line of [
      'The shock of it ripples through the crowd.', 'You may opt out of the draw.', 'Terror grips the table!', 'No fear.',
      'Exile that creature. Sacrifice nothing.', 'A forest of tokens rises; a storm gathers.', 'It is a matter of life and death.',
      'The Life total changes.', 'Shocked? So is everyone. Options remain.'
    ]) expect(masked(line, ...words)).toBe(line);
  });

  it('still reads them when they are written as a name', () => {
    expect(masked('He is sitting on Shock.', 'Shock')).toBe('He is sitting on a card.');
    expect(masked('Beware "Terror".', 'Terror')).toBe('Beware a card.');
    expect(masked('She drew a Forest.', forest('f', 'ai2'))).toBe('She drew a card.');
  });

  it('does not touch a card that is also face up somewhere', () => {
    const state = fourSeatState({ ai2Hand: [bears('h', 'ai2')], ai3Battlefield: [bears('b', 'ai3')] });
    expect(publicText(state, 'Grizzly Bears attack.')).toBe('Grizzly Bears attack.');
    expect(publicText(fourSeatState({ ai2Hand: [bears('h', 'ai2')] }), 'Grizzly Bears attack.')).toBe('A card attack.');
  });

  it('a persona at the table is not the planeswalker in a library', () => {
    const state = fourSeatState({ playerLibrary: [card('j', 'player', 'Jace, the Mind Sculptor', 'Legendary Planeswalker — Jace'), card('l', 'player', 'Liliana, the Last Hope', 'Legendary Planeswalker — Liliana')] });
    expect(publicText(state, 'Jace draws a card. Liliana waits.')).toBe('Jace draws a card. Liliana waits.');
    expect(publicText(state, 'Jace, the Mind Sculptor is on top.')).toBe('A card is on top.');
  });

  it('reads a name in lower case only from a writer who was shown the card', () => {
    expect(namesAny('the sol ring is his', ['Sol Ring'])).toBe(true);
    expect(namesAny('the sol ring is his', ['Sol Ring'], { strict: false })).toBe(false);
    expect(namesAny('a solring', ['Sol Ring'])).toBe(false);
    expect(withoutNames('the sol ring is his', ['Sol Ring'], { strict: true })).toBe('the card is his');
    expect(withoutNames('ADD_COUNTER: card Sol Ring is not on any battlefield', ['Sol Ring'])).toBe('ADD_COUNTER: a card is not on any battlefield');
    expect(withoutNames('discard Sol Ring, then the card "Sol Ring"', ['Sol Ring'])).toBe('discard a card, then the card');
  });
});

describe('what is hidden', () => {
  it('a hand, a library, a face-down exile, a face-down permanent and a face-down spell', () => {
    const state = fourSeatState({
      ai2Hand: [bolt('h', 'ai2')], ai3Library: [swamp('l', 'ai3')], playerExile: [murder('x', 'player'), { ...bears('fd', 'player'), faceDown: true }],
      aiBattlefield: [faceDownObject(atraxa('m', 'ai'), 'morph'), forest('b', 'ai')],
      stack: [{ instanceId: 's', controller: 'ai2', card: { ...ring('sr', 'ai2'), faceDown: true } }]
    });
    expect(hiddenCardsIn(state).map(h => [h.seat, h.zone, h.card.name])).toEqual([
      ['player', 'Exile', 'Grizzly Bears'], ['ai', 'Battlefield', "Atraxa, Praetors' Voice"], ['ai2', 'Hand', 'Lightning Bolt'], ['ai3', 'Library', 'Swamp'], ['ai2', 'stack', 'Sol Ring']
    ]);
    const known = publicNamesIn(state);
    expect(known.has('murder')).toBe(true);
    expect(known.has('forest')).toBe(true);
    ['grizzly bears', 'atraxa', 'lightning bolt', 'swamp', 'sol ring'].forEach(n => expect(known.has(n)).toBe(false));
  });

  it('a hand or a top card an effect keeps revealed is public; a private look at the top is not', () => {
    const board = (text) => ({ ai2Battlefield: [card('e', 'ai2', 'The Effect', 'Enchantment', { rulesText: text })], ai2Hand: [bolt('h', 'ai2')], ai2Library: [swamp('l1', 'ai2'), murder('l2', 'ai2')] });
    const names = (text) => hiddenCardsIn(fourSeatState(board(text))).map(h => h.card.name);
    expect(names('Play with your hand revealed.')).toEqual(['Swamp', 'Murder']);
    expect(names('Play with the top card of your library revealed.')).toEqual(['Lightning Bolt', 'Murder']);
    expect(names('You may look at the top card of your library any time.')).toEqual(['Lightning Bolt', 'Swamp', 'Murder']);
  });

  it('secretNames leaves out what everyone can read', () => {
    const state = fourSeatState({ playerGraveyard: [murder('g', 'player')] });
    expect(secretNames(state, [murder('h', 'ai'), ring('r', 'ai'), bolt('b', 'ai')], [bolt('b', 'ai')])).toEqual(['Sol Ring']);
  });
});
