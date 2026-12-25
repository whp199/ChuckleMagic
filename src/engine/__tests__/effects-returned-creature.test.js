// What a card says around "return target creature card from your graveyard to
// the battlefield": which card it may be, how it enters and what happens to it
// afterwards. A hand-written entry returned the creature and dropped the rest.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, named, size, has, names, allowed, idOf } from './play-table.fixture';

describe('the creature a card brings back', () => {
  it('Whip of Erebos gives it haste and exiles it at the next end step', () => {
    const s = activate(table({ ai: { bf: ['Whip of Erebos'], gy: ['Hill Giant'] } }), 'Whip of Erebos', /return target creature card/i, { targets: ['Hill Giant'] });
    expect(has(s, 'Hill Giant', 'haste')).toBe(true);
    expect(s.delayedDepartures).toMatchObject([{ action: 'exile' }]);
  });
  it('Footsteps of the Goryo has it sacrificed then, and gives no haste', () => {
    const s = cast(table({ ai: { hand: ['Footsteps of the Goryo'], gy: ['Hill Giant'] } }), 'Footsteps of the Goryo', { targets: ['Hill Giant'] });
    expect(has(s, 'Hill Giant', 'haste')).toBe(false);
    expect(s.delayedDepartures).toMatchObject([{ action: 'sacrifice' }]);
  });
  // CR 122.6 — "with a -1/-1 counter on it": it enters with the counter.
  it('Persist gives it a -1/-1 counter, and takes no legendary creature', () => {
    const start = table({ ai: { hand: ['Persist'], gy: ['Hill Giant', 'Isamaru, Hound of Konda'] } });
    const s = cast(start, 'Persist', { targets: ['Hill Giant'] });
    expect([size(s, 'Hill Giant'), named(s, 'ai', 'Hill Giant')[0].counters]).toEqual(['2/2', { '-1/-1': 1 }]);
    const id = idOf(start, 'Persist'), at = n => ({ type: 'CAST_SPELL', cardId: id, targetCardId: idOf(start, n), targetCardIds: [idOf(start, n)] });
    expect([allowed(start, at('Hill Giant')), allowed(start, at('Isamaru, Hound of Konda'))]).toEqual([true, false]);
  });
  it('Defy Death adds two +1/+1 counters to an Angel only', () => {
    const start = table({ ai: { hand: ['Defy Death'], gy: ['Hill Giant', 'Serra Angel'] } });
    expect(size(cast(start, 'Defy Death', { targets: ['Serra Angel'] }), 'Serra Angel')).toBe('6/6');
    expect(size(cast(start, 'Defy Death', { targets: ['Hill Giant'] }), 'Hill Giant')).toBe('3/3');
  });
  // CR 118.4 — the life is lost by the caster; the amount is the card's mana value.
  it('Reanimate takes a creature card from any graveyard and costs its mana value in life', () => {
    const s = cast(table({ ai: { hand: ['Reanimate'] }, ai2: { gy: ['Serra Angel'] } }), 'Reanimate', { targets: ['Serra Angel'] });
    expect([names(s, 'ai', 'Battlefield'), s.aiLife, s.ai2Life]).toEqual([['Serra Angel'], 35, 40]);
  });
  // CR 110.2a — "under its owner's control": the ability's controller does not get it.
  it('Kenrith returns it to its owner', () => {
    const s = activate(table({ ai: { bf: ['Kenrith, the Returned King'] }, ai2: { gy: ['Hill Giant'] } }), 'Kenrith, the Returned King', /put target creature card from a graveyard/i, { targets: ['Hill Giant'] });
    expect([names(s, 'ai2', 'Battlefield'), names(s, 'ai', 'Battlefield')]).toEqual([['Hill Giant'], ['Kenrith, the Returned King']]);
  });
});

describe('haste for the turn', () => {
  // Entering's text; what is listed in `tempGrants` ends with the turn.
  it('is not haste for good', () => {
    const back = more => named(cast(table({ ai: { hand: [card('Exhume', 'ai', { rulesText: `Put a creature card from a graveyard onto the battlefield under your control. It gains haste${more}.` })], gy: ['Hill Giant'] } }), 'Exhume'), 'ai', 'Hill Giant')[0];
    const [turn, good] = [back(' until end of turn'), back('')];
    expect([turn.haste, turn.tempGrants, !!turn.putHaste, !!good.putHaste]).toEqual([true, ['haste'], false, true]);
  });
});

describe('every creature card at once', () => {
  it('Zombie Apocalypse returns the Zombies tapped, and then destroys all Humans', () => {
    const s = cast(table({ ai: { hand: ['Zombie Apocalypse'], bf: ['Kenrith, the Returned King'], gy: ['Diregraf Ghoul', 'Hill Giant', 'Diregraf Ghoul'] }, ai2: { gy: ['Diregraf Ghoul'], bf: ['Grizzly Bears'] } }), 'Zombie Apocalypse');
    expect([named(s, 'ai', 'Diregraf Ghoul').map(c => c.tapped), names(s, 'ai2', 'Battlefield')]).toEqual([[true, true], ['Grizzly Bears']]);
    expect(names(s, 'ai', 'Graveyard').sort()).toEqual(['Hill Giant', 'Kenrith, the Returned King', 'Zombie Apocalypse']);
  });
  it('Exhume has each player return one of their own', () => {
    const s = cast(table({ ai: { hand: ['Exhume'], gy: ['Hill Giant', 'Mind Stone'] }, ai2: { gy: ['Serra Angel'] }, ai3: { gy: ['Mind Stone'] } }), 'Exhume');
    expect(['ai', 'ai2', 'ai3'].map(x => names(s, x, 'Battlefield'))).toEqual([['Hill Giant'], ['Serra Angel'], []]);
  });
  it('Pyrrhic Revival returns everybody\'s creature cards with a -1/-1 counter', () => {
    const s = cast(table({ ai: { hand: ['Pyrrhic Revival'], gy: ['Hill Giant', 'Llanowar Elves'] }, ai2: { gy: ['Serra Angel'] } }), 'Pyrrhic Revival');
    expect([size(s, 'Hill Giant'), size(s, 'Serra Angel'), names(s, 'ai', 'Graveyard').sort()]).toEqual(['2/2', '3/3', ['Llanowar Elves', 'Pyrrhic Revival']]);
  });
});
