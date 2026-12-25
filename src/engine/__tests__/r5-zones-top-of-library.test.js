// "If you cast a spell this way, pay life equal to its mana value rather than pay its mana cost": Bolas's
// Citadel from the top of the library, Valgavoth from exile (CR 118.9), and who may not cast from a library.
import { describe, it, expect } from 'vitest';
import { act, allowed, card, cast, idOf, settle, table, withPerson, zone } from './r5-zones.fixture';
import { castableFromExile, compileAbilities, ghostHandEntries, permissionLifeCost } from '../abilities';
import { topLifeChoice, withTopPermission } from '../libraryCasting';
import { respondableOptions } from '../priority';
import { viewFor } from '../mirror';
import { generateDummyActions } from '../../services/dummyAi';

const CITADEL = "Bolas's Citadel", VALGAVOTH = 'Valgavoth, Terror Eater';
const broke = (zones, over = {}) => ({ ...table(zones), aiManaPool: {}, playerManaPool: {}, ...over });
const top = s => s.aiLibrary[0].instanceId;
const castTop = (s, more = {}) => settle(act(s, { type: 'CAST_SPELL', cardId: top(s), ...more }));

describe("Bolas's Citadel", () => {
  const own = (lib, more = {}) => broke({ ai: { bf: [CITADEL], lib, ...more } });

  it('a spell costs its mana value in life and no mana, a land costs nothing', () => {
    const s = castTop(own(['Hill Giant', 'Forest', 'Shock']));
    expect([zone(s, 'ai', 'Battlefield'), s.aiLife, s.aiLibrary[0].name]).toEqual([[CITADEL, 'Hill Giant'], 36, 'Forest']);
    const land = act(s, { type: 'PLAY_LAND', cardId: top(s) });
    expect([zone(land, 'ai', 'Battlefield'), land.aiLife]).toEqual([[CITADEL, 'Hill Giant', 'Forest'], 36]);
    expect(land.aiBattlefield.some(c => c.castPermission || 'lifeForTop' in c)).toBe(false);
  });

  it('X is 0 (CR 107.3b), and more life than there is cannot be paid (CR 119.4)', () => {
    const blaze = castTop(own(['Blaze']), { targetCardId: 'ai2' });
    expect([blaze.aiLife, blaze.ai2Life]).toEqual([39, 40]);
    expect([4, 3].map(life => { const s = own(['Hill Giant'], { life }); return allowed(s, { type: 'CAST_SPELL', cardId: top(s) }); })).toEqual([true, false]);
  });

  it('only its controller, only the top card, only while it is there', () => {
    const s = broke({ ai: { bf: [CITADEL], lib: ['Hill Giant', 'Shivan Dragon'] }, ai2: { lib: ['Hill Giant'] } });
    expect(allowed(s, { type: 'CAST_SPELL', cardId: s.aiLibrary[1].instanceId })).toBe(false);
    const second = bf => { const t = broke({ ai: { bf: [CITADEL] }, ai2: { bf, lib: ['Hill Giant'] } }, { activePlayer: 'ai2', priorityPlayer: 'ai2' });
      return allowed(t, { type: 'CAST_SPELL', cardId: viewFor(t, 'ai2').aiLibrary[0].instanceId }, 'ai2'); };
    expect([second([]), second([CITADEL])]).toEqual([false, true]);
    expect(allowed({ ...s, aiBattlefield: [] }, { type: 'CAST_SPELL', cardId: top(s) })).toBe(false);
  });

  it('no second alternative cost (CR 118.9a)', () => {
    const s = { ...table({ ai: { bf: [CITADEL], lib: ['Mulldrifter'] } }) };
    expect([{}, { evoked: true }].map(more => allowed(s, { type: 'CAST_SPELL', cardId: top(s), ...more }))).toEqual([true, false]);
  });

  it('beside a permission for the mana cost its controller chooses', () => {
    const both = table({ player: { bf: [CITADEL, 'Future Sight'], lib: ['Hill Giant'] }, ai: { bf: [CITADEL, 'Future Sight'], lib: ['Hill Giant'] } });
    const s = withPerson(both), giant = s.playerLibrary[0];
    expect(topLifeChoice(s, giant, 'player')?.name).toBe(CITADEL);
    expect([true, false].map(lifeForTop => permissionLifeCost(withTopPermission(s, { ...giant, lifeForTop }, 'player'), s, 'player'))).toEqual([4, 0]);
    expect(topLifeChoice(withPerson(table({ player: { bf: [CITADEL], lib: ['Hill Giant'] } })), giant, 'player')).toBe(null);
    // A computer seat pays life while 10 is left, else mana.
    expect([40, 12].map(aiLife => { const t = castTop({ ...both, aiLife }); return [aiLife - t.aiLife, t.aiBattlefield.length]; })).toEqual([[4, 3], [0, 3]]);
  });

  it("a once-each-turn permission is not spent by a cast for life", () => {
    const s = castTop(table({ ai: { bf: [CITADEL, 'Assemble the Players'], lib: ['Llanowar Elves', 'Llanowar Elves'] } }));
    expect([s.aiLife, s.topCastsThisTurn || {}]).toEqual([39, {}]);
    const paid = castTop(table({ ai: { bf: ['Assemble the Players'], lib: ['Llanowar Elves', 'Llanowar Elves'] } }));
    expect(allowed(paid, { type: 'CAST_SPELL', cardId: top(paid) })).toBe(false);
  });

  it("the person's hand fan shows it, and the table waits for them with it", () => {
    const s = withPerson(broke({ player: { bf: [CITADEL], lib: ['Shock'] } }, { activePlayer: 'player', priorityPlayer: 'player' }));
    const [entry] = ghostHandEntries(s, 'player');
    expect([entry.zone, entry.card.castPermission.lifeForMana, castableFromExile(entry.card, s, 'player')]).toEqual(['library', true, true]);
    expect(respondableOptions(s, 'player').spells).toHaveLength(1);
    expect(respondableOptions({ ...s, playerLife: 0 }, 'player').spells).toHaveLength(0);
  });

  it('the practice seat uses it while 10 life is left', () => {
    expect([40, 12].map(life => generateDummyActions(own(['Hill Giant'], { life })).actions.filter(a => a.type === 'CAST_SPELL').length)).toEqual([1, 0]);
  });
});

