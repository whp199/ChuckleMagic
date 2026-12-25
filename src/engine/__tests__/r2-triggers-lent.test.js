// What a permanent lends another, and which creature "it" and "that creature" are.
import { describe, it, expect } from 'vitest';
import { card, table, settle, fire, names, named, cast, activate, idOf, play, has, size, line } from './r2-triggers.fixture';
import { applyAiAction } from '../aiExecutor';
import { activatableAbilities, compileAbilities } from '../abilities';
import { computeStatics } from '../statics';
import { canTarget } from '../targeting';
import { blockPairError } from '../../services/combat';
import { transformFace } from '../transform';
import { resolveSpell } from './play-table.fixture';

const lent = (s, name) => activatableAbilities(named(s, 'ai', name)[0], computeStatics(s)).filter(a => a.activationGrant);
const use = (s, name, target) => settle(play(s, { type: 'ACTIVATE_ABILITY', cardId: named(s, 'ai', name)[0].instanceId, abilityId: lent(s, name)[0].id, ...(target ? { targetCardId: target } : {}) }, 'ai'));
const attackBy = (s, attacker, count = 1) => settle(fire(s, { type: 'attack', controller: 'ai', subject: attacker, payload: { defender: 'ai2', attackersCount: count } }));
const attacking = (name, over) => card(name, 'ai', { attacking: true, attackingPlayer: 'ai2', tapped: true, ...over });
const counters = (s, seat, name) => named(s, seat, name)[0].counters['+1/+1'] || 0;

describe('an ability lent in quotation marks (CR 113.1)', () => {
  it('Burning Anger: the enchanted creature deals damage equal to its power', () => {
    const c = card('Centaur Courser'), s = table({ ai: { bf: [c, card('Burning Anger', 'ai', { attachedTo: c.instanceId }), 'Hill Giant'] } });
    expect(lent(s, 'Hill Giant')).toEqual([]);
    expect(use(s, 'Centaur Courser', 'ai2').ai2Life).toBe(37);
  });
  it('Spikeshot Elder reads its power as it resolves, and a sacrificed Ghitu Fire-Eater as it last was (CR 608.2h)', () => {
    const s = table({ ai: { bf: ['Spikeshot Elder', 'Ghitu Fire-Eater', 'Glorious Anthem'] } });
    expect(settle(activate(s, 'Spikeshot Elder', /damage/, { targets: ['ai2'] })).ai2Life).toBe(38);
    expect(settle(activate(s, 'Ghitu Fire-Eater', /damage/, { targets: ['ai2'] })).ai2Life).toBe(38);
  });
  it('Resplendent Mentor lends to white creatures you control only', () => {
    const s = table({ ai: { bf: ['Resplendent Mentor', 'Glory Seeker', 'Hill Giant'] }, ai2: { bf: ['Glory Seeker'] } });
    expect(['Resplendent Mentor', 'Glory Seeker', 'Hill Giant'].map(n => lent(s, n).length)).toEqual([1, 1, 0]);
    expect(activatableAbilities(s.ai2Battlefield[0], computeStatics(s))).toEqual([]);
    expect(use(s, 'Glory Seeker').aiLife).toBe(41);
  });
});

describe('protection from a creature type that is lent (CR 702.16)', () => {
  const may = (s, name) => ['Selfless Savior', 'Hill Giant', 'Mothdust Changeling', 'Diregraf Ghoul'].filter(foe =>
    canTarget(named(s, 'ai2', foe)[0], 'ai2', named(s, 'ai', name)[0], 'ai', computeStatics(s)));
  const foes = { bf: ['Selfless Savior', 'Hill Giant', 'Mothdust Changeling', 'Diregraf Ghoul'] };
  it('Feline Sovereign keeps Dogs from its other Cats', () => {
    const s = table({ ai: { bf: ['Feline Sovereign', 'Savannah Lions', 'Grizzly Bears'] }, ai2: foes });
    expect(may(s, 'Savannah Lions')).toEqual(['Hill Giant', 'Diregraf Ghoul']);
    expect(may(s, 'Feline Sovereign').length + may(s, 'Grizzly Bears').length).toBe(8);
  });
  it('Riders of Gavony keeps off the chosen type, not every creature', () => {
    const s = table({ ai: { bf: [card('Riders of Gavony', 'ai', { chosenType: 'Zombie' })] }, ai2: foes });
    expect(may(s, 'Riders of Gavony')).toEqual(['Selfless Savior', 'Hill Giant']);
  });
});

