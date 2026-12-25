// "Whenever you cast a spell this turn, …" said by a chapter or an activated ability is a delayed triggered ability
// (CR 603.7): it exists once that ability has resolved, and the permanent itself hears nothing.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { table, card, cast, activate, human, names, resolveSpell, size, settle } from './r2-effects-table.fixture';
import { advanceSagas, fireUpkeepEndTriggers } from '../mutations';
import { phaseTriggerEventFor } from '../phases';
import { emitEvent } from '../events';
import { resolveCombatDamageStep } from '../combatDamage';

const at = (saga, lore, spell) => {
  const s = table({ ai: { hand: [spell], bf: ['Craw Wurm', saga] } });
  s.aiBattlefield[1].counters = { lore };
  return s;
};
const lives = s => [s.aiLife, s.playerLife + s.ai2Life + s.ai3Life];

describe('a chapter that listens for the rest of the turn', () => {
  it.each([['Showdown of the Skalds', 'Shock'], ['Rediscover the Way', 'Shock']])('%s: nothing is heard before that chapter', (saga, spell) => {
    const z = cast(at(saga, 1, spell), spell, { targets: ['ai2'] });
    expect([z.unread, z.stack.length, size(z, 'Craw Wurm')]).toEqual([undefined, 0, '6/4']);
  });
  it('Showdown of the Skalds: from the second chapter on, once for each spell', () => {
    const z = cast(settle(advanceSagas(at('Showdown of the Skalds', 1, 'Shock'), 'ai', {})), 'Shock', { targets: ['ai2'] });
    expect([z.unread, size(z, 'Craw Wurm')]).toEqual([undefined, '7/5']);
  });
  it('Thunder of Unity: drains for a creature after its second chapter, not before', () => {
    const early = cast(at('Thunder of Unity', 1, 'Hill Giant'), 'Hill Giant');
    const late = cast(settle(advanceSagas(at('Thunder of Unity', 1, 'Hill Giant'), 'ai', {})), 'Hill Giant');
    expect([early.unread, lives(early), lives(late)]).toEqual([undefined, [40, 120], [41, 117]]);
  });
});

describe('Vizkopa Guildmage', () => {
  it('drains for life gained only after its ability', () => {
    const s = table({ ai: { hand: ['Healing Salve'], bf: ['Vizkopa Guildmage'] } }), salve = z => cast(z, 'Healing Salve', { targets: ['ai'], chosenModes: [0], targetCardIds: ['ai'] });
    expect([lives(salve(s)), lives(salve(activate(s, 'Vizkopa Guildmage', /Whenever you gain life/)))]).toEqual([[43, 120], [43, 111]]);
  });
});

const upkeep = (s, seat = 'ai') => settle(fireUpkeepEndTriggers({ ...s, currentPhase: 'upkeep', activePlayer: seat }, phaseTriggerEventFor('upkeep'), seat).state);

describe('"at the beginning of the next turn\'s upkeep"', () => {
  it.each([['Mishra\'s Bauble'], ['Urza\'s Bauble'], ['Barbed Sextant'], ['Pyknite'], ['Archangel Avacyn'], ['Relic Robber']])('%s in play does nothing in an upkeep of its own', name => {
    const s = table({ ai: { bf: [name], lib: ['Forest'] } }), z = upkeep(s);
    expect([z.unread, z.stack.length, names(z, 'ai', 'Hand'), z.logHistory.length]).toEqual([undefined, 0, [], s.logHistory.length]);
  });
  it('Mishra\'s Bauble draws one card, in the next upkeep only', () => {
    const s = table({ ai: { bf: ['Mishra\'s Bauble'], lib: ['Forest', 'Island', 'Swamp'] }, ai2: { lib: ['Shock'] } });
    const used = activate(s, 'Mishra\'s Bauble', /Look at/, { targets: ['ai2'] }), once = upkeep(used, 'ai2');
    expect([used, once, upkeep(once)].map(z => names(z, 'ai', 'Hand'))).toEqual([[], ['Forest'], ['Forest']]);
  });
  it('a trigger printed for every upkeep is still heard', () => {
    const z = upkeep(table({ ai: { bf: ['Dragon Broodmother'] } }));
    expect(names(z, 'ai', 'Battlefield')).toEqual(['Dragon Broodmother', 'Dragon Token']);
  });
});

