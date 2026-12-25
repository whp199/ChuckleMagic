// What a token was given, the mana of an ability that also draws, and a land that becomes a 0/0.
import { describe, it, expect } from 'vitest';
import { table, cast, activate, card, names, count, life } from './r2-rest.fixture';

describe('a token with an ability in quotation marks', () => {
  it('Tend the Pests: each Pest gains its controller 1 life when it dies (CR 111.3)', () => {
    const s = table({ ai: { hand: ['Tend the Pests', 'Pyroclasm'], bf: ['Hill Giant'] } });
    const made = cast(s, 'Tend the Pests', { sacrificeCardIds: [s.aiBattlefield[0].instanceId] });
    expect(made.aiBattlefield.map(c => c.rulesText)).toEqual(Array(3).fill('When this token dies, you gain 1 life.'));
    const died = cast({ ...made, currentPhase: 'main1' }, 'Pyroclasm');
    expect([count(died, 'ai', 'Battlefield'), life(died, 'ai')]).toEqual([0, 43]);
  });
  it('Tribble Cluster makes tokens that cannot block', () => {
    const s = cast(table({ ai: { hand: ['Terminate'] }, ai2: { bf: ['Tribble Cluster'] } }), 'Terminate', { targets: ['Tribble Cluster'] });
    expect(s.ai2Battlefield.length).toBeGreaterThan(0);
    expect(s.ai2Battlefield.every(c => c.rulesText === "This token can't block.")).toBe(true);
  });
});

describe('an ability that adds mana and draws', () => {
  it('Chromatic Sphere adds one mana for the {1} it costs, and draws (CR 106.4)', () => {
    const s = table({ ai: { bf: ['Chromatic Sphere'], lib: ['Island', 'Island'] } });
    const pool = x => Object.values(x.aiManaPool).reduce((a, b) => a + b, 0), r = activate(s, 'Chromatic Sphere', /Add/);
    expect(pool(r)).toBe(pool(s));
    expect(count(r, 'ai', 'Hand')).toBe(1);
  });
});

describe('a land that becomes an X/X', () => {
  const start = zone => { const s = table({ ai: { bf: ['Cactus Preserve'] } }); return zone ? { ...s, aiCommandZone: zone } : s; };
  it('Cactus Preserve with no commander is a 0/0 and dies (CR 704.5f)', () => {
    const s = activate(start(), 'Cactus Preserve', /Until end of turn/);
    expect([count(s, 'ai', 'Battlefield'), names(s, 'ai', 'Graveyard')]).toEqual([0, ['Cactus Preserve']]);
  });
  it('… and as big as the commander costs with one', () => {
    const s = activate(start({ inZone: true, commander: card('Craw Wurm', 'ai', { isCommander: true }) }), 'Cactus Preserve', /Until end of turn/);
    expect(names(s, 'ai', 'Battlefield')).toEqual(['Cactus Preserve']);
  });
  it('Lair of the Hydra, whose X cannot be 0, stays a land', () => {
    const s = table({ ai: { bf: ['Lair of the Hydra'] } });
    let after = s; try { after = activate(s, 'Lair of the Hydra', /Until end of turn/, { xValue: 0 }); } catch { /* refused */ }
    expect(names(after, 'ai', 'Battlefield')).toEqual(['Lair of the Hydra']);
  });
});
