// How many tokens, what they say, and two smaller instructions.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, names, named, settle } from './r2-effects-table.fixture';
import { fireUpkeepEndTriggers } from '../mutations';

import { phaseTriggerEventFor } from '../phases';

describe('Great Unclean One', () => {
  const end = (lives, mine = 40) => {
    const s = table({ ai: { bf: ['Great Unclean One'], life: mine }, player: { life: lives[0] }, ai2: { life: lives[1] }, ai3: { life: lives[2] } }, { currentPhase: 'end' });
    const z = settle(fireUpkeepEndTriggers(s, phaseTriggerEventFor('end'), 'ai').state);
    return [z.playerLife, z.ai2Life, z.ai3Life, z.aiBattlefield.length - 1];
  };
  it('each opponent loses 2 life, then a Plaguebearer for each who has less than its player', () => {
    expect([end([40, 40, 40]), end([42, 43, 41]), end([50, 50, 50])]).toEqual([[38, 38, 38, 3], [40, 41, 39, 1], [48, 48, 48, 0]]);
  });
});

describe('a count behind what the token says', () => {
  it('Tend the Pests: as many Pests as the power, and each gains 1 life as it dies', () => {
    const z = cast(table({ ai: { hand: ['Tend the Pests', 'Murder'], bf: ['Hill Giant'] } }), 'Tend the Pests');
    expect(names(z, 'ai', 'Battlefield')).toEqual(['Pest Token', 'Pest Token', 'Pest Token']);
    const dead = cast(z, 'Murder', { targetCardId: z.aiBattlefield[0].instanceId });
    expect([z.aiLife, dead.aiLife]).toEqual([40, 41]);
  });
  it('Tribble Cluster: its Tribbles can\'t block', () => {
    const s = table({ ai: { hand: ['Murder'], bf: ['Tribble Cluster'] } });
    s.aiBattlefield[0].counters = { '+1/+1': 1 };
    const z = cast(s, 'Murder', { targets: ['Tribble Cluster'] });
    expect(z.aiBattlefield.map(c => [c.name, c.rulesText])).toEqual([['Tribble Token', 'This token can\'t block.'], ['Tribble Token', 'This token can\'t block.']]);
  });
});

describe('Acolyte of Affliction', () => {
  it('returns a permanent card, never an instant or sorcery (CR 110.4a)', () => {
    const enter = gy => { const z = cast(table({ ai: { hand: ['Acolyte of Affliction'], gy, lib: ['Shock', 'Shock', 'Shock'] } }), 'Acolyte of Affliction'); return names(z, 'ai', 'Hand'); };
    expect([enter(['Divination']), enter(['Divination', 'Hill Giant'])]).toEqual([[], ['Hill Giant']]);
  });
});

describe('Spires of Orazca', () => {
  it('untaps the attacker and takes it out of combat', () => {
    const compass = card('Thaumatic Compass // Spires of Orazca', 'ai'), { name, typeLine, rulesText } = compass.cardFaces[1];
    const s = table({ ai: { bf: [{ ...compass, name, typeLine, rulesText }] }, ai2: { bf: ['Hill Giant'] } }, { activePlayer: 'ai2', currentPhase: 'declareAttackers' });
    s.ai2Battlefield[0] = { ...s.ai2Battlefield[0], attacking: true, defender: 'ai', tapped: true };
    const [giant] = named(activate(s, 'Spires of Orazca', /Untap target/, { targets: ['Hill Giant'] }), 'ai2', 'Hill Giant');
    expect([giant.attacking, giant.tapped]).toEqual([false, false]);
  });
});
