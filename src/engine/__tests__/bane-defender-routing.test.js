import { describe, it, expect } from 'vitest';
import fixture from './fixtures/bane-defender-routing.json';
import { fourSeatState, SEATS, eliminated } from './deckd.fixture';
import { declareAttackers } from '../attackers';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamage } from '../../services/combatResolve';
import { viewFor, fromView } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), owner,
  instanceId: `${owner}_defender_${++seq}`, enteredAt: seq, tapped: false, summoningSickness: false, ...extra });
const resolve = state => {
  const result = resolveScriptedItem(state, state.stack.at(-1));
  expect(result.handled).toBe(true); return result.state;
};

describe('Bane of Bala Ged defending-player routing', () => {
  it.each(SEATS)('attacks the last surviving opponent %s, exiles two before blockers and keeps the other Plains', defender => {
    const attacker = SEATS.find(side => side !== defender);
    const bane = card('Bane of Bala Ged', attacker), bullies = card('The Beamtown Bullies', attacker);
    let state = fourSeatState({ activePlayer: attacker, priorityPlayer: attacker, currentPhase: 'declareAttackers',
      [attacker + 'Battlefield']: [bane, bullies], [defender + 'Life']: 37,
      [defender + 'Battlefield']: ['Bojuka Bog', 'Skullclamp', 'Plains', 'Sol Ring', 'Teysa Karlov', 'Plains', 'Swamp', 'Everflowing Chalice']
        .map(name => card(name, defender, { tapped: !['Skullclamp', 'Everflowing Chalice'].includes(name) })) });
    for (const side of SEATS.filter(s => s !== attacker && s !== defender)) state = eliminated(state, side);
    const result = declareAttackers(state, attacker, [{ cardId: bane.instanceId }, { cardId: bullies.instanceId }]);
    expect(result.refused).toEqual([]); state = result.state;
    expect(state.stack).toHaveLength(1);
    expect(state.stack[0].triggerContext.payload.defender).toBe(defender);
    for (const side of SEATS) expect(fromView(viewFor(state, side), side)).toEqual(state);
    state = resolve(state);
    expect(state.currentPhase).toBe('declareAttackers');
    expect(state.stack).toEqual([]);
    expect(state[defender + 'Exile'].map(c => c.name)).toEqual(['Bojuka Bog', 'Plains']);
    expect(state[defender + 'Battlefield'].filter(c => c.name === 'Plains')).toHaveLength(1);
    expect(state[defender + 'Battlefield']).toHaveLength(6);
    expect(state[defender + 'Life']).toBe(37);
    const damage = resolveCombatDamage({ ...state, currentPhase: 'combatDamage' }).steps[0];
    expect(damage.state[defender + 'Life']).toBe(26);
  });

  it('a split attack makes only Bane\'s defender exile permanents', () => {
    const bane = card('Bane of Bala Ged', 'player'), bullies = card('The Beamtown Bullies', 'player');
    const state = fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'declareAttackers',
      playerBattlefield: [bane, bullies], ai2Battlefield: [card('Plains', 'ai2'), card('Swamp', 'ai2')],
      ai3Battlefield: [card('Plains', 'ai3'), card('Swamp', 'ai3')] });
    const done = resolve(declareAttackers(state, 'player', [
      { cardId: bane.instanceId, defender: 'ai3' }, { cardId: bullies.instanceId, defender: 'ai2' }
    ]).state);
    expect(done.ai3Exile).toHaveLength(2);
    expect(done.ai2Battlefield).toHaveLength(2);
    expect(done.ai2Exile).toEqual([]);
  });
});
