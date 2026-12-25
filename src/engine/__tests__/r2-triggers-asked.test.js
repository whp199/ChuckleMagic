import { describe, it, expect } from 'vitest';
import { card, change, fire, human, names, settle, strike, table } from './r2-triggers.fixture';
import { resolveScriptedItem } from '../resolution';
import { chooseZoneTriggerTarget } from '../zoneTargets';

const seated = (zones, over = {}) => human(table({ player: zones }, { activePlayer: 'player', ...over }), 'player');
const resolve = s => { const item = s.stack.at(-1), r = resolveScriptedItem(s, item, {}); return { s, item, ...r }; };

// CR 603.5: "you may" is decided as the trigger resolves.
describe('"you may" is the player\'s to say', () => {
  it('Judge of Currents and Quest for Renewal ask when a creature becomes tapped', () => {
    const tapped = name => { const m = card('Coral Merfolk', 'player'); return change(seated({ bf: [name, m] }), [{ type: 'TAP_UNTAP_CARD', cardId: m.instanceId, tapped: true }], 'player'); };
    const judge = resolve(tapped('Judge of Currents'));
    expect(judge.requests[0]).toMatchObject({ type: 'mayGate', mayEffects: [{ kind: 'life', amount: 1 }] });
    const quest = resolve(tapped('Quest for Renewal')).state;
    expect(quest.pendingResolutionChoice.labels).toEqual(['Add a counter', 'Leave counters']);
  });
  it('a computer seat puts the quest counter and gains the life', () => {
    const m = card('Coral Merfolk');
    const s = settle(change(table({ ai: { bf: ['Judge of Currents', 'Quest for Renewal', m] } }), [{ type: 'TAP_UNTAP_CARD', cardId: m.instanceId, tapped: true }], 'ai'));
    expect([s.aiLife, s.aiBattlefield.find(c => c.name === 'Quest for Renewal').counters.quest]).toEqual([41, 1]);
  });
  it('Thor, Virtue of Courage and Harnesser of Storms ask before anything is exiled', () => {
    const burnt = name => resolve(change(seated({ bf: [name], lib: ['Forest', 'Forest', 'Forest'] }),
      [{ type: 'CHANGE_LIFE', target: 'ai2', amount: -2, isDamage: true, sourceCard: card('Shock', 'player'), sourceSide: 'player' }], 'player')).requests[0];
    for (const name of ['Thor, Guardian of Midgard', 'Virtue of Courage'])
      expect(burnt(name)).toMatchObject({ type: 'chooseOne', labels: ['Exile the top 2 cards of your library', 'Exile nothing'], optionMutations: [[{ amount: 2 }], []] });
    const cast = resolve(fire(seated({ bf: ['Harnesser of Storms'], lib: ['Forest'] }), { type: 'cast', controller: 'player', subject: card('Shock', 'player') }));
    expect(cast.requests[0].labels).toEqual(['Exile the top card of your library', 'Exile nothing']);
  });
  it('Zombie Cannibal and Grixis Sojourners may leave the card where it is', () => {
    const cannibal = card('Zombie Cannibal', 'player'), shock = card('Shock', 'ai2');
    const hit = fire(human(table({ player: { bf: [cannibal] }, ai2: { gy: [shock] } }, { activePlayer: 'player' }), 'player'),
      { type: 'combatDamageToPlayer', controller: 'player', subject: cannibal, payload: { damage: 1, defender: 'ai2' } });
    // No card at all is the "no": the choice allows for it.
    const after = (s, picked) => { const r = resolve(chooseZoneTriggerTarget(s, picked)).state; return [names(r, 'ai2', 'gy'), names(r, 'ai2', 'ex')]; };
    const sojourner = card('Grixis Sojourners', 'player');
    const dead = fire(human(table({ player: { gy: [sojourner] }, ai2: { gy: [shock] } }), 'player'), { type: 'dies', controller: 'player', subject: sojourner });
    for (const s of [hit, dead]) expect([after(s, []), after(s, [shock.instanceId])]).toEqual([[['Shock'], []], [[], ['Shock']]]);
  });
  it('Acolyte of Affliction takes back a permanent card only', () => {
    const acolyte = card('Acolyte of Affliction');
    const s = gy => settle(fire(table({ ai: { bf: [acolyte], gy, lib: ['Forest', 'Forest'] } }), { type: 'etb', controller: 'ai', subject: acolyte }));
    expect(names(s(['Divination', 'Grizzly Bears']), 'ai', 'hand')).toEqual(['Grizzly Bears']);
  });
  it("Auntie's Snitch asks before it comes back, and is silent on the battlefield (CR 603.4)", () => {
    const hit = zones => strike(seated(zones), ['Goblin Piker'], 'ai2', 'player');
    const s = hit({ bf: ['Goblin Piker'], gy: ["Auntie's Snitch"] });
    expect([s.requests?.[0]?.type, names(s, 'player', 'gy')]).toEqual(['mayGate', ["Auntie's Snitch"]]);
    expect(hit({ bf: ['Goblin Piker', "Auntie's Snitch"] }).logHistory.join()).not.toMatch(/Snitch/);
  });
});