it('Benjamin Sisko lets creature spells be cast from the top, for their mana cost', () => {
  const s = table({ ai: { bf: ['Benjamin Sisko, Besieged'], lib: ['Hill Giant', 'Shock'] } });
  const done = castTop(s);
  expect([zone(done, 'ai', 'Battlefield').at(-1), done.aiLife, allowed(done, { type: 'CAST_SPELL', cardId: top(done), targetCardId: 'ai2' })]).toEqual(['Hill Giant', 40, false]);
});

describe('who may not cast from a library', () => {
  it.each([['Drannith Magistrate', true], ["Grafdigger's Cage", true]])("an opponent's %s", (name) => {
    for (const source of [CITADEL, 'Future Sight', 'Mystic Forge']) {
      const s = other => table({ ai: { bf: [source], lib: ['Sol Ring'] }, ai2: { bf: other ? [name] : [] } });
      expect([true, false].map(other => allowed(s(other), { type: 'CAST_SPELL', cardId: top(s(other)) }) || castable(s(other)))).toEqual([false, true]);
    }
  });
  const castable = s => allowed(s, { type: 'CAST_SPELL', cardId: s.aiLibrary[0].instanceId });

  it('the Cage binds its controller too, the Magistrate does not, and a land may still be played', () => {
    const own = name => table({ ai: { bf: ['Future Sight', name], lib: ['Sol Ring'] } });
    expect(["Grafdigger's Cage", 'Drannith Magistrate'].map(name => castable(own(name)))).toEqual([false, true]);
    const s = table({ ai: { bf: ['Future Sight'], lib: ['Forest'] }, ai2: { bf: ['Drannith Magistrate', "Grafdigger's Cage"] } });
    expect(allowed(s, { type: 'PLAY_LAND', cardId: top(s) })).toBe(true);
  });
});

describe('Valgavoth, Terror Eater', () => {
  const board = (zones = {}, over) => table({ ai: { bf: [VALGAVOTH], hand: ['Murder'], ...zones.ai }, ai2: { bf: ['Hill Giant'], ...zones.ai2 } }, over);
  const giant = s => s.ai2Exile.find(c => c.name === 'Hill Giant');

  it('a creature that would die is exiled and may be played for its mana value in life', () => {
    const s = { ...cast(board(), 'Murder', { targets: ['Hill Giant'] }), aiManaPool: {} };
    const done = settle(act(s, { type: 'CAST_SPELL', cardId: giant(s).instanceId }));
    expect([zone(done, 'ai', 'Battlefield'), done.aiLife, zone(done, 'ai2', 'Exile')]).toEqual([[VALGAVOTH, 'Hill Giant'], 36, []]);
  });

  it('so may a land and a spell that were discarded', () => {
    let s = cast(board({ ai: { hand: ['Mind Rot'] }, ai2: { hand: ['Forest', 'Shock'] } }), 'Mind Rot', { targets: ['ai2'] });
    expect(zone(s, 'ai2', 'Exile').sort()).toEqual(['Forest', 'Shock']);
    s = act(s, { type: 'PLAY_LAND', cardId: idOf(s, 'Forest') });
    s = settle(act({ ...s, aiManaPool: {} }, { type: 'CAST_SPELL', cardId: idOf(s, 'Shock'), targetCardId: 'ai2' }));
    expect([zone(s, 'ai', 'Battlefield').at(-1), s.aiLife, s.ai2Life]).toEqual(['Forest', 39, 38]);
  });

  it("not on another player's turn, not by another player, not once it is gone or came back as a new object (CR 400.7)", () => {
    const s = cast(board(), 'Murder', { targets: ['Hill Giant'] }), c = giant(s);
    const may = (state, seat = 'ai') => castableFromExile(c, state, seat);
    expect([may(s), may({ ...s, activePlayer: 'ai2' }), may(s, 'ai2'), may({ ...s, aiBattlefield: [] }),
      may({ ...s, aiBattlefield: s.aiBattlefield.map(v => ({ ...v, enteredAt: 9999 })) })]).toEqual([true, false, false, false, false]);
  });

  it('a card its own controller controlled is not among them', () => {
    const s = cast(board({ ai: { bf: [VALGAVOTH, card('Shivan Dragon', 'ai2')] } }), 'Murder', { targets: ['Shivan Dragon'] });
    expect([zone(s, 'ai2', 'Graveyard'), zone(s, 'ai2', 'Exile')]).toEqual([['Shivan Dragon'], []]);
  });
});

it('the sentence about the price is no way to cast the permanent itself', () => {
  expect([CITADEL, VALGAVOTH].map(name => compileAbilities(card(name)).some(a => a.kind === 'altCast'))).toEqual([false, false]);
});
