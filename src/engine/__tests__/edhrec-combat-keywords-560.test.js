// EDHREC cluster 560 — Provoke (CR 702.39), Amplify (CR 702.38),
// Rampage (CR 702.23), Poisonous (CR 702.70), and Absorb (CR 702.64).
// All fixture cards come from real Scryfall data converted via toEngineCard.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-combat-keywords-560.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, decisionServedTrigger } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { declareAttackers } from '../attackers';
import { applyBlockPlan, blockPlanProblem, requiredBlockPlan } from '../blockRequirements';
import { printedCastTimingProblem } from '../castingTiming';
import { resolveCombatDamageStep } from '../combatDamage';
import { finishBlockDeclarations } from '../combatDeclarations';
import { emitEvent, EVENT_CATALOG } from '../events';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations, completeAsEntersChoice, enterBattlefieldBatch } from '../mutations';
import { playerCountersOf } from '../playerCounters';
import { isEliminated } from '../seats';
import { runStateBasedActions } from '../sba';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { computeStatics, effectiveStats, staticClauseServed } from '../statics';
import { creatureTypeNames } from '../creatureTypeEffects';
import { turnOrdinal } from '../phases';
import { chooseZoneTriggerTarget, announcedTriggerSpec, zoneTargetCandidates } from '../zoneTargets';
import { amplifyOf, amplifyCandidates } from '../amplify';
import { grantedRampageValues } from '../rampage';
import { grantedPoisonousValues } from '../poisonous';
import { absorbReplacementsFor } from '../absorb';
import { hasKeywordWithStatics, grantedKeywordsNow } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name);
  expect(base, `missing fixture card: ${name}`).toBeTruthy();
  return {
    ...base,
    instanceId: `${owner}_560_${++seq}`,
    owner,
    summoningSickness: false,
    enteredAt: seq,
    counters: {},
    tapped: false,
    ...extra,
  };
};
const ctx = { forceStackTriggers: true };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const names = list => (list || []).map(c => c.name);
const plus = c => c?.counters?.['+1/+1'] || 0;
const poison = (s, seat) => playerCountersOf(s, seat).poison || 0;
const lines = s => (s.logHistory || []).join('\n');
const fallback = s => (s.logHistory || []).some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const drain = s => {
  let n = s;
  for (let i = 0; i < 40 && n.stack?.length && !n.pendingZoneTarget && !n.pendingResolutionChoice && !n.pendingAsEntersChoice; i++) {
    const r = resolveScriptedItem(n, n.stack.at(-1), ctx);
    if (!r.state) break;
    n = r.state;
  }
  return n;
};
const board = (who, over = {}) => ({
  ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1', turnNumber: 6 }),
  ...over,
});
const poolAll = (n = 8) => ({ W: n, U: n, B: n, R: n, G: n, C: n });

