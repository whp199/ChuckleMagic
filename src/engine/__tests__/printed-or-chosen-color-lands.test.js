// "{T}: Add {U} or one mana of the chosen color." with "choose a color other
// than blue": the Thriving lands and the Gates that say so made only the
// chosen colour, and offered their own as a choice.
import { describe, it, expect } from 'vitest';
import { asEntersChoice, defaultAsEntersAnswer } from '../asEnters';
import { enterBattlefield } from '../mutations';
import { getManaProduction, parseManaCost, solveManaPayment } from '../../services/rules';

const WORD = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
const NAME = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
const LANDS = [
  ['Thriving Heath', 'W'], ['Thriving Isle', 'U'], ['Thriving Moor', 'B'], ['Thriving Bluff', 'R'], ['Thriving Grove', 'G'],
  ['Citadel Gate', 'W'], ['Sea Gate', 'U'], ['Black Dragon Gate', 'B'], ['Cliffgate', 'R'], ['Manor Gate', 'G']
];
const land = (name, printed, over = {}) => ({
  instanceId: name, name, typeLine: /Gate$/.test(name) || name === 'Cliffgate' ? 'Land — Gate' : 'Land', manaCost: '', tapped: false, counters: {},
  rulesText: /^Thriving/.test(name)
    ? `This land enters tapped. As it enters, choose a color other than ${WORD[printed]}.\n{T}: Add {${printed}} or one mana of the chosen color.`
    : `This land enters tapped.\nAs this land enters, choose a color other than ${WORD[printed]}.\n{T}: Add {${printed}} or one mana of the chosen color.`, ...over
});
const table = (over = {}) => ({
  turnNumber: 3, activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', stack: [], logHistory: [], playerLife: 40, aiLife: 40,
  ...Object.fromEntries(['player', 'ai'].flatMap(s => ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'].map(z => [s + z, []]))), ...over
});
const EMPTY = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
const makes = (card) => (getManaProduction(card, { battlefield: [card] })?.options || []).map(o => Object.keys(o.bundle).filter(c => o.bundle[c] > 0).join('')).sort();
const pays = (card, cost) => solveManaPayment(parseManaCost(cost), EMPTY, [card], 0, { state: table({ playerBattlefield: [card] }), seat: 'player', side: 'player' }).ok;

describe.each(LANDS)('%s', (name, printed) => {
  const others = Object.keys(WORD).filter(c => c !== printed);

  it('makes its printed colour and the chosen one, and no other', () => {
    for (const chosen of others) {
      const card = land(name, printed, { chosenColor: NAME[chosen] });
      expect(makes(card)).toEqual([printed, chosen].sort());
      expect([pays(card, `{${printed}}`), pays(card, `{${chosen}}`)]).toEqual([true, true]);
      expect(pays(card, `{${others.find(c => c !== chosen)}}`)).toBe(false);
    }
    // One made before the choice was limited, and one with no choice on it.
    expect(makes(land(name, printed, { chosenColor: NAME[printed] }))).toEqual([printed]);
    expect(makes(land(name, printed))).toEqual([printed]);
  });

  it('may choose any colour but its own', () => {
    expect(asEntersChoice(land(name, printed))).toEqual({ kind: 'color', options: ['White', 'Blue', 'Black', 'Red', 'Green'].filter(c => c !== NAME[printed]) });
    // A hand full of its own colour, and a little of another.
    const spells = [printed, printed, printed, others[2]].map((c, i) => ({ instanceId: `s${i}`, name: `Spell ${i}`, typeLine: 'Instant', manaCost: `{${c}}` }));
    const entered = enterBattlefield(table({ aiHand: spells }), land(name, printed), 'ai', {}).aiBattlefield[0];
    expect([entered.chosenColor, entered.tapped]).toEqual([NAME[others[2]], true]);
    const blank = enterBattlefield(table(), land(name, printed), 'ai', {}).aiBattlefield[0];
    expect(others.map(c => NAME[c])).toContain(blank.chosenColor);
  });
});

it('the player is offered every colour but the printed one', () => {
  const entered = enterBattlefield(table(), land('Thriving Isle', 'U'), 'player', {});
  expect(entered.pendingAsEntersChoice).toMatchObject({ kind: 'color', options: ['White', 'Black', 'Red', 'Green'] });
});

it('a free choice of colour still has all five, and defaults as before', () => {
  const banner = { name: 'Heraldic Banner', typeLine: 'Artifact', rulesText: 'As this artifact enters, choose a color.\n{T}: Add one mana of the chosen color.' };
  expect(asEntersChoice(banner)).toEqual({ kind: 'color' });
  expect(defaultAsEntersAnswer(table(), 'ai', { kind: 'color' })).toBe('Green');
  expect(makes({ ...banner, instanceId: 'b', chosenColor: 'Blue' })).toEqual(['U']);
  expect(makes({ ...banner, instanceId: 'b' })).toEqual([]);
});
