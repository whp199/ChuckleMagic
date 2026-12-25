// Lines that are carried out at the table and were listed as if they were not:
// what each does, and that it counts.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, names, size, has } from './r3-cards-table.fixture';
import { servedLines } from './r2-rest-report.fixture';

const worn = (name, zones = {}, host = 'Hill Giant') => {
  const giant = card(host), s = table({ ai: { ...zones, bf: [giant, card(name, 'ai', { attachedTo: giant.instanceId }), ...(zones.bf || [])] }, player: zones.foe || {} });
  return { s, giant };
};

describe('What an attachment gives is counted from the table', () => {
  const gone = ['Shock', 'Hill Giant', 'Grizzly Bears'];
  it.each([
    ['Lashwrithe', { bf: ['Swamp', 'Swamp', 'Forest'] }, '5/5'], ['Nightmare Lash', { bf: ['Swamp', 'Forest'] }, '4/4'],
    ['Granite Grip', { bf: ['Mountain', 'Mountain', 'Forest'] }, '5/3'], ['Quag Sickness', { bf: ['Swamp', 'Forest'] }, '2/2'],
    ['Empyrial Plate', { hand: gone }, '6/6'], ['Empyrial Armor', { hand: gone }, '6/6'],
    ['Bonehoard', { gy: gone, foe: { gy: ['Hill Giant'] } }, '6/6'], ['Exoskeletal Armor', { gy: gone, foe: { gy: ['Hill Giant'] } }, '6/6'],
    ['Wreath of Geists', { gy: gone, foe: { gy: ['Hill Giant'] } }, '5/5']
  ])('%s', (name, zones, shape) => {
    const { s, giant } = worn(name, zones);
    expect([size(s, giant), size(worn(name).s, 'Hill Giant')]).toEqual([shape, '3/3']);
    // Nightmare Lash is equipped for life, which is not offered; its other line counts.
    expect(servedLines(name).filter(x => !x)).toHaveLength(name === 'Nightmare Lash' ? 1 : 0);
  });
  it.each([["Kamahl's Desire", s => size(s, 'Hill Giant'), '6/3', '3/3'], ["Aboshan's Desire", s => has(s, 'Hill Giant', 'shroud'), true, false]])('%s, with threshold', (name, look, on, off) => {
    const gy = n => ({ gy: Array(n).fill('Shock') });
    expect([look(worn(name, gy(7)).s), look(worn(name, gy(6)).s)]).toEqual([on, off]);
    expect(servedLines(name)).not.toContain(false);
  });
  it('and not what nothing on the table gives', () => {
    // Blazing Sunsteel's count of opponents and Amorphous Axe's types reach nobody.
    expect([servedLines('Blazing Sunsteel')[0], servedLines('Amorphous Axe')[0]]).toEqual([false, false]);
  });
});

describe('Deathbringer Liege', () => {
  const after = tapped => cast(table({ ai: { bf: ['Deathbringer Liege'], hand: ['Sign in Blood'], lib: ['Forest', 'Forest'] }, player: { bf: [card('Hill Giant', 'player', { tapped })] } }),
    'Sign in Blood', { targets: ['ai'] });
  it('destroys the target of a black spell only if it is tapped', () => {
    expect([names(after(true), 'player', 'Graveyard'), names(after(false), 'player', 'Graveyard')]).toEqual([['Hill Giant'], []]);
    expect(servedLines('Deathbringer Liege')).not.toContain(false);
  });
});

describe('A pump of one kind of creature counts once that creature is there', () => {
  it('Hajar, Loyal Bodyguard', () => {
    const s = activate(table({ ai: { bf: ['Hajar, Loyal Bodyguard', 'Isamaru, Hound of Konda', 'Grizzly Bears'] } }), 'Hajar, Loyal Bodyguard', /sacrifice/i);
    expect([size(s, 'Isamaru, Hound of Konda'), has(s, 'Isamaru, Hound of Konda', 'indestructible'), size(s, 'Grizzly Bears')]).toEqual(['3/2', true, '2/2']);
  });
  it.each(['Hajar, Loyal Bodyguard', 'Vampiric Fury', "Guardians' Pledge", 'Magnetic Flux'])('%s is listed whole', name => expect(servedLines(name)).not.toContain(false));
  it('and equipped creatures, which nobody finds, do not', () => expect(servedLines('Resistance Reunited')).toEqual([true, false]));
});