// ---------------------------------------------------------------------------
// 1. Provoke (CR 702.39)
// ---------------------------------------------------------------------------
describe('Provoke — CR 702.39 (EDHREC cluster 560)', () => {
  it('compiles Provoke on all 9 printed cards, grants via Hunter Sliver across all seats, and guards undefined event in selfMatches', () => {
    for (const name of [
      'Goblin Grappler', 'Deftblade Elite', 'Krosan Vorine', 'Feral Throwback',
      'Brontotherium', 'Crested Craghorn', 'Swooping Talon', 'Lowland Tracker',
    ]) {
      const c = card(name, 'ai');
      const trig = compileAbilities(c).find(a => a.provoke || a.effects?.some(e => e.kind === 'provoke'));
      expect([name, !!trig, trig ? decisionServedTrigger(trig) : false]).toEqual([name, true, true]);
    }
    // Reachability check passes event === undefined to EVENT_CATALOG.attack.selfMatches.
    const grappler = card('Goblin Grappler', 'ai');
    expect(EVENT_CATALOG.attack.selfMatches(grappler, undefined)).toBe(true);
    expect(EVENT_CATALOG.attack.selfMatches(card('Grizzly Bears', 'ai'), undefined)).toBe(false);

    // Hunter Sliver grants Provoke to all Sliver creatures (even opponents') including Changelings, and respects staticClauseServed.
    const hunter = card('Hunter Sliver', 'ai');
    const line = hunter.rulesText.split('\n').find(l => /provoke/i.test(l));
    expect(staticClauseServed(hunter, line)).toBe(true);

    const metallic = card('Metallic Sliver', 'ai2');
    const mauler = card('Taurean Mauler', 'ai3');
    const bears = card('Grizzly Bears', 'ai2');
    const s = board('ai2', {
      aiBattlefield: [hunter],
      ai2Battlefield: [metallic, bears],
      ai3Battlefield: [mauler],
    });
    const map = computeStatics(s);
    expect(hasKeywordWithStatics(metallic, 'provoke', map)).toBe(true);
    expect(hasKeywordWithStatics(mauler, 'provoke', map)).toBe(true);
    expect(hasKeywordWithStatics(bears, 'provoke', map)).toBe(false);
    expect(hasKeywordWithStatics(hunter, 'provoke', map)).toBe(true);
    expect(grantedKeywordsNow(metallic, map)).toContain('provoke');
  });

  it.each(ENGINE)('%s: Provoke untaps defending creature, binds it to block the provoker this combat only, and AI declines suicide provokes', who => {
    const [foe, bystander] = foesOf(who);
    // Lowland Tracker (2/2) provokes a tapped 1/1 Llanowar Elves controlled by `foe` (favorable eat!).
    // Bystander's creature is NEVER a legal provoke target for an attack on `foe`.
    const tracker = card('Lowland Tracker', who);
    const elves = card('Llanowar Elves', foe, { tapped: true });
    const bystanderBear = card('Grizzly Bears', bystander, { tapped: true });
    const s = board(who, {
      currentPhase: 'declareAttackers',
      [who + 'Battlefield']: [tracker],
      [foe + 'Battlefield']: [elves],
      [bystander + 'Battlefield']: [bystanderBear],
    });

    const attacked = declareAttackers(s, who, [{ cardId: tracker.instanceId, defender: foe }], ctx).state;
    expect(attacked.stack).toHaveLength(1);
    const resolved = drain(attacked);
    const liveElves = live(resolved, elves.instanceId);
    expect(liveElves.tapped).toBe(false);
    expect(liveElves.mustBlockCombatBindings).toEqual([
      expect.objectContaining({
        attackerId: tracker.instanceId,
        turn: turnOrdinal(resolved),
        combat: resolved.combatOrdinal || 1,
      }),
    ]);

    // Required block plan forces Llanowar Elves to block Lowland Tracker; leaving it unblocked fails blockPlanProblem.
    const blockState = { ...resolved, currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclaredBy: {} };
    expect(blockPlanProblem(blockState, foe, [])).toMatch(/required to block if able/i);
    const plan = requiredBlockPlan(blockState, foe);
    expect(plan.assignments).toEqual([{ blockerId: elves.instanceId, attackerId: tracker.instanceId }]);
    const blocked = applyBlockPlan(blockState, foe, plan.assignments);
    const dmg = drain(resolveCombatDamageStep(blocked, {}, ctx));
    expect(live(dmg, elves.instanceId)).toBeUndefined(); // Llanowar Elves died in combat
    expect(live(dmg, tracker.instanceId)).toBeTruthy();

    // Extra combat phase isolation & main2/cleanup clearing of mustBlockCombatBindings.
    const nextCombat = { ...resolved, combatOrdinal: (resolved.combatOrdinal || 1) + 1 };
    expect(blockPlanProblem({ ...nextCombat, currentPhase: 'declareBlockers', attackersDeclared: true }, foe, [])).toBeNull();
    const afterMain2 = progressPhase({ ...resolved, currentPhase: 'endCombat', priorityPlayer: null, stack: [] });
    expect(afterMain2.currentPhase).toBe('main2');
    expect(live(afterMain2, elves.instanceId).mustBlockCombatBindings).toBeUndefined();

    // Unfavorable provoke: 2/2 Lowland Tracker vs 6/4 Craw Wurm -> AI declines the optional "you may" on resolution!
    const wurm = card('Craw Wurm', foe, { tapped: true });
    const sBad = board(who, {
      currentPhase: 'declareAttackers',
      [who + 'Battlefield']: [tracker],
      [foe + 'Battlefield']: [wurm],
    });
    const badRes = drain(declareAttackers(sBad, who, [{ cardId: tracker.instanceId, defender: foe }], ctx).state);
    expect(live(badRes, wurm.instanceId).tapped).toBe(true);
    expect(live(badRes, wurm.instanceId).mustBlockCombatBindings || []).toEqual([]);
  });

  it('CR 603.3d / missing attacker / Hunter Sliver + Isshin stacking + Swooping Talon flying loss', () => {
    // 1. Defending player has 0 creatures -> trigger removed per CR 603.3d (no stack lock).
    const grappler = card('Goblin Grappler', 'ai');
    const noTargets = declareAttackers(board('ai', {
      currentPhase: 'declareAttackers',
      aiBattlefield: [grappler],
      ai3Battlefield: [card('Grizzly Bears', 'ai3')],
    }), 'ai', [{ cardId: grappler.instanceId, defender: 'ai2' }], ctx).state;
    expect(noTargets.stack).toEqual([]);

    // 2. Attacker leaves battlefield before Provoke resolves -> AI declines free untap; human accepting still untaps per CR 702.39, no binding added.
    const elves = card('Llanowar Elves', 'ai2', { tapped: true });
    const attacked = declareAttackers(board('ai', {
      currentPhase: 'declareAttackers',
      aiBattlefield: [grappler],
      ai2Battlefield: [elves],
    }), 'ai', [{ cardId: grappler.instanceId, defender: 'ai2' }], ctx).state;
    expect(attacked.stack).toHaveLength(1);
    const removedAttacker = { ...attacked, aiBattlefield: [], aiGraveyard: [grappler] };
    const afterLeft = drain(removedAttacker);
    expect(live(afterLeft, elves.instanceId).tapped).toBe(true);
    expect(live(afterLeft, elves.instanceId).mustBlockCombatBindings || []).toEqual([]);

    const hTracker = card('Goblin Grappler', 'player');
    const hElves = card('Llanowar Elves', 'ai2', { tapped: true });
    const hTargeted = chooseZoneTriggerTarget(declareAttackers(human(board('player', {
      currentPhase: 'declareAttackers',
      playerBattlefield: [hTracker],
      ai2Battlefield: [hElves],
    }), 'player'), 'player', [{ cardId: hTracker.instanceId, defender: 'ai2' }], ctx).state, [hElves.instanceId]);
    const hAsked = drain({ ...hTargeted, playerBattlefield: [], playerGraveyard: [hTracker] });
    expect(hAsked.pendingResolutionChoice?.resumeKey).toBe('provoke');
    const hAfterLeft = drain(answerResolutionChoice(hAsked, 0, ctx));
    expect(live(hAfterLeft, hElves.instanceId).tapped).toBe(false);
    expect(live(hAfterLeft, hElves.instanceId).mustBlockCombatBindings || []).toEqual([]);

    // 3. Multiple Hunter Slivers + Isshin stack independent Provoke triggers cleanly.
    const sliver = card('Metallic Sliver', 'ai');
    const hunter1 = card('Hunter Sliver', 'ai');
    const hunter2 = card('Hunter Sliver', 'ai');
    const isshin = card('Isshin, Two Heavens as One', 'ai');
    const stacked = declareAttackers(board('ai', {
      currentPhase: 'declareAttackers',
      aiBattlefield: [sliver, hunter1, hunter2, isshin],
      ai2Battlefield: [card('Llanowar Elves', 'ai2', { tapped: true }), card('Grizzly Bears', 'ai2', { tapped: true })],
    }), 'ai', [{ cardId: sliver.instanceId, defender: 'ai2' }], ctx).state;
    // Two granted provoke instances * 2 (Isshin) = 4 provoke triggers on the stack.
    expect(stacked.stack.filter(i => i.card?.ability?.provoke || i.card?.ability?.effects?.some(e => e.kind === 'provoke'))).toHaveLength(4);

    // 4. Swooping Talon activated ability removes flying until end of turn.
    const talon = card('Swooping Talon', 'ai');
    const ab = compileAbilities(talon).find(a => a.kind === 'activated');
    expect(ab).toBeTruthy();
    const sTalon = board('ai', { aiBattlefield: [talon], aiManaPool: poolAll() });
    expect(hasKeywordWithStatics(talon, 'flying', computeStatics(sTalon))).toBe(true);
    const lost = drain(act(sTalon, 'ai', { type: 'ACTIVATE_ABILITY', cardId: talon.instanceId, abilityId: ab.id }));
    expect(hasKeywordWithStatics(live(lost, talon.instanceId), 'flying', computeStatics(lost))).toBe(false);
    expect(fallback(lost)).toBe(false);
  });

  it('human player chooses target creature controlled by defending player and accepts/declines; survives save/reload and refuses tampered choice', async () => {
    const tracker = card('Lowland Tracker', 'player');
    const elves = card('Llanowar Elves', 'ai', { tapped: true });
    const bears = card('Grizzly Bears', 'ai2', { tapped: true }); // wrong defender!
    const s = human(board('player', {
      currentPhase: 'declareAttackers',
      playerBattlefield: [tracker],
      aiBattlefield: [elves],
      ai2Battlefield: [bears],
    }), 'player');

    const targeted = declareAttackers(s, 'player', [{ cardId: tracker.instanceId, defender: 'ai' }], ctx).state;
    expect(targeted.pendingZoneTarget).toBeTruthy();
    const spec = announcedTriggerSpec(targeted.stack.at(-1));
    expect(zoneTargetCandidates(targeted, spec, 'player').map(c => c.instanceId)).toEqual([elves.instanceId]);

    const targetedDone = chooseZoneTriggerTarget(targeted, [elves.instanceId]);
    expect(targetedDone.pendingZoneTarget).toBeNull();

    const asked = drain(targetedDone);
    expect(asked.pendingResolutionChoice).toMatchObject({
      resumeKey: 'provoke',
      who: 'player',
      kind: 'options',
    });
    expect(canRestorePendingRequests(asked)).toBe(true);

    // Save / reload preserves pendingResolutionChoice (provoke).
    const cap = JSON.parse(JSON.stringify(toScenario(asked, { mode: 'capture' })));
    const restored = await loadScenario(cap);
    expect(restored.state.pendingResolutionChoice?.resumeKey).toBe('provoke');

    // Tampered target name must be refused by captureEligibility.
    const tampered = {
      ...asked,
      pendingResolutionChoice: {
        ...asked.pendingResolutionChoice,
        payload: { ...asked.pendingResolutionChoice.payload, targetId: 'nonexistent_id' },
      },
    };
    expect(canRestorePendingRequests(tampered)).toBe(false);

    // Accepting index 0 untaps & binds; declining index 1 leaves tapped & unbound.
    const accepted = drain(answerResolutionChoice(asked, 0, ctx));
    expect(live(accepted, elves.instanceId).tapped).toBe(false);
    expect(live(accepted, elves.instanceId).mustBlockCombatBindings).toHaveLength(1);
    const declined = drain(answerResolutionChoice(asked, 1, ctx));
    expect(live(declined, elves.instanceId).tapped).toBe(true);
    expect(live(declined, elves.instanceId).mustBlockCombatBindings || []).toEqual([]);

    // mustBlockCombatBindings survives mid-combat save/reload (toScenario/loadScenario) before blockers are declared.
    const midCombat = { ...accepted, currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclaredBy: {} };
    const savedMid = JSON.parse(JSON.stringify(toScenario(midCombat, { mode: 'capture' })));
    const loadedMid = (await loadScenario(savedMid)).state;
    const loadedElves = loadedMid.aiBattlefield.find(c => c.name === 'Llanowar Elves');
    const loadedTracker = loadedMid.playerBattlefield.find(c => c.name === 'Lowland Tracker');
    expect(loadedElves?.mustBlockCombatBindings).toEqual([
      expect.objectContaining({ attackerId: loadedTracker.instanceId }),
    ]);
    expect(blockPlanProblem(loadedMid, 'ai', [])).toMatch(/required to block if able/i);

    // CR 608.2b: if the Provoke target gains hexproof (or shroud) before resolution, Provoke fizzles.
    const grappler = card('Goblin Grappler', 'ai');
    const targetBear = card('Grizzly Bears', 'ai2', { tapped: true });
    const sHex = declareAttackers(board('ai', {
      currentPhase: 'declareAttackers',
      aiBattlefield: [grappler],
      ai2Battlefield: [targetBear],
    }), 'ai', [{ cardId: grappler.instanceId, defender: 'ai2' }], ctx).state;
    expect(sHex.stack).toHaveLength(1);
    const sWithHex = applyMutations(sHex, [{ type: 'GRANT_TEMP', cardIds: [targetBear.instanceId], flags: ['hexproof'] }], 'ai2', ctx);
    const fizzled = drain(sWithHex);
    expect(live(fizzled, targetBear.instanceId).tapped).toBe(true);
    expect(live(fizzled, targetBear.instanceId).mustBlockCombatBindings || []).toEqual([]);
    expect(lines(fizzled)).toMatch(/fizzles/i);
  });
});