describe('renown that is lent (CR 702.112)', () => {
  const hit = over => { const g = attacking('Grizzly Bears', over), s = table({ ai: { bf: ['Aragorn, Hornburg Hero', g, 'Hill Giant'] } });
    return fire(s, { type: 'combatDamageToPlayer', controller: 'ai', subject: g, payload: { damage: 2, defender: 'ai2' } }); };
  it('Aragorn: an attacking creature that connects becomes renowned, and its new counter is not doubled', () => {
    const done = settle(hit());
    expect([counters(done, 'ai', 'Grizzly Bears'), named(done, 'ai', 'Grizzly Bears')[0].renowned]).toEqual([1, true]);
  });
  it('one that is renowned already has its counters doubled instead', () => {
    expect(counters(settle(hit({ renowned: true, counters: { '+1/+1': 2 } })), 'ai', 'Grizzly Bears')).toBe(4);
  });
  it('a creature that does not attack has no renown', () => {
    expect(hit({ attacking: false }).stack).toEqual([]);
  });
});

describe('the creature a trigger speaks of', () => {
  it('Gravity Well takes flying from the attacker', () => {
    const g = attacking('Wind Drake'), done = attackBy(table({ ai: { bf: [g, 'Serra Angel'] }, ai2: { bf: ['Gravity Well'] } }), g);
    expect([has(done, g.instanceId, 'flying'), has(done, 'Serra Angel', 'flying')]).toEqual([false, true]);
  });
  it('Rampaging Classmate counts every other attacking creature', () => {
    const c = attacking('Rampaging Classmate');
    expect(size(attackBy(table({ ai: { bf: [c, attacking('Hill Giant'), attacking('Goblin Piker'), 'Grizzly Bears'] } }), c, 3), 'Rampaging Classmate')).toBe('5/2');
    expect(size(attackBy(table({ ai: { bf: [c, 'Grizzly Bears'] } }), c), 'Rampaging Classmate')).toBe('3/2');
  });
  it('Blistercoil Weird and Nav Squad Commandos untap themselves', () => {
    const cold = settle(cast(table({ ai: { bf: [card('Blistercoil Weird', 'ai', { tapped: true }), card('Hill Giant', 'ai', { tapped: true })], hand: ['Shock'] } }), 'Shock', { targets: ['ai2'] }));
    expect(cold.aiBattlefield.map(c => c.tapped)).toEqual([false, true]);
    const three = table({ ai: { bf: ['Nav Squad Commandos', 'Hill Giant', 'Goblin Piker'] } }, { currentPhase: 'declareAttackers' });
    const done = settle(applyAiAction(three, { type: 'DECLARE_ATTACKERS', attackers: three.aiBattlefield.map(c => ({ cardId: c.instanceId, defender: 'ai2' })) }).state);
    expect(done.aiBattlefield.map(c => !!c.tapped)).toEqual([false, true, true]);
  });
  it('Holy Frazzle-Cannon puts counters on the attacker and on yours that share a type with it', () => {
    const g = attacking('Goblin Piker'), gun = { ...transformFace(card('Invasion of New Capenna // Holy Frazzle-Cannon'), 1), attachedTo: g.instanceId };
    const done = attackBy(table({ ai: { bf: [g, gun, 'Goblin Glory Chaser', 'Hill Giant', 'Mothdust Changeling'] }, ai2: { bf: ['Goblin Piker'] } }), g);
    expect(done.aiBattlefield.map(c => c.counters['+1/+1'] || 0)).toEqual([1, 0, 1, 0, 1]);
    expect(counters(done, 'ai2', 'Goblin Piker')).toBe(0);
  });
  it('Wildgrowth Archaic counts the colors spent on the creature spell', () => {
    const cost = colors => { const s = table({ ai: { bf: ['Wildgrowth Archaic'], hand: [card('Hill Giant', 'ai', { castColorsSpent: colors })] } });
      return fire({ ...s, aiHand: [], stack: [{ instanceId: 'spell_1', controller: 'ai', card: s.aiHand[0] }] }, { type: 'cast', controller: 'ai', subject: s.aiHand[0], stackInstanceId: 'spell_1', payload: { stackInstanceId: 'spell_1' } }); };
    expect(counters(settle(cost(3)), 'ai', 'Hill Giant')).toBe(3);
    expect(counters(settle(cost(0)), 'ai', 'Hill Giant')).toBe(0);
  });
  it('Flowerfoot Swordmaster calls several of them Mice', () => {
    const s = table({ ai: { bf: ['Flowerfoot Swordmaster', 'Mothdust Changeling', 'Hill Giant'], hand: ['Giant Growth'] } });
    const done = settle(cast(s, 'Giant Growth', { targets: [idOf(s, 'Hill Giant')] })), own = settle(cast(s, 'Giant Growth', { targets: [idOf(s, 'Flowerfoot Swordmaster')] }));
    expect([size(done, 'Flowerfoot Swordmaster'), size(done, 'Mothdust Changeling')]).toEqual(['1/2', '1/1']);
    expect([size(own, 'Flowerfoot Swordmaster'), size(own, 'Mothdust Changeling'), size(own, 'Hill Giant')]).toEqual(['5/5', '2/1', '3/3']);
  });
  it('a sacrificed changeling was a Hamster and a Human too (CR 702.73a)', () => {
    const at = name => { const s = table({ ai: { bf: ['Falkenrath Aristocrat', name] } });
      return counters(settle(activate(s, 'Falkenrath Aristocrat', /Sacrifice/, { costChoices: [[idOf(s, name)]] })), 'ai', 'Falkenrath Aristocrat'); };
    expect([at('Mothdust Changeling'), at('Hill Giant')]).toEqual([1, 0]);
  });
});

