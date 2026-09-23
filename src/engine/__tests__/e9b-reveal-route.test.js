// 0.6.0 E9b — reveal-top-and-route: Coiling Oracle's trio compiles to ONE
// deterministic REVEAL_TOP_ROUTE (inline — no decision exists once the
// card is revealed) and Chaos Warp's post-tuck reveal rides the same verb
// through its registry entry. Risen Reef stays honestly deferred: its
// compound observer trigger ("this creature or another Elemental you
// control enters") and may-decision are a different machine.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { compiledTriggerMutations } from '../abilityTriggers';
import { matchEffect } from '../effects';
import { compileAbilities, revealRouteShape, decisionServedTrigger, compiledSpellEffects } from '../abilities';

const ORACLE_TEXT = "When this creature enters, reveal the top card of your library. If it's a land card, put it onto the battlefield. Otherwise, put that card into your hand.";
const REEF_TEXT = "Whenever this creature or another Elemental you control enters, look at the top card of your library. If it's a land card, you may put it onto the battlefield tapped. If you don't put the card onto the battlefield, put it into your hand.";

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `e9b_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, cmc: over.cmc ?? 2, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

describe('E9b — the compiled trio', () => {
  it('Coiling Oracle compiles to the trio and emits ONE route mutation inline', () => {
    const oracle = card('Coiling Oracle', 'Creature — Snake Elf Druid', ORACLE_TEXT);
    const trig = compileAbilities(oracle).find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['revealTop', 'routeLandBattlefield', 'routeOtherHand']);
    expect(revealRouteShape(trig.effects)).toEqual({ match: 'land', matchTo: 'battlefield', otherTo: 'hand' });
    const muts = compiledTriggerMutations(oracle, 'etb', {
      controller: 'player', subjectController: 'player', subject: oracle, state: baseState()
    });
    expect(muts.some(m => m.type === 'REVEAL_TOP_ROUTE')).toBe(true);
  });

  it('a PARTIAL trio refuses whole — trigger and spell both', () => {
    const partial = card('Half Oracle', 'Creature — Snake',
      'When this creature enters, reveal the top card of your library. You gain 2 life.');
    expect(compiledTriggerMutations(partial, 'etb', {
      controller: 'player', subjectController: 'player', subject: partial, state: baseState()
    })).toEqual([]);
    const s = card('Peek Spell', 'Sorcery', 'Reveal the top card of your library. Draw a card.');
    expect(compiledSpellEffects(s)).toEqual([]);
  });

  it('a partial trio re-reads as UNPARSED at parse time — every acceptor refuses it', () => {
    // E9b review: four holes (the modal gate, solePutLandShape,
    // solePayGateShape, the E7 targeted rung) shared one cause — route
    // atoms the emitter does not know leaking past 'unparsed' checks.
    // parseEffectAtoms now closes them all at the source.
    const partial = card('Half Route', 'Creature — Snake',
      'When this creature enters, reveal the top card of your library. Destroy target artifact.');
    const trig = compileAbilities(partial).find(a => a.kind === 'triggered');
    expect(trig.effects.some(e => e.kind === 'unparsed')).toBe(true);
    expect(trig.effects.some(e => e.kind === 'revealTop')).toBe(false);
  });

  it('an OPTIONAL trio refuses — the emitter must not auto-take a may', () => {
    const mayCard = card('May Oracle', 'Creature — Snake',
      "When this creature enters, you may reveal the top card of your library. If it's a land card, put it onto the battlefield. Otherwise, put that card into your hand.");
    const trig = compileAbilities(mayCard).find(a => a.kind === 'triggered');
    expect((trig?.effects || []).some(e => e.kind === 'unparsed')).toBe(true);
  });

  // EDHREC cluster 134 — the look, the optional land and "if you don't put
  // the card onto the battlefield, put it into your hand" are one library dig
  // now, a choice made on the stack (edhrec-digs-134.test.js serves it).
  it('Risen Reef is a library dig, not the reveal route', () => {
    const reef = card('Risen Reef', 'Creature — Elemental', REEF_TEXT);
    const trig = compileAbilities(reef).find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).toEqual(['libraryDig']);
    expect(trig.effects[0]).toMatchObject({ amount: 1, rest: { to: 'hand' } });
    expect(revealRouteShape(trig.effects)).toBeNull();
  });
});

describe('E9b — the REVEAL_TOP_ROUTE applier', () => {
  it('a land top enters the battlefield (through enterBattlefield — landfall path)', () => {
    const state = baseState({
      playerLibrary: [
        card('Forest', 'Basic Land — Forest', '', { instanceId: 'e9b_f1', cmc: 0 }),
        card('Doom Blade', 'Instant', '', { instanceId: 'e9b_d1' })
      ]
    });
    const next = applyMutations(state, [{ type: 'REVEAL_TOP_ROUTE', controller: 'player', match: 'land', matchTo: 'battlefield', otherTo: 'hand' }], 'player', {});
    expect(next.playerBattlefield.map(c => c.name)).toEqual(['Forest']);
    expect(next.playerLibrary.map(c => c.name)).toEqual(['Doom Blade']);
    expect(next.logHistory.join('\n')).toMatch(/reveals "Forest"/);
  });

  it('a nonland top goes to hand', () => {
    const state = baseState({
      playerLibrary: [card('Doom Blade', 'Instant', '', { instanceId: 'e9b_d2' })]
    });
    const next = applyMutations(state, [{ type: 'REVEAL_TOP_ROUTE', controller: 'player', match: 'land', matchTo: 'battlefield', otherTo: 'hand' }], 'player', {});
    expect(next.playerHand.map(c => c.name)).toEqual(['Doom Blade']);
    expect(next.playerLibrary).toEqual([]);
  });

  it("Chaos Warp's variant: a nonpermanent stays revealed on top", () => {
    const state = baseState({
      aiLibrary: [card('Doom Blade', 'Instant', '', { owner: 'ai', instanceId: 'e9b_d3' })]
    });
    const next = applyMutations(state, [{ type: 'REVEAL_TOP_ROUTE', controller: 'ai', match: 'permanent', matchTo: 'battlefield', otherTo: 'top' }], 'player', {});
    expect(next.aiLibrary.map(c => c.name)).toEqual(['Doom Blade']);
    expect(next.logHistory.join('\n')).toMatch(/stays on top/);
  });

  it('an empty library reveals nothing and says so', () => {
    const next = applyMutations(baseState(), [{ type: 'REVEAL_TOP_ROUTE', controller: 'player', match: 'land', matchTo: 'battlefield', otherTo: 'hand' }], 'player', {});
    expect(next.logHistory.join('\n')).toMatch(/library is empty/);
  });
});

describe('E9b — Coiling Oracle through the event bus', () => {
  it('the ETB fires INLINE (no stack) and routes the top card', () => {
    const oracle = card('Coiling Oracle', 'Creature — Snake Elf Druid', ORACLE_TEXT, { owner: 'player' });
    const state = baseState({
      playerBattlefield: [oracle],
      playerLibrary: [card('Island', 'Basic Land — Island', '', { instanceId: 'e9b_i1', cmc: 0 })]
    });
    const res = emitEvent(state, { type: 'etb', controller: 'player', subject: oracle }, {});
    expect(res.fired).toContain('Coiling Oracle');
    expect(res.stacked).toEqual([]);
    expect(res.state.playerBattlefield.map(c => c.name).sort()).toEqual(['Coiling Oracle', 'Island']);
  });
});

describe('E9b — Chaos Warp (registry)', () => {
  it('the registry claims it with an any-permanent target spec', () => {
    const warp = card('Chaos Warp', 'Instant',
      "The owner of target permanent shuffles it into their library, then reveals the top card of their library. If it's a permanent card, they put it onto the battlefield.");
    const entry = matchEffect(warp);
    expect(entry?.id).toBe('chaos-warp');
    expect(entry.targetSpec.legal(card('Anything', 'Enchantment', ''))).toBe(true);
  });

  it('a COMMANDER goes to the Command Zone instead (CR 903.9b) — never buried in a library', () => {
    const warp = card('Chaos Warp', 'Instant', '', { instanceId: 'e9b_warp2' });
    const esix = card('Esix, Fractal Bloom', 'Legendary Creature — Fractal', '', { owner: 'ai', instanceId: 'e9b_esix', isCommander: true });
    const state = baseState({
      aiBattlefield: [esix],
      aiLibrary: [card('Swamp', 'Basic Land — Swamp', '', { owner: 'ai', instanceId: 'e9b_sw', cmc: 0 })],
      aiCommandZone: { commander: { name: 'Esix, Fractal Bloom' }, taxCount: 0, inZone: false }
    });
    const entry = matchEffect(warp);
    const { mutations } = entry.resolve({
      state, item: { card: warp, controller: 'player', targetCardId: 'e9b_esix' }, controller: 'player', ctx: {}
    });
    const next = applyMutations(state, mutations, 'player', {});
    expect(next.aiCommandZone.inZone).toBe(true);
    expect((next.aiLibrary || []).map(c => c.name)).not.toContain('Esix, Fractal Bloom');
    // The reveal half still happens: the Swamp (a permanent) hits the field;
    // Esix is in the zone, not on it.
    expect(next.aiBattlefield.map(c => c.name)).toEqual(['Swamp']);
    expect(next.logHistory.join('\n')).toMatch(/Command Zone instead/);
  });

  it('tuck into an EMPTY library: the permanent is revealed and returns to the battlefield', () => {
    const warp = card('Chaos Warp', 'Instant', '', { instanceId: 'e9b_warp' });
    const serra = card('Serra Angel', 'Creature — Angel', 'Flying', { owner: 'ai', instanceId: 'e9b_serra' });
    const state = baseState({ aiBattlefield: [serra] });
    const entry = matchEffect(warp);
    const { mutations } = entry.resolve({
      state, item: { card: warp, controller: 'player', targetCardId: 'e9b_serra' }, controller: 'player', ctx: {}
    });
    const next = applyMutations(state, mutations, 'player', {});
    // Its owner's library was empty, so the tucked Angel is the reveal — and
    // a permanent card comes right back to the battlefield.
    expect(next.aiBattlefield.map(c => c.name)).toEqual(['Serra Angel']);
    expect(next.aiLibrary).toEqual([]);
    expect(next.logHistory.join('\n')).toMatch(/shuffled into its owner's library/);
    expect(next.logHistory.join('\n')).toMatch(/reveals "Serra Angel"/);
  });
});