// ---------------------------------------------------------------------------
// 2. Amplify N (CR 702.38)
// ---------------------------------------------------------------------------
describe('Amplify N — CR 702.38 (EDHREC cluster 560)', () => {
  it('parses Amplify N on all 9 printed cards and compiles Canopy Crawler / Daru Stinger; Ghastly Remains upkeep trigger honestly refused', () => {
    for (const [name, n] of [
      ['Kilnmouth Dragon', 3], ['Feral Throwback', 2], ['Aven Warhawk', 1], ['Ghastly Remains', 1],
      ['Canopy Crawler', 1], ['Zombie Brute', 1], ['Daru Stinger', 1], ['Embalmed Brawler', 1], ['Glowering Rogon', 1],
    ]) {
      expect([name, amplifyOf(card(name, 'ai'))?.amount]).toEqual([name, n]);
    }

    // Canopy Crawler activated ability: {T}: Target creature gets +1/+1 until end of turn for each +1/+1 counter on Canopy Crawler.
    const crawler = card('Canopy Crawler', 'ai', { counters: { '+1/+1': 3 } });
    const crawlerAb = compileAbilities(crawler).find(a => a.kind === 'activated');
    expect(crawlerAb).toBeTruthy();
    const bears = card('Grizzly Bears', 'ai');
    const pumped = drain(act(board('ai', { aiBattlefield: [crawler, bears] }), 'ai', {
      type: 'ACTIVATE_ABILITY', cardId: crawler.instanceId, abilityId: crawlerAb.id, targetCardId: bears.instanceId,
    }));
    expect(effectiveStats(pumped, live(pumped, bears.instanceId)).power).toBe(5);

    // Daru Stinger activated ability: {T}: Daru Stinger deals damage equal to the number of +1/+1 counters on it to target attacking or blocking creature.
    const stinger = card('Daru Stinger', 'ai', { counters: { '+1/+1': 2 } });
    const stingerAb = compileAbilities(stinger).find(a => a.kind === 'activated');
    expect(stingerAb).toBeTruthy();
    const attacker = card('Grizzly Bears', 'ai2', { attacking: true, attackingPlayer: 'ai' });
    const stung = drain(act(board('ai', { aiBattlefield: [stinger], ai2Battlefield: [attacker], currentPhase: 'declareAttackers' }), 'ai', {
      type: 'ACTIVATE_ABILITY', cardId: stinger.instanceId, abilityId: stingerAb.id, targetCardId: attacker.instanceId,
    }));
    expect(live(stung, attacker.instanceId)).toBeUndefined();

    // Ghastly Remains: Amplify 1 compiled as property, graveyard upkeep trigger remains refused by decisionServedTrigger.
    const ghastly = card('Ghastly Remains', 'ai');
    const ab = compileAbilities(ghastly);
    expect(ab.some(a => a.kind === 'property' && a.property === 'amplify')).toBe(true);
    expect(ab.some(a => a.kind === 'triggered' && decisionServedTrigger(a))).toBe(false);
  });

  it.each(ENGINE)('%s: AI amplifies with matching types, multi-type Aven Warhawk, Changelings (Taurean Mauler/Crib Swap), Doubling Season, and Embalmed Brawler low-life check', who => {
    // Kilnmouth Dragon (Amplify 3): another Dragon in hand -> +3 counters; Grizzly Bears ignored.
    const kDragon = card('Kilnmouth Dragon', who);
    const extraDragon = card('Teeka\'s Dragon', who);
    const bears = card('Grizzly Bears', who);
    const s = board(who, {
      [who + 'Hand']: [kDragon, extraDragon, bears],
      [who + 'ManaPool']: poolAll(),
    });
    const cast = drain(act(s, who, { type: 'CAST_SPELL', cardId: kDragon.instanceId }));
    expect(plus(live(cast, kDragon.instanceId))).toBe(3);
    expect(names(cast[who + 'Hand']).sort()).toEqual(['Grizzly Bears', "Teeka's Dragon"]);

    // Aven Warhawk (Bird Soldier, Amplify 1) + Daru Stinger (Soldier) + Crib Swap (Changeling noncreature, DOES count!)
    const warhawk = card('Aven Warhawk', who);
    const stinger = card('Daru Stinger', who);
    const crib = card('Crib Swap', who);
    const mauler = card('Taurean Mauler', who);
    const handState = board(who, { [who + 'Hand']: [warhawk, stinger, crib, mauler, bears], [who + 'ManaPool']: poolAll() });
    expect(names(amplifyCandidates(handState[who + 'Hand'], warhawk, c => creatureTypeNames(c, computeStatics(handState))))).toEqual(['Daru Stinger', 'Crib Swap', 'Taurean Mauler']);

    const castHawk = drain(act(handState, who, { type: 'CAST_SPELL', cardId: warhawk.instanceId }));
    expect(plus(live(castHawk, warhawk.instanceId))).toBe(3);

    // Doubling Season doubles Amplify counters as it enters.
    const ds = card('Doubling Season', who);
    const sDouble = board(who, {
      [who + 'Hand']: [card('Kilnmouth Dragon', who), extraDragon],
      [who + 'Battlefield']: [ds],
      [who + 'ManaPool']: poolAll(),
    });
    const dId = sDouble[who + 'Hand'][0].instanceId;
    const doubled = drain(act(sDouble, who, { type: 'CAST_SPELL', cardId: dId }));
    expect(plus(live(doubled, dId))).toBe(6);

    // Embalmed Brawler (Amplify 1): at life 2 with 2 Zombies in hand -> AI reveals 0 so it doesn't lose 2+ life; at life 40 -> reveals all 2.
    const brawlerLow = card('Embalmed Brawler', who);
    const sLow = board(who, {
      [who + 'Life']: 2,
      [who + 'Hand']: [brawlerLow, card('Zombie Brute', who), card('Ghastly Remains', who)],
      [who + 'ManaPool']: poolAll(),
    });
    const lowRes = drain(act(sLow, who, { type: 'CAST_SPELL', cardId: brawlerLow.instanceId }));
    expect(plus(live(lowRes, brawlerLow.instanceId))).toBe(0);

    const brawlerHigh = card('Embalmed Brawler', who);
    const sHigh = board(who, {
      [who + 'Life']: 40,
      [who + 'Hand']: [brawlerHigh, card('Zombie Brute', who), card('Ghastly Remains', who)],
      [who + 'ManaPool']: poolAll(),
    });
    const highRes = drain(act(sHigh, who, { type: 'CAST_SPELL', cardId: brawlerHigh.instanceId }));
    expect(plus(live(highRes, brawlerHigh.instanceId))).toBe(2);
    expect(fallback(highRes)).toBe(false);
  });

  it('human chooses subset of matching hand cards (including 0), cards stay in hand, batch enterBattlefieldBatch works, save/reload + tampered refusal', async () => {
    const crawler = card('Canopy Crawler', 'player');
    const vorine = card('Krosan Vorine', 'player'); // Cat Beast
    const mauler = card('Taurean Mauler', 'player'); // Changeling (also Beast)
    const bears = card('Grizzly Bears', 'player'); // Bear (not Beast)
    const s = human(board('player', {
      playerHand: [crawler, vorine, mauler, bears],
      playerManaPool: poolAll(),
    }), 'player');

    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: crawler.instanceId }));
    expect(asked.pendingAsEntersChoice).toMatchObject({
      kind: 'amplify',
      controller: 'player',
      amplifyAmount: 1,
      options: [vorine.instanceId, mauler.instanceId],
    });
    expect(canRestorePendingRequests(asked)).toBe(true);

    // Save/reload preserves pendingAsEntersChoice (amplify).
    const cap = JSON.parse(JSON.stringify(toScenario(asked, { mode: 'capture' })));
    const restored = await loadScenario(cap);
    expect(restored.state.pendingAsEntersChoice?.kind).toBe('amplify');

    // Tampered option ID is refused on restore and ignored by completeAsEntersChoice.
    const tampered = {
      ...asked,
      pendingAsEntersChoice: { ...asked.pendingAsEntersChoice, options: [bears.instanceId] },
    };
    expect(canRestorePendingRequests(tampered)).toBe(false);
    expect(completeAsEntersChoice(asked, [bears.instanceId])).toBe(asked);

    // Choosing 1 reveals only that card, puts 1 counter, keeps revealed card in hand.
    const pickedOne = completeAsEntersChoice(asked, [vorine.instanceId]);
    expect(plus(live(pickedOne, crawler.instanceId))).toBe(1);
    expect(names(pickedOne.playerHand).sort()).toEqual(['Grizzly Bears', 'Krosan Vorine', 'Taurean Mauler']);
    expect(lines(pickedOne)).toMatch(/reveals "Krosan Vorine"/i);

    // Choosing 0 enters with 0 counters.
    const pickedZero = completeAsEntersChoice(asked, []);
    expect(plus(live(pickedZero, crawler.instanceId))).toBe(0);

    // Simultaneous entry via MOVE_CARD batch path (AI) grants Amplify counters too.
    const batchDragon = card('Kilnmouth Dragon', 'ai');
    const teeka = card("Teeka's Dragon", 'ai');
    const sBatch = board('ai', { aiHand: [teeka], aiGraveyard: [batchDragon] });
    const entered = applyMutations(sBatch, [{ type: 'MOVE_CARD', cardId: batchDragon.instanceId, to: 'battlefield', controller: 'ai' }], 'ai', ctx);
    expect(plus(live(entered, batchDragon.instanceId))).toBe(3);

    // Human MOVE_CARD reanimating Kilnmouth Dragon emits deferredMutation amplify choice that survives save/reload.
    const hMoveDragon = card('Kilnmouth Dragon', 'player');
    const hHandDragon = card("Teeka's Dragon", 'player');
    const sMoveHuman = human(board('player', { playerHand: [hHandDragon], playerGraveyard: [hMoveDragon] }), 'player');
    const askedMove = applyMutations(sMoveHuman, [{ type: 'MOVE_CARD', cardId: hMoveDragon.instanceId, to: 'battlefield', controller: 'player' }], 'player', ctx);
    expect(askedMove.pendingAsEntersChoice).toMatchObject({ kind: 'amplify', controller: 'player' });
    expect(askedMove.pendingAsEntersChoice.deferredMutation).toBeTruthy();
    expect(canRestorePendingRequests(askedMove)).toBe(true);
    const moveCap = JSON.parse(JSON.stringify(toScenario(askedMove, { mode: 'capture' })));
    const restoredMove = await loadScenario(moveCap);
    expect(restoredMove.state.pendingAsEntersChoice?.kind).toBe('amplify');
    const completedMove = completeAsEntersChoice(askedMove, [hHandDragon.instanceId], ctx);
    expect(plus(live(completedMove, hMoveDragon.instanceId))).toBe(3);

    // Direct enterBattlefieldBatch for both AI and human seats works without ReferenceError and resumes deferredBatch cleanly.
    const directAiDragon = card('Kilnmouth Dragon', 'ai');
    const sDirectAi = board('ai', { aiHand: [card("Teeka's Dragon", 'ai')] });
    const directAiRes = enterBattlefieldBatch(sDirectAi, [directAiDragon], 'ai', {
      ...ctx, enteredFromById: { [directAiDragon.instanceId]: { zone: 'graveyard', seat: 'ai' } },
    });
    expect(plus(live(directAiRes, directAiDragon.instanceId))).toBe(3);

    const directHumanDragon = card('Kilnmouth Dragon', 'player');
    const directHandDragon = card("Teeka's Dragon", 'player');
    const sDirectHuman = human(board('player', { playerHand: [directHandDragon] }), 'player');
    const askedBatch = enterBattlefieldBatch(sDirectHuman, [directHumanDragon], 'player', {
      ...ctx, enteredFromById: { [directHumanDragon.instanceId]: { zone: 'graveyard', seat: 'player' } },
    });
    expect(askedBatch.pendingAsEntersChoice).toMatchObject({ kind: 'amplify', controller: 'player' });
    expect(askedBatch.pendingAsEntersChoice.deferredBatch).toBeTruthy();
    expect(canRestorePendingRequests(askedBatch)).toBe(true);
    const completedBatch = completeAsEntersChoice(askedBatch, [directHandDragon.instanceId], ctx);
    expect(plus(live(completedBatch, directHumanDragon.instanceId))).toBe(3);

    expect(compiledSpellEffects(card('Rapid Fire', 'ai'))[0].effects[0]).toMatchObject({ kind: 'targetGrant' });
  });
});

