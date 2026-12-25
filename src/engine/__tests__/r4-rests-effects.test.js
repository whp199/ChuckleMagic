// Single instructions that were skipped, done in the wrong order, or not offered to a person.
import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ResolutionChoiceModal from '../../components/ResolutionChoiceModal';
import { activatableAbilities, compileAbilities } from '../abilities';
import { solveManaPayment, parseManaCost } from '../../services/rules';
import { activate, answer, card, human, names, resolveSpell, table } from './r4-rests-table.fixture';

const zone = (s, seat, z) => names(s, seat, z).sort();

describe('Unhinge: "Target player discards a card. / Draw a card." (CR 608.2c, in the order written)', () => {
  const setup = () => table({ player: { hand: ['Unhinge', 'Murder', 'Shock'], lib: ['Forest', 'Island'] }, ai: { hand: ['Opt', 'Divination'], lib: ['Plains'] } });
  it('a person who names themselves chooses the discard before the draw', () => {
    const s = resolveSpell(human(setup(), 'player'), 'Unhinge', { targetCardId: 'player' }, 'player');
    expect(s.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1, thenMutations: [{ type: 'DRAW_CARDS', controller: 'player' }] });
    expect(zone(s, 'player', 'Hand')).toEqual(['Murder', 'Shock']); // nothing drawn yet
  });
  it('aimed at a computer seat the draw follows at once', () => {
    const s = resolveSpell(human(setup(), 'player'), 'Unhinge', { targetCardId: 'ai' }, 'player');
    expect([s.pendingDiscardRequest ?? null, s.playerHand.length, s.aiHand.length]).toEqual([null, 3, 1]);
  });
});

describe('Dina\'s Guidance: "put it into your hand or graveyard"', () => {
  const setup = () => table({ player: { hand: ['Dina\'s Guidance'], lib: ['Hill Giant', 'Forest', 'Serra Angel', 'Murder'] } });
  const found = () => {
    const s = resolveSpell(human(setup(), 'player'), 'Dina\'s Guidance', {}, 'player');
    expect(s.pendingResolutionChoice.cards.map(c => c.name).sort()).toEqual(['Hill Giant', 'Serra Angel']);
    return answer(s, [s.pendingResolutionChoice.cards.find(c => c.name === 'Hill Giant').instanceId]);
  };
  it('the person says where the card goes once it is found', () => {
    const s = found();
    expect(s.pendingResolutionChoice.labels).toEqual(['Put it into your hand', 'Put it into your graveyard']);
    expect(zone(answer(s, 0), 'player', 'Hand')).toEqual(['Hill Giant']);
    const buried = answer(s, 1);
    expect([zone(buried, 'player', 'Hand'), zone(buried, 'player', 'Graveyard')]).toEqual([[], ['Dina\'s Guidance', 'Hill Giant']]);
  });
  it('finding nothing asks nothing more', () => {
    const s = answer(resolveSpell(human(setup(), 'player'), 'Dina\'s Guidance', {}, 'player'), []);
    expect([s.pendingResolutionChoice ?? null, zone(s, 'player', 'Hand'), s.playerLibrary.length]).toEqual([null, [], 4]);
  });
  it('a computer seat keeps it', () => expect(zone(resolveSpell(setup(), 'Dina\'s Guidance', {}, 'player'), 'player', 'Hand')).toHaveLength(1));
});

