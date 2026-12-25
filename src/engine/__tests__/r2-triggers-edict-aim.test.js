import { describe, it, expect } from 'vitest';
import { card, fire, human, names, offered, settle, table, waiting } from './r2-triggers.fixture';
import { chooseZoneTriggerTarget } from '../zoneTargets';

const board = (seat, name, over = {}) => human(table({ [seat]: { bf: [card(name, seat)] }, ai2: { bf: ['Hill Giant'] }, ai3: { bf: ['Sol Ring'] } }, { activePlayer: seat, ...over }), 'player');
const wake = {
  'Trial of Ambition': (s, seat) => fire(s, { type: 'etb', controller: seat, subject: s[`${seat}Battlefield`][0] }),
  'Ruthless Deathfang': (s, seat) => fire(s, { type: 'sacrificed', controller: seat, subject: card('Goblin Piker', seat) }),
};

// CR 603.3d: the player is chosen as the ability is put on the stack.
describe('"target opponent sacrifices a creature" on a trigger', () => {
  it.each(Object.keys(wake))('%s asks a person which opponent, and only opponents', name => {
    const s = wake[name](board('player', name), 'player');
    expect([waiting(s), offered(s)]).toEqual([[name], ['AI', 'AI2', 'AI3']]);
    const done = settle(chooseZoneTriggerTarget(s, ['ai2']));
    expect([names(done, 'ai2', 'gy'), done.stack.length]).toEqual([['Hill Giant'], 0]);
    expect(names(settle(chooseZoneTriggerTarget(s, ['ai3'])), 'ai2', 'bf')).toEqual(['Hill Giant']);
  });
  it.each(Object.keys(wake))('%s of a computer seat aims at an opponent who has a creature', name => {
    expect(names(settle(wake[name](board('ai', name), 'ai')), 'ai2', 'gy')).toEqual(['Hill Giant']);
  });
});

// CR 603.3d, 115.1: "target player" is any player, and the controller chooses.
describe('"target player gains life" on a trigger', () => {
  const landed = seat => { const s = board(seat, 'Skystreamer'); return fire(s, { type: 'etb', controller: seat, subject: s[`${seat}Battlefield`][0] }); };
  const life = s => ['player', 'ai', 'ai2', 'ai3'].map(seat => s[`${seat}Life`]);
  it('Skystreamer asks a person who gains the life', () => {
    const s = landed('player');
    expect(offered(s)).toEqual(['PLAYER', 'AI', 'AI2', 'AI3']);
    expect(life(settle(chooseZoneTriggerTarget(s, ['ai2'])))).toEqual([40, 40, 44, 40]);
    expect(life(settle(chooseZoneTriggerTarget(s, ['player'])))).toEqual([44, 40, 40, 40]);
  });
  it('a computer seat gives it to itself', () => {
    expect(life(settle(landed('ai')))).toEqual([40, 44, 40, 40]);
  });
});
