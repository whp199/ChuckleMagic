// EDHREC cluster 561 — Haunt (CR 702.55), Recover (CR 702.59), and Epic (CR 702.50).
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import fixture from './fixtures/edhrec-haunt-recover-epic-561.json';
import * as scryfall from '../../services/scryfall';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, triggerTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';
import { chooseZoneTriggerTarget } from '../zoneTargets';
import { completeLibraryEntry } from '../libraryEntry';
import { applyMutations } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { computeStatics, castRestrictionsFor, effectiveStats } from '../statics';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { canCastNow } from '../../services/rules';
import { printedCastTimingProblem } from '../castingTiming';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { toScenario, loadScenario } from '../../services/scenario';
import { hasHaunt } from '../haunt';
import { hasRecover, recoverCost } from '../recover';
import { hasEpic, stripEpicFromCard, epicLockReason } from '../epic';

let seq = 0;
beforeAll(() => {
  vi.spyOn(scryfall, 'fetchCardDetails').mockImplementation(async n =>
    fixture[n] ? { ...fixture[n] } : { name: n, typeLine: 'Unknown', rulesText: '', cmc: 0 }
  );
});
afterAll(() => { vi.restoreAllMocks(); });
const card = (name, owner, extra = {}) => {
  const base = fixture[name]; expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_c561_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => {
  let n = s;
  for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget && !n.pendingLibrarySearch; i++) {
    const r = resolveScriptedItem(n, n.stack.at(-1), ctx);
    if (!r.state) break;
    n = r.state;
  }
  return n;
};
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const names = cards => (cards || []).map(c => c.name);
const lines = s => (s.logHistory || []).join('\n');
const fallback = s => (s.logHistory || []).some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const humanSeats = human(fourSeatState(), 'player').seats;
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const plan = (s, who) => generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai')).filter(a => a.type !== 'PASS_PHASE');
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const play = (s, who) => { let n = s; for (const a of plan(s, who)) { expect(validate(n, who, a).ok, JSON.stringify(a)).toBe(true); n = act(n, who, a); } return drain(n); };
const dies = (s, who, c) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', destroy: true }], who, ctx);
const exile = (s, who, c) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'exile' }], who, ctx);
const bounce = (s, who, c) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'hand' }], who, ctx);
const upkeep = (s, who) => drain(emitEvent({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }, { type: 'upkeep', controller: who }, ctx).state);

describe('EDHREC cluster 561 — Parser & ability recognition', () => {
  it('recognizes all 10 Haunt cards and ignores non-haunt cards with Haunt in name', () => {
    const hauntCards = [
      'Blind Hunter', 'Belfry Spirit', 'Orzhov Pontiff', 'Absolver Thrull',
      'Orzhov Euthanist', 'Exhumer Thrull', 'Graven Dominator',
      'Cry of Contrition', 'Benediction of Moons', 'Seize the Soul'
    ];
    for (const name of hauntCards) {
      const c = card(name, 'ai');
      expect(hasHaunt(c), name).toBe(true);
      const ab = compileAbilities(c);
      expect(ab.some(a => a.keyword === 'haunt'), `${name} haunt ability`).toBe(true);
      expect(ab.some(a => a.kind === 'triggered' && /haunts dies/i.test(a.trigger || '')), `${name} hauntedDies ability`).toBe(true);
    }
    const falseFriend = card('The Haunt of Hightower', 'ai');
    expect(hasHaunt(falseFriend)).toBe(false);
  });

  it('recognizes all 7 Recover cards and parses their recover costs accurately', () => {
    const expected = {
      "Garza's Assassin": { kind: 'halfLife', label: 'half your life, rounded up' },
      'Grim Harvest': { kind: 'mana', manaCost: '{2}{B}', label: '{2}{B}' },
      'Icefall': { kind: 'mana', manaCost: '{R}{R}', label: '{R}{R}' },
      'Controvert': { kind: 'mana', manaCost: '{2}{U}{U}', label: '{2}{U}{U}' },
      'Resize': { kind: 'mana', manaCost: '{1}{G}', label: '{1}{G}' },
      "Sun's Bounty": { kind: 'mana', manaCost: '{1}{W}', label: '{1}{W}' },
      'Krovikan Rot': { kind: 'mana', manaCost: '{1}{B}{B}', label: '{1}{B}{B}' },
    };
    for (const [name, cost] of Object.entries(expected)) {
      const c = card(name, 'ai');
      expect(hasRecover(c), name).toBe(true);
      expect(recoverCost(c), name).toEqual(cost);
    }
  });

  it('recognizes all 5 Epic cards, compiles their spell bodies, and strips epic cleanly for copies', () => {
    const epicCards = ['Eternal Dominion', 'Enduring Ideal', 'Endless Swarm', 'Neverending Torment', 'Undying Flames'];
    for (const name of epicCards) {
      const c = card(name, 'ai');
      expect(hasEpic(c), name).toBe(true);
      const compiled = compiledSpellEffects(c);
      expect(compiled.length, `${name} compiledSpellEffects`).toBeGreaterThan(0);
      const stripped = stripEpicFromCard(c);
      expect(hasEpic(stripped), `${name} copy must not have Epic`).toBe(false);
      expect(compiledSpellEffects(stripped).length, `${name} stripped compiledSpellEffects`).toBeGreaterThan(0);
    }
  });
});

