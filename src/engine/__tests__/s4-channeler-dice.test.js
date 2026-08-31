// 0.7.3 S4 — Chaos Channeler runs deterministically, end to end.
//
// Reported live (alongside the S2 phantom fire): "no D20 to roll, need dice
// rolling added too." The dice machinery existed since 0.6.2 G3; what was
// missing was (a) the rows' second printed templating of the impulse window
// ("You may play it this turn."), and (b) diceTable admitting a row that IS
// the G1 self-impulse shape, tagged for the rung instead of refused. The
// result feeds the 0.7.2 ghost hand: a roll fans one/two/three impulse
// ghosts with an end-of-turn window.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { ghostHandEntries, castableFromExile } from '../abilities';

const CHANNELER_TEXT = 'Wild Magic Surge — Whenever this creature attacks, roll a d20.\n1—9 | Exile the top card of your library. You may play it this turn.\n10—19 | Exile the top two cards of your library. You may play them this turn.\n20 | Exile the top three cards of your library. You may play them this turn.';

const card = (name, over = {}) => ({
  instanceId: `s4_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine: 'Creature — Human', rulesText: '', counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'combat', activePlayer: 'player',
  turnNumber: 3,
  ...over
});

const channelerTrigger = () => {
  const original = card('Chaos Channeler', {
    typeLine: 'Creature — Human Shaman', power: 4, toughness: 3,
    rulesText: CHANNELER_TEXT, instanceId: 's4_chan'
  });
  return {
    original,
    item: {
      instanceId: 's4_item',
      card: {
        name: 'Chaos Channeler Attack Trigger', typeLine: 'Triggered Ability',
        rulesText: `"Chaos Channeler" attacks. Triggered ability of Chaos Channeler: ${CHANNELER_TEXT}`,
        instanceId: 's4_chan_t', isTrigger: true, originalCard: original
      },
      controller: 'player', targetCardId: null, countered: false, isTrigger: true,
      triggerContext: { eventType: 'attack', subjectName: 'Chaos Channeler' }
    }
  };
};

afterEach(() => vi.restoreAllMocks());

describe('S4 — the attack trigger rolls, exiles, and stamps the window', () => {
  it('a mid roll (10—19) impulse-exiles TWO cards that join the ghost hand', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);   // 1 + floor(0.5*20) = 11
    const { original, item } = channelerTrigger();
    const lib = [card('Top A'), card('Top B'), card('Top C')];
    const state = baseState({ playerBattlefield: [original], playerLibrary: lib, stack: [item] });
    const { handled, state: next } = resolveScriptedItem(state, item, {});
    expect(handled).toBe(true);
    const log = next.logHistory.join('\n');
    expect(log).toMatch(/rolls a d20 for "Chaos Channeler": 11\./);
    expect(next.playerExile).toHaveLength(2);
    expect(next.playerLibrary).toHaveLength(1);
    next.playerExile.forEach(c => {
      expect(c.castPermission?.by).toBe('player');
      expect(castableFromExile(c, next, 'player')).toBe(true);
    });
    const ghosts = ghostHandEntries(next, 'player');
    expect(ghosts).toHaveLength(2);
    expect(ghosts.every(g => g.zone === 'exile')).toBe(true);
  });

  it('a 20 exiles three; a low roll exiles one', () => {
    const { original, item } = channelerTrigger();
    const mk = () => baseState({
      playerBattlefield: [original],
      playerLibrary: [card('A'), card('B'), card('C'), card('D')],
      stack: [item]
    });
    vi.spyOn(Math, 'random').mockReturnValue(0.999);  // 20
    expect(resolveScriptedItem(mk(), item, {}).state.playerExile).toHaveLength(3);
    vi.restoreAllMocks();
    vi.spyOn(Math, 'random').mockReturnValue(0);      // 1
    expect(resolveScriptedItem(mk(), item, {}).state.playerExile).toHaveLength(1);
  });

  it('the window closes with the turn: the stamp carries an expiry', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { original, item } = channelerTrigger();
    const state = baseState({ playerBattlefield: [original], playerLibrary: [card('A')], stack: [item] });
    const { state: next } = resolveScriptedItem(state, item, {});
    const stamped = next.playerExile[0];
    expect(Number.isFinite(stamped.castPermission?.expiresAfterTurn)).toBe(true);
    // On a later turn the permission has lapsed and the ghost is gone.
    const later = { ...next, turnNumber: next.turnNumber + 2 };
    expect(ghostHandEntries(later, 'player')).toHaveLength(0);
  });
});
