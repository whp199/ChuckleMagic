import { describe, it, expect } from 'vitest';
import { extractCardProperties } from '../../services/scryfall';

// Each card as the card service sends it: its `keywords` also name what the
// text only speaks of.
const own = (name, type, keywords, text, more = {}) => extractCardProperties({ name, type_line: type, keywords, oracle_text: text, ...more }).keywords;

describe('a card has the keywords of its own keyword lines (CR 702.1)', () => {
  it.each([
    ['Angelic Skirmisher', ['Flying', 'Vigilance'], ['Flying'], 'Flying\nAt the beginning of each combat, choose first strike, vigilance, or lifelink. Creatures you control gain that ability until end of turn.'],
    ['Reluctant Role Model', ['Lifelink', 'Survival'], ['Survival'], 'Survival — At the beginning of your second main phase, if this creature is tapped, put a flying, lifelink, or +1/+1 counter on it.\nWhenever this creature or another creature you control dies, if it had counters on it, put those counters on up to one target creature.'],
    ['Goddric, Cloaked Reveler', ['Haste', 'Flying', 'Celebration'], ['Haste', 'Celebration'], 'Haste\nCelebration — As long as two or more nonland permanents entered the battlefield under your control this turn, Goddric is a Dragon with base power and toughness 4/4, flying, and "{R}: Dragons you control get +1/+0 until end of turn." (He loses all other creature types.)']
  ])('%s', (name, all, had, text) => expect(own(name, 'Creature — Human', all, text)).toEqual(had));
  it('keeps those that a line lists, first or last', () => {
    expect(own('Serra Angel', 'Creature — Angel', ['Flying', 'Vigilance'], 'Flying, vigilance')).toEqual(['Flying', 'Vigilance']);
    expect(own('Baneslayer Angel', 'Creature — Angel', ['Flying', 'First strike', 'Lifelink', 'Protection'], 'Flying, first strike, lifelink, protection from Demons and from Dragons')).toEqual(['Flying', 'First strike', 'Lifelink', 'Protection']);
    expect(own('Dragonlord Ojutai', 'Creature — Elder Dragon', ['Flying', 'Hexproof'], 'Flying\nDragonlord Ojutai has hexproof as long as it\'s untapped.\nWhenever Dragonlord Ojutai deals combat damage to a player, look at the top three cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order.')).toContain('Flying');
  });
  it('Peter Parker does not reach: the Spider he makes does', () => {
    const { keywords } = extractCardProperties({ name: 'Peter Parker // Amazing Spider-Man', layout: 'modal_dfc', keywords: ['Vigilance', 'Reach'], type_line: 'Legendary Creature — Human Scientist Hero // Legendary Creature — Spider Human Hero', card_faces: [
      { name: 'Peter Parker', mana_cost: '{1}{W}', type_line: 'Legendary Creature — Human Scientist Hero', power: '0', toughness: '1', oracle_text: 'When Peter Parker enters, create a 2/1 green Spider creature token with reach.\n{1}{G}{W}{U}: Transform Peter Parker. Activate only as a sorcery.' },
      { name: 'Amazing Spider-Man', mana_cost: '{1}{G}{W}{U}', type_line: 'Legendary Creature — Spider Human Hero', power: '4', toughness: '4', oracle_text: 'Vigilance, reach\nEach legendary spell you cast that\'s one or more colors has web-slinging {G}{W}{U}.' }] });
    expect(keywords).toEqual([]);
  });
});