const hits = (name, seat = 'ai', over = {}) => {
  const s = table({ ai: { bf: [name] }, ai3: { bf: ['Metallic Sliver'] }, ...over }, { currentPhase: 'combatDamage' });
  for (const q of ['ai', 'ai2', 'ai3']) s[`${q}Library`] = Array.from({ length: 5 }, () => s[`${q}Library`]).flat();
  const c = seat === 'ai' ? s.aiBattlefield[0] : s.ai3Battlefield[0];
  Object.assign(c, { attacking: true, defender: 'ai2' });
  return settle(emitEvent(s, { type: 'combatDamageToPlayer', controller: seat, subject: c, payload: { damage: 2, defender: 'ai2' } }, {}).state);
};
const LIBS = { ai: { bf: ['Shriekgeist'], lib: ['Forest'] }, ai2: { lib: ['Island'] }, ai3: { bf: ['Metallic Sliver'], lib: ['Swamp'] } };

describe('who gets it when a creature deals combat damage to a player', () => {
  it('Relic Robber: the player who was hit, a token with both of its sentences', () => {
    const z = hits('Relic Robber');
    expect([names(z, 'ai', 'Battlefield'), z.ai2Battlefield.map(c => c.rulesText)]).toEqual([['Relic Robber'], ['This token can\'t block.\nAt the beginning of your upkeep, this token deals 1 damage to you.']]);
    expect([upkeep(z, 'ai').ai2Life, upkeep(z, 'ai2').ai2Life]).toEqual([40, 39]);
  });
  it('Shriekgeist: that player mills', () => {
    const z = hits('Shriekgeist', 'ai', LIBS);
    expect([names(z, 'ai', 'Graveyard'), names(z, 'ai2', 'Graveyard')]).toEqual([[], ['Island', 'Island']]);
  });
  it.each([['ai', [1, 0]], ['ai3', [0, 1]]])('Synapse Sliver: the controller of the Sliver that hit (%s)', (seat, drawn) => {
    const z = hits('Synapse Sliver', seat, { ...LIBS, ai: { bf: ['Synapse Sliver'], lib: ['Forest'] } });
    expect([z.aiHand.length, z.ai3Hand.length]).toEqual(drawn);
  });
  it('Brood Sliver: the token too, and no token for a creature that is no Sliver', () => {
    expect([names(hits('Brood Sliver'), 'ai', 'Battlefield').length, names(hits('Brood Sliver', 'ai3'), 'ai3', 'Battlefield').length,
      names(hits('Brood Sliver', 'ai3', { ai: { bf: ['Brood Sliver'] }, ai3: { bf: ['Hill Giant'] } }), 'ai3', 'Battlefield').length]).toEqual([2, 2, 1]);
  });
});

describe('Fecundity', () => {
  // CR 608.2d: the choice is that of the player the ability names.
  const dies = (owner, victim) => {
    const s = human(table({ [owner]: { bf: ['Fecundity'] }, ai3: { hand: ['Murder'] } }, { activePlayer: 'ai3', priorityPlayer: 'ai3' }), 'player');
    s[`${victim}Battlefield`] = [...s[`${victim}Battlefield`], card('Hill Giant', victim)];
    s[`${victim}Library`] = [card('Forest', victim)];
    return resolveSpell(s, 'Murder', { targetCardId: s[`${victim}Battlefield`].at(-1).instanceId }, 'ai3');
  };
  it('asks the person whose creature died, and nobody else for a computer\'s creature', () => {
    const mine = dies('ai', 'player'), theirs = dies('player', 'ai2');
    expect([mine.requests.map(r => [r.type, r.eventFacts.subjectController]), mine.playerHand.length]).toEqual([[['mayGate', 'player']], 0]);
    expect([theirs.requests, names(theirs, 'ai2', 'Hand')]).toEqual([undefined, ['Forest']]);
  });
});

describe('Creepy Doll', () => {
  afterEach(() => vi.restoreAllMocks());
  it.each([[0.1, []], [0.9, ['Craw Wurm']]])('destroys the creature it hit when the flip is won, and only then (%s)', (roll, left) => {
    const s = table({ ai: { bf: ['Creepy Doll'] }, ai2: { bf: ['Craw Wurm'] } }, { currentPhase: 'combatDamage' });
    const doll = s.aiBattlefield[0], wurm = s.ai2Battlefield[0];
    Object.assign(doll, { attacking: true, attackingPlayer: 'ai2', tapped: true, blockedBy: [wurm.instanceId] });
    wurm.blocking = doll.instanceId;
    vi.spyOn(Math, 'random').mockReturnValue(roll);
    const z = settle(resolveCombatDamageStep(s, {}, {}));
    expect([names(z, 'ai2', 'Battlefield'), names(z, 'ai', 'Battlefield')]).toEqual([left, ['Creepy Doll']]);
  });
});
