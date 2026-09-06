// 0.7.3 S3 — "enchanted creature" is a HOST BINDING, not a board pick.
//
// Reported live: the AI enchanted Captain N'ghathrod with Endless Evil, and
// the next upkeep minted a token of Spellskite — its only OTHER creature. The
// engine had no representation of "the permanent my source is attached to" at
// any layer: the copy atom family couldn't express it (the sentence compiled
// unparsed and fell to the LLM enactor, whose prompt never mentions
// attachment), and triggerScopeOf knew self/ownSide/opponent/any but not
// 'host', so compiled "whenever enchanted creature …" conditions fired for
// arbitrary subjects.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { emitEvent } from '../events';
import { compileAbilities } from '../abilities';
import { compiledTriggerMutations } from '../abilityTriggers';
import { resolveScriptedItem } from '../resolution';

const card = (name, over = {}) => ({
  instanceId: `s3_${name.replace(/\W/g, '')}`, owner: 'ai',
  name, typeLine: 'Creature — Horror', rulesText: '', counters: 0, tapped: false,
  power: 3, toughness: 3, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'upkeep', activePlayer: 'ai',
  ...over
});

const EVIL_TEXT = 'Enchant creature you control\nAt the beginning of your upkeep, create a token that\'s a copy of enchanted creature, except the token is 1/1.\nWhen enchanted creature dies, if that creature was a Horror, return this card to its owner\'s hand.';

const board = () => {
  const captain = card("Captain N'ghathrod", {
    typeLine: 'Legendary Creature — Horror Pirate', power: 3, toughness: 6,
    rulesText: "Horrors you control have menace.\nWhenever a Horror you control deals combat damage to a player, that player mills that many cards.\nAt the beginning of your end step, choose target artifact or creature card in an opponent's graveyard that was put there from their library this turn. Put it onto the battlefield under your control."
  });
  const spellskite = card('Spellskite', {
    typeLine: 'Artifact Creature — Phyrexian Horror', power: 0, toughness: 4,
    rulesText: '{U/P}: Change a target of target spell or ability to this creature. ({U/P} can be paid with either {U} or 2 life.)'
  });
  const evil = card('Endless Evil', {
    typeLine: 'Enchantment — Aura', power: null, toughness: null,
    rulesText: EVIL_TEXT,
    attachedTo: captain.instanceId, attachedToName: captain.name
  });
  return { captain, spellskite, evil };
};

describe('S3 — the copy-of-host atom', () => {
  it('the sentence compiles instead of falling to the enactor', () => {
    const { evil } = board();
    const abilities = compileAbilities(evil);
    const upkeep = abilities.find(a => /create a token/i.test(a.effectText || a.raw));
    expect(upkeep).toBeTruthy();
    expect((upkeep.effects || []).some(e => e.kind === 'tokenCopyOfHost')).toBe(true);
    expect((upkeep.effects || []).some(e => e.kind === 'unparsed')).toBe(false);
  });

  it('the reported repro: the upkeep token copies the CAPTAIN, 1/1, never Spellskite', () => {
    const { captain, spellskite, evil } = board();
    const state = baseState({ aiBattlefield: [captain, spellskite, evil] });
    // 0.8.5 S19 — the Captain is LEGENDARY, so the 1/1 copy the aura mints is
    // legend-ruled the moment it enters (CR 704.5j; the AI keeps the card over
    // the token copy — which is what Endless Evil on a legendary host does at
    // a real table). The host binding this test exists for is therefore read
    // off what the trigger MINTS — the compiled mutation and the mint line —
    // and the sweep is pinned beside it; the battlefield no longer holds the
    // token to inspect after the event.
    const mint = compiledTriggerMutations(evil, 'upkeep', { controller: 'ai', state, sourceCard: evil })
      .find(m => m.type === 'CREATE_TOKEN');
    expect(mint).toMatchObject({ name: "Captain N'ghathrod", power: 1, toughness: 1 });
    const res = emitEvent(state, { type: 'upkeep', controller: 'ai' }, {});
    expect(res.state.stack).toHaveLength(1);
    res.state = resolveScriptedItem(res.state, res.state.stack.at(-1), {}).state;
    expect(res.state.logHistory).toContain(`AI creates 1 "Captain N'ghathrod" token(s) on the Battlefield.`);
    expect(res.state.logHistory.some(l => /creates .*Spellskite/.test(l))).toBe(false);
    expect(res.state.logHistory).toContain(`[Legend Rule] AI keeps "Captain N'ghathrod" (the card over the token copy) and puts 1 into the graveyard.`);
    expect((res.state.aiBattlefield || []).filter(c => c.isToken)).toHaveLength(0);
    expect(res.state.aiBattlefield.map(c => c.name)).toEqual(["Captain N'ghathrod", 'Spellskite', 'Endless Evil']);
    expect(res.state.aiGraveyard).toEqual([]);
  });

  it('an orphaned aura mints nothing and does not throw', () => {
    const { spellskite, evil } = board();
    delete evil.attachedTo;
    const state = baseState({ aiBattlefield: [spellskite, evil] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'ai' }, {});
    expect((res.state.aiBattlefield || []).filter(c => c.isToken)).toHaveLength(0);
  });

  it("the player's upkeep does not fire the AI's aura", () => {
    const { captain, spellskite, evil } = board();
    const state = baseState({ aiBattlefield: [captain, spellskite, evil], activePlayer: 'player' });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect((res.state.aiBattlefield || []).filter(c => c.isToken)).toHaveLength(0);
  });
});

describe("S3 — the 'host' trigger scope", () => {
  it('a compiled "whenever enchanted creature …" condition matches only the host', () => {
    const host = card('Host Creature');
    const bystander = card('Bystander');
    const aura = card('Aqueous Form', {
      typeLine: 'Enchantment — Aura', power: null, toughness: null,
      rulesText: "Enchant creature\nEnchanted creature can't be blocked.\nWhenever enchanted creature attacks, scry 1.",
      attachedTo: host.instanceId, attachedToName: host.name
    });
    const state = baseState({ aiBattlefield: [host, bystander, aura] });
    const forHost = compiledTriggerMutations(aura, 'attack',
      { controller: 'ai', state, subject: host });
    const forBystander = compiledTriggerMutations(aura, 'attack',
      { controller: 'ai', state, subject: bystander });
    expect(forHost.length).toBeGreaterThan(0);
    expect(forBystander).toHaveLength(0);
  });
});