describe('Haunt (CR 702.55)', () => {
  it.each(ENGINE)('creature Haunt (%s): Blind Hunter dies -> exiles haunting target creature -> target dies -> triggers life swing from exile', (seat) => {
    const hunter = card('Blind Hunter', seat);
    const bear = card('Grizzly Bears', 'player');
    let state = board(seat, {
      [`${seat}Battlefield`]: [hunter],
      playerBattlefield: [bear],
    });
    const preSeatLife = state[`${seat}Life`];
    const preFoeLifeTotal = foesOf(seat).reduce((sum, s) => sum + state[`${s}Life`], 0);

    // Blind Hunter dies -> Haunt trigger fires and exiles Blind Hunter haunting Grizzly Bears.
    state = drain(dies(state, seat, hunter));
    expect(names(state[`${seat}Graveyard`])).not.toContain('Blind Hunter');
    const exiled = state[`${seat}Exile`].find(c => c.name === 'Blind Hunter');
    expect(exiled).toBeTruthy();
    expect(exiled.haunting?.targetId).toBe(bear.instanceId);
    expect(fallback(state)).toBe(false);

    // Later, Grizzly Bears dies -> Blind Hunter's hauntedDies ability triggers from exile.
    state = drain(dies(state, seat, bear));
    expect(state[`${seat}Life`]).toBe(preSeatLife + 2);
    expect(foesOf(seat).reduce((sum, s) => sum + state[`${s}Life`], 0)).toBe(preFoeLifeTotal - 2);
    expect(lines(state)).toMatch(/haunt/i);
  });

  it('clearing the haunted creature via bounce or exile breaks the haunt link without triggering hauntedDies', () => {
    const belfry = card('Belfry Spirit', 'ai');
    const bear = card('Grizzly Bears', 'player');
    let state = board('ai', {
      aiBattlefield: [belfry],
      playerBattlefield: [bear],
    });
    state = drain(dies(state, 'ai', belfry));
    expect(state.aiExile.find(c => c.name === 'Belfry Spirit')?.haunting?.targetId).toBe(bear.instanceId);

    // Unsummon (bounce to hand) moves target to non-graveyard -> linked haunt trigger does NOT fire.
    const preTokens = state.aiBattlefield.filter(c => c.isToken).length;
    state = drain(bounce(state, 'player', bear));
    expect(state.aiBattlefield.filter(c => c.isToken).length).toBe(preTokens);

    // Same for exile: no hauntedDies trigger when Exiled directly.
    const belfry2 = card('Belfry Spirit', 'ai');
    const bear2 = card('Grizzly Bears', 'player');
    state = board('ai', { aiBattlefield: [belfry2], playerBattlefield: [bear2] });
    state = drain(dies(state, 'ai', belfry2));
    state = drain(exile(state, 'player', bear2));
    expect(state.aiBattlefield.filter(c => c.isToken).length).toBe(0);
  });

  it('creature Haunt triggers when another creature exists, and vanishes cleanly when no creature target is on the battlefield', () => {
    const belfry = card('Belfry Spirit', 'ai');
    let state = board('ai', { aiBattlefield: [belfry] });
    state = drain(dies(state, 'ai', belfry));
    // No legal creature on battlefield when Haunt trigger was announced -> stays in graveyard.
    expect(names(state.aiGraveyard)).toContain('Belfry Spirit');
    expect(names(state.aiExile)).not.toContain('Belfry Spirit');
  });

  it('supports human target selection + save/reload for pending Haunt exile trigger and haunted-dies link', async () => {
    const hunter = card('Blind Hunter', 'player');
    const bear = card('Grizzly Bears', 'ai');
    let state = board('player', {
      seats: humanSeats,
      playerBattlefield: [hunter],
      aiBattlefield: [bear],
    });
    state = dies(state, 'player', hunter);
    expect(state.pendingZoneTarget).toBeTruthy();
    expect(state.pendingZoneTarget.controller).toBe('player');

    // Capture round-trip while pendingZoneTarget is open: accepted untouched, rejected if tampered.
    expect(canRestorePendingRequests(state)).toBe(true);
    const tampered = { ...state, pendingZoneTarget: { ...state.pendingZoneTarget, controller: 'ai' } };
    expect(canRestorePendingRequests(tampered)).toBe(false);

    // Human targets Grizzly Bears to haunt:
    state = drain(chooseZoneTriggerTarget(state, bear.instanceId));
    const exiled = state.playerExile.find(c => c.name === 'Blind Hunter');
    expect(exiled?.haunting?.targetId).toBe(bear.instanceId);

    // Save/load via scenario preserves the haunt link, and killing the target afterwards triggers Blind Hunter.
    const exported = toScenario(state);
    const { state: reloaded } = await loadScenario(exported);
    const reloadedBear = reloaded.aiBattlefield.find(c => c.name === 'Grizzly Bears');
    const reloadedHunter = reloaded.playerExile.find(c => c.name === 'Blind Hunter');
    expect(reloadedHunter?.haunting?.targetId).toBe(reloadedBear?.instanceId);

    let afterDeath = drain(dies(reloaded, 'player', reloadedBear));
    expect(afterDeath.pendingZoneTarget).toBeTruthy();
    afterDeath = drain(chooseZoneTriggerTarget(afterDeath, 'ai'));
    expect(afterDeath.playerLife).toBe(reloaded.playerLife + 2);
    expect(afterDeath.aiLife).toBe(reloaded.aiLife - 2);
  });

  it('handles creature Haunt variety: Belfry Spirit (Bat tokens), Absolver Thrull (enchantment), Exhumer Thrull (graveyard creature), Graven Dominator (1/1), Orzhov Euthanist (dealt damage), and modal Orzhov Pontiff', () => {
    // 1. Belfry Spirit creates two 1/1 white and black Bat tokens with flying on haunted dies:
    const belfry = card('Belfry Spirit', 'ai');
    const bear1 = card('Grizzly Bears', 'player');
    let s1 = drain(dies(board('ai', { aiBattlefield: [belfry], playerBattlefield: [bear1] }), 'ai', belfry));
    s1 = drain(dies(s1, 'ai', bear1));
    expect(s1.aiBattlefield.filter(c => /bat/i.test(c.name)).length).toBe(2);

    // 2. Orzhov Euthanist only targets a creature dealt damage this turn:
    const euth = card('Orzhov Euthanist', 'player');
    const damagedBear = card('Grizzly Bears', 'ai');
    const untouchedBear = card('Grizzly Bears', 'ai2');
    const s2 = board('player', {
      seats: humanSeats,
      aiBattlefield: [damagedBear],
      ai2Battlefield: [untouchedBear],
      creatureDamageThisTurn: [{ sourceId: 'ai_src', sourceEnteredAt: 1, targetId: damagedBear.instanceId, targetEnteredAt: damagedBear.enteredAt }],
    });
    const euthAbility = compileAbilities(euth).find(a => a.kind === 'triggered' && /haunts dies/i.test(a.trigger || ''));
    const euthSpec = triggerTargetSpec(euthAbility, euth);
    expect(euthSpec.legal(damagedBear, null, s2)).toBe(true);
    expect(euthSpec.legal(untouchedBear, null, s2)).toBe(false);

    // 3. Graven Dominator gives each other creature base power/toughness 1/1 until end of turn:
    const graven2 = card('Graven Dominator', 'ai');
    const wurm = card('Craw Wurm', 'player');
    const survivingWurm = card('Craw Wurm', 'ai2');
    let s3b = board('ai', {
      aiBattlefield: [survivingWurm],
      aiExile: [{ ...graven2, haunting: { targetId: wurm.instanceId, targetEnteredAt: wurm.enteredAt, targetName: wurm.name, controller: 'ai' } }],
      playerBattlefield: [wurm],
    });
    s3b = drain(dies(s3b, 'ai', wurm));
    expect(effectiveStats(s3b, s3b.aiBattlefield[0]).power).toBe(1);
    expect(effectiveStats(s3b, s3b.aiBattlefield[0]).toughness).toBe(1);

    // 4. Absolver Thrull destroys target enchantment on haunted dies:
    const absolver = card('Absolver Thrull', 'ai');
    const anthem = card('Glorious Anthem', 'player');
    const bear4 = card('Grizzly Bears', 'player');
    let s4 = board('ai', {
      aiExile: [{ ...absolver, haunting: { targetId: bear4.instanceId, targetEnteredAt: bear4.enteredAt, targetName: bear4.name, controller: 'ai' } }],
      playerBattlefield: [anthem, bear4],
    });
    s4 = drain(dies(s4, 'ai', bear4));
    expect(names(s4.playerGraveyard)).toContain('Glorious Anthem');

    // 5. Exhumer Thrull returns target creature card from graveyard to hand on haunted dies:
    const exhumer = card('Exhumer Thrull', 'ai');
    const elf = card('Llanowar Elves', 'ai');
    const bear5 = card('Grizzly Bears', 'player');
    let s5 = board('ai', {
      aiGraveyard: [elf],
      aiExile: [{ ...exhumer, haunting: { targetId: bear5.instanceId, targetEnteredAt: bear5.enteredAt, targetName: bear5.name, controller: 'ai' } }],
      playerBattlefield: [bear5],
    });
    s5 = drain(dies(s5, 'ai', bear5));
    expect(names(s5.aiHand)).toContain('Llanowar Elves');

    // 6. Orzhov Pontiff modal trigger when haunted creature dies:
    const pontiff = card('Orzhov Pontiff', 'ai');
    const bear6 = card('Grizzly Bears', 'player');
    const lions = card('Savannah Lions', 'player');
    const elf6 = card('Llanowar Elves', 'ai');
    let s6 = board('ai', {
      aiBattlefield: [elf6],
      aiExile: [{ ...pontiff, haunting: { targetId: bear6.instanceId, targetEnteredAt: bear6.enteredAt, targetName: bear6.name, controller: 'ai' } }],
      playerBattlefield: [bear6, lions],
    });
    s6 = drain(dies(s6, 'ai', bear6));
    expect(fallback(s6)).toBe(false);
    // AI can pick +1/+1 for own creatures or -1/-1 for opponents (killing Savannah Lions):
    const ownBuffed = effectiveStats(s6, s6.aiBattlefield[0]).power === 2;
    const foeShrunk = s6.playerGraveyard.some(c => c.name === 'Savannah Lions');
    expect(ownBuffed || foeShrunk).toBe(true);
  });

  it('handles Instant/Sorcery Haunt: resolves -> exiles haunting creature; countered/fizzled -> does NOT exile haunting', () => {
    // Cry of Contrition (sorcery haunt): opponent discards; then haunts target creature; when it dies, target opponent discards again.
    const cry = card('Cry of Contrition', 'ai');
    const bear = card('Grizzly Bears', 'ai2');
    const pHand = card('Savannah Lions', 'player');
    const pHand2 = card('Llanowar Elves', 'player');
    let state = board('ai', {
      aiHand: [cry],
      aiBattlefield: lands('ai', 'Swamp', 1),
      ai2Battlefield: [bear],
      playerHand: [pHand, pHand2],
    });
    state = play(state, 'ai');
    expect(state.playerGraveyard.length).toBe(1);
    const exiledCry = state.aiExile.find(c => c.name === 'Cry of Contrition');
    expect(exiledCry?.haunting?.targetId).toBe(bear.instanceId);

    // Kill the haunted creature -> Cry triggers and makes opponent discard the second card!
    state = drain(dies(state, 'ai', bear));
    expect(state.playerGraveyard.length).toBe(2);

    // Benediction of Moons: 4-seat life gain (4 players = gain 4 life) + haunt!
    const bene = card('Benediction of Moons', 'ai');
    const bearB = card('Grizzly Bears', 'player');
    let sBene = board('ai', {
      aiHand: [bene],
      aiBattlefield: lands('ai', 'Plains', 1),
      playerBattlefield: [bearB],
    });
    const preLife = sBene.aiLife;
    sBene = play(sBene, 'ai');
    expect(sBene.aiLife).toBe(preLife + 4);
    expect(sBene.aiExile.find(c => c.name === 'Benediction of Moons')?.haunting?.targetId).toBe(bearB.instanceId);

    // Seize the Soul: nonwhite, nonblack target filter + countered Haunt spell does NOT exile haunting:
    const seize = card('Seize the Soul', 'ai');
    const whiteCreature = card('Belfry Spirit', 'player');
    const greenBear = card('Grizzly Bears', 'player');
    const seizeSpec = triggerTargetSpec({ effects: [{ kind: 'destroy', target: 'nonwhite, nonblack creature' }] });
    expect(seizeSpec.legal(greenBear, computeStatics(board('ai')))).toBe(true);
    expect(seizeSpec.legal(whiteCreature, computeStatics(board('ai')))).toBe(false);
    // Cast Seize the Soul: destroys greenBear, creates Spirit token, haunts whiteCreature, then triggers again on its death:
    const extraGreen = card('Llanowar Elves', 'player');
    let sSeize = board('ai', {
      aiHand: [seize],
      aiBattlefield: [...lands('ai', 'Swamp', 2), ...lands('ai', 'Plains', 3)],
      playerBattlefield: [greenBear, whiteCreature, extraGreen],
    });
    const castSeize = { type: 'CAST_SPELL', cardId: seize.instanceId, targetCardId: greenBear.instanceId };
    expect(validate(sSeize, 'ai', castSeize).ok).toBe(true);
    sSeize = drain(act(sSeize, 'ai', castSeize));
    expect(names(sSeize.aiExile)).toContain('Seize the Soul');
    expect(sSeize.aiBattlefield.filter(c => /spirit/i.test(c.name)).length).toBe(1);
    expect(names(sSeize.playerGraveyard)).toContain('Grizzly Bears');
    sSeize = drain(dies(sSeize, 'ai', whiteCreature));
    expect(names(sSeize.playerGraveyard)).toContain('Llanowar Elves');
    expect(sSeize.aiBattlefield.filter(c => /spirit/i.test(c.name)).length).toBe(2);

    // Countered instant with Haunt goes to graveyard, NOT haunting anything:
    let sCounter = board('player', {
      seats: humanSeats,
      aiBattlefield: [greenBear],
      playerBattlefield: [card('Grizzly Bears', 'player')],
      stack: [{ instanceId: 's_cry', card: card('Cry of Contrition', 'ai'), controller: 'ai', targetCardId: 'player', countered: true }],
    });
    sCounter = drain(sCounter);
    expect(names(sCounter.aiGraveyard)).toContain('Cry of Contrition');
    expect(names(sCounter.aiExile)).not.toContain('Cry of Contrition');
  });
});

