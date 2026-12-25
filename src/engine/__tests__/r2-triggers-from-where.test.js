import { describe, it, expect } from 'vitest';
import { card, cast, change, fire, human, names, settle, table } from './r2-triggers.fixture';
import { enterPlayedLand, landPlayedFrom } from '../landPlay';

const ZONES = { hand: 'aiHand', gy: 'aiGraveyard', ex: 'aiExile' };
const start = (name, zone) => { const land = card('Forest'); return { land, s: table({ ai: { bf: [name], lib: ['Forest'], [zone]: [land] } }) }; };
/** How many times it triggered as a land was played, or put onto the battlefield, from `zone`. */
const count = (name, s) => s.logHistory.filter(line => line.startsWith(`[Trigger] "${name}": `)).length;
const played = (name, zone) => { const { land, s } = start(name, zone), enteredFrom = landPlayedFrom(s, land.instanceId);
  return count(name, settle(enterPlayedLand({ ...s, [ZONES[zone]]: [] }, land, 'ai', zone === 'ex', { enteredFrom }))); };
const put = (name, zone) => { const { land, s } = start(name, zone); return count(name, settle(change(s, [{ type: 'MOVE_CARD', cardId: land.instanceId, to: 'battlefield' }]))); };

describe('a land from where the text says', () => {
  it.each([['The Lost and the Damned', [0, 1, 1], [0, 1, 1]], ['Shadow of the Goblin', [0, 1, 1], [0, 0, 0]], ['Pia Nalaar, Consul of Revival', [0, 0, 1], [0, 0, 0]], ['Faldorn, Dread Wolf Herald', [0, 0, 1], [0, 0, 1]]])(
    '%s: from hand, graveyard and exile, played and put there', (name, whenPlayed, whenPut) => {
      expect([Object.keys(ZONES).map(z => played(name, z)), Object.keys(ZONES).map(z => put(name, z))]).toEqual([whenPlayed, whenPut]);
    });
  it('The Endstone draws for every land played', () => {
    expect(played('The Endstone', 'hand')).toBe(1);
  });
});

describe('"it" is the card the sentence began with', () => {
  it('Cavalier of Gales and Angel of Fury are shuffled into the library as they die', () => {
    const dies = name => { const c = card(name); return settle(fire(table({ ai: { gy: [c], lib: ['Forest', 'Forest', 'Forest'] } }), { type: 'dies', controller: 'ai', subject: c })); };
    for (const name of ['Cavalier of Gales', 'Angel of Fury']) expect([names(dies(name), 'ai', 'gy'), names(dies(name), 'ai', 'lib').includes(name)]).toEqual([[], true]);
  });
  it('The Sibsig Ceremony destroys a creature that was cast, not one put onto the battlefield', () => {
    const giant = card('Hill Giant'), run = (hand, ...bf) => table({ ai: { bf: ['The Sibsig Ceremony', ...bf], hand } });
    expect(names(cast(run([giant]), 'Hill Giant'), 'ai', 'bf')).toEqual(['The Sibsig Ceremony', 'Zombie Druid Token']);
    expect(names(settle(fire(run([], giant), { type: 'etb', controller: 'ai', subject: giant })), 'ai', 'bf')).toEqual(['The Sibsig Ceremony', 'Hill Giant']);
  });
  it('Air Nomad Student grows at the end of a turn it did not attack in', () => {
    const c = card('Air Nomad Student');
    const s = over => settle(fire(table({ ai: { bf: [c] } }, over), { type: 'endStep', controller: 'ai' })).aiBattlefield[0].counters['+1/+1'] || 0;
    expect([s({}), s({ attackedCreatureRefsThisTurn: [{ cardId: c.instanceId, enteredAt: c.enteredAt }] })]).toEqual([1, 0]);
  });
});

describe('heard at all', () => {
  it('On the Trail puts a land onto the battlefield at the second draw, and asks a person', () => {
    const draws = (seat, n) => settle(change((seat === 'player' ? s => human(s, 'player') : s => s)(table({ [seat]: { bf: ['On the Trail'], hand: ['Forest'], lib: ['Shock', 'Shock', 'Shock'] } }, { activePlayer: seat })),
      [{ type: 'DRAW_CARDS', controller: seat, amount: n }], seat));
    expect([names(draws('ai', 1), 'ai', 'bf'), names(draws('ai', 2), 'ai', 'bf')]).toEqual([['On the Trail'], ['On the Trail', 'Forest']]);
    expect(draws('player', 2).requests[0]).toMatchObject({ type: 'cardPick', min: 0, tapped: true });
  });
  it.each(['hand', 'graveyard', 'exile'])('Valor of the Worthy leaves a Spirit when the creature it is on goes to %s', to => {
    const giant = card('Hill Giant'), bears = card('Grizzly Bears');
    const s = table({ ai: { bf: [giant, bears, card('Valor of the Worthy', 'ai', { attachedTo: giant.instanceId })] } });
    const gone = c => names(settle(change(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to }])), 'ai', 'bf');
    expect([gone(giant), gone(bears)]).toEqual([['Grizzly Bears', 'Spirit Token'], ['Hill Giant', 'Valor of the Worthy']]);
  });
});
