// A roll on a table: every row does what it says (CR 706).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { table, card, cast, human, names, named, size, has, settle, answer, SEATS } from './r3-cards-table.fixture';
import { compileAbilities, diceTable } from '../abilities';
import { emitEvent } from '../events';

afterEach(() => vi.restoreAllMocks());
/** The next d20 shows `face`. */
const face = n => vi.spyOn(Math, 'random').mockReturnValue((n - 0.5) / 20);

describe('Lightfoot Rogue', () => {
  it.each([[9, '2/1', true, false], [10, '3/1', true, false], [19, '3/1', true, false], [20, '5/1', true, true]])('a %s', (roll, shape, deathtouch, firstStrike) => {
    face(roll);
    const s = table({ ai: { bf: ['Lightfoot Rogue'] } }), rogue = s.aiBattlefield[0];
    const after = settle(emitEvent({ ...s, currentPhase: 'declareAttackers' }, { type: 'attack', controller: 'ai', subject: rogue, payload: { defender: 'player' } }, {}).state);
    expect([size(after, 'Lightfoot Rogue'), has(after, 'Lightfoot Rogue', 'deathtouch'), has(after, 'Lightfoot Rogue', 'first strike')]).toEqual([shape, deathtouch, firstStrike]);
  });
});

describe('Mathise, Surge Channeler', () => {
  const LIB = ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'];
  const board = hand => table({ ...Object.fromEntries(SEATS.map(x => [x, { lib: LIB }])), ai: { bf: ['Mathise, Surge Channeler'], hand, lib: LIB } });
  const drawn = s => SEATS.map(x => names(s, x, 'Hand').length);

  // Divination draws two for its caster (`ai`, the second of SEATS).
  it.each([[9, [1, 3, 1, 1]], [10, [0, 3, 0, 0]], [19, [0, 3, 0, 0]], [20, [0, 4, 0, 0]]])('a %s', (roll, cards) => {
    face(roll);
    expect(drawn(cast(board(['Divination']), 'Divination'))).toEqual(cards);
  });

  it('rolls for no spell of mana value 2 or less', () => {
    face(10);
    expect(drawn(cast(board(['Shock']), 'Shock', { targets: ['player'] }))).toEqual([0, 0, 0, 0]);
  });

  it('a person chooses the new target of the copy', () => {
    face(20);
    const s = human(board(['Murder']), 'ai');
    s.ai2Battlefield = [card('Hill Giant', 'ai2'), card('Grizzly Bears', 'ai2')];
    const asked = cast(s, 'Murder', { targets: ['Hill Giant'] });
    const q = asked.pendingResolutionChoice;
    expect(q?.controller).toBe('ai');
    const done = answer(asked, q.labels.findIndex(l => /^Target Grizzly Bears/.test(l)));
    expect(names(done, 'ai2', 'Graveyard').sort()).toEqual(['Grizzly Bears', 'Hill Giant']);
  });

  it('a row that copies a spell needs a roll made for casting one', () => {
    const over = { rulesText: 'Whenever this creature attacks, roll a d20.\n1—19 | You draw a card.\n20 | Copy that spell.' };
    expect(diceTable(card('Mathise, Surge Channeler', 'ai', over))).toBeNull();
  });
});

describe('a target chosen at random', () => {
  it('is not left to a player to choose (Scab-Clan Giant is refused)', () => {
    const read = text => compileAbilities(card('Scab-Clan Giant', 'ai', text ? { rulesText: text } : {})).flatMap(a => a.effects).map(e => e.kind);
    expect(read()).toEqual(['unparsed']);
    expect(read('When this creature enters, it fights target creature an opponent controls.')).toEqual(['fight']);
  });
  it('leaves nothing done as it enters', () => {
    const s = cast(table({ ai: { hand: ['Scab-Clan Giant'] }, player: { bf: ['Hill Giant'] } }), 'Scab-Clan Giant');
    expect([named(s, 'player', 'Hill Giant').length, named(s, 'ai', 'Scab-Clan Giant').length]).toEqual([1, 1]);
  });
});