// ---------------------------------------------------------------------------
// 3. Rampage N (CR 702.23)
// ---------------------------------------------------------------------------
describe('Rampage N — CR 702.23 (EDHREC cluster 560)', () => {
  it('handles all printed Rampage cards, semicolon splits, blocker counts beyond the first, and removal before resolution', () => {
    for (const [name, expectedN] of [
      ["Varchild's War-Riders", 1],
      ['Gorilla Berserkers', 2],
      ["Teeka's Dragon", 4],
      ['Craw Giant', 2],
      ['Wolverine Pack', 2],
      ['Marhault Elsdragon', 1],
      ['Aerathi Berserker', 3],
      ['Horrible Hordes', 1],
      ['Balduvian War-Makers', 1],
      ['Hunding Gjornersen', 1],
      ['Frost Giant', 2],
      ['Chromium', 2],
    ]) {
      const c = card(name, 'ai');
      const trigs = compileAbilities(c).filter(a => a.kind === 'triggered' && a.effects?.some(e => e.kind === 'rampagePump'));
      expect([name, trigs.length >= 1, trigs[0]?.effects?.[0]?.amount]).toEqual([name, true, expectedN]);
    }

    // Blocker count test with Gorilla Berserkers (2/3 trample rampage 2):
    // 1 blocker -> +0/+0; 3 blockers -> +4/+4 -> 6/7!
    const gorilla1 = card('Gorilla Berserkers', 'ai', { attacking: true, attackingPlayer: 'ai2', tapped: true, blockedBy: [] });
    const b1 = card('Grizzly Bears', 'ai2');
    const s1 = board('ai', {
      currentPhase: 'declareBlockers',
      attackersDeclared: true,
      blocksDeclared: true,
      aiBattlefield: [gorilla1],
      ai2Battlefield: [b1],
    });
    const after1 = drain(finishBlockDeclarations(applyBlockPlan(s1, 'ai2', [{ blockerId: b1.instanceId, attackerId: gorilla1.instanceId }]), ctx));
    expect(effectiveStats(after1, live(after1, gorilla1.instanceId))).toMatchObject({ power: 2, toughness: 3 });

    // 3 blockers on Teeka's Dragon (5/5 flying trample rampage 4) -> +8/+8 = 13/13!
    const teeka = card("Teeka's Dragon", 'ai', { attacking: true, attackingPlayer: 'ai2', tapped: true, blockedBy: [] });
    const blockers = [card('Grizzly Bears', 'ai2'), card('Hill Giant', 'ai2'), card('Llanowar Elves', 'ai2')];
    const s3 = board('ai', {
      currentPhase: 'declareBlockers',
      attackersDeclared: true,
      blocksDeclared: true,
      aiBattlefield: [teeka],
      ai2Battlefield: blockers,
    });
    const blocked3 = applyBlockPlan(s3, 'ai2', blockers.map(b => ({ blockerId: b.instanceId, attackerId: teeka.instanceId })));
    const trig3 = finishBlockDeclarations(blocked3, ctx);
    expect(trig3.stack.some(i => i.card?.ability?.effects?.[0]?.kind === 'rampagePump')).toBe(true);
    const done3 = drain(trig3);
    expect(effectiveStats(done3, live(done3, teeka.instanceId))).toMatchObject({ power: 13, toughness: 13 });

    // Removal check: if one of 2 blockers leaves before trigger resolves, live blockers beyond first = max(0, 1 - 1) = 0 -> +0/+0.
    const gorilla2 = card('Gorilla Berserkers', 'ai', { attacking: true, attackingPlayer: 'ai2', tapped: true, blockedBy: [] });
    const d1 = card('Grizzly Bears', 'ai2');
    const d2 = card('Hill Giant', 'ai2');
    const s2 = finishBlockDeclarations(applyBlockPlan(board('ai', {
      currentPhase: 'declareBlockers',
      attackersDeclared: true,
      blocksDeclared: true,
      aiBattlefield: [gorilla2],
      ai2Battlefield: [d1, d2],
    }), 'ai2', [
      { blockerId: d1.instanceId, attackerId: gorilla2.instanceId },
      { blockerId: d2.instanceId, attackerId: gorilla2.instanceId },
    ]), ctx);
    const oneLeftBeforeResolve = { ...s2, ai2Battlefield: s2.ai2Battlefield.filter(c => c.instanceId !== d2.instanceId) };
    const afterMissingBlocker = drain(oneLeftBeforeResolve);
    expect(effectiveStats(afterMissingBlocker, live(afterMissingBlocker, gorilla2.instanceId))).toMatchObject({ power: 2, toughness: 3 });
  });

  it('Rapid Fire cast timing + grants rampage 2 only if absent; Gabriel Angelfire upkeep grants rampage 3 until next upkeep', () => {
    const rapid = card('Rapid Fire', 'ai');
    const bears = card('Grizzly Bears', 'ai');
    // Legal before declareBlockers (main1 / declareAttackers), illegal in declareBlockers or main2.
    expect(printedCastTimingProblem(rapid, board('ai', { currentPhase: 'declareAttackers' }), 'ai')).toBeNull();
    expect(printedCastTimingProblem(rapid, board('ai', { currentPhase: 'declareBlockers' }), 'ai')).toMatch(/before the declare blockers step/i);
    expect(printedCastTimingProblem(rapid, board('ai', { currentPhase: 'main2' }), 'ai')).toMatch(/before the declare blockers step/i);

    // Rapid Fire gives Bears first strike + rampage 2, then triggers when blocked by 2 creatures!
    const sCast = board('ai', {
      currentPhase: 'declareAttackers',
      aiHand: [rapid],
      aiBattlefield: [bears],
      aiManaPool: poolAll(),
    });
    const afterRapid = drain(act(sCast, 'ai', { type: 'CAST_SPELL', cardId: rapid.instanceId, targetCardId: bears.instanceId }));
    const liveBears = live(afterRapid, bears.instanceId);
    expect(grantedRampageValues(liveBears, afterRapid)).toEqual([2]);
    expect(hasKeywordWithStatics(liveBears, 'first strike', computeStatics(afterRapid))).toBe(true);

    const b1 = card('Llanowar Elves', 'ai2'), b2 = card('Hill Giant', 'ai2');
    const combatBears = { ...liveBears, attacking: true, attackingPlayer: 'ai2', tapped: true, blockedBy: [] };
    const blockedBears = drain(finishBlockDeclarations(applyBlockPlan({
      ...afterRapid,
      currentPhase: 'declareBlockers',
      attackersDeclared: true,
      blocksDeclared: true,
      aiBattlefield: [combatBears],
      ai2Battlefield: [b1, b2],
    }, 'ai2', [
      { blockerId: b1.instanceId, attackerId: bears.instanceId },
      { blockerId: b2.instanceId, attackerId: bears.instanceId },
    ]), ctx));
    expect(effectiveStats(blockedBears, live(blockedBears, bears.instanceId))).toMatchObject({ power: 4, toughness: 4 });

    // Rapid Fire on Gorilla Berserkers (already has rampage 2) does NOT add a duplicate granted rampage 2.
    const gorilla = card('Gorilla Berserkers', 'ai');
    const sGorilla = board('ai', {
      currentPhase: 'declareAttackers',
      aiHand: [card('Rapid Fire', 'ai')],
      aiBattlefield: [gorilla],
      aiManaPool: poolAll(),
    });
    const rfId = sGorilla.aiHand[0].instanceId;
    const afterGorillaRapid = drain(act(sGorilla, 'ai', { type: 'CAST_SPELL', cardId: rfId, targetCardId: gorilla.instanceId }));
    expect(grantedRampageValues(live(afterGorillaRapid, gorilla.instanceId), computeStatics(afterGorillaRapid))).toEqual([]);

    // Gabriel Angelfire upkeep choice: AI picks first option ('flying'); human can pick 'rampage 3' until next upkeep.
    // Crucially, hasKeywordWithStatics & grantedKeywordsNow both observe nextTurnGrants rampage 3, so Rapid Fire sees it already has rampage!
    const gabriel = card('Gabriel Angelfire', 'ai');
    const gabTrig = compileAbilities(gabriel).find(a => a.kind === 'triggered');
    expect(gabTrig).toBeTruthy();
    const sGab = emitEvent(board('ai', { currentPhase: 'upkeep', aiBattlefield: [gabriel] }), { type: 'upkeep', controller: 'ai' }, ctx).state;
    expect(sGab.stack).toHaveLength(1);
    const aiChosen = drain(sGab);
    expect(hasKeywordWithStatics(live(aiChosen, gabriel.instanceId), 'flying', computeStatics(aiChosen))).toBe(true);

    const hGab = card('Gabriel Angelfire', 'player');
    const sHGab = emitEvent(human(board('player', { currentPhase: 'upkeep', playerBattlefield: [hGab] }), 'player'), { type: 'upkeep', controller: 'player' }, ctx).state;
    const hReq = resolveScriptedItem(sHGab, sHGab.stack.at(-1), ctx).requests?.[0];
    expect(hReq?.labels).toEqual(expect.arrayContaining([expect.stringMatching(/rampage 3/i)]));
    const rampIdx = hReq.labels.findIndex(l => /rampage 3/i.test(l));
    const hDone = applyMutations({ ...sHGab, stack: sHGab.stack.slice(0, -1) }, hReq.optionMutations[rampIdx], 'player', ctx);
    const liveHGab = live(hDone, hGab.instanceId);
    const hGabStatics = computeStatics(hDone);
    expect(grantedRampageValues(liveHGab, hGabStatics)).toEqual([3]);
    expect(hasKeywordWithStatics(liveHGab, 'rampage', hGabStatics)).toBe(true);
    expect(grantedKeywordsNow(liveHGab, hGabStatics)).toContain('rampage 3');

    // Casting Rapid Fire on Gabriel Angelfire after it gained rampage 3 does NOT grant a duplicate rampage 2.
    const rfGab = card('Rapid Fire', 'ai');
    const afterGabRapid = drain(act({ ...hDone, currentPhase: 'declareAttackers', priorityPlayer: 'ai', aiHand: [rfGab], aiManaPool: poolAll() }, 'ai', {
      type: 'CAST_SPELL', cardId: rfGab.instanceId, targetCardId: hGab.instanceId,
    }));
    expect(grantedRampageValues(live(afterGabRapid, hGab.instanceId), computeStatics(afterGabRapid))).toEqual([3]);
  });
});

