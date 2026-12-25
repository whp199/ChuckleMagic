// Whom a printed count or a printed group means: "Heroes", "differently named", "unblocked", "with +1/+1 counters on them".
import { describe, it, expect } from 'vitest';
import { table, size, has, activate, cast, names, settle } from './r2-effects-table.fixture';
import { computeStatics, effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { emitEvent } from '../events';
import { playerCountersOf } from '../playerCounters';
import { keywordsForFace } from '../printedFaceKeywords';

const sizeOf = (s, c) => { const e = effectiveStats(s, c); return `${e.power}/${e.toughness}`; };
const onField = (s, name) => s.aiBattlefield.find(c => c.name.startsWith(name));
const patch = (s, name, extra) => ({ ...s, aiBattlefield: s.aiBattlefield.map(c => (c.name.startsWith(name) ? { ...c, ...extra } : c)) });

describe('groups with an unusual plural', () => {
  it('Cid, Timeless Artificer: artifact creatures and Heroes, for each Artificer in play and in the graveyard', () => {
    const s = table({ ai: { bf: ['Cid, Timeless Artificer', 'Stone Golem', 'Craw Wurm', 'Captain America, First Avenger'], gy: ['Goblin Welder'] } });
    expect(['Stone Golem', 'Craw Wurm'].map(n => size(s, n))).toEqual(['6/6', '6/4']);
    const alone = table({ ai: { bf: ['Captain America, First Avenger'] } });
    expect(size(s, 'Captain America, First Avenger')).not.toBe(size(alone, 'Captain America, First Avenger'));
  });
  it('Zarda, the Power Princess gives Heroes exalted, and nobody else', () => {
    const s = table({ ai: { bf: ['Zarda, the Power Princess', 'Captain America, First Avenger', 'Craw Wurm'] } });
    const statics = computeStatics(s);
    expect(['Captain America', 'Craw Wurm'].map(n => hasKeywordWithStatics(onField(s, n), 'exalted', statics))).toEqual([true, false]);
  });
});

describe('Sigarda\'s Summons', () => {
  it('only the creatures with +1/+1 counters are 4/4 flying Angels', () => {
    let s = table({ ai: { bf: ["Sigarda's Summons", 'Hill Giant', 'Craw Wurm'] } });
    s = patch(s, 'Hill Giant', { counters: { '+1/+1': 1 } });
    expect([size(s, 'Hill Giant'), has(s, onField(s, 'Hill Giant'), 'flying'), size(s, 'Craw Wurm'), has(s, onField(s, 'Craw Wurm'), 'flying')]).toEqual(['5/5', true, '6/4', false]);
  });
});

describe('differently named', () => {
  it('Awakened Amalgam: a second land of the same name does not count', () => {
    const at = lands => size(table({ ai: { bf: ['Awakened Amalgam', ...lands] } }), 'Awakened Amalgam');
    expect([at(['Forest', 'Island', 'Mountain']), at(['Forest', 'Forest', 'Forest'])]).toEqual(['3/3', '1/1']);
  });
});

describe('a creature nobody blocks', () => {
  it('Throatseeker: lifelink for unblocked attacking Ninjas (CR 509.1h)', () => {
    const base = table({ ai: { bf: ['Throatseeker', 'Ninja of the Deep Hours'] } });
    const at = extra => { const s = { ...patch(base, 'Ninja', extra), currentPhase: 'combatDamage' }; return hasKeywordWithStatics(onField(s, 'Ninja'), 'lifelink', computeStatics(s)); };
    expect([at({ attacking: true, blockedBy: [] }), at({ attacking: true, blockedBy: ['x'] }), at({})]).toEqual([true, false, false]);
  });
});

describe('Angry Mob', () => {
  it('counts Swamps on its controller\'s turn and is 2/2 on others\'', () => {
    const at = active => size(table({ ai: { bf: ['Angry Mob'] }, ai2: { bf: ['Swamp', 'Swamp', 'Swamp'] } }, { activePlayer: active }), 'Angry Mob');
    expect([at('ai'), at('ai2')]).toEqual(['5/5', '2/2']);
  });
});

describe('Hada Spy Patrol', () => {
  it('has shroud from level 3, not before', () => {
    const at = level => { const s = patch(table({ ai: { bf: ['Hada Spy Patrol'] } }), 'Hada', { counters: { level } }); return [sizeOf(s, onField(s, 'Hada')), has(s, onField(s, 'Hada'), 'shroud')]; };
    expect([at(0), at(1), at(3)]).toEqual([['1/1', false], ['2/2', false], ['3/3', true]]);
  });
});

describe('Emergency Regeneration', () => {
  it('protects its caster\'s artifacts, creatures or not, and nothing else', () => {
    const s = cast(table({ ai: { hand: ['Emergency Regeneration'], bf: ['Craw Wurm', 'Sol Ring', 'Ornithopter'] }, ai2: { bf: ['Darksteel Relic'] } }), 'Emergency Regeneration');
    const kept = [...s.aiBattlefield, ...s.ai2Battlefield].map(c => [c.name, has(s, c, 'hexproof')]);
    expect(kept).toEqual([['Craw Wurm', false], ['Sol Ring', true], ['Ornithopter', true], ['Darksteel Relic', false]]);
  });
});

describe('a permanent chosen from a hand by a word that is no type', () => {
  it.each([
    ['Thran Temporal Gateway', /historic/, 'Stone Golem'], // CR 700.6
    ['Dragon Arch', /multicolored/, 'Jasmine Boreal'],
    ['Mindwrack Liege', /blue or red/, 'Hill Giant'],
  ])('%s finds its card, and nothing when there is none', (source, ability, wanted) => {
    const at = hand => names(activate(table({ ai: { bf: [source], hand } }), source, ability), 'ai', 'Battlefield').filter(n => n !== source);
    expect([at([wanted, 'Grizzly Bears', 'Shock']), at(['Grizzly Bears', 'Shock'])]).toEqual([[wanted], []]);
  });
});

describe('the keywords of one face', () => {
  it('Peter Parker makes a Spider with reach and has none', () => {
    const raw = { keywords: ['Reach', 'Transform'], card_faces: [
      { oracle_text: 'When Peter Parker enters, create a 2/1 green Spider creature token with reach.\n{1}{G}{W}{U}: Transform Peter Parker. Activate only as a sorcery.' },
      { oracle_text: 'Vigilance, reach\nEach legendary creature you control has lifelink.' }] };
    expect([keywordsForFace(raw, 0), keywordsForFace(raw, 1)]).toEqual([['Transform'], ['Reach']]);
  });
});

describe('Virulent Sliver', () => {
  it('gives one poison counter, not a second trigger from its reminder text', () => {
    const s = table({ ai: { bf: ['Virulent Sliver', 'Hill Giant'] } });
    const hit = name => { const c = onField(s, name); return settle(emitEvent({ ...s, stack: [] }, { type: 'combatDamageToPlayer', controller: 'ai', subject: c, payload: { defender: 'ai2', damage: 1 } }, {}).state); };
    const stacked = c => emitEvent({ ...s, stack: [] }, { type: 'combatDamageToPlayer', controller: 'ai', subject: c, payload: { defender: 'ai2', damage: 1 } }, { forceStackTriggers: true }).state.stack.length;
    expect([playerCountersOf(hit('Virulent'), 'ai2').poison, playerCountersOf(hit('Hill'), 'ai2').poison || 0, stacked(onField(s, 'Virulent')), stacked(onField(s, 'Hill'))]).toEqual([1, 0, 1, 0]);
  });
});
