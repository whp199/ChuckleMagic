// 0.7.15 ZH — "When you cast this spell" had no server anywhere.
//
// Reported live (debug-2026-08-31T03-05-02, entry 997): the player hard-cast
// Cityscape Leveler for {7} and nothing was destroyed. The card is the corpus's
// ONLY non-reminder printing of a self-cast trigger, and it prints it as a
// compound — "When you cast this spell AND whenever this creature attacks" —
// which turned out to be three separate holes stacked on one clause:
//
//   1. `triggerEventsOf` classified the compound cast-ONLY on first-match
//      order, so the ATTACK half never matched either. That half was not
//      "working" as the 0.6.0 E7 record implies; it reached the stack with an
//      UNSTAMPED wrapper and fell through to the LLM enactor, which is why it
//      looked alive in games with a model configured and did nothing in
//      Practice Mode.
//   2. `triggerScopeOf` read "when you cast…" with the Wharf Infiltrator rule
//      and answered 'ownSide', so even a matching event skipped the subject
//      gate entirely.
//   3. the `cast` event carried `checkSubject: false` — "the spell itself is on
//      the stack; only observers listen" — which is true of where the card sits
//      and false of whose trigger it is.
//
// The reminder-text guard is load-bearing, not decorative: Cascade, Demonstrate
// and Replicate all spell their reminder "(When you cast this spell, …)" and
// NONE of the three has a server in this engine. 7 corpus cards match the raw
// phrase; exactly 1 survives stripping parentheses.
//
// Corpus sweep over all 760 cached cards, before/after: ONE card gains a
// self-cast trigger, and the six cast OBSERVERS are byte-identical.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { pushSpellToStack, emitEvent } from '../events';
import { compileAbilities } from '../abilities';
import { triggerEventsOf, triggerScopeOf, matchTriggeredAbilities } from '../abilityTriggers';

const LEVELER = {
  instanceId: 'zh_cl', owner: 'player', name: 'Cityscape Leveler',
  typeLine: 'Artifact Creature — Construct',
  rulesText: 'Trample\nWhen you cast this spell and whenever this creature attacks, destroy up to one target nonland permanent. Its controller creates a tapped Powerstone token.\nUnearth {8}',
  counters: 0, tapped: false, cmc: 8,
};
const CASCADE = {
  instanceId: 'zh_sa', owner: 'player', name: 'Shardless Agent',
  typeLine: 'Artifact Creature — Human Rogue',
  rulesText: 'Cascade (When you cast this spell, exile cards from the top of your library until you exile a nonland card that costs less. You may cast it without paying its mana cost. Put the exiled cards on the bottom of your library in a random order.)',
  counters: 0, tapped: false, cmc: 3,
};
const RHYSTIC = {
  instanceId: 'zh_rs', owner: 'ai', name: 'Rhystic Study', typeLine: 'Enchantment',
  rulesText: 'Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.',
  counters: 0, tapped: false, cmc: 3,
};

const base = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], activePlayer: 'player', ...over
});
const cast = (card, controller = 'player', over = {}) =>
  pushSpellToStack(base(over), { instanceId: 'zh_si', controller, card });

describe('ZH — the compound reads as two events, on the subject', () => {
  const trig = () => compileAbilities(LEVELER).find(a => a.kind === 'triggered');

  it('classifies BOTH events, and scopes the compound to the subject', () => {
    expect(triggerEventsOf(trig().trigger)).toEqual(['cast', 'attack']);
    expect(triggerScopeOf(trig().trigger, LEVELER)).toBe('self');
  });

  it('matches on cast AND on attack — neither half did before', () => {
    ['cast', 'attack'].forEach(ev => {
      expect(matchTriggeredAbilities(LEVELER, ev, {
        controller: 'player', subjectController: 'player', subject: LEVELER, state: {}
      })).toHaveLength(1);
    });
  });

  it('the subject gate is real: it does not match somebody else casting', () => {
    const other = { ...LEVELER, instanceId: 'zh_other' };
    expect(matchTriggeredAbilities(LEVELER, 'cast', {
      controller: 'ai', subjectController: 'ai', subject: other, state: {}
    })).toHaveLength(0);
  });
});

describe('ZH — the bus stacks it above the spell, with the ability stamped', () => {
  it('a hard cast stacks the trigger ON TOP of the spell, so it resolves first', () => {
    const r = cast(LEVELER);
    expect(r.stacked).toEqual(['Cityscape Leveler']);
    expect(r.state.stack.map(i => i.card.name))
      .toEqual(['Cityscape Leveler', 'Cityscape Leveler Cast Trigger']);
  });

  it('the wrapper carries the COMPILED ability, not a fallback for the enactor', () => {
    const item = cast(LEVELER).state.stack.find(i => i.isTrigger);
    expect((item.card.ability.effects || []).map(e => e.kind)).toEqual(['destroy', 'token']);
  });

  it('the attack half is stamped too — it used to reach the stack unstamped', () => {
    const r = emitEvent(base({ playerBattlefield: [LEVELER] }),
      { type: 'attack', subject: LEVELER, controller: 'player' });
    const item = r.state.stack.find(i => i.isTrigger);
    expect(item.card.name).toBe('Cityscape Leveler Attack Trigger');
    expect((item.card.ability.effects || []).map(e => e.kind)).toEqual(['destroy', 'token']);
  });
});

describe('ZH — what must stay silent', () => {
  it('a Cascade reminder is not a printed trigger', () => {
    const r = cast(CASCADE);
    expect({ stacked: r.stacked, fired: r.fired }).toEqual({ stacked: [], fired: [] });
  });

  it('a cast TAX does not tax itself — the registry is observers all the way down', () => {
    const r = cast(RHYSTIC, 'ai');
    expect({ stacked: r.stacked, fired: r.fired }).toEqual({ stacked: [], fired: [] });
  });

  it('…and still taxes the opponent it is there for', () => {
    const r = cast(CASCADE, 'player', { aiBattlefield: [RHYSTIC] });
    expect([...r.stacked, ...r.fired]).toContain('Rhystic Study');
  });
});
