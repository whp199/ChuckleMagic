// Whose permanent a trigger may aim at when its target names a player by the
// event: "defending player" is the player the creature attacks (CR 506.2),
// "that player" the one the event happened to (CR 115.1, 603.3d).
import { describe, it, expect } from 'vitest';
import { triggerTargetSpec } from '../abilities';
import { legalTargetsForSpec } from '../resolution';
import { observeTargetEvents } from '../targetEvents';
import { card, table, fire, settle, find, human } from './trigger-effects.fixture';

const boards = () => ({
  aiBattlefield: [card('Grizzly Bears', 'ai')], ai2Battlefield: [card('Goblin Piker', 'ai2')], ai3Battlefield: [card('Elvish Warrior', 'ai3')]
});
const offered = (state, controller = 'player') => {
  const item = state.stack.at(-1), source = item.card.originalCard;
  return legalTargetsForSpec(state, triggerTargetSpec(item.card.ability, source), source, controller).map(c => c.name);
};
const attack = (state, id, at) => {
  const subject = find(state, id);
  return fire(state, { type: 'attack', controller: 'player', subject: { ...subject, attacking: true, attackingPlayer: at }, defender: at, payload: { attackerId: id, defender: at } });
};

describe('"defending player controls"', () => {
  it.each([['ai', 'Grizzly Bears'], ['ai2', 'Goblin Piker'], ['ai3', 'Elvish Warrior']])('The Wasp attacking %s taps that player\'s creature', (at, theirs) => {
    const wasp = card('The Wasp, Winsome Avenger'), s = attack(table({ ...boards(), playerBattlefield: [wasp, card('Grizzly Bears')] }), wasp.instanceId, at);
    expect(offered(s)).toEqual([theirs]);
    const done = settle(s);
    expect(['ai', 'ai2', 'ai3'].filter(seat => done[`${seat}Battlefield`][0].tapped)).toEqual([at]);
  });
  it('an Equipment\'s trigger reads whom its creature attacks', () => {
    const bears = card('Grizzly Bears'), shield = card("Captain America's Shield", 'player', { attachedTo: bears.instanceId });
    const s = attack(table({ ...boards(), playerBattlefield: [bears, shield] }), bears.instanceId, 'ai2');
    expect(offered(s)).toEqual(['Goblin Piker']);
  });
  it('a player without a creature has nothing to tap, whatever the others have', () => {
    const wasp = card('The Wasp, Winsome Avenger'), s = attack(table({ ...boards(), ai2Battlefield: [], playerBattlefield: [wasp] }), wasp.instanceId, 'ai2');
    expect(offered(s)).toEqual([]);
    const done = settle(s);
    expect(['ai', 'ai3'].map(seat => done[`${seat}Battlefield`][0].tapped)).toEqual([false, false]);
  });
});

describe('"that player controls"', () => {
  it('Sunder Shaman destroys an artifact or enchantment of the player it damaged', () => {
    const shaman = card('Sunder Shaman'), mine = card('Bonesplitter');
    const s = fire(table({ playerBattlefield: [shaman, mine], aiBattlefield: [card('Bonesplitter', 'ai')], ai2Battlefield: [card('Bonesplitter', 'ai2')] }),
      { type: 'combatDamageToPlayer', controller: 'player', subject: shaman, payload: { damage: 5, defender: 'ai2' } });
    const done = settle(s);
    expect([done.playerBattlefield.length, done.aiBattlefield.length, done.ai2Battlefield.length]).toEqual([2, 1, 0]);
  });
  it('Topplegeist taps a creature of the player whose upkeep it is', () => {
    const types = ['Lightning', 'Rock', 'Page', 'Hut'].map((n, i) => ({ instanceId: n, name: n, typeLine: ['Instant', 'Artifact', 'Sorcery', 'Land'][i], rulesText: '' }));
    const s = fire(table({ ...boards(), playerBattlefield: [card('Topplegeist')], playerGraveyard: types }, { activePlayer: 'ai3' }), { type: 'upkeep', controller: 'ai3' });
    const done = settle(s);
    expect(['ai', 'ai2', 'ai3'].filter(seat => done[`${seat}Battlefield`][0].tapped)).toEqual(['ai3']);
  });
  it('Scalelord Reckoner destroys a permanent of the player who aimed at the Dragon', () => {
    const dragon = card('Scalelord Reckoner');
    const aura = { instanceId: 'spell', controller: 'ai2', targetCardId: dragon.instanceId, card: card('Pacifism', 'ai2') };
    const s = observeTargetEvents(table({ ...boards(), playerBattlefield: [dragon], stack: [aura] }));
    expect(offered(s)).toEqual(['Goblin Piker']);
  });
  it('a person is offered that player\'s permanents only', () => {
    const shaman = card('Sunder Shaman');
    const s = fire(human(table({ playerBattlefield: [shaman, card("Captain America's Shield")], aiBattlefield: [card("Captain America's Shield", 'ai')], ai2Battlefield: [card("Captain America's Shield", 'ai2')] }), 'player'),
      { type: 'combatDamageToPlayer', controller: 'player', subject: shaman, payload: { damage: 5, defender: 'ai' } });
    const item = s.stack.at(-1), spec = triggerTargetSpec(item.card.ability, item.card.originalCard);
    expect(legalTargetsForSpec(s, spec, item.card.originalCard, 'player').map(c => c.instanceId)).toEqual(["ai_Captain America's Shield"]);
  });
});

describe('"other than that creature"', () => {
  it('the creature the opponent aimed at gets no counter (Pawpatch Recruit)', () => {
    const recruit = card('Pawpatch Recruit'), bears = card('Grizzly Bears'), piker = card('Goblin Piker');
    const aimedAt = subject => offered(fire(table({ playerBattlefield: [recruit, bears, piker] }),
      { type: 'becameTarget', controller: 'player', subject, isSpell: true, sourceSide: 'ai', payload: { isSpell: true, sourceSide: 'ai' } }));
    expect(aimedAt(bears)).toEqual(['Pawpatch Recruit', 'Goblin Piker']);
    expect(aimedAt(recruit)).toEqual(['Grizzly Bears', 'Goblin Piker']);
  });
});