describe('small words read whole', () => {
  it('Rikku: a creature with new counters gets past its controller\'s opponents, not past Rikku\'s own side', () => {
    const s = table({ ai: { bf: ['Rikku, Resourceful Guardian', 'Grizzly Bears'], hand: ['Battlegrowth'] }, ai2: { bf: ['Hill Giant'] }, ai3: { bf: ['Goblin Piker'] } });
    const blocked = (name, seat, foe) => { const t = settle(cast(s, 'Battlegrowth', { targets: [idOf(s, name)] }));
      return !blockPairError({ ...named(t, seat, name)[0], attacking: true, attackingPlayer: foe }, t[`${foe}Battlefield`][0], computeStatics(t)); };
    expect([blocked('Grizzly Bears', 'ai', 'ai2'), blocked('Hill Giant', 'ai2', 'ai3'), blocked('Hill Giant', 'ai2', 'ai')]).toEqual([false, false, true]);
  });
  it('Tuktuk the Returned is an artifact creature', () => {
    const s = table({ ai: { bf: ['Tuktuk the Explorer'], hand: ['Murder'] } }), done = settle(cast(s, 'Murder', { targets: [idOf(s, 'Tuktuk the Explorer')] }));
    expect(line(done, 'Tuktuk the Returned')).toMatch(/Legendary Artifact Creature — Goblin Golem/);
  });
  it('Tui and La become untapped, and tapped, together', () => {
    const s = table({ ai: { bf: [card('Tui and La, Moon and Ocean', 'ai', { tapped: true })], hand: ['Village Bell-Ringer', 'Twiddle'] } });
    const up = settle(cast(s, 'Village Bell-Ringer'));
    expect([counters(up, 'ai', 'Tui and La, Moon and Ocean'), named(up, 'ai', 'Tui and La, Moon and Ocean')[0].tapped]).toEqual([1, false]);
    // One that was untapped all along became nothing.
    const still = { ...s, aiBattlefield: s.aiBattlefield.map(c => ({ ...c, tapped: false })) };
    expect(counters(settle(cast(still, 'Village Bell-Ringer')), 'ai', 'Tui and La, Moon and Ocean')).toBe(0);
  });
  it('Watcher of the Wayside: one player mills, its controller gains the life', () => {
    const lib = ['Forest', 'Island', 'Shock'], s = table({ player: { lib }, ai: { hand: ['Watcher of the Wayside'], lib }, ai2: { lib } });
    const done = settle(cast(s, 'Watcher of the Wayside'));
    expect(['player', 'ai', 'ai2', 'ai3'].map(seat => names(done, seat, 'gy').length).sort()).toEqual([0, 0, 0, 2]);
    expect([done.aiLife, names(done, 'ai', 'gy').length]).toEqual([42, 0]);
  });
  it.each([['Plague Boiler', 'chooseOne'], ['Sigurd, Jarl of Ravensthorpe', 'unparsed']])('%s: "put … or remove …" is left to the players, not always a counter more', (name, kind) => {
    const [a] = compileAbilities(card(name)).filter(x => x.kind === 'activated');
    expect(a.effects.map(e => e.kind)).toEqual([kind]);
  });
});

describe('"until this Vehicle / Saga leaves the battlefield" (CR 610.3)', () => {
  it.each([['Detention Chariot', 'Hill Giant'], ['Dimensional Exile', 'Hill Giant']])('%s gives the card back when it leaves', (name, foe) => {
    const home = card('Plains');
    let s = table({ ai: { bf: [home], hand: [name] }, ai2: { bf: [foe] } });
    s = settle(cast(s, name, name === 'Dimensional Exile' ? { targets: [home.instanceId] } : {}));
    expect(names(s, 'ai2', 'bf')).toEqual([]);
    const gone = resolveSpell({ ...s, ai3Hand: [card('Boomerang', 'ai3')] }, 'Boomerang', { targetCardId: idOf(s, name) }, 'ai3');
    expect([names(gone, 'ai2', 'bf'), names(gone, 'ai2', 'ex')]).toEqual([[foe], []]);
  });
});
