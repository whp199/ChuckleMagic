// A modal spell does the modes chosen as it was cast, and only those (CR 700.2,
// 601.2b), one after another in the printed order (CR 608.2c).
import { describe, it, expect } from 'vitest';
import { card, table, cast, allowed, idOf, named, names, size, human, resolveSpell } from './play-table.fixture';
import { compileAbilities, soleModalClause, modalTargetSpecs } from '../abilities';
import { getEffectTargetSpec, matchEffect } from '../effects';
import { cardColors } from '../colors';
import { isUnreadSpell } from '../unreadEffects';

const both = (state, name, modes, targets) => cast(state, name, { chosenModes: modes, ...(targets ? { targets } : {}) });

describe('the chosen modes are the ones that happen', () => {
  it('Austere Command destroys what its two modes name', () => {
    const board = () => table({ ai: { hand: ['Austere Command'], bf: ['Sol Ring', 'Grizzly Bears'] }, ai2: { bf: ['Serra Angel', 'Glorious Anthem'] } });
    const left = modes => { const s = both(board(), 'Austere Command', modes); return [...names(s, 'ai', 'Battlefield'), ...names(s, 'ai2', 'Battlefield')]; };
    expect(left([0, 1])).toEqual(['Grizzly Bears', 'Serra Angel']);
    expect(left([2, 3])).toEqual(['Sol Ring', 'Glorious Anthem']);
    expect(left([0, 3])).toEqual(['Grizzly Bears', 'Glorious Anthem']);
  });

  it("Kolaghan's Command returns a creature card and destroys an artifact", () => {
    const s = both(table({ ai: { hand: ["Kolaghan's Command"], gy: ['Grizzly Bears', 'Forest'] }, ai2: { bf: ['Sol Ring'] } }), "Kolaghan's Command", [0, 2], ['Grizzly Bears', 'Sol Ring']);
    expect([names(s, 'ai', 'Hand'), names(s, 'ai2', 'Graveyard')]).toEqual([['Grizzly Bears'], ['Sol Ring']]);
    // Only a creature card of the caster's own graveyard.
    const wrong = table({ ai: { hand: ["Kolaghan's Command"], gy: ['Forest'] }, ai2: { gy: ['Serra Angel'], bf: ['Sol Ring'] } });
    const at = name => ({ type: 'CAST_SPELL', cardId: wrong.aiHand[0].instanceId, chosenModes: [0, 2], targetCardIds: [idOf(wrong, name), idOf(wrong, 'Sol Ring')] });
    expect([allowed(wrong, at('Forest')), allowed(wrong, at('Serra Angel'))]).toEqual([false, false]);
  });

  it("Titania's Command searches after what is printed before it, and before what is printed behind it", () => {
    const first = both(table({ ai: { hand: ["Titania's Command"], lib: ['Forest', 'Island'], life: 20 }, ai2: { gy: ['Forest', 'Serra Angel'] } }), "Titania's Command", [0, 1], ['ai2']);
    expect([first.aiLife, names(first, 'ai2', 'Exile').length, first.aiBattlefield.map(c => [c.name, c.tapped])]).toEqual([22, 2, [['Forest', true], ['Island', true]]]);
    const later = both(table({ ai: { hand: ["Titania's Command"], bf: ['Grizzly Bears'], lib: ['Forest'] } }), "Titania's Command", [2, 3]);
    expect(later.aiBattlefield.map(c => size(later, c))).toEqual(['4/4', '4/4', '4/4']);
  });

  it("a person's search mode is asked for, and the other mode waits behind it", () => {
    const state = human(table({ player: { hand: ["Titania's Command"], lib: ['Forest', 'Sol Ring'] } }, { activePlayer: 'player' }), 'player');
    const s = resolveSpell(state, "Titania's Command", { chosenModes: [1, 2] }, 'player');
    expect(s.pendingResolutionChoice).toMatchObject({ who: 'player', kind: 'cards', min: 0, max: 1 });
    expect([s.pendingResolutionChoice.cards.map(c => c.name), names(s, 'player', 'Battlefield')]).toEqual([['Forest'], []]);
  });

  it('Settle Beyond Reality returns the exiled creature, the other stays away', () => {
    const s = both(table({ ai: { hand: ['Settle Beyond Reality'], bf: [card('Grizzly Bears', 'ai', { counters: { '+1/+1': 2 } })] }, ai2: { bf: ['Serra Angel'] } }), 'Settle Beyond Reality', [0, 1], ['Serra Angel', 'Grizzly Bears']);
    expect([size(s, 'Grizzly Bears'), names(s, 'ai2', 'Exile'), names(s, 'ai', 'Exile')]).toEqual(['2/2', ['Serra Angel'], []]);
  });

  it('a mode may be chosen three times (CR 700.2d), a search among them', () => {
    const modal = soleModalClause(card('Verdant Confluence'));
    const at = printed => modal.modes.map((m, i) => (m.repeatOf === printed ? i : -1)).filter(i => i >= 0);
    const s = both(table({ ai: { hand: ['Verdant Confluence'], bf: ['Grizzly Bears'], lib: ['Forest', 'Mountain', 'Sol Ring'] } }), 'Verdant Confluence', [at(0)[0], at(2)[0], at(2)[1]], ['Grizzly Bears']);
    expect([size(s, 'Grizzly Bears'), names(s, 'ai', 'Battlefield').sort(), names(s, 'ai', 'Library')]).toEqual(['4/4', ['Forest', 'Grizzly Bears', 'Mountain'], ['Sol Ring']]);
  });

  it("Planewide Celebration's Citizen is of every colour", () => {
    const modal = soleModalClause(card('Planewide Celebration'));
    const s = both(table({ ai: { hand: ['Planewide Celebration'], life: 20 } }), 'Planewide Celebration', modal.modes.map((m, i) => (m.repeatOf === 0 && i < 1) || m.repeatOf === 3 ? i : -1).filter(i => i >= 0).slice(0, 4));
    expect([[...cardColors(s.aiBattlefield[0])].length, size(s, s.aiBattlefield[0]), s.aiLife]).toEqual([5, '2/2', 32]);
  });

  it('two target cards, and a cap on power', () => {
    const march = () => table({ ai: { hand: ['March of the Drowned', 'Graceful Restoration'], gy: [card('Hill Giant', 'ai', { typeLine: 'Creature — Giant Pirate' }), card('Grizzly Bears', 'ai', { typeLine: 'Creature — Bear Pirate' })] } });
    expect(names(both(march(), 'March of the Drowned', [1], ['Hill Giant', 'Grizzly Bears']), 'ai', 'Hand')).toEqual(['Graceful Restoration', 'Hill Giant', 'Grizzly Bears']);
    expect(() => both(march(), 'March of the Drowned', [1], ['Hill Giant'])).toThrow();
    expect(names(both(march(), 'Graceful Restoration', [1], ['Grizzly Bears']), 'ai', 'Battlefield')).toEqual(['Grizzly Bears']);
    expect(() => both(march(), 'Graceful Restoration', [1], ['Hill Giant'])).toThrow();
    const grown = both(march(), 'Graceful Restoration', [0], ['Hill Giant']);
    expect(size(grown, 'Hill Giant')).toBe('4/4');
  });

  it('a modal spell with a mode nobody reads is refused whole, never played as its one readable mode', () => {
    const unbury = card('Unbury');
    expect([soleModalClause(unbury), matchEffect(unbury), getEffectTargetSpec(unbury), modalTargetSpecs(unbury)]).toEqual([null, null, null, null]);
    expect(isUnreadSpell(unbury)).toBe(true);
  });
});