describe('Recover (CR 702.59)', () => {
  it.each(ENGINE)('(%s): returns card to hand when mana paid, exiles when declined, and leaves graveyard if moved before resolution', (seat) => {
    const bounty = card("Sun's Bounty", seat);
    const sacBear = card('Grizzly Bears', seat);
    let state = board(seat, {
      [`${seat}Graveyard`]: [bounty],
      [`${seat}Battlefield`]: [sacBear, ...lands(seat, 'Plains', 2)],
    });
    state = drain(dies(state, seat, sacBear));
    expect(names(state[`${seat}Hand`])).toContain("Sun's Bounty");
    expect(names(state[`${seat}Graveyard`])).not.toContain("Sun's Bounty");

    // Without mana, AI declines Recover and card is exiled:
    const icefall = card('Icefall', seat);
    const bear2 = card('Grizzly Bears', seat);
    let sNoMana = board(seat, {
      [`${seat}Graveyard`]: [icefall],
      [`${seat}Battlefield`]: [bear2],
    });
    sNoMana = drain(dies(sNoMana, seat, bear2));
    expect(names(sNoMana[`${seat}Hand`])).not.toContain('Icefall');
    expect(names(sNoMana[`${seat}Exile`])).toContain('Icefall');

    // If the recover card left the graveyard before resolution, Recover does nothing:
    const rot = card('Krovikan Rot', seat);
    const bear3 = card('Grizzly Bears', seat);
    let sLeft = board(seat, {
      [`${seat}Graveyard`]: [rot],
      [`${seat}Battlefield`]: [bear3, ...lands(seat, 'Swamp', 3)],
    });
    sLeft = dies(sLeft, seat, bear3);
    expect(sLeft.stack.some(i => i.card?.recover)).toBe(true);
    sLeft = exile(sLeft, seat, rot);
    sLeft = drain(sLeft);
    expect(names(sLeft[`${seat}Hand`])).not.toContain('Krovikan Rot');
    expect(sLeft[`${seat}Exile`].filter(c => c.name === 'Krovikan Rot').length).toBe(1);
  });

  it("Garza's Assassin pays half life rounded up at high life, declines at low life, and does not recover on its own death", () => {
    const assassin = card("Garza's Assassin", 'ai');
    const bear = card('Grizzly Bears', 'ai');
    // At 40 life, AI pays 20 life to recover Garza's Assassin when Grizzly Bears dies:
    let high = board('ai', { aiGraveyard: [assassin], aiBattlefield: [bear] });
    high = drain(dies(high, 'ai', bear));
    expect(high.aiLife).toBe(20);
    expect(names(high.aiHand)).toContain("Garza's Assassin");

    // Odd life test (25 -> pay 13 rounded up -> 12 life remaining):
    let odd = board('ai', { aiLife: 25, aiGraveyard: [card("Garza's Assassin", 'ai')], aiBattlefield: [card('Grizzly Bears', 'ai')] });
    odd = drain(dies(odd, 'ai', odd.aiBattlefield[0]));
    expect(odd.aiLife).toBe(12);
    expect(names(odd.aiHand)).toContain("Garza's Assassin");

    // Low life (7): AI declines and Garza's Assassin is exiled:
    let low = board('ai', { aiLife: 7, aiGraveyard: [card("Garza's Assassin", 'ai')], aiBattlefield: [card('Grizzly Bears', 'ai')] });
    low = drain(dies(low, 'ai', low.aiBattlefield[0]));
    expect(low.aiLife).toBe(7);
    expect(names(low.aiExile)).toContain("Garza's Assassin");

    // Garza's Assassin dying itself does NOT trigger its own Recover:
    const liveAssassin = card("Garza's Assassin", 'ai');
    let ownDeath = board('ai', { aiBattlefield: [liveAssassin] });
    ownDeath = dies(ownDeath, 'ai', liveAssassin);
    expect(ownDeath.stack.some(i => i.card?.recover)).toBe(false);
  });

  it('supports all remaining Recover cards (Grim Harvest, Controvert, Resize), human choice, and captureEligibility save/reload', () => {
    for (const [name, landName, count] of [['Grim Harvest', 'Swamp', 3], ['Controvert', 'Island', 4], ['Resize', 'Forest', 2]]) {
      const rec = card(name, 'ai');
      const bear = card('Grizzly Bears', 'ai');
      let s = board('ai', { aiGraveyard: [rec], aiBattlefield: [bear, ...lands('ai', landName, count)] });
      s = drain(dies(s, 'ai', bear));
      expect(names(s.aiHand), name).toContain(name);
    }

    // Human choice + tampered capture refusal:
    const rot = card('Krovikan Rot', 'player');
    const bear = card('Grizzly Bears', 'player');
    let hs = board('player', {
      seats: humanSeats,
      playerGraveyard: [rot],
      playerBattlefield: [bear, ...lands('player', 'Swamp', 3)],
    });
    hs = drain(dies(hs, 'player', bear));
    expect(hs.pendingResolutionChoice?.resumeKey).toBe('recover');
    expect(canRestorePendingRequests(hs)).toBe(true);
    const bad = { ...hs, pendingResolutionChoice: { ...hs.pendingResolutionChoice, labels: ['Tampered', 'Decline'] } };
    expect(canRestorePendingRequests(bad)).toBe(false);

    // Pay Recover:
    const paid = drain(answerResolutionChoice(hs, 0));
    expect(names(paid.playerHand)).toContain('Krovikan Rot');
    expect(paid.pendingResolutionChoice).toBeNull();

    // Decline Recover:
    const declined = drain(answerResolutionChoice(hs, 1));
    expect(names(declined.playerExile)).toContain('Krovikan Rot');
    expect(declined.playerGraveyard.length).toBe(1); // Grizzly Bears
  });
});

