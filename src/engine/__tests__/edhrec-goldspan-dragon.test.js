// EDHREC — Goldspan Dragon: "Whenever this creature attacks or becomes the
// target of a spell, create a Treasure token." One trigger on two events. The
// round-2 showcase pod (2026-09-16) stacked its attack trigger four times and
// handed every one to the enactor: `triggerEventsOf` classified the compound
// as becameTarget only, so the attack event's self-verb anchor built the
// stack item but no compiled ability was stamped on it, while the target half
// resolved through the token rung. The audit credited the card because the
// target half compiled. Both halves are the same compiled ability now.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';
import { triggerEventsOf, matchTriggeredAbilities } from '../abilityTriggers';
import { declareAttackers } from '../attackers';
import { observeTargetEvents } from '../targetEvents';
import { resolveScriptedItem } from '../resolution';
import { fourSeatState, perm, SEATS } from './deckd.fixture';

const GOLDSPAN_TEXT = 'Flying, haste\nWhenever this creature attacks or becomes the target of a spell, create a Treasure token.\nTreasures you control have "{T}, Sacrifice this artifact: Add two mana of any one color."';
const NAMED_TEXT = GOLDSPAN_TEXT.replace('this creature attacks', 'Goldspan Dragon attacks');
const goldspan = (owner, over = {}) => perm(owner, 'goldspan', 'Goldspan Dragon', 'Creature — Dragon', {
  rulesText: GOLDSPAN_TEXT, manaCost: '{3}{R}{R}', cmc: 5, power: '4', toughness: '4', keywords: ['Flying', 'Haste'], enteredAt: 1, summoningSickness: false, ...over,
});
const bolt = (owner, over = {}) => ({ instanceId: `${owner}_bolt`, name: 'Lightning Bolt', typeLine: 'Instant', manaCost: '{R}', cmc: 1, rulesText: 'Lightning Bolt deals 3 damage to any target.', owner, ...over });
const treasures = (s, side) => s[`${side}Battlefield`].filter(c => /^Treasure/.test(c.name) && c.isToken);
const resolve = (s) => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };
const others = (side) => SEATS.filter(x => x !== side);

describe('the compound trigger', () => {
  it('is one ability on two events, under either printing of the subject', () => {
    for (const rulesText of [GOLDSPAN_TEXT, NAMED_TEXT]) {
      const card = goldspan('player', { rulesText });
      const triggered = compileAbilities(card).filter(a => a.kind === 'triggered');
      expect(triggered).toHaveLength(1);
      expect(triggered[0].confidence).toBe('parsed');
      expect(triggered[0].effects.map(e => e.kind)).toEqual(['token']);
      expect(triggerEventsOf(triggered[0].trigger)).toEqual(['attack', 'becameTarget']);
    }
  });
  it('matches its own attack and not another creature’s', () => {
    const card = goldspan('ai2');
    const other = perm('ai2', 'ai2_bear', 'Grizzly Bears', 'Creature — Bear', { power: '2', toughness: '2' });
    expect(matchTriggeredAbilities(card, 'attack', { controller: 'ai2', subjectController: 'ai2', subject: card })).toHaveLength(1);
    expect(matchTriggeredAbilities(card, 'attack', { controller: 'ai2', subjectController: 'ai2', subject: other })).toHaveLength(0);
  });
  it('matches a spell aimed at it by anyone, and refuses an ability', () => {
    const card = goldspan('ai2');
    const ctx = { controller: 'ai2', subjectController: 'ai2', subject: card };
    expect(matchTriggeredAbilities(card, 'becameTarget', { ...ctx, sourceSide: 'ai3', isSpell: true })).toHaveLength(1);
    expect(matchTriggeredAbilities(card, 'becameTarget', { ...ctx, sourceSide: 'ai2', isSpell: true })).toHaveLength(1);
    expect(matchTriggeredAbilities(card, 'becameTarget', { ...ctx, sourceSide: 'ai3', isSpell: false })).toHaveLength(0);
  });
});

describe('at the table', () => {
  it.each(SEATS)('%s attacks with it: the compiled trigger resolves through the bus to a Treasure, and nothing waits for the enactor', (side) => {
    const defender = others(side)[0];
    let s = fourSeatState({ activePlayer: side, priorityPlayer: side, currentPhase: 'declareAttackers', [`${side}Battlefield`]: [goldspan(side)] });
    const declared = declareAttackers(s, side, [{ cardId: `${side}_goldspan`, defender }]);
    expect(declared.refused).toEqual([]);
    s = declared.state;
    // The 2026-09-16 pod's route: an UNSTAMPED "Goldspan Dragon Attack
    // Trigger" on the stack, carrying the whole card's text for the enactor.
    expect(s.stack.filter(i => i.card?.name === 'Goldspan Dragon Attack Trigger')).toHaveLength(0);
    expect(s.stack).toHaveLength(0);
    expect(treasures(s, side)).toHaveLength(1);
    expect(s.logHistory.some(l => /\[Trigger\] "Goldspan Dragon": create a Treasure token\./.test(l))).toBe(true);
    expect(s.logHistory.some(l => /trigger\(s\) go on the Stack/.test(l))).toBe(false);
  });
  it('an opponent’s spell aimed at it makes one Treasure; its controller’s own spell does too', () => {
    for (const caster of ['ai3', 'ai2']) {
      let s = fourSeatState({ [`ai2Battlefield`]: [goldspan('ai2')] });
      s.stack = [{ instanceId: 'bolt', card: bolt(caster), controller: caster, targetCardId: 'ai2_goldspan', countered: false }];
      s = observeTargetEvents(s);
      expect(s.stack).toHaveLength(2);
      expect(s.stack[1].card.ability?.effects?.[0]?.kind).toBe('token');
      expect(observeTargetEvents(s).stack).toHaveLength(2);
      s = resolve(s);
      expect(treasures(s, 'ai2')).toHaveLength(1);
    }
  });
  it('an ability aimed at it makes nothing', () => {
    let s = fourSeatState({ [`ai2Battlefield`]: [goldspan('ai2')] });
    s.stack = [{ instanceId: 'ping', card: { ...bolt('ai3'), isAbility: true, name: 'Prodigal Pyromancer Ability' }, controller: 'ai3', targetCardId: 'ai2_goldspan', countered: false }];
    expect(observeTargetEvents(s).stack).toHaveLength(1);
  });
});
