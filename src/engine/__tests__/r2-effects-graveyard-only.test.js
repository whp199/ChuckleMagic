// "Return this card from your graveyard …" works only while the card is in the
// graveyard (CR 113.6m); on the battlefield nothing triggers and nothing is paid.
import { describe, it, expect } from 'vitest';
import { table, card, cast, names, resolveSpell, settle, size } from './r2-effects-table.fixture';
import { emitEvent } from '../events';

const landfall = s => { const land = card('Forest', 'ai'); return settle(emitEvent({ ...s, aiBattlefield: [...s.aiBattlefield, land] }, { type: 'landfall', controller: 'ai', subject: land }, {}).state); };
const upkeep = s => settle(emitEvent({ ...s, currentPhase: 'upkeep' }, { type: 'upkeep', controller: 'ai', subject: null }, {}).state);

describe('a card that returns itself from the graveyard', () => {
  it('Bloodghast: a land brings it back from the graveyard, and does nothing for one in play', () => {
    const back = landfall(table({ ai: { gy: ['Bloodghast'] } }));
    expect([names(back, 'ai', 'Battlefield').sort(), names(back, 'ai', 'Graveyard')]).toEqual([['Bloodghast', 'Forest'], []]);
    const inPlay = table({ ai: { bf: ['Bloodghast'] } }), z = landfall(inPlay);
    expect([names(z, 'ai', 'Battlefield').sort(), z.logHistory.filter(l => /trigger/i.test(JSON.stringify(l)))]).toEqual([['Bloodghast', 'Forest'], []]);
  });
  it('Squee, Goblin Nabob: in the upkeep to the hand from the graveyard, not from play', () => {
    expect(names(upkeep(table({ ai: { gy: ['Squee, Goblin Nabob'] } })), 'ai', 'Hand')).toEqual(['Squee, Goblin Nabob']);
    const z = upkeep(table({ ai: { bf: ['Squee, Goblin Nabob'] } }));
    expect([names(z, 'ai', 'Hand'), names(z, 'ai', 'Battlefield')]).toEqual([[], ['Squee, Goblin Nabob']]);
  });
  it('Forsaken Miner in play pays nothing for a crime', () => {
    const run = zone => { const s = table({ ai: { [zone]: ['Forsaken Miner'], hand: ['Lightning Bolt'] } }); return cast(s, 'Lightning Bolt', { targets: ['ai2'] }); };
    const inPlay = run('bf'), dead = run('gy');
    expect([names(dead, 'ai', 'Battlefield'), names(inPlay, 'ai', 'Battlefield')]).toEqual([['Forsaken Miner'], ['Forsaken Miner']]);
    expect([inPlay.aiManaPool.B, dead.aiManaPool.B]).toEqual([20, 19]);
  });
});

describe('Nether Traitor', () => {
  // It must be in the graveyard as the other creature dies; together with it, it was not (CR 603.10a does not look back for it).
  const dies = zone => {
    const s = table({ ai: { [zone]: ['Nether Traitor'], bf: zone === 'bf' ? ['Nether Traitor', 'Hill Giant'] : ['Hill Giant'] }, ai2: { hand: ['Day of Judgment', 'Murder'] } }, { activePlayer: 'ai2', priorityPlayer: 'ai2' });
    return zone === 'bf' ? resolveSpell(s, 'Day of Judgment', {}, 'ai2')
      : resolveSpell(s, 'Murder', { targetCardId: s.aiBattlefield.find(c => c.name === 'Hill Giant').instanceId }, 'ai2');
  };
  it('returns when another creature dies while it is in the graveyard, not when both die together', () => {
    expect([names(dies('gy'), 'ai', 'Battlefield'), names(dies('bf'), 'ai', 'Battlefield')]).toEqual([['Nether Traitor'], []]);
  });
});

describe('a card whose own death returns it', () => {
  it('Screams from Within still hears that the creature it is on died', () => {
    const s = table({ ai: { hand: ['Screams from Within'] }, ai2: { bf: ['Llanowar Elves', 'Hill Giant'] } });
    const z = cast(s, 'Screams from Within', { targets: ['Llanowar Elves'] });
    expect(names(z, 'ai2', 'Battlefield')).toEqual(['Hill Giant']);
    expect([names(z, 'ai', 'Battlefield'), size(z, 'Hill Giant')]).toEqual([['Screams from Within'], '2/2']);
  });

  it('Triumph of Saint Katherine: its own death only, not that of another creature', () => {
    const dies = victim => cast(table({ ai: { hand: ['Murder'], bf: ['Triumph of Saint Katherine', 'Hill Giant'], lib: ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'] } }), 'Murder', { targets: [victim] });
    const other = dies('Hill Giant'), own = dies('Triumph of Saint Katherine');
    expect([names(other, 'ai', 'Battlefield'), other.unread, other.stack.length, other.aiLibrary.length]).toEqual([['Triumph of Saint Katherine'], undefined, 0, 6]);
    expect([names(own, 'ai', 'Graveyard'), own.aiLibrary.length]).toEqual([['Murder'], 7]);
  });
});
