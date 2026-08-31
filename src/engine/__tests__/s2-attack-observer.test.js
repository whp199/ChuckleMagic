// 0.7.3 S2 — "Whenever this creature attacks" is not an any-creature observer.
//
// Reported live: "I had Chaos Channeler on the battlefield but did not attack
// with him, yet I saw his attack trigger fire off." observesAttack's single
// whole-text regex let its lazy noun filler swallow the binding qualifier, so
// every battlefield card carrying the modern self-form observer-fired on
// EVERY attack declaration, by any creature, on either side — and the same
// swallow made "whenever enchanted/equipped creature attacks" fire for
// arbitrary attackers instead of only the attached host.
//
// Every oracle string below is real Scryfall text unless marked.

import { describe, it, expect } from 'vitest';
import { emitEvent } from '../events';

const card = (name, over = {}) => ({
  instanceId: `s2_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine: 'Creature — Human', rulesText: '', counters: 0, tapped: false,
  ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'combat', activePlayer: 'player',
  ...over
});

const CHANNELER = () => card('Chaos Channeler', {
  typeLine: 'Creature — Human Shaman',
  rulesText: 'Wild Magic Surge — Whenever this creature attacks, roll a d20.\n1—9 | Exile the top card of your library. You may play it this turn.\n10—19 | Exile the top two cards of your library. You may play them this turn.\n20 | Exile the top three cards of your library. You may play them this turn.'
});

describe('S2 — the reported repro: a self-form trigger and a different attacker', () => {
  it("Chaos Channeler stays silent when Lorcan attacks", () => {
    const channeler = CHANNELER();
    const lorcan = card('Lorcan, Warlock Collector', {
      typeLine: 'Legendary Creature — Devil',
      rulesText: "Flying\nWhenever a creature card is put into an opponent's graveyard from anywhere, you may pay life equal to its mana value. If you do, put it onto the battlefield under your control. It's a Warlock in addition to its other types.\nIf a Warlock you control would die, exile it instead."
    });
    const res = emitEvent(baseState({ playerBattlefield: [channeler, lorcan] }),
      { type: 'attack', controller: 'player', subject: lorcan }, {});
    expect(res.stacked).toEqual([]);
    expect(res.fired).toEqual([]);
  });

  it('Chaos Channeler still triggers on its OWN attack (the subject half)', () => {
    const channeler = CHANNELER();
    const res = emitEvent(baseState({ playerBattlefield: [channeler] }),
      { type: 'attack', controller: 'player', subject: channeler }, {});
    expect(res.stacked).toEqual(['Chaos Channeler']);
  });

  it("an AI attack does not fire the player's self-form card either", () => {
    const channeler = CHANNELER();
    const bear = card('Grizzly Bears', { typeLine: 'Creature — Bear', owner: 'ai' });
    const res = emitEvent(baseState({ playerBattlefield: [channeler], aiBattlefield: [bear] }),
      { type: 'attack', controller: 'ai', subject: bear }, {});
    expect(res.stacked).toEqual([]);
    expect(res.fired).toEqual([]);
  });
});

describe('S2 — host-bound observers fire for the host alone', () => {
  const aqueous = (hostId) => card('Aqueous Form', {
    typeLine: 'Enchantment — Aura',
    rulesText: "Enchant creature\nEnchanted creature can't be blocked.\nWhenever enchanted creature attacks, scry 1.",
    attachedTo: hostId, attachedToName: 'Host'
  });

  it('Aqueous Form reacts only to its host, not a sibling attacker', () => {
    const host = card('Host Creature');
    const sibling = card('Sibling Creature');
    const aura = aqueous(host.instanceId);
    const silent = emitEvent(baseState({ playerBattlefield: [host, sibling, aura] }),
      { type: 'attack', controller: 'player', subject: sibling }, {});
    expect(silent.stacked).toEqual([]);
    expect(silent.fired).toEqual([]);
    const hit = emitEvent(baseState({ playerBattlefield: [host, sibling, aura] }),
      { type: 'attack', controller: 'player', subject: host }, {});
    expect([...hit.stacked, ...hit.fired]).toContain('Aqueous Form');
  });

  it('an unattached aura observes nothing', () => {
    const sibling = card('Sibling Creature');
    const aura = aqueous(undefined);
    delete aura.attachedTo;
    const res = emitEvent(baseState({ playerBattlefield: [sibling, aura] }),
      { type: 'attack', controller: 'player', subject: sibling }, {});
    expect(res.stacked).toEqual([]);
    expect(res.fired).toEqual([]);
  });

  it('Bear Umbra\'s granted-quote trigger fires for the host and only the host', () => {
    const host = card('Host Creature');
    const sibling = card('Sibling Creature');
    const umbra = card('Bear Umbra', {
      typeLine: 'Enchantment — Aura',
      rulesText: 'Enchant creature\nEnchanted creature gets +2/+2 and has "Whenever this creature attacks, untap all lands you control."\nTotem armor',
      attachedTo: host.instanceId, attachedToName: host.name
    });
    const silent = emitEvent(baseState({ playerBattlefield: [host, sibling, umbra] }),
      { type: 'attack', controller: 'player', subject: sibling }, {});
    expect(silent.stacked).toEqual([]);
    expect(silent.fired).toEqual([]);
    const hit = emitEvent(baseState({ playerBattlefield: [host, sibling, umbra] }),
      { type: 'attack', controller: 'player', subject: host }, {});
    expect([...hit.stacked, ...hit.fired]).toContain('Bear Umbra');
  });
});