// ---------------------------------------------------------------------------
// 4. Poisonous N (CR 702.70)
// ---------------------------------------------------------------------------
describe('Poisonous N — CR 702.70 (EDHREC cluster 560)', () => {
  it.each(ENGINE)('%s: Virulent Sliver + Snake Cult Initiation stack per instance on unblocked combat damage, 0 on blocked, and eliminate at 10', who => {
    const [foe, other] = foesOf(who);
    const vir1 = card('Virulent Sliver', who);
    const vir2 = card('Virulent Sliver', other); // global Sliver grant from another seat!
    const mauler = card('Taurean Mauler', who); // Changeling -> gets both Virulent Sliver grants!
    const aura = card('Snake Cult Initiation', who, { attachedTo: mauler.instanceId });
    const bears = card('Grizzly Bears', who); // Not a Sliver -> only has Snake Cult Initiation if enchanted; zero on its own.

    const s = board(who, {
      currentPhase: 'declareBlockers',
      attackersDeclared: true,
      blocksDeclaredBy: { [foe]: true },
      [who + 'Battlefield']: [
        { ...mauler, attacking: true, attackingPlayer: foe, tapped: true, blockedBy: [] },
        { ...bears, attacking: true, attackingPlayer: foe, tapped: true, blockedBy: [] },
        vir1,
        aura,
      ],
      [other + 'Battlefield']: [vir2],
      [foe + 'Battlefield']: [card('Craw Wurm', foe)],
    });

    // Block Grizzly Bears with Craw Wurm; leave Taurean Mauler unblocked.
    const wurm = s[foe + 'Battlefield'][0];
    const blocked = applyBlockPlan(s, foe, [{ blockerId: wurm.instanceId, attackerId: bears.instanceId }]);
    const afterDmg = resolveCombatDamageStep(blocked, {}, ctx);
    // Two Virulent Sliver instances (poisonous 1 + 1) + Snake Cult Initiation (poisonous 3) = 3 separate triggers on stack!
    expect(grantedPoisonousValues(live(afterDmg, mauler.instanceId), computeStatics(afterDmg)).sort((a, b) => a - b)).toEqual([1, 1, 3]);
    expect(afterDmg.stack).toHaveLength(3);
    const resolved = drain(afterDmg);
    expect(poison(resolved, foe)).toBe(5);
    expect(poison(resolved, who)).toBe(0);
    expect(resolved[foe + 'Life']).toBe(38); // Taurean Mauler 2/2 dealt 2 combat damage

    // Deal 5 more poison via a second hit -> reaches 10 poison -> foe loses via SBA.
    const secondCombat = board(who, {
      currentPhase: 'declareBlockers',
      attackersDeclared: true,
      blocksDeclaredBy: { [foe]: true },
      playerCounters: resolved.playerCounters,
      [who + 'Battlefield']: [
        { ...live(resolved, mauler.instanceId), attacking: true, attackingPlayer: foe, tapped: true, blockedBy: [] },
        vir1,
        aura,
      ],
      [other + 'Battlefield']: [vir2],
      [foe + 'Life']: 38,
    });
    const lethalPoison = runStateBasedActions(drain(resolveCombatDamageStep(secondCombat, {}, ctx)));
    expect(poison(lethalPoison, foe)).toBe(10);
    expect(isEliminated(lethalPoison, foe)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 5. Absorb N (CR 702.64)
// ---------------------------------------------------------------------------
describe('Absorb N — CR 702.64 (EDHREC cluster 560)', () => {
  it('prevents N damage per source in combat & noncombat, stacks multiple Lymph Slivers, respects cannotPrevent, and honors Dress Down timestamp order', () => {
    const lymph = card('Lymph Sliver', 'ai');
    const mauler = card('Taurean Mauler', 'ai'); // 2/2 Changeling -> Sliver
    const line = lymph.rulesText.split('\n').find(l => /absorb/i.test(l));
    expect(staticClauseServed(lymph, line)).toBe(true);

    // Combat: one 2/2 deals (2-1)=1 nonlethal!
    const bear1 = card('Grizzly Bears', 'ai2');
    const sOne = applyBlockPlan(board('ai2', {
      currentPhase: 'declareBlockers',
      attackersDeclared: true,
      aiBattlefield: [lymph, mauler],
      ai2Battlefield: [{ ...bear1, attacking: true, attackingPlayer: 'ai', tapped: true, blockedBy: [] }],
    }), 'ai', [{ blockerId: mauler.instanceId, attackerId: bear1.instanceId }]);
    const afterOne = drain(resolveCombatDamageStep(sOne, {}, ctx));
    expect(live(afterOne, mauler.instanceId)?.damageMarked).toBe(1);
    expect(absorbReplacementsFor(mauler, 'ai', computeStatics(sOne))).toHaveLength(1);

    // Noncombat: Lightning Bolt (3 damage) vs Taurean Mauler (grows to 3/3 on spell cast):
    // With 1 Lymph Sliver: 3 - 1 = 2 marked (survives at 3/3)!
    // With 2 Lymph Slivers: 3 - 2 = 1 marked!
    // With Everlasting Torment: "Damage can't be prevented" -> full 3 damage kills the 3/3 Mauler!
    const lymph2 = card('Lymph Sliver', 'ai3', { enteredAt: 9 });
    const bolt1 = card('Lightning Bolt', 'ai2');
    const boltState1 = board('ai2', {
      aiBattlefield: [lymph, mauler],
      ai2Hand: [bolt1],
      ai2ManaPool: poolAll(),
    });
    const afterBolt1 = drain(act(boltState1, 'ai2', { type: 'CAST_SPELL', cardId: bolt1.instanceId, targetCardId: mauler.instanceId }));
    expect(live(afterBolt1, mauler.instanceId)?.damageMarked).toBe(2); // 3 - 1 = 2 marked on 3/3 Mauler

    const bolt2 = card('Lightning Bolt', 'ai2');
    const boltState2 = board('ai2', {
      aiBattlefield: [lymph, mauler],
      ai3Battlefield: [lymph2],
      ai2Hand: [bolt2],
      ai2ManaPool: poolAll(),
    });
    const afterBolt2 = drain(act(boltState2, 'ai2', { type: 'CAST_SPELL', cardId: bolt2.instanceId, targetCardId: mauler.instanceId }));
    expect(live(afterBolt2, mauler.instanceId)?.damageMarked).toBe(1); // 3 - 2 = 1 marked!

    // Everlasting Torment ("Damage can't be prevented") stops Absorb 1 from saving the 3/3 Mauler against Lightning Bolt.
    const torment = card('Everlasting Torment', 'ai2');
    const boltTorment = card('Lightning Bolt', 'ai2');
    const sTorment = board('ai2', {
      aiBattlefield: [lymph, mauler],
      ai2Battlefield: [torment],
      ai2Hand: [boltTorment],
      ai2ManaPool: poolAll(),
    });
    const afterTorment = drain(act(sTorment, 'ai2', { type: 'CAST_SPELL', cardId: boltTorment.instanceId, targetCardId: mauler.instanceId }));
    expect(live(afterTorment, mauler.instanceId)).toBeUndefined();

    // Dress Down (enteredAt: 1) followed by Lymph Sliver (enteredAt: 5) -> Layer 6 timestamp preserves Absorb 1!
    const dressEarly = card('Dress Down', 'ai2', { enteredAt: 1 });
    const lymphLate = card('Lymph Sliver', 'ai', { enteredAt: 5 });
    const maulerMid = card('Taurean Mauler', 'ai', { enteredAt: 3 });
    const lymphLate2 = card('Lymph Sliver', 'ai3', { enteredAt: 6 });
    const boltDress2 = card('Lightning Bolt', 'ai2');
    const sDress2 = board('ai2', {
      aiBattlefield: [lymphLate, maulerMid],
      ai3Battlefield: [lymphLate2],
      ai2Battlefield: [dressEarly],
      ai2Hand: [boltDress2],
      ai2ManaPool: poolAll(),
    });
    expect(absorbReplacementsFor(maulerMid, 'ai', computeStatics(sDress2))).toHaveLength(2);
    const afterDressBolt2 = drain(act(sDress2, 'ai2', { type: 'CAST_SPELL', cardId: boltDress2.instanceId, targetCardId: maulerMid.instanceId }));
    expect(live(afterDressBolt2, maulerMid.instanceId)?.damageMarked).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// 6. Mirror / 4-Seat Transposition Round-Trip
// ---------------------------------------------------------------------------
describe('Four-seat mirror & state round-trip (EDHREC cluster 560)', () => {
  it('swaps mustBlockCombatBindings, pendingAsEntersChoice (amplify), and pendingResolutionChoice (provoke) cleanly across all 4 seats', () => {
    const tracker = card('Lowland Tracker', 'ai2');
    const elves = card('Llanowar Elves', 'ai3', { tapped: true, mustBlockCombatBindings: [{ attackerId: tracker.instanceId, turn: 6, combat: 1 }] });
    const s = board('ai2', {
      ai2Battlefield: [tracker],
      ai3Battlefield: [elves],
      pendingAsEntersChoice: { kind: 'amplify', controller: 'ai2', cardId: 'x', cardName: 'Kilnmouth Dragon', amplifyAmount: 3, options: ['a'] },
      pendingResolutionChoice: { type: 'resolutionChoice', kind: 'options', resumeKey: 'provoke', who: 'ai2', controller: 'ai2', audience: 'ai2', remainingSeats: [], answers: [], labels: ['Untap', 'Decline'], payload: { attackerId: tracker.instanceId, targetId: elves.instanceId, defender: 'ai3' } },
    });
    for (const seat of SEATS) {
      const mirrored = viewFor(s, seat);
      const back = fromView(mirrored, seat);
      expect(live(back, elves.instanceId).mustBlockCombatBindings).toEqual(elves.mustBlockCombatBindings);
      expect(back.pendingAsEntersChoice).toEqual(s.pendingAsEntersChoice);
      expect(back.pendingResolutionChoice).toEqual(s.pendingResolutionChoice);
    }
  });
});
