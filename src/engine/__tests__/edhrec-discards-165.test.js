// EDHREC cluster 165 — discard triggers: every discard clause on a card is
// observed (Bone Miser's land clause was invisible behind its creature clause),
// "a noncreature, nonland card" is one qualifier (Bone Miser, Waste Not), a
// discard paid as a cost is a discard (Archfiend of Ifnir's "cycle or
// discard", Wild Mongrel's cost), "exile that card from your graveyard"
// (Necropotence, Currency Converter, Containment Construct's play window),
// and Tergrid's sacrifice-or-discard. Every oracle string is real Scryfall
// text (fixtures/edhrec-discards-165.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-discards-165.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { matchTriggeredAbilities, discardQualifierOk } from '../abilityTriggers';
import { emitEvent } from '../events';
import { payNonManaCosts } from '../abilityCosts';
import { resolveScriptedItem } from '../resolution';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const firing = (listener, side, discarder, discarded) => matchTriggeredAbilities(listener, 'discard',
  { controller: side, subjectController: discarder, subject: discarded, state: fourSeatState() }).map(a => a.trigger);
const stackedBy = (s, name) => s.stack.filter(i => i.card.originalCard?.name === name);

describe('the discard qualifiers', () => {
  it('Bone Miser: each clause for its own kind of card', () => {
    const miser = card('Bone Miser', 'player');
    expect(firing(miser, 'player', 'player', card('Grizzly Bears', 'player'))).toEqual(['Whenever you discard a creature card']);
    expect(firing(miser, 'player', 'player', card('Forest', 'player'))).toEqual(['Whenever you discard a land card']);
    expect(firing(miser, 'player', 'player', card('Lightning Bolt', 'player'))).toEqual(['Whenever you discard a noncreature, nonland card']);
    expect(firing(miser, 'player', 'ai', card('Lightning Bolt', 'ai'))).toEqual([]);
    const waste = card('Waste Not', 'player');
    expect(firing(waste, 'player', 'ai', card('Sol Ring', 'ai'))).toEqual(['Whenever an opponent discards a noncreature, nonland card']);
    expect(discardQualifierOk('permanent', card('Lightning Bolt', 'ai'))).toBe(false);
    expect(discardQualifierOk('permanent', card('Sol Ring', 'ai'))).toBe(true);
  });
  it('the bus observes every clause: a land discard reaches Bone Miser', () => {
    const miser = card('Bone Miser', 'player');
    const s = fourSeatState({ playerBattlefield: [miser] });
    const fired = emitEvent(s, { type: 'discard', controller: 'player', subject: card('Forest', 'player') }, ctx).state;
    expect(stackedBy(fired, 'Bone Miser')).toHaveLength(1);
  });
});

describe('a discard paid as a cost', () => {
  it('Wild Mongrel\'s discard reaches Archfiend of Ifnir and Bone Miser', () => {
    const mongrel = card('Wild Mongrel', 'player'), bolt = card('Lightning Bolt', 'player');
    const opposing = card('Llanowar Elves', 'ai');
    const s = fourSeatState({ playerBattlefield: [mongrel, card('Archfiend of Ifnir', 'player'), card('Bone Miser', 'player')], playerHand: [bolt], aiBattlefield: [opposing] });
    const ability = compileAbilities(mongrel).find(a => a.kind === 'activated');
    const paid = payNonManaCosts(s, ability, mongrel, 'player', { 0: [bolt.instanceId] });
    expect(paid.mutations).toEqual([expect.objectContaining({ type: 'MOVE_CARD', cardId: bolt.instanceId, discarded: true })]);
    const done = applyMutations(paid.state, paid.mutations, 'player', ctx);
    expect(done.playerGraveyard.map(c => c.name)).toEqual(['Lightning Bolt']);
    expect(stackedBy(done, 'Archfiend of Ifnir')).toHaveLength(1);
    expect(stackedBy(done, 'Bone Miser')).toHaveLength(1);
  });
});

describe('the discarded card in the graveyard', () => {
  it('Necropotence exiles it; Containment Construct exiles it and lets it be played this turn', () => {
    const bolt = card('Lightning Bolt', 'player');
    const s = fourSeatState({ playerBattlefield: [card('Necropotence', 'player')], playerGraveyard: [bolt] });
    const necro = compileAbilities(card('Necropotence', 'player')).find(a => a.kind === 'triggered');
    const exiled = applyMutations(s, toMutations(necro, { state: s, controller: 'player', subject: bolt }), 'player', ctx);
    expect(exiled.playerExile.map(c => c.name)).toEqual(['Lightning Bolt']);
    const construct = compileAbilities(card('Containment Construct', 'player')).find(a => a.kind === 'triggered');
    const played = applyMutations(s, toMutations(construct, { state: s, controller: 'player', subject: bolt }), 'player', ctx);
    expect(played.playerExile[0]).toMatchObject({ name: 'Lightning Bolt', castPermission: expect.objectContaining({ by: 'player', includeLands: true }) });
    // Gone from the graveyard already: nothing happens.
    expect(toMutations(necro, { state: fourSeatState(), controller: 'player', subject: bolt })).toEqual([]);
  });
  it('Tergrid takes an opponent\'s sacrificed nontoken permanent and discarded permanent card, not a discarded instant', () => {
    const tergrid = card('Tergrid, God of Fright // Tergrid\'s Lantern', 'player');
    const ring = card('Sol Ring', 'ai'), bolt = card('Lightning Bolt', 'ai'), bears = card('Grizzly Bears', 'ai');
    const onEvent = (type, subject, by = 'ai') => matchTriggeredAbilities(tergrid, type, { controller: 'player', subjectController: by, subject, state: fourSeatState() }).length;
    expect(onEvent('discard', ring)).toBe(1);
    expect(onEvent('discard', bolt)).toBe(0);
    expect(onEvent('sacrificed', bears)).toBe(1);
    expect(onEvent('sacrificed', { ...bears, isToken: true })).toBe(0);
    expect(onEvent('sacrificed', card('Grizzly Bears', 'player'), 'player')).toBe(0);
    const s = fourSeatState({ playerBattlefield: [tergrid], aiGraveyard: [bears] });
    const ability = compileAbilities(tergrid).find(a => a.kind === 'triggered');
    const taken = applyMutations(s, toMutations(ability, { state: s, controller: 'player', subject: bears }), 'player', ctx);
    expect(taken.playerBattlefield.map(c => c.name)).toContain('Grizzly Bears');
    expect(taken.aiGraveyard).toHaveLength(0);
  });
  it('an opponent\'s sacrifice stacks Tergrid\'s trigger through the bus', () => {
    const tergrid = card('Tergrid, God of Fright // Tergrid\'s Lantern', 'player'), bears = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ playerBattlefield: [tergrid], aiBattlefield: [bears] });
    const done = applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', sacrifice: true }], 'ai', ctx);
    const item = stackedBy(done, 'Tergrid, God of Fright // Tergrid\'s Lantern')[0];
    expect(item).toBeTruthy();
    const resolved = resolveScriptedItem(done, item, ctx);
    expect(resolved.handled).toBe(true);
    expect(resolved.state.playerBattlefield.map(c => c.name)).toContain('Grizzly Bears');
  });
});