describe('Epic (CR 702.50)', () => {
  it('enforces Epic cast lock across canCastNow, printedCastTimingProblem, castRestrictionsFor, dummyAi, aiValidation, and aiExecutor while allowing lands', () => {
    const swarm = card('Endless Swarm', 'ai');
    const shock = card('Shock', 'ai');
    const forest = card('Forest', 'ai');
    const bear = card('Grizzly Bears', 'player');
    let state = board('ai', {
      aiHand: [swarm],
      aiBattlefield: lands('ai', 'Forest', 8),
      playerBattlefield: [bear],
    });
    state = play(state, 'ai');
    expect(state.epicSpells?.some(r => r.controller === 'ai' && r.card.name === 'Endless Swarm')).toBe(true);
    expect(epicLockReason(state, 'ai')).toBeTruthy();
    expect(castRestrictionsFor(state, 'ai').some(r => r.kind === 'epic')).toBe(true);

    // Add a Shock and a Forest to AI's hand: AI cannot cast Shock, validator rejects CAST_SPELL, executor refuses, canCastNow refuses, land still works.
    state = { ...state, aiHand: [shock, forest] };
    expect(printedCastTimingProblem(shock, state, 'ai')).toBeTruthy();
    expect(canCastNow(shock, state, 'ai').ok).toBe(false);
    expect(canCastNow(forest, state, 'ai').ok).toBe(false); // Lands are played, not cast!

    const actions = plan(state, 'ai');
    expect(actions.some(a => a.type === 'CAST_SPELL')).toBe(false);
    const badCast = { type: 'CAST_SPELL', cardId: shock.instanceId, targetCardId: bear.instanceId };
    expect(validate(state, 'ai', badCast).ok).toBe(false);
    const blocked = fromView(applyAiAction(viewFor(state, 'ai'), badCast, ctx).state, 'ai');
    expect(names(blocked.aiHand)).toContain('Shock');

    // Countered Epic spell does NOT grant Epic lock or trigger copies:
    const torment = card('Neverending Torment', 'ai2');
    let counteredState = board('ai2', {
      stack: [{ instanceId: 's_torment', card: torment, controller: 'ai2', targetCardId: 'player', countered: true }],
    });
    counteredState = drain(counteredState);
    expect(epicLockReason(counteredState, 'ai2')).toBeNull();
    expect(counteredState.epicSpells?.length || 0).toBe(0);
  });

  it('copies each of the 5 Epic spells on upkeep without Epic and resolves cleanly across seats', async () => {
    // 1. Endless Swarm -> creates Snake tokens equal to cards in hand on resolution AND on upkeep!
    let s1 = board('ai', {
      aiHand: [card('Endless Swarm', 'ai'), card('Opt', 'ai'), card('Shock', 'ai')],
      aiBattlefield: lands('ai', 'Forest', 8),
    });
    s1 = play(s1, 'ai');
    // Had 2 other cards in hand on resolution -> 2 Snake tokens (Endless Swarm creates 1/1 green Snake tokens!)
    expect(s1.aiBattlefield.filter(c => /snake/i.test(c.name)).length).toBe(2);
    s1 = upkeep(s1, 'ai');
    // Still 2 cards in hand on next upkeep -> 2 more Snake tokens!
    expect(s1.aiBattlefield.filter(c => /snake/i.test(c.name)).length).toBe(4);

    // 2. Eternal Dominion -> AI searches opponent's library for an artifact/creature/enchantment/land card and puts it onto battlefield:
    const targetCreature = card('Craw Wurm', 'player');
    let s2 = board('ai', {
      aiHand: [card('Eternal Dominion', 'ai')],
      aiBattlefield: lands('ai', 'Island', 10),
      playerLibrary: [targetCreature, card('Shock', 'player')],
    });
    s2 = play(s2, 'ai');
    expect(names(s2.aiBattlefield)).toContain('Craw Wurm');
    expect(s2.epicSpells?.length).toBe(1);
    const anotherCreature = card('Grizzly Bears', 'player');
    s2 = { ...s2, playerLibrary: [anotherCreature] };
    s2 = upkeep(s2, 'ai');
    expect(names(s2.aiBattlefield)).toContain('Grizzly Bears');

    // 3. Enduring Ideal -> AI searches own library for an enchantment and puts it onto battlefield:
    let s3 = board('ai', {
      aiHand: [card('Enduring Ideal', 'ai')],
      aiBattlefield: lands('ai', 'Plains', 7),
      aiLibrary: [card('Glorious Anthem', 'ai'), card('Plains', 'ai')],
    });
    s3 = play(s3, 'ai');
    expect(names(s3.aiBattlefield)).toContain('Glorious Anthem');
    s3 = { ...s3, aiLibrary: [card('Pacifism', 'ai')], playerBattlefield: [card('Grizzly Bears', 'player')] };
    s3 = upkeep(s3, 'ai');
    expect(names(s3.aiBattlefield)).toContain('Pacifism');

    // 4. Undying Flames -> exiles top until nonland, deals damage equal to MV to any target:
    const boltTarget = card('Grizzly Bears', 'player');
    let s4 = board('ai', {
      aiHand: [card('Undying Flames', 'ai')],
      aiBattlefield: lands('ai', 'Mountain', 6),
      aiLibrary: [card('Mountain', 'ai'), card('Craw Wurm', 'ai')], // Craw Wurm MV 6 lethal to Grizzly Bears / player!
      playerBattlefield: [boltTarget],
    });
    const prePlayerLife4 = s4.playerLife;
    s4 = play(s4, 'ai');
    const dealtDamage4 = s4.playerLife < prePlayerLife4 || names(s4.playerGraveyard).includes('Grizzly Bears');
    expect(dealtDamage4).toBe(true);
    expect(names(s4.aiExile)).toContain('Craw Wurm');
    expect(names(s4.aiExile)).toContain('Mountain');

    // Upkeep copy of Undying Flames:
    s4 = { ...s4, aiLibrary: [card('Hill Giant', 'ai')] }; // MV 4
    const lifeBeforeUpkeep = s4.playerLife;
    s4 = upkeep(s4, 'ai');
    expect(s4.playerLife).toBeLessThan(lifeBeforeUpkeep);

    // 5. Neverending Torment -> searches target player's library for X cards (hand size) and exiles them!
    let s5 = board('ai', {
      aiHand: [card('Neverending Torment', 'ai'), card('Opt', 'ai'), card('Shock', 'ai')],
      aiBattlefield: lands('ai', 'Swamp', 6),
      playerLibrary: [card('Craw Wurm', 'player'), card('Grizzly Bears', 'player'), card('Plains', 'player')],
    });
    s5 = play(s5, 'ai');
    // Hand had 2 cards when Neverending Torment resolved -> exiles 2 cards from player's library!
    expect(s5.playerExile.length).toBe(2);

    // Human target choice on Epic upkeep copy + save/reload validation + scenario round-trip:
    let hs = board('player', {
      seats: humanSeats,
      playerBattlefield: lands('player', 'Swamp', 6),
      playerHand: [card('Swamp', 'player')],
      aiLibrary: [card('Grizzly Bears', 'ai'), card('Plains', 'ai')],
      epicSpells: [{ controller: 'player', owner: 'player', card: card('Neverending Torment', 'player') }],
    });
    // Scenario export/reload retains epicSpells:
    const reloaded = (await loadScenario(toScenario(hs))).state;
    expect(reloaded.epicSpells?.length).toBe(1);
    expect(epicLockReason(reloaded, 'player')).toBeTruthy();

    // Upkeep triggers human target choice ('epicCopyTarget') for Neverending Torment copy:
    hs = upkeep(hs, 'player');
    expect(hs.pendingResolutionChoice?.resumeKey).toBe('epicCopyTarget');
    expect(canRestorePendingRequests(hs)).toBe(true);
    const badEpic = { ...hs, pendingResolutionChoice: { ...hs.pendingResolutionChoice, max: 2 } };
    expect(canRestorePendingRequests(badEpic)).toBe(false);

    // Choose AI (first opponent label) -> opens librarySearch on AI's library -> completeLibraryEntry exiles 1 card:
    const aiIdx = hs.pendingResolutionChoice.labels.findIndex(l => /^AI\b/i.test(l));
    hs = answerResolutionChoice(hs, aiIdx >= 0 ? aiIdx : 0);
    let picked = null;
    for (let i = 0; i < 40 && hs.stack.length && !hs.pendingResolutionChoice; i++) {
      const r = resolveScriptedItem(hs, hs.stack.at(-1), ctx);
      if (r.requests?.[0]?.type === 'search') {
        expect(r.requests[0].libraryOwner).toBe('ai');
        picked = hs.aiLibrary[0];
        hs = completeLibraryEntry(hs, {
          assignments: { exile: [picked] },
          newLibrary: hs.aiLibrary.slice(1),
          request: r.requests[0],
          controller: 'player',
        });
        break;
      }
      if (!r.state) break;
      hs = r.state;
    }
    expect(picked).toBeTruthy();
    expect(names(hs.aiExile)).toContain(picked.name);
    const exiledFaceUp = hs.aiExile.find(c => c.name === picked.name);
    expect(exiledFaceUp.faceDown).toBeFalsy();
    expect(exiledFaceUp.hideawayOf).toBeUndefined();

    // Neverending Torment with X = 0 (empty hand) for AI and human exiles 0 cards,
    // still shuffles target library and records Epic on normal cast resolution:
    let sZeroAi = board('ai', {
      aiHand: [card('Neverending Torment', 'ai')],
      aiBattlefield: lands('ai', 'Swamp', 6),
      playerLibrary: [card('Plains', 'player'), card('Island', 'player')],
    });
    sZeroAi = play(sZeroAi, 'ai');
    expect(sZeroAi.playerExile.length).toBe(0);
    expect(sZeroAi.playerLibrary.length).toBe(2);
    expect(epicLockReason(sZeroAi, 'ai')).toBeTruthy();

    let sZeroHuman = board('player', {
      seats: humanSeats,
      playerHand: [],
      aiLibrary: [card('Plains', 'ai'), card('Forest', 'ai')],
      epicSpells: [{ controller: 'player', owner: 'player', card: card('Neverending Torment', 'player') }],
    });
    sZeroHuman = upkeep(sZeroHuman, 'player');
    const aiZeroIdx = sZeroHuman.pendingResolutionChoice.labels.findIndex(l => /^AI\b/i.test(l));
    sZeroHuman = drain(answerResolutionChoice(sZeroHuman, aiZeroIdx >= 0 ? aiZeroIdx : 0));
    expect(sZeroHuman.aiExile.length).toBe(0);
    expect(sZeroHuman.aiLibrary.length).toBe(2);
  });

  it('mirror.js viewFor/fromView transposes Haunt links, Recover, and Epic state symmetrically', () => {
    const hunter = card('Blind Hunter', 'ai2');
    const bear = card('Grizzly Bears', 'ai3');
    let state = board('ai2', {
      ai2Battlefield: [hunter],
      ai3Battlefield: [bear],
      epicSpells: [{ controller: 'ai2', owner: 'ai2', card: card('Endless Swarm', 'ai2') }],
    });
    state = drain(dies(state, 'ai2', hunter));
    const mirrored = viewFor(state, 'ai2');
    expect(epicLockReason(mirrored, 'ai')).toBeTruthy();
    expect(epicLockReason(mirrored, 'ai2')).toBeNull();
    expect(mirrored.aiExile[0].haunting?.targetId).toContain('ai3_');
    const back = fromView(mirrored, 'ai2');
    expect(epicLockReason(back, 'ai2')).toBeTruthy();
    expect(back.ai2Exile[0].haunting?.targetId).toBe(bear.instanceId);
  });

  it('0.100.1 regressions: scenario round-trip preserves Epic sourceName/epicId/withoutEpic and mirror transposes bare seat IDs in epicCopyTarget candidateIds', async () => {
    // 1) Resolve a real Endless Swarm cast, export via toScenario, reload via loadScenario, and run upkeep trigger.
    let s = board('ai', {
      aiHand: [card('Endless Swarm', 'ai')],
      aiBattlefield: lands('ai', 'Forest', 8),
    });
    s = play(s, 'ai');
    expect(s.epicSpells).toHaveLength(1);
    expect(s.epicSpells[0].sourceName).toBe('Endless Swarm');

    const reloaded = (await loadScenario(toScenario(s))).state;
    expect(reloaded.epicSpells).toHaveLength(1);
    expect(reloaded.epicSpells[0].sourceName).toBe('Endless Swarm');
    expect(reloaded.epicSpells[0].epicId).toBeTruthy();
    expect(reloaded.epicSpells[0].card.withoutEpic).toBe(true);
    expect(reloaded.epicSpells[0].card.isCopy).toBe(true);
    expect(hasEpic(reloaded.epicSpells[0].card)).toBe(false);

    // Triggering upkeep on reloaded state must NOT produce "undefined — Epic" or add a second Epic record.
    const afterUpkeep = upkeep(reloaded, 'ai');
    expect(afterUpkeep.epicSpells).toHaveLength(1);
    expect(lines(afterUpkeep)).not.toContain('undefined — Epic');
    expect(lines(afterUpkeep)).toContain('copies "Endless Swarm"');

    // 2) mirror.js viewFor/fromView swaps bare seat IDs inside payload.candidateIds (epicCopyTarget) as well as card IDs.
    const bear = card('Grizzly Bears', 'ai');
    const podState = board('ai2', {
      aiBattlefield: [bear],
      pendingResolutionChoice: {
        type: 'resolutionChoice',
        kind: 'options',
        controller: 'ai2',
        who: 'ai2',
        audience: 'ai2',
        sourceCardName: 'Undying Flames',
        resumeKey: 'epicCopyTarget',
        remainingSeats: [],
        answers: [],
        labels: ['AI', 'AI 3', 'Player', 'Grizzly Bears (AI)'],
        min: 1,
        max: 1,
        payload: {
          itemId: 'ai2_epic_item',
          candidateIds: ['ai', 'ai3', 'player', bear.instanceId]
        }
      }
    });
    const viewed = viewFor(podState, 'ai2');
    expect(viewed.pendingResolutionChoice.controller).toBe('ai');
    expect(viewed.pendingResolutionChoice.payload.candidateIds).toEqual([
      'ai2',
      'ai3',
      'player',
      bear.instanceId.replace(/^ai_/, 'ai2_')
    ]);
    expect(fromView(viewed, 'ai2').pendingResolutionChoice.payload.candidateIds).toEqual([
      'ai',
      'ai3',
      'player',
      bear.instanceId
    ]);
  });
});
