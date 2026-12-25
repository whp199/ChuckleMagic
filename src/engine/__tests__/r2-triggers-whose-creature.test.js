import { describe, it, expect } from 'vitest';
import { card, fire, human, names, offered, settle, strike, table } from './r2-triggers.fixture';

/** `name` deals 2 damage to `victim`, a creature of the second opponent. */
const hurts = (name, victim) => {
  const c = card(name), t = card(victim, 'ai2');
  return settle(fire(table({ ai: { bf: [c] }, ai2: { bf: [t] } }), { type: 'damageDealt', controller: 'ai', subject: c, damaged: { card: t, side: 'ai2' },
    payload: { damage: 2, isCombat: true, defender: 'ai2', targetKind: 'permanent', targetTypeLine: t.typeLine, damagedId: t.instanceId, damagedEnteredAt: t.enteredAt,
      damageToRecipient: 2, firstForSource: true, firstForRecipient: true, firstOfRecipients: true } }));
};

describe('"that creature" and "that creature\'s controller"', () => {
  it('Bellowing Fiend hurts the controller of the creature it hurt, and its own', () => {
    const s = hurts('Bellowing Fiend', 'Hill Giant');
    expect([s.aiLife, s.ai2Life]).toEqual([37, 37]);
  });
  it('Shocker hurts the controller of the creature aimed at', () => {
    const c = card('Shocker, Unshakable');
    const s = settle(fire(table({ ai: { bf: [c] }, ai2: { bf: ['Grizzly Bears'] } }), { type: 'etb', controller: 'ai', subject: c }));
    expect([s.aiLife, s.ai2Life, names(s, 'ai2', 'gy')]).toEqual([40, 38, ['Grizzly Bears']]);
  });
  it('Spider-Slayer destroys the Spider it hurt, and lets another creature live', () => {
    expect(names(hurts('Spider-Slayer, Hatred Honed', 'Giant Spider'), 'ai2', 'gy')).toEqual(['Giant Spider']);
    expect(names(hurts('Spider-Slayer, Hatred Honed', 'Giant Spider'), 'ai', 'bf')).toEqual(['Spider-Slayer, Hatred Honed']);
    expect(names(hurts('Spider-Slayer, Hatred Honed', 'Hill Giant'), 'ai2', 'gy')).toEqual([]);
    expect(names(hurts('Vampire Slayer', 'Child of Night'), 'ai2', 'gy')).toEqual(['Child of Night']);
  });
  it('Keeper of Fables draws for a creature that is no Human, not for a Human', () => {
    const drawn = name => names(strike(table({ ai: { bf: ['Keeper of Fables', name], lib: ['Forest', 'Forest'] } }), [name]), 'ai', 'hand').length;
    expect([drawn('Grizzly Bears'), drawn('Elite Vanguard')]).toEqual([1, 0]);
  });
});

describe('damage to any target and to you', () => {
  const run = (name, seat) => {
    const c = card(name, seat), s = table({ [seat]: { bf: [c] }, ai2: { bf: ['Grizzly Bears'] } }, { activePlayer: seat });
    return fire(seat === 'player' ? human(s, 'player') : s, { type: 'etb', controller: seat, subject: c });
  };
  it.each([['Spicy Oatmeal Pizza', 4, 3], ["Daredevil's Billy Club", 2, 1]])('%s aims at one, and hurts its controller', (name, dealt, own) => {
    const s = settle(run(name, 'ai')), giant = s.ai2Battlefield.length;
    expect(s.aiLife).toBe(40 - own);
    expect(giant === 0 || [s.playerLife, s.ai2Life, s.ai3Life].includes(40 - dealt)).toBe(true);
  });
  it('a person is asked for the target', () => {
    const s = settle(run('Spicy Oatmeal Pizza', 'player'));
    expect(offered(s) || s.requests?.[0]?.labels || s.unread).toBeTruthy();
    expect(s.playerLife).toBe(40);
  });
});
