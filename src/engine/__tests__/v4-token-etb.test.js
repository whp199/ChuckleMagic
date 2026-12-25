// 0.7.6 V4+V5 — a token copy is a permanent entering, and its own ETB is its
// own trigger (CR 603.2).
//
// Reported live: "I played Space Marine Devastator with Squad 2 and the token
// copies didn't get ETB… Same goes for my Sicarian Infiltrator which I cast
// with Squad 3 and only drew one." The CREATE_TOKEN applier inserted tokens
// straight into the battlefield and emitted only the tokenEnters BATCH event,
// so a copy's own enters-trigger never existed.
//
// V5 fell out of V4's first run: the observer loop fired a listener's OWN
// registry ETB whenever ANYTHING else entered — a plain Grizzly Bears made
// Avenger of Zendikar create a Plant, and per-token ETBs turned that into a
// chain. The registry's own data draws the line: observer entries declare a
// `when` filter, self-triggers don't.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';

const DEVASTATOR = 'Squad {2} (As an additional cost to cast this spell, you may pay {2} any number of times. When this creature enters, create that many tokens that are copies of it.)\nGrav-cannon — When this creature enters, destroy up to one target artifact or enchantment.';
const SICARIAN = 'Flash\nSquad {2} (As an additional cost to cast this spell, you may pay {2} any number of times. When this creature enters, create that many tokens that are copies of it.)\nBenediction of the Omnissiah — When this creature enters, draw a card.';
const ARCO = "Squad {2} (As an additional cost to cast this spell, you may pay {2} any number of times. When this creature enters, create that many tokens that are copies of it.)\nThis creature can't block.\nEndurant — Pay 3 life: This creature gains indestructible until end of turn.";

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `v4_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine: over.typeLine || 'Creature — Astartes Warrior', rulesText: over.rulesText || '',
  counters: 0, tapped: false, power: over.power ?? 3, toughness: over.toughness ?? 3, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  ...over
});

const mintCopies = (state, source, n) => applyMutations(state, [{
  type: 'CREATE_TOKEN', controller: 'player', name: source.name,
  typeLine: `Token ${source.typeLine}`, power: source.power, toughness: source.toughness,
  rulesText: source.rulesText, amount: n, custom: true
}], 'player', {});

describe('V4 — every token copy brings its own enters trigger', () => {
  it("Sicarian Infiltrator's three copies each DRAW — the reported card", () => {
    // With the ability word ("Benediction of the Omnissiah —") now stripped,
    // this resolves on the compiled rung: three tokens, three draws, no LLM.
    const src = card('Sicarian Infiltrator', { typeLine: 'Artifact Creature — Human Soldier', rulesText: SICARIAN, power: 2, toughness: 3 });
    const lib = Array.from({ length: 6 }, (_, i) => card(`Top${i}`, { instanceId: `v4_top_${i}`, typeLine: 'Sorcery' }));
    const next = mintCopies(baseState({ playerBattlefield: [src], playerLibrary: lib }), src, 3);
    expect(next.playerBattlefield.filter(c => c.isToken)).toHaveLength(3);
    expect(next.playerHand).toHaveLength(3);
  });

  it("Space Marine Devastator's two copies each bring a grav-cannon", () => {
    // Its ETB TARGETS ("destroy up to one target artifact or enchantment"),
    // so each copy's trigger goes on the stack for a target to be chosen —
    // two tokens, two triggers.
    const src = card('Space Marine Devastator', { rulesText: DEVASTATOR, power: 4, toughness: 4 });
    const next = mintCopies(baseState({ playerBattlefield: [src] }), src, 2);
    const stacked = (next.stack || []).filter(i => /Space Marine Devastator/.test(i.card?.name || ''));
    expect(stacked).toHaveLength(2);
  });

  it('a Squad card with NO printed ETB stacks nothing — the reminder is not a trigger', () => {
    const arco = card('Arco-Flagellant', { typeLine: 'Creature — Human', rulesText: ARCO, power: 3, toughness: 1 });
    const next = mintCopies(baseState({ playerBattlefield: [arco] }), arco, 2);
    expect((next.stack || []).filter(i => /Arco-Flagellant/.test(i.card?.name || ''))).toHaveLength(0);
  });

  it('the BATCH event still fires once, not once per token', () => {
    const calgar = card('Marneus Calgar', {
      typeLine: 'Legendary Creature — Astartes Warrior',
      rulesText: 'Whenever one or more tokens you control enter, draw a card.'
    });
    const src = card('Plain Body', { rulesText: '' });
    const next = mintCopies(baseState({ playerBattlefield: [calgar, src], playerLibrary: [card('A'), card('B'), card('C')] }), src, 3);
    expect(next.playerHand).toHaveLength(1);
  });
});

describe('V4 — the runaway guards', () => {
  it('Mirrorworks does not re-trigger on a TOKEN artifact (the infinite loop)', () => {
    const mirror = card('Mirrorworks', {
      typeLine: 'Artifact', power: null, toughness: null,
      rulesText: "Whenever another nontoken artifact you control enters, you may pay {2}. If you do, create a token that's a copy of that artifact."
    });
    const relic = card('Sol Ring', { typeLine: 'Artifact', power: null, toughness: null });
    const next = mintCopies(baseState({ playerBattlefield: [mirror, relic] }), relic, 1);
    expect((next.stack || []).filter(i => /Mirrorworks/.test(i.card?.name || ''))).toHaveLength(0);
  });

  it('a copy-of-self trigger is NOT live for a token (Gruff Triplets stops)', () => {
    const gruff = card('Gruff Triplets', {
      typeLine: 'Creature — Satyr Warrior', power: 3, toughness: 3,
      rulesText: "Trample\nWhen this creature enters, if it isn't a token, create two tokens that are copies of it.\nWhen this creature dies, put a number of +1/+1 counters equal to its power on each creature you control named Gruff Triplets."
    });
    const next = mintCopies(baseState({ playerBattlefield: [gruff] }), gruff, 2);
    // the tokens enter, and neither stacks a copy-of-self trigger for the enactor
    expect(next.playerBattlefield.filter(c => c.isToken)).toHaveLength(2);
    expect((next.stack || []).filter(i => /Gruff Triplets ETB/.test(i.card?.name || ''))).toHaveLength(0);
  });
});

const AVENGER = 'When this creature enters, create a 0/1 green Plant creature token for each land you control.\nLandfall — Whenever a land you control enters, you may put a +1/+1 counter on each Plant creature you control.';

describe('V5 — an observer entry is one that watches somebody else', () => {
  it('a plain creature entering does NOT re-fire Avenger of Zendikar', () => {
    const forest = card('Forest', { typeLine: 'Basic Land — Forest', power: null, toughness: null });
    const avenger = card('Avenger of Zendikar', { typeLine: 'Creature — Elemental', rulesText: AVENGER });
    const bear = card('Grizzly Bears', { typeLine: 'Creature — Bear', instanceId: 'v4_bear' });
    const res = emitEvent(baseState({ playerBattlefield: [forest, avenger, bear] }),
      { type: 'etb', controller: 'player', subject: bear }, {});
    expect(res.state.playerBattlefield.filter(c => (c.name || '').includes('Plant'))).toHaveLength(0);
  });

  it("…and Avenger's own entry still makes one Plant per land", () => {
    const forest = card('Forest', { typeLine: 'Basic Land — Forest', power: null, toughness: null });
    const avenger = card('Avenger of Zendikar', { typeLine: 'Creature — Elemental', rulesText: AVENGER });
    const res = emitEvent(baseState({ playerBattlefield: [forest, avenger] }),
      { type: 'etb', controller: 'player', subject: avenger }, {});
    expect(res.fired).toEqual(['Avenger of Zendikar']);
    expect(res.state.playerBattlefield.filter(c => (c.name || '').includes('Plant'))).toHaveLength(1);
  });

  it('a true observer entry still observes: Blood Artist sees another death', () => {
    const artist = card('Blood Artist', { typeLine: 'Creature — Vampire', rulesText: 'Whenever this creature or another creature dies, target player loses 1 life and you gain 1 life.' });
    const victim = card('Grizzly Bears', { owner: 'ai', typeLine: 'Creature — Bear', instanceId: 'v4_v' });
    const res = emitEvent(baseState({ playerBattlefield: [artist], aiBattlefield: [victim] }),
      { type: 'dies', controller: 'ai', subject: victim }, {});
    expect([...(res.fired || []), ...(res.stacked || [])]).toContain('Blood Artist');
  });
});

describe('V6 — a variable-target spell is refused out loud, not eaten', () => {
  it('Launch the Fleet is flagged as needing targets this engine cannot ask for', async () => {
    const { needsVariableTargets } = await import('../abilities');
    const fleet = card('Launch the Fleet', {
      typeLine: 'Sorcery', power: null, toughness: null,
      rulesText: 'Strive — This spell costs {1} more to cast for each target beyond the first.\nUntil end of turn, any number of target creatures each gain "Whenever this creature attacks, create a 1/1 white Soldier creature token that\'s tapped and attacking."'
    });
    expect(needsVariableTargets(fleet)).toBe(true);
  });

  it('an ordinary single-target spell is not flagged', async () => {
    const { needsVariableTargets } = await import('../abilities');
    const bolt = card('Swords to Plowshares', {
      typeLine: 'Instant', power: null, toughness: null,
      rulesText: 'Exile target creature. Its controller gains life equal to its power.'
    });
    expect(needsVariableTargets(bolt)).toBe(false);
  });
});
