import { describe, it, expect } from 'vitest';
import { card, change, fire, human, names, settle, table, waiting } from './r2-triggers.fixture';

const LANDS = ['Forest', 'Forest', 'Plains', 'Plains', 'Swamp', 'Swamp'];
const raise = (name, type, zones = {}, over = {}, seat = 'ai') => {
  const c = card(name, seat), s = table({ [seat]: { ...zones, bf: [c, ...(zones.bf || [])] }, ai2: { bf: ['Grizzly Bears'] } }, { activePlayer: seat, ...over });
  return fire(seat === 'player' ? human(s, 'player') : s, { type, controller: seat, subject: c });
};

// CR 603.4: "When …, if …" does not trigger at all while the condition is false.
describe('a trigger with its "if" first', () => {
  it.each([['Drumhunter', 'endStep'], ['Exuberant Firestoker', 'endStep'], ['Weapons Vendor', 'beginCombat'], ['Loyal Unicorn', 'beginCombat'], ['Loyal Apprentice', 'beginCombat'], ['Vraska, the Cutting Glare', 'etb']])('%s stays silent without it', (name, type) => {
    expect(raise(name, type).stack).toEqual([]);
  });
  it('Vraska with six lands destroys a permanent, whose controller gets the Treasure', () => {
    const s = settle(raise('Vraska, the Cutting Glare', 'etb', { bf: LANDS }));
    expect([names(s, 'ai2', 'gy'), names(s, 'ai2', 'bf'), names(s, 'ai', 'bf').length]).toEqual([['Grizzly Bears'], ['Treasure Token'], 7]);
  });
  it('Drumhunter asks a person whether to draw, Exuberant Firestoker whom to hurt', () => {
    expect(settle(raise('Drumhunter', 'endStep', { bf: ['Colossal Dreadmaw'] }, {}, 'player')).requests[0].type).toBe('mayGate');
    expect(settle(raise('Exuberant Firestoker', 'endStep', { bf: ['Colossal Dreadmaw'] }, {}, 'player')).requests[0].labels).toHaveLength(5);
  });
  it("Poisoner's Apprentice aims at a creature, and shrinks it only when life was gained", () => {
    const run = gained => settle(raise("Poisoner's Apprentice", 'etb', {}, { lifeGainedThisTurn: { ai: gained } }));
    expect([names(run(2), 'ai2', 'gy'), names(run(0), 'ai2', 'gy')]).toEqual([['Grizzly Bears'], []]);
  });
});

// CR 603.12: what "When you do," makes is aimed as it goes on the stack.
describe('"you may pay …. When you do, …"', () => {
  it('Weapons Vendor and Kor Outfitter put an Equipment on a creature', () => {
    const worn = s => s.aiBattlefield.find(c => c.name === 'Bonesplitter').attachedTo;
    const giant = card('Colossal Dreadmaw');
    expect(worn(settle(raise('Weapons Vendor', 'beginCombat', { bf: ['Bonesplitter', giant, 'Forest', 'Forest'] })))).toBe(giant.instanceId);
    expect(worn(settle(raise('Kor Outfitter', 'etb', { bf: ['Bonesplitter', giant] })))).toBe(giant.instanceId);
  });
  it('Go-Shintai of Boundless Vigor grows a Shrine by the Shrines there are', () => {
    const s = settle(raise('Go-Shintai of Boundless Vigor', 'endStep', { bf: ['Go-Shintai of Ancient Wars', 'Forest', 'Forest'] }));
    expect(s.aiBattlefield.map(c => c.counters['+1/+1'] || 0).filter(Boolean)).toEqual([2]);
  });
  it('Tolarian Kraken taps a creature of another player', () => {
    const s = settle(change(table({ ai: { bf: ['Tolarian Kraken', 'Forest', 'Forest'], lib: ['Forest'] }, ai2: { bf: ['Grizzly Bears'] } }), [{ type: 'DRAW_CARDS', controller: 'ai', amount: 1 }]));
    expect(s.ai2Battlefield[0].tapped).toBe(true);
  });
  it('Wildborn Preserver grows by the amount paid', () => {
    const c = card('Wildborn Preserver'), bears = card('Grizzly Bears');
    const s = settle(fire(table({ ai: { bf: [c, bears, 'Forest', 'Forest'] } }), { type: 'etb', controller: 'ai', subject: bears }));
    expect(Number(s.aiBattlefield[0].counters['+1/+1'])).toBeGreaterThan(0);
    expect(waiting(s)).toEqual([]);
  });
});
