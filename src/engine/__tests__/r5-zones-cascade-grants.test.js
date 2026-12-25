// "… spells you cast have cascade / ripple": the permanent gives the ability to the spell as it is cast
// (CR 702.85a, 702.60a). Only the spells its words name, and only its controller's.
import { describe, it, expect } from 'vitest';
import { act, actAs, announce, card, commandZone, settle, table, withPerson, zone } from './r5-zones.fixture';

const KARADOR = 'Karador, Ghost Chieftain', LIB = ['Forest', 'Shock', 'Forest'];
/** The abilities that went on the stack above the spell. */
const given = s => s.stack.filter(i => i.isTrigger).map(i => i.card.name);

describe('Flamekin Herald', () => {
  const chief = seat => card(KARADOR, seat, { isCommander: true });
  const board = (bf = ['Flamekin Herald'], seat = 'ai') => {
    const c = chief(seat);
    return { state: table({ [seat]: { bf, lib: LIB, hand: ['Hill Giant'] } }, { [`${seat}CommandZone`]: commandZone([c], true), activePlayer: seat, priorityPlayer: seat }), chief: c };
  };

  it.each(['ai', 'ai2'])('a commander cast from the command zone cascades (%s)', seat => {
    const cast = ({ state, chief: c }) => actAs(state, { type: 'CAST_SPELL', cardId: c.instanceId }, seat);
    expect([given(cast(board(undefined, seat))), given(cast(board([], seat)))]).toEqual([[`${KARADOR} Cascade`], []]);
  });

  it('it exiles down to a cheaper spell, which may be cast for nothing', () => {
    const { state, chief: c } = board();
    const s = settle(act(state, { type: 'CAST_SPELL', cardId: c.instanceId }));
    expect([zone(s, 'ai', 'Graveyard'), zone(s, 'ai', 'Library'), s.playerLife, zone(s, 'ai', 'Battlefield')]).toEqual([['Shock'], ['Forest', 'Forest'], 38, ['Flamekin Herald', KARADOR]]);
  });

  it("a commander in the hand counts, another spell and another player's commander do not", () => {
    const hand = table({ ai: { bf: ['Flamekin Herald'], hand: [chief('ai'), 'Hill Giant'], lib: LIB } });
    expect(given(announce(hand, 'ai', KARADOR))).toHaveLength(1);
    expect(given(announce(hand, 'ai', 'Hill Giant'))).toEqual([]);
    const other = table({ ai: { bf: ['Flamekin Herald'] }, ai2: { hand: [chief('ai2')], lib: LIB } });
    expect(given(announce(other, 'ai2', KARADOR))).toEqual([]);
  });
});

it('Maelstrom Nexus: the first spell of the turn only', () => {
  const s = table({ ai: { bf: ['Maelstrom Nexus'], hand: ['Hill Giant', 'Shivan Dragon'], lib: ['Forest', 'Forest'] } });
  const first = announce(s, 'ai', 'Hill Giant');
  expect([given(first), given(announce(settle(first), 'ai', 'Shivan Dragon'))]).toEqual([['Hill Giant Cascade'], []]);
});

it('Wild-Magic Sorcerer: the first spell cast from exile, not one from the hand', () => {
  const window = { by: 'ai', free: true };
  const s = table({ ai: { bf: ['Wild-Magic Sorcerer'], hand: ['Hill Giant'], lib: ['Forest', 'Forest'], ex: ['Hill Giant', 'Shivan Dragon'].map(n => card(n, 'ai', { castPermission: window })) } });
  const out = (t, name) => act(t, { type: 'CAST_SPELL', cardId: t.aiExile.find(c => c.name === name).instanceId });
  const first = out(s, 'Hill Giant');
  expect([given(announce(s, 'ai', 'Hill Giant')), given(first), given(out(settle(first), 'Shivan Dragon'))]).toEqual([[], ['Hill Giant Cascade'], []]);
});

it('Zhulodok, Void Gorger: twice for a colorless spell of mana value 7 or more from the hand', () => {
  const s = table({ ai: { bf: ['Zhulodok, Void Gorger'], hand: ['Ulamog, the Ceaseless Hunger', 'Wurmcoil Engine'], lib: LIB }, ai2: { bf: ['Forest', 'Island'] } });
  expect([given(announce(s, 'ai', 'Wurmcoil Engine')), given(announce(s, 'ai', 'Ulamog, the Ceaseless Hunger', { targetCardIds: s.ai2Battlefield.map(c => c.instanceId), targetCardId: s.ai2Battlefield[0].instanceId }))
    .filter(n => /Cascade/.test(n))]).toEqual([[], Array(2).fill('Ulamog, the Ceaseless Hunger Cascade')]);
});

it('Thrumming Stone: every spell has ripple 4, and the same name is offered', () => {
  const s = table({ ai: { bf: ['Thrumming Stone'], hand: ['Hill Giant'], lib: ['Forest', 'Hill Giant', 'Shock', 'Forest', 'Hill Giant'] } });
  const cast = announce(s, 'ai', 'Hill Giant');
  expect(given(cast)).toEqual(['Hill Giant Ripple 4']);
  const done = settle(cast);
  expect([zone(done, 'ai', 'Battlefield'), zone(done, 'ai', 'Library').sort()]).toEqual([['Thrumming Stone', 'Hill Giant', 'Hill Giant', 'Hill Giant'], ['Forest', 'Forest', 'Shock']]);
  const asked = settle(announce(withPerson(table({ player: { bf: ['Thrumming Stone'], hand: ['Hill Giant'], lib: ['Hill Giant'] } })), 'player', 'Hill Giant'));
  expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player', resumeKey: 'rippleMay' });
});