describe('"Add {U}, {B}, or {R}" is a mana ability, whatever it costs (CR 605.1a)', () => {
  it('Crypt of the Eternals: read, and used by a payment', () => {
    const crypt = card('Crypt of the Eternals', 'player'), wastes = card('Wastes', 'player');
    expect(compileAbilities(crypt).filter(a => a.kind === 'mana').map(a => a.effects[0].choice || a.effects[0].produces)).toEqual(['{C}', ['{U}', '{B}', '{R}']]);
    expect(activatableAbilities(crypt)).toEqual([]); // no entry of its own that the game would then not read
    const pay = (cost, sources) => solveManaPayment(parseManaCost(cost), {}, sources, 0, { battlefield: sources }).ok;
    expect([pay('{R}', [crypt, wastes]), pay('{G}', [crypt, wastes]), pay('{R}', [crypt])]).toEqual([true, false, false]);
  });
  it('Mardu Devotee: once each turn', () => {
    const s = table({ ai: { bf: ['Mardu Devotee'] } }, {});
    const before = Object.values(s.aiManaPool).reduce((a, b) => a + b), once = activate(s, 'Mardu Devotee', /^\{1\}: Add/);
    expect(once.unread).toBeUndefined();
    expect(Object.values(once.aiManaPool).reduce((a, b) => a + b)).toBe(before); // one paid, one made
    expect(['R', 'W', 'B'].reduce((n, c) => n + once.aiManaPool[c] - s.aiManaPool[c], 0)).toBeGreaterThanOrEqual(0);
    expect(() => activate(once, 'Mardu Devotee', /^\{1\}: Add/)).toThrow(/only once each turn/);
  });
});

describe('Slaughter the Strong: "with total power 4 or less"', () => {
  const asked = () => resolveSpell(human(table({ player: { bf: ['Hill Giant', 'Serra Angel', 'Llanowar Elves'], hand: ['Slaughter the Strong'] }, ai: { bf: ['Shivan Dragon', 'Grizzly Bears'] } }), 'player'),
    'Slaughter the Strong', {}, 'player');
  it('the window is told the cap and each creature\'s power, and says so', () => {
    const req = asked().pendingResolutionChoice;
    expect([req.totalPowerMax, req.cards.map((c, i) => [c.name, req.powers[i]])]).toEqual([4, [['Hill Giant', 3], ['Serra Angel', 4], ['Llanowar Elves', 1]]]);
    const html = renderToStaticMarkup(createElement(ResolutionChoiceModal, { request: req, onAnswer: () => {} }));
    expect(html).toContain('with total power 4 or less');
    expect(html).toContain('0/4 power chosen');
  });
  it('an allowed choice is kept and the rest is sacrificed', () => {
    const s = asked(), id = n => s.playerBattlefield.find(c => c.name === n).instanceId;
    const after = answer(s, [id('Hill Giant'), id('Llanowar Elves')]);
    expect([zone(after, 'player', 'Battlefield'), zone(after, 'ai', 'Battlefield')]).toEqual([['Hill Giant', 'Llanowar Elves'], ['Grizzly Bears']]);
    expect(answer(s, [id('Hill Giant'), id('Serra Angel')]).pendingResolutionChoice).toBeTruthy(); // seven power: asked again
  });
});

describe('Bubbling Cauldron with a Festering Newt', () => {
  // The Newt's own trigger is not read by the engine and waits for a hand; here the Newt has lost its text, not its name.
  const newt = () => card('Festering Newt', 'ai', { rulesText: '' });
  it('each opponent loses 4 life and you gain the life lost', () => {
    const s = activate(table({ ai: { bf: ['Bubbling Cauldron', newt()] } }), 'Bubbling Cauldron', /Festering Newt/);
    expect(['player', 'ai', 'ai2', 'ai3'].map(x => s[`${x}Life`])).toEqual([36, 52, 36, 36]);
  });
  it('and no other creature will do', () =>
    expect(() => activate(table({ ai: { bf: ['Bubbling Cauldron', 'Hill Giant'] } }), 'Bubbling Cauldron', /Festering Newt/)).toThrow(/refused/));
  it('the first ability takes any creature', () =>
    expect(activate(table({ ai: { bf: ['Bubbling Cauldron', 'Hill Giant'] } }), 'Bubbling Cauldron', /^\{1\}, \{T\}, Sacrifice a creature:/).aiLife).toBe(44));
});
