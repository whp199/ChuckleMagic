// "Enters with …" counters whose number is counted (CR 614.1c, 614.12), and a
// keyword that says so without its reminder. The article of "a +1/+1 counter
// on it for each …" used to be read as the number one.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, act, named, names, size, line } from './play-table.fixture';
import { entryCountOf, entryIfOf } from '../mutations';

const countersOn = (s, name) => named(s, 'ai', name)[0]?.counters;

describe('a permanent enters with as many counters as its text counts', () => {
  it('Golgari Grave-Troll: one for each creature card in its controller\'s graveyard', () => {
    const s = cast(table({ ai: { hand: ['Golgari Grave-Troll'], gy: ['Grizzly Bears', 'Hill Giant', 'Opt'] }, ai2: { gy: ['Grizzly Bears'] } }), 'Golgari Grave-Troll');
    expect(countersOn(s, 'Golgari Grave-Troll')).toEqual({ '+1/+1': 2 });
  });
  it('… none at an empty graveyard, and the 0/0 dies', () => {
    const s = cast(table({ ai: { hand: ['Golgari Grave-Troll'], gy: ['Opt'] } }), 'Golgari Grave-Troll');
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai', 'Graveyard')]).toEqual([[], ['Opt', 'Golgari Grave-Troll']]);
  });
  // CR 614.12 — how it enters is settled before it leaves the graveyard, so it
  // is one of the cards counted.
  it('… and itself when it comes from that graveyard', () => {
    const s = cast(table({ ai: { hand: ['Reanimate'], gy: ['Golgari Grave-Troll', 'Grizzly Bears'] } }), 'Reanimate', { targets: ['Golgari Grave-Troll'] });
    expect(countersOn(s, 'Golgari Grave-Troll')).toEqual({ '+1/+1': 2 });
  });
  it('Diregraf Colossus counts the Zombie cards only', () => {
    const s = cast(table({ ai: { hand: ['Diregraf Colossus'], gy: ['Diregraf Ghoul', 'Grizzly Bears'] } }), 'Diregraf Colossus');
    expect(size(s, 'Diregraf Colossus')).toBe('3/3');
  });
  it('Joraga Warcaller: one for each time it was kicked', () => {
    expect(countersOn(cast(table({ ai: { hand: ['Joraga Warcaller'] } }), 'Joraga Warcaller', { timesKicked: 2 }), 'Joraga Warcaller')).toEqual({ '+1/+1': 2 });
  });
  it('a number nobody can count is no number: Thief of Blood is not read', () => {
    expect([entryCountOf(card('Golgari Grave-Troll')), entryCountOf(card('Thief of Blood'))]).toEqual([expect.objectContaining({ type: '+1/+1', per: 1 }), null]);
  });
  // CR 702.43a — modular, printed on a land without its reminder.
  it('Power Depot enters tapped with its modular counter', () => {
    const start = table({ ai: { hand: ['Power Depot'] } });
    const [depot] = named(act(start, { type: 'PLAY_LAND', cardId: start.aiHand[0].instanceId }), 'ai', 'Power Depot');
    expect([depot.tapped, depot.counters]).toEqual([true, { '+1/+1': 1 }]);
    const [worker] = named(cast(table({ ai: { hand: ['Arcbound Worker'] } }), 'Arcbound Worker'), 'ai', 'Arcbound Worker');
    expect(worker.counters).toEqual({ '+1/+1': 1 });
  });
});

// CR 614.12 — the condition is asked as the permanent would enter.
describe('… with counters on it if …', () => {
  const entered = (name, over = {}, zones = {}) => countersOn(cast({ ...table({ ai: { hand: [name], ...zones } }), ...over }, name), name) || {};
  it('Festerhide Boar: a creature died this turn, or none did', () => {
    expect([entered('Festerhide Boar', { creatureDiedThisTurn: true }), entered('Festerhide Boar')]).toEqual([{ '+1/+1': 2 }, {}]);
  });
  it('Greenwheel Liberator and Narnam Renegade: a permanent of its controller left, not one of another player', () => {
    const left = seat => ({ permanentLeftThisTurn: { [seat]: true } });
    expect([entered('Greenwheel Liberator', left('ai')), entered('Greenwheel Liberator', left('ai2')), entered('Narnam Renegade', left('ai'))]).toEqual([{ '+1/+1': 2 }, {}, { '+1/+1': 1 }]);
  });
  // It is not on the battlefield yet, and its own power would not be 4 anyway.
  it('Frontier Mastodon looks at the creatures already there', () => {
    expect([entered('Frontier Mastodon'), entered('Frontier Mastodon', {}, { bf: ['Hill Giant'] }), entered('Frontier Mastodon', {}, { bf: ['Craw Wurm'] })]).toEqual([{}, {}, { '+1/+1': 1 }]);
  });
  it('Freestrider Commando: nothing when it is cast and paid, two when it is returned', () => {
    const back = cast(table({ ai: { hand: ['Reanimate'], gy: ['Freestrider Commando'] } }), 'Reanimate', { targets: ['Freestrider Commando'] });
    expect([entered('Freestrider Commando'), countersOn(back, 'Freestrider Commando')]).toEqual([{}, { '+1/+1': 2 }]);
  });
  it('a condition that is not read is no condition', () => {
    const odd = card('Festerhide Boar', 'ai', { rulesText: 'This creature enters with two +1/+1 counters on it if the moon is full.' });
    expect([entryIfOf(odd), entryIfOf(card('Festerhide Boar'))]).toEqual([null, expect.objectContaining({ type: '+1/+1', n: 2 })]);
  });
});

describe('a copy made as a creature enters', () => {
  // CR 702.175a — the offspring token is made by a trigger: it was not there to
  // hear the original enter, and the original did not enter again.
  it('Agate Instigator with offspring: each of the two hears the other one\'s entry at most once', () => {
    const s = cast(table({ ai: { hand: ['Agate Instigator'] } }), 'Agate Instigator', { offspringPaid: true });
    expect([names(s, 'ai', 'Battlefield'), s.playerLife, s.ai2Life, s.ai3Life]).toEqual([['Agate Instigator', 'Agate Instigator'], 39, 39, 39]);
  });
});

describe('Lion Sash', () => {
  // CR 110.4a — a permanent card is any card that could be put onto the battlefield, a land included.
  it.each([['Forest', { '+1/+1': 1 }], ['Grizzly Bears', { '+1/+1': 1 }], ['Opt', {}]])('exiling %s leaves it with %o', (name, counters) => {
    const s = activate(table({ ai: { bf: ['Lion Sash'] }, ai2: { gy: [name] } }), 'Lion Sash', /exile target card from a graveyard/i, { targets: [name] });
    expect([names(s, 'ai2', 'Exile'), countersOn(s, 'Lion Sash'), line(s, 'Lion Sash')]).toEqual([[name], counters, 'Artifact Creature — Equipment Cat']);
  });
});
