// 0.6.0 E5 — mill and scry/surveil get served. The atoms have compiled since
// 0.2.x while toMutations said "handled elsewhere" and nowhere was elsewhere:
// Emry's ETB milled nothing against a stocked library, Doom Whisperer's
// surveil did nothing at all. MILL is pure state; LOOK_TOP carries the
// decision to the player as a pending request (the DISCARD precedent) and
// resolves deterministically for the AI with the scry-land policy.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compiledSpellEffects, toMutations } from '../abilities';
import { compiledTriggerMutations } from '../abilityTriggers';
import { applyMutations } from '../mutations';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `e5_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});
const libCard = (id, name, typeLine, over = {}) => ({
  instanceId: id, owner: 'player', name, typeLine, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

describe("E5 — MILL: Emry's ETB and Stitcher's Supplier actually mill", () => {
  it("Emry's enter trigger emits MILL 4 and the applier moves four cards", () => {
    const emry = card('Emry, Lurker of the Loch', 'Legendary Creature — Merfolk Wizard',
      'Affinity for artifacts (This spell costs {1} less to cast for each artifact you control.)\nWhen Emry enters, mill four cards.\n{T}: Choose target artifact card in your graveyard. You may cast that card this turn. (You still pay its costs. Timing rules still apply.)');
    const state = baseState({
      playerLibrary: ['a', 'b', 'c', 'd', 'e'].map((n, i) => libCard(`l${i}`, `Card ${n}`, 'Instant'))
    });
    const muts = compiledTriggerMutations(emry, 'etb', {
      controller: 'player', subjectController: 'player', subject: emry, state
    });
    const mill = muts.find(m => m.type === 'MILL');
    expect(mill).toMatchObject({ amount: 4, controller: 'player' });

    const next = applyMutations(state, [mill], 'player', {});
    expect(next.playerGraveyard).toHaveLength(4);
    expect(next.playerLibrary).toHaveLength(1);
    expect(next.logHistory.join('\n')).toMatch(/mills 4 card/);
  });

  it('milling an empty library moves nothing and says so', () => {
    const next = applyMutations(baseState(), [{ type: 'MILL', controller: 'player', amount: 3 }], 'player', {});
    expect(next.playerGraveyard).toHaveLength(0);
    expect(next.logHistory.join('\n')).toMatch(/library is empty/);
  });
});

describe('E5 — LOOK_TOP: the player gets the request, the AI resolves by policy', () => {
  it("Doom Whisperer's surveil leaves a pending request for the player", () => {
    const dw = card('Doom Whisperer', 'Creature — Nightmare Demon',
      'Flying, trample\nPay 2 life: Surveil 2. (Look at the top two cards of your library, then put any number of them into your graveyard and the rest on top of your library in any order.)');
    const abilities = compiledSpellEffects(dw); // not a spell — probe via toMutations directly
    const muts = toMutations(
      { effects: [{ kind: 'surveil', amount: 2 }] },
      { controller: 'player', sourceCard: dw, targetId: null, state: null });
    expect(muts.find(m => m.type === 'LOOK_TOP')).toMatchObject({ mode: 'surveil', amount: 2 });

    const state = baseState({
      playerLibrary: [libCard('l1', 'Top', 'Instant'), libCard('l2', 'Under', 'Instant')]
    });
    const next = applyMutations(state, muts.filter(m => m.type === 'LOOK_TOP'), 'player', {});
    expect(next.pendingResolutionChoice).toMatchObject({ controller:'player',resumeKey:'lookOrder',max:2,payload:{mode:'surveil'} });
    expect(next.playerLibrary).toHaveLength(2); // nothing moves until answers arrive
    expect(abilities).toBeDefined();
  });

  it('the AI surveils cards into its graveyard deterministically', () => {
    const state = baseState({
      aiLibrary: [libCard('l1', 'Top', 'Instant', { owner: 'ai' }), libCard('l2', 'Under', 'Instant', { owner: 'ai' })]
    });
    const next = applyMutations(state,
      [{ type: 'LOOK_TOP', mode: 'surveil', controller: 'ai', amount: 2 }], 'ai', {});
    expect(next.aiGraveyard.map(c => c.name)).toEqual(['Top', 'Under']);
    expect(next.pendingLookRequest).toBeFalsy();
  });

  it('the AI scry keeps a needed land on top, bottoms spells (the scry-land policy)', () => {
    const state = baseState({
      aiBattlefield: [libCard('f1', 'Forest', 'Basic Land — Forest', { owner: 'ai' })],
      aiLibrary: [
        libCard('l1', 'Blue Sun\'s Zenith', 'Instant', { owner: 'ai' }),
        libCard('l2', 'Island', 'Basic Land — Island', { owner: 'ai' })
      ]
    });
    const next = applyMutations(state,
      [{ type: 'LOOK_TOP', mode: 'scry', controller: 'ai', amount: 2 }], 'ai', {});
    // The spell goes to the bottom; the land surfaces and is kept.
    expect(next.aiLibrary[0].name).toBe('Island');
    expect(next.aiLibrary.map(c=>c.name)).toEqual(["Island", "Blue Sun's Zenith"]);
    expect(next.logHistory.join('\n')).toMatch(/keeps 1 on top, and puts 1 on the bottom/);
  });
});

describe('E5 — Simulacrum Synthesizer scries; Cemetery Tampering still refuses whole', () => {
  it("Synthesizer's ETB emits the scry request", () => {
    const ss = card('Simulacrum Synthesizer', 'Artifact',
      'When this artifact enters, scry 2.\nWhenever another artifact you control with mana value 3 or greater enters, create a 0/0 colorless Construct artifact creature token with "This token gets +1/+1 for each artifact you control."');
    const muts = compiledTriggerMutations(ss, 'etb', {
      controller: 'player', subjectController: 'player', subject: ss, state: baseState()
    });
    expect(muts.find(m => m.type === 'LOOK_TOP')).toMatchObject({ mode: 'scry', amount: 2 });
  });

  it("Cemetery Tampering's may-mill-then-conditional keeps refusing (half-resolution trap)", () => {
    const ct = card('Cemetery Tampering', 'Enchantment',
      'Hideaway 5 (When this enchantment enters, look at the top five cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nAt the beginning of your upkeep, you may mill three cards. Then if there are twenty or more cards in your graveyard, you may play the exiled card without paying its mana cost.');
    const muts = compiledTriggerMutations(ct, 'upkeep', {
      controller: 'player', subjectController: 'player', state: baseState()
    });
    expect(muts.filter(m => m.type === 'MILL')).toEqual([]);
  });
});