describe('Entish Restoration', () => {
  it('finds a third land with a creature of power 4 or greater', () => {
    const found = bf => { const s = cast(table({ ai: { hand: ['Entish Restoration'], bf: ['Gruul Guildgate', ...bf], lib: ['Forest', 'Forest', 'Forest', 'Sol Ring'] } }), 'Entish Restoration');
      return [named(s, 'ai', 'Forest').length, names(s, 'ai', 'Graveyard').sort()]; };
    expect(found([card('Grizzly Bears', 'ai', { counters: { '+1/+1': 2 } })])).toEqual([3, ['Entish Restoration', 'Gruul Guildgate']]);
    expect(found(['Grizzly Bears'])).toEqual([2, ['Entish Restoration', 'Gruul Guildgate']]);
  });
});

describe('a mode with one or two targets', () => {
  // CR 601.2c — "one or two targets": not none, and not the same one twice.
  it('Prismari Charm deals 1 damage to each of one or two targets', () => {
    const board = table({ ai: { hand: ['Prismari Charm', 'Storm of Steel'] }, ai2: { bf: ['Craw Wurm', 'Hill Giant'] } });
    const hit = targets => named(cast(board, 'Prismari Charm', { chosenModes: [1], targets }), 'ai2', 'Hill Giant')[0].damageMarked || 0;
    expect([hit(['Craw Wurm', 'Hill Giant']), hit(['Hill Giant'])]).toEqual([1, 1]);
    expect(() => hit([])).toThrow(/target/);
    expect(compileAbilities(card('Storm of Steel'))[0].effects[0]).toMatchObject({ min: 1, max: 2, anyTarget: true, amounts: [2, 2] });
  });
});
