import { describe, it, expect } from 'vitest';
import { activate, card, fire, human, names, offered, settle, size, table, waiting } from './r2-triggers.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { chooseZoneTriggerTarget } from '../zoneTargets';

const enters = (state, subject) => settle(fire(state, { type: 'etb', controller: subject.owner, subject }));
const kinds = a => a.effects.map(e => e.kind);

// CR 608.2c, 608.2h: instructions are followed in order, a number is read when
// the instruction that needs it is carried out.
describe('a count is taken after the instruction before it', () => {
  it('Moldgraf Millipede and Blight Titan count the creature cards they milled', () => {
    const millipede = card('Moldgraf Millipede');
    const s = enters(table({ ai: { bf: [millipede], gy: ['Hill Giant'], lib: ['Grizzly Bears', 'Forest', 'Grizzly Bears', 'Grizzly Bears'] } }), millipede);
    expect(size(s, 'Moldgraf Millipede')).toBe('5/5');
    const titan = card('Blight Titan');
    const t = enters(table({ ai: { bf: [titan], gy: ['Hill Giant'], lib: ['Grizzly Bears', 'Forest', 'Grizzly Bears'] } }), titan);
    expect(t.aiBattlefield.find(c => /Incubator/.test(c.name)).counters['+1/+1']).toBe(2);
  });
  it('Caldera Pyremaw deals damage with the counter on it', () => {
    const s = settle(fire(table({ ai: { bf: ['Caldera Pyremaw'] } }), { type: 'cast', controller: 'ai', subject: card('Shock') }));
    expect(['player', 'ai2', 'ai3'].map(x => s[`${x}Life`]).sort()).toEqual([36, 40, 40]);
  });
  it('Rolling Hamsphere makes the Hamsters, then counts them; a person aims it', () => {
    const attacker = seat => card('Rolling Hamsphere', seat, { attacking: true, attackingPlayer: 'ai2' });
    const ball = attacker('ai');
    const s = settle(fire(table({ ai: { bf: [ball] } }, { currentPhase: 'combat' }), { type: 'attack', controller: 'ai', subject: ball, payload: { defender: 'ai2' } }));
    expect(names(s, 'ai', 'bf').filter(n => /Hamster/.test(n))).toHaveLength(3);
    expect(['player', 'ai2', 'ai3'].map(x => s[`${x}Life`]).sort()).toEqual([37, 40, 40]);
    const mine = attacker('player');
    let p = fire(human(table({ player: { bf: [mine] } }, { currentPhase: 'combat', activePlayer: 'player' }), 'player'), { type: 'attack', controller: 'player', subject: mine, payload: { defender: 'ai2' } });
    expect(offered(p)).toContain('AI3');
    p = settle(chooseZoneTriggerTarget(p, 'ai3'));
    expect(p.ai3Life).toBe(37);
  });
  it('Eye of Jace is sacrificed, at seven cards and not below', () => {
    const upkeep = n => settle(fire(table({ ai: { bf: ['Eye of Jace'], gy: Array(n).fill('Shock'), lib: ['Grizzly Bears', 'Forest'] } }), { type: 'upkeep', controller: 'ai' }));
    expect([names(upkeep(7), 'ai', 'bf'), upkeep(7).ai2Life, upkeep(7).aiLife]).toEqual([[], 38, 42]);
    expect([names(upkeep(3), 'ai', 'bf'), upkeep(3).ai2Life]).toEqual([['Eye of Jace'], 40]);
  });
  it('Brightmare gives life for the creature it taps', () => {
    const mare = card('Brightmare');
    const s = enters(table({ ai: { bf: [mare] }, ai2: { bf: ['Hill Giant'] } }), mare);
    expect([s.ai2Battlefield[0].tapped, s.aiLife]).toEqual([true, 43]);
  });
});

describe('"differently named" counts each name once', () => {
  it('Christine Chapel, Awakened Amalgam', () => {
    const chapel = card('Christine Chapel, Combat Medic');
    const s = enters(table({ ai: { bf: [chapel, 'Awakened Amalgam', 'Plains', 'Plains', 'Island', 'Forest', 'Darksteel Relic'] } }), chapel);
    expect([s.aiLife, size(s, 'Awakened Amalgam')]).toEqual([43, '3/3']);
  });
  it('All-Fates Scroll draws for lands only', () => {
    const s = table({ ai: { bf: ['All-Fates Scroll', 'Plains', 'Plains', 'Island'], lib: ['Shock', 'Shock', 'Shock', 'Shock'] } });
    expect(names(activate(s, 'All-Fates Scroll', /differently named/), 'ai', 'hand')).toHaveLength(2);
  });
});

describe('what waits for something first is no effect of the moment', () => {
  it('Searing Blood, Swooping Pteranodon and Electric Seaweed say that they are not read', () => {
    expect(compiledSpellEffects(card('Searing Blood'))).toEqual([]);
    const trigger = name => compileAbilities(card(name)).find(a => a.kind === 'triggered');
    expect(kinds(trigger('Swooping Pteranodon')).at(-1)).toBe('unparsed');
    expect(kinds(trigger('Electric Seaweed'))).toEqual(['unparsed']);
  });
  it('and nothing is dealt at once', () => {
    const weed = card('Electric Seaweed');
    const s = fire(table({ ai: { bf: [weed, 'Grizzly Bears'] } }), { type: 'etb', controller: 'ai', subject: weed });
    expect(s.aiBattlefield.find(c => c.name === 'Grizzly Bears').damageMarked || 0).toBe(0);
    expect(waiting(s)).toEqual(['Electric Seaweed']);
  });
});

it('Nucklavee aims its two abilities at a red sorcery and at a blue instant', () => {
  const horse = card('Nucklavee');
  const s = settle(fire(table({ ai: { bf: [horse], gy: ['Lava Axe', 'Opt', 'Divination', 'Shock'] } }), { type: 'etb', controller: 'ai', subject: horse }));
  expect(names(s, 'ai', 'hand').sort()).toEqual(['Lava Axe', 'Opt']);
});
