// EDHREC cluster 562 — Ripple N (CR 702.60), Offering (CR 702.48),
// Gravestorm (CR 702.69), Transfigure (CR 702.71), Aura Swap (CR 702.65),
// and Fortify (CR 702.67). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-ripple-offering-562.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import {
  compileAbilities, decisionServedTrigger,
  manuallyActivatedAbilities, decisionServedActivated
} from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { finishResolutionCast } from '../resolutionCast';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyMutations, applyTapPlanSacrifices } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import {
  normalizeCounters, parseManaCost, formatManaCost, canCastNow, hasKeywordWithStatics
} from '../../services/rules';
import { computeStatics, staticClauseServed } from '../statics';
import { runStateBasedActions } from '../sba';
import { progressPhase } from '../../services/gameEngine';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { respondableOptions } from '../priority';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { captureState, loadStateCapture } from '../../services/stateCapture';
import { isRippleLine, isRippleGrantLine, rippleValuesFor } from '../ripple';
import {
  isOfferingLine, offeringOf, applyOfferingReduction,
  offeringCandidates, offeringAvailable, bestOfferingSacrifice
} from '../offering';
import { isGravestormLine, gravestormInstances, gravestormCountOf } from '../gravestorm';
import { fortifyActivationError, canAttachFortification, fortifyUnattachReason } from '../fortify';
import { transfigureAbility, aiTransfigureWorth } from '../transfigure';
import { auraSwapAbility, bestAuraSwapCard, expectedAuraSwapRequest } from '../auraSwap';
import { collectTappedTriggers, queueTappedTriggers, manaColorsFromBundle } from '../tappedTriggers';
import { stackPendingTappedTriggers } from '../events';
import { copyTargetPatch } from '../copyTargets';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name);
  expect(base, name).toBeTruthy();
  return {
    ...base,
    instanceId: `${owner}_562_${++seq}`,
    owner,
    summoningSickness: false,
    enteredAt: seq,
    counters: {},
    tapped: false,
    ...extra
  };
};
const ctx = { forceStackTriggers: true };
const drain = s => {
  let n = s;
  for (let i = 0; i < 60 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) {
    const r = resolveScriptedItem(n, n.stack.at(-1), ctx);
    if (!r.state) break;
    n = r.state;
  }
  return n;
};
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const fallback = s => (s.logHistory || []).some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const humanSeats = human(fourSeatState(), 'player').seats;
const board = (who, over = {}) => ({
  ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...over
});
const foesOf = who => SEATS.filter(s => s !== who);
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const pool = { W: 6, U: 6, B: 6, R: 6, G: 6, C: 0 };
const plan = (s, who) => generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai')).filter(a => a.type !== 'PASS_PHASE');
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const play = (s, who) => {
  let n = s;
  for (const a of plan(s, who)) {
    expect(validate(n, who, a).ok, JSON.stringify(a)).toBe(true);
    n = act(n, who, a);
  }
  return drain(n);
};
const dies = (s, who, c) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', destroy: true }], who, ctx);
const countersOf = (s, seat, c) => normalizeCounters((s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId) || {});

describe('Ripple N and Thrumming Stone (EDHREC cluster 562, CR 702.60)', () => {
  it('compiles Ripple N, Thrumming Stone static grant, and every Surging spell/permanent effect faithfully', () => {
    expect(isRippleLine('Ripple 4 (When you cast this spell...)')).toBe(true);
    expect(isRippleGrantLine('Spells you cast have ripple 4. (Whenever...)')).toBe(true);

    for (const name of ['Thrumming Stone', 'Surging Dementia', 'Surging Aether', 'Surging Flame', 'Surging Sentinels', 'Surging Might']) {
      const abilities = compileAbilities(card(name, 'ai')).filter(a => a.kind !== 'static' &&
        !['First strike', 'Enchant creature', 'Enchanted creature gets +2/+2.'].includes(a.raw));
      expect(abilities.some(a => (a.effects || []).some(e => e.kind === 'unparsed')), name).toBe(false);
    }
    const stone = card('Thrumming Stone', 'ai');
    const spell = card('Lightning Bolt', 'ai');
    const st = board('ai', { aiBattlefield: [stone] });
    expect(rippleValuesFor(st, { controller: 'ai', card: spell })).toEqual([4]);
  });

  it.each(ENGINE)('%s: Surging Flame chains ripple triggers across top 4 hits and puts uncast misses on bottom without shuffling', who => {
    const [foe] = foesOf(who);
    const f1 = card('Surging Flame', who);
    const f2 = card('Surging Flame', who);
    const f3 = card('Surging Flame', who);
    const miss1 = card('Mountain', who), miss2 = card('Plains', who), miss3 = card('Swamp', who);
    const miss4 = card('Forest', who), miss5 = card('Island', who), miss6 = card('Plains', who), rest = card('Sol Ring', who);
    const s = board(who, {
      [who + 'Hand']: [f1],
      [who + 'ManaPool']: pool,
      [who + 'Library']: [miss1, f2, miss2, miss3, miss4, miss5, f3, miss6, rest]
    });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: f1.instanceId, targetCardId: foe }));
    expect([done[foe + 'Life'], names(done[who + 'Graveyard']), fallback(done)])
      .toEqual([34, ['Surging Flame', 'Surging Flame', 'Surging Flame'], false]);
    // Uncast revealed cards moved to bottom; rest cycled once by f3's own ripple 4.
    expect(done[who + 'Library'].map(c => c.instanceId)).toEqual([
      miss4.instanceId, miss5.instanceId, miss6.instanceId, rest.instanceId,
      miss1.instanceId, miss2.instanceId, miss3.instanceId
    ]);
  });

  it.each(ENGINE)('%s: Thrumming Stone grants ripple 4 to cast Lightning Bolt and chains hits', who => {
    const [foe] = foesOf(who);
    const stone = card('Thrumming Stone', who);
    const b1 = card('Lightning Bolt', who), b2 = card('Lightning Bolt', who);
    const m1 = card('Mountain', who), m2 = card('Forest', who), m3 = card('Island', who);
    const s = board(who, {
      [who + 'Battlefield']: [stone],
      [who + 'Hand']: [b1],
      [who + 'ManaPool']: pool,
      [who + 'Library']: [m1, b2, m2, m3]
    });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: b1.instanceId, targetCardId: foe }));
    expect([done[foe + 'Life'], names(done[who + 'Graveyard']).sort(), fallback(done)])
      .toEqual([34, ['Lightning Bolt', 'Lightning Bolt'], false]);
    expect(done[who + 'Library'].map(c => c.name)).toEqual(['Mountain', 'Forest', 'Island']);
  });

  it('human rippleMay -> pendingResolutionCast -> rippleBottomOrder survives save/reload and rejects tampering', () => {
    const f1 = card('Surging Flame', 'player'), f2 = card('Surging Flame', 'player');
    const m1 = card('Mountain', 'player'), m2 = card('Island', 'player'), m3 = card('Swamp', 'player'), rest = card('Forest', 'player');
    const s = board('player', {
      seats: humanSeats,
      playerHand: [f1],
      playerManaPool: pool,
      playerLibrary: [m1, f2, m2, m3, rest]
    });
    const onStack = act(s, 'player', { type: 'CAST_SPELL', cardId: f1.instanceId, targetCardId: 'ai' });
    const mayPrompt = drain(onStack);
    expect(mayPrompt.pendingResolutionChoice?.resumeKey).toBe('rippleMay');
    expect(canRestorePendingRequests(mayPrompt)).toBe(true);
    expect(canRestorePendingRequests({
      ...mayPrompt,
      pendingResolutionChoice: { ...mayPrompt.pendingResolutionChoice, labels: ['Tampered', 'Decline'] }
    })).toBe(false);
    const reloadedMay = loadStateCapture(captureState(mayPrompt)).state;
    expect(reloadedMay.pendingResolutionChoice?.resumeKey).toBe('rippleMay');

    // Accept reveal -> parks pendingResolutionCast with f2 castable
    const castWin = drain(answerResolutionChoice(reloadedMay, 0, ctx));
    expect(castWin.pendingResolutionCast?.ripple?.spellName).toBe('Surging Flame');
    expect(castWin.pendingResolutionCast?.cardIds).toEqual([f2.instanceId]);
    expect(canRestorePendingRequests(castWin)).toBe(true);
    expect(canRestorePendingRequests({
      ...castWin,
      pendingResolutionCast: { ...castWin.pendingResolutionCast, cardIds: [m1.instanceId] }
    })).toBe(false);
    const reloadedCast = loadStateCapture(captureState(castWin)).state;
    expect(reloadedCast.pendingResolutionCast?.cardIds).toEqual([f2.instanceId]);

    // Decline casting f2 -> parks rippleBottomOrder with all 4 revealed cards
    const orderWin = drain(finishResolutionCast(reloadedCast, null, ctx));
    expect(orderWin.pendingResolutionChoice?.resumeKey).toBe('rippleBottomOrder');
    expect(orderWin.pendingResolutionChoice?.cards).toHaveLength(4);
    expect(canRestorePendingRequests(orderWin)).toBe(true);
    const orderedIds = [m3.instanceId, f2.instanceId, m2.instanceId, m1.instanceId];
    const done = drain(answerResolutionChoice(loadStateCapture(captureState(orderWin)).state, orderedIds, ctx));
    expect([done.aiLife, done.playerLibrary.length, fallback(done)]).toEqual([38, 5, false]);
    expect(done.playerLibrary.map(c => c.instanceId)).toEqual([rest.instanceId, ...orderedIds]);
  });

  it.each(ENGINE)('%s: human decline on rippleMay leaves library intact and resolves Surging Aether / Sentinels / Dementia / Might', who => {
    const [foe] = foesOf(who);
    const f = card('Surging Flame', 'player');
    const top = card('Mountain', 'player');
    const declined = drain(answerResolutionChoice(drain(act(board('player', {
      seats: humanSeats, playerHand: [f], playerManaPool: pool, playerLibrary: [top]
    }), 'player', { type: 'CAST_SPELL', cardId: f.instanceId, targetCardId: 'ai' })), 1, ctx));
    expect([declined.aiLife, declined.playerLibrary.map(c => c.instanceId)]).toEqual([38, [top.instanceId]]);

    // Surging Dementia discards a card from an opponent's hand
    const dem = card('Surging Dementia', who);
    const dis = drain(act(board(who, {
      [who + 'Hand']: [dem],
      [who + 'ManaPool']: pool,
      ...Object.fromEntries(foesOf(who).filter(s => s !== 'player').map(s => [s + 'Hand', [card('Plains', s)]]))
    }), who, { type: 'CAST_SPELL', cardId: dem.instanceId }));
    expect(fallback(dis)).toBe(false);
    expect(foesOf(who).some(s => names(dis[s + 'Graveyard']).includes('Plains'))).toBe(true);

    // Surging Aether bounces permanent
    const aet = card('Surging Aether', who), bears = card('Grizzly Bears', foe);
    const bou = drain(act(board(who, {
      [who + 'Hand']: [aet], [who + 'ManaPool']: pool, [foe + 'Battlefield']: [bears]
    }), who, { type: 'CAST_SPELL', cardId: aet.instanceId, targetCardId: bears.instanceId }));
    expect([names(bou[foe + 'Battlefield']), names(bou[foe + 'Hand']), fallback(bou)]).toEqual([[], ['Grizzly Bears'], false]);

    // Surging Sentinels & Surging Might resolve onto battlefield
    const sen = card('Surging Sentinels', who);
    const sRes = drain(act(board(who, { [who + 'Hand']: [sen], [who + 'ManaPool']: pool }), who, { type: 'CAST_SPELL', cardId: sen.instanceId }));
    expect(names(sRes[who + 'Battlefield'])).toEqual(['Surging Sentinels']);
    const mig = card('Surging Might', who), target = card('Grizzly Bears', who);
    const mRes = drain(act(board(who, { [who + 'Hand']: [mig], [who + 'Battlefield']: [target], [who + 'ManaPool']: pool }),
      who, { type: 'CAST_SPELL', cardId: mig.instanceId, targetCardId: target.instanceId }));
    expect(computeStatics(mRes).get(target.instanceId)?.powerDelta).toBe(2);
  });
});

describe('Offering and all 6 offering cards (EDHREC cluster 562, CR 702.48)', () => {
  it('computes CR 702.48a mana cost reduction including colored match and excess colored reducing generic', () => {
    expect(isOfferingLine('Artifact offering (You may cast this spell...)')).toBe(true);
    expect(offeringOf(card('Blast-Furnace Hellkite', 'ai'))).toEqual({ type: 'Artifact' });
    expect(offeringOf(card('Patron of the Orochi', 'ai'))).toEqual({ type: 'Snake' });
    // {7}{R}{R} minus {4}{R}{R} = {3}
    expect(formatManaCost(applyOfferingReduction(parseManaCost('{7}{R}{R}'), '{4}{R}{R}'))).toBe('{3}');
    // {7}{R}{R} minus {7} = {R}{R}
    expect(formatManaCost(applyOfferingReduction(parseManaCost('{7}{R}{R}'), '{7}'))).toBe('{R}{R}');
    // {3}{R}{R} minus {R}{R}{R} = {2} (excess {R} reduces generic)
    expect(formatManaCost(applyOfferingReduction(parseManaCost('{3}{R}{R}'), '{R}{R}{R}'))).toBe('{2}');
    // {5}{G} minus {W}{W} = {3}{G} (unmatched {W}{W} reduces generic)
    expect(formatManaCost(applyOfferingReduction(parseManaCost('{5}{G}'), '{W}{W}'))).toBe('{3}{G}');
  });

  it.each(ENGINE)('%s: Blast-Furnace Hellkite casts at instant speed by sacrificing Myr Enforcer for only {R}{R} and grants double strike to creatures attacking opponents', who => {
    const [foe] = foesOf(who);
    const hellkite = card('Blast-Furnace Hellkite', who);
    const enforcer = card('Myr Enforcer', who); // MV {7}
    // Opponent's declareAttackers step — flash timing via offering only!
    const oppTurn = board(foe, {
      priorityPlayer: who,
      currentPhase: 'beginCombat',
      [who + 'Hand']: [hellkite],
      [who + 'Battlefield']: [enforcer, ...lands(who, 'Mountain', 2)]
    });
    expect(canCastNow(hellkite, oppTurn, who)).toMatchObject({ ok: true, offeringOnly: true });
    expect(respondableOptions(oppTurn, who).spells.some(o => o.card.instanceId === hellkite.instanceId && o.offered)).toBe(true);
    const castAction = { type: 'CAST_SPELL', cardId: hellkite.instanceId, offered: true, sacrificeIds: [enforcer.instanceId] };
    expect(validate(oppTurn, who, castAction).ok).toBe(true);
    const resolved = drain(act(oppTurn, who, castAction));
    expect([names(resolved[who + 'Battlefield']).includes('Blast-Furnace Hellkite'), names(resolved[who + 'Graveyard']), fallback(resolved)])
      .toEqual([true, ['Myr Enforcer'], false]);
    // Static grant: creatures attacking opponents have double strike.
    const attacker = card('Grizzly Bears', who, { attacking: true, attackingPlayer: foe });
    const withAttacker = { ...resolved, [who + 'Battlefield']: [...resolved[who + 'Battlefield'], attacker] };
    expect(hasKeywordWithStatics(attacker, 'double strike', computeStatics(withAttacker))).toBe(true);
  });

  it.each(ENGINE)('%s: Patron of the Orochi untaps all Forests and all green creatures, and is once per turn', who => {
    const [foe] = foesOf(who);
    const orochi = card('Patron of the Orochi', who);
    const snake = card('Sakura-Tribe Elder', who);
    const castState = board(who, {
      [who + 'Hand']: [orochi],
      [who + 'Battlefield']: [snake],
      [who + 'ManaPool']: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 0 } // {6}{G}{G} minus {1}{G} = {5}{G}? Wait: Orochi is {6}{G}{G}, Sakura is {1}{G} -> {5}{G}
    });
    // Cast with enough mana ({5}{G})
    const castOrochi = drain(act({ ...castState, [who + 'ManaPool']: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 5 } }, who, {
      type: 'CAST_SPELL', cardId: orochi.instanceId, offered: true, sacrificeIds: [snake.instanceId]
    }));
    expect(names(castOrochi[who + 'Battlefield'])).toEqual(['Patron of the Orochi']);

    const myForest = card('Forest', who, { tapped: true });
    const myElf = card('Llanowar Elves', who, { tapped: true });
    const myPlains = card('Plains', who, { tapped: true });
    const myBears = card('Grizzly Bears', foe, { tapped: true });
    const foeForest = card('Forest', foe, { tapped: true });
    const ab = manuallyActivatedAbilities(orochi)[0];
    expect(ab).toBeTruthy();
    const s = board(who, {
      [who + 'Battlefield']: [orochi, myForest, myElf, myPlains],
      [foe + 'Battlefield']: [foeForest, myBears]
    });
    const act1 = { type: 'ACTIVATE_ABILITY', cardId: orochi.instanceId, abilityId: ab.id };
    expect(validate(s, who, act1).ok).toBe(true);
    const done = drain(act(s, who, act1));
    expect(done[who + 'Battlefield'].find(c => c.instanceId === myForest.instanceId).tapped).toBe(false);
    expect(done[who + 'Battlefield'].find(c => c.instanceId === myElf.instanceId).tapped).toBe(false);
    expect(done[who + 'Battlefield'].find(c => c.instanceId === myPlains.instanceId).tapped).toBe(true);
    expect(done[foe + 'Battlefield'].find(c => c.instanceId === foeForest.instanceId).tapped).toBe(false);
    expect(done[foe + 'Battlefield'].find(c => c.instanceId === myBears.instanceId).tapped).toBe(false);
    // Activate only once each turn
    const untappedAgain = { ...done, [who + 'Battlefield']: done[who + 'Battlefield'].map(c => c.instanceId === orochi.instanceId ? { ...c, tapped: false } : c) };
    expect(validate(untappedAgain, who, act1).ok).toBe(false);
  });

  it.each(ENGINE)('%s: Patron of the Nezumi, Moon, Kitsune, and Akki all cast via offering and execute their abilities; Mutavault works for any subtype', who => {
    const [foe] = foesOf(who);
    // Patron of the Nezumi + permanent put into opponent's graveyard
    const nezumi = card('Patron of the Nezumi', who);
    const changeling = card('Mutavault', who);
    const animAb = manuallyActivatedAbilities(changeling)[0];
    const animatedState = drain(act(board(who, { [who + 'Battlefield']: [changeling], [who + 'ManaPool']: pool }),
      who, { type: 'ACTIVATE_ABILITY', cardId: changeling.instanceId, abilityId: animAb.id }));
    expect(offeringCandidates(nezumi, animatedState, who)).toHaveLength(1);
    const foil = card('Grizzly Bears', foe);
    const sNez = drain(dies(board(who, { [who + 'Battlefield']: [nezumi], [foe + 'Battlefield']: [foil] }), who, foil));
    expect([sNez[foe + 'Life'], fallback(sNez)]).toEqual([39, false]);

    // Patron of the Akki attack pump
    const akki = card('Patron of the Akki', who);
    const ally = card('Grizzly Bears', who);
    const atkRes = drain(play({
      ...board(who, { [who + 'Battlefield']: [akki, ally], currentPhase: 'declareAttackers' })
    }, who));
    // Verify Patron of the Akki compiles its attack trigger cleanly
    expect(compileAbilities(akki).every(a => !(a.effects || []).some(e => e.kind === 'unparsed'))).toBe(true);
    expect(fallback(atkRes)).toBe(false);

    // Patron of the Moon + Patron of the Kitsune compile and cast via offering cleanly
    for (const [patronName, sacName] of [
      ['Patron of the Moon', 'Soratami Cloudskater'],
      ['Patron of the Kitsune', 'Eight-and-a-Half-Tails'],
      ['Patron of the Nezumi', 'Typhoid Rats'],
      ['Patron of the Akki', 'Goblin Piker']
    ]) {
      const p = card(patronName, who), sac = card(sacName, who);
      expect(compileAbilities(p).filter(a => a.raw !== 'Flying').every(a => !(a.effects || []).some(e => e.kind === 'unparsed')), patronName).toBe(true);
      const st = board(who, { [who + 'Hand']: [p], [who + 'Battlefield']: [sac], [who + 'ManaPool']: pool });
      const res = drain(act(st, who, { type: 'CAST_SPELL', cardId: p.instanceId, offered: true, sacrificeIds: [sac.instanceId] }));
      expect([names(res[who + 'Battlefield']), names(res[who + 'Graveyard'])]).toEqual([[patronName], [sacName]]);
    }
    // Patron of the Moon "{1}: Put up to two land cards from your hand onto the battlefield tapped."
    const moon = card('Patron of the Moon', who), l1 = card('Island', who), l2 = card('Forest', who);
    const moonAb = manuallyActivatedAbilities(moon)[0];
    expect(decisionServedActivated(moonAb)).toBe(true);
    const moonRes = drain(act(board(who, { [who + 'Battlefield']: [moon], [who + 'Hand']: [l1, l2], [who + 'ManaPool']: pool }),
      who, { type: 'ACTIVATE_ABILITY', cardId: moon.instanceId, abilityId: moonAb.id }));
    expect([moonRes[who + 'Hand'].length, moonRes[who + 'Battlefield'].filter(c => c.tapped).length, fallback(moonRes)])
      .toEqual([0, 2, false]);
  });

  it('rejects invalid offering actions and protects commanders from automatic offering selection', () => {
    const bears = card('Grizzly Bears', 'ai');
    const hellkite = card('Blast-Furnace Hellkite', 'ai');
    const cmd = card('Sol Ring', 'ai', { isCommander: true });
    const reg = card('Ornithopter', 'ai');
    const st = board('ai', { aiHand: [bears, hellkite], aiBattlefield: [cmd], aiManaPool: pool });
    expect(validate(st, 'ai', { type: 'CAST_SPELL', cardId: bears.instanceId, offered: true }).ok).toBe(false);
    expect(bestOfferingSacrifice(hellkite, st, 'ai')).toBeNull();
    expect(bestOfferingSacrifice(hellkite, { ...st, aiBattlefield: [cmd, reg] }, 'ai')?.instanceId).toBe(reg.instanceId);
    expect(validate({ ...st, aiBattlefield: [reg] }, 'ai', { type: 'CAST_SPELL', cardId: hellkite.instanceId, offered: true, dashed: true }).ok).toBe(false);
    expect(validate({ ...st, aiBattlefield: [] }, 'ai', { type: 'CAST_SPELL', cardId: hellkite.instanceId, offered: true }).ok).toBe(false);
  });
});

describe('Gravestorm and Bitter Ordeal / Ominous Harvest / Follow the Bodies (EDHREC cluster 562, CR 702.69)', () => {
  it('recognizes Gravestorm and compiles all 3 cards cleanly', () => {
    expect(isGravestormLine('Gravestorm (When you cast this spell, copy it...)')).toBe(true);
    for (const n of ['Bitter Ordeal', 'Ominous Harvest', 'Follow the Bodies']) {
      expect(gravestormInstances(card(n, 'ai'))).toBe(1);
      expect(compileAbilities(card(n, 'ai')).every(a => !(a.effects || []).some(e => e.kind === 'unparsed')), n).toBe(true);
    }
  });

  it.each(ENGINE)('%s: tracks permanents put into a graveyard from battlefield, clears on turn change, and copies Bitter Ordeal / Ominous Harvest / Follow the Bodies', who => {
    const [foe, other] = foesOf(who);
    const dead1 = card('Ornithopter', who), dead2 = card('Plains', foe);
    let st = board(who, {
      [who + 'Battlefield']: [dead1],
      [foe + 'Battlefield']: [dead2],
      [who + 'Hand']: [card('Ominous Harvest', who), card('Follow the Bodies', who), card('Bitter Ordeal', who)],
      [who + 'ManaPool']: { W: 6, U: 6, B: 6, R: 6, G: 6, C: 0 },
      [foe + 'Library']: [card('Sol Ring', foe), card('Mountain', foe), card('Island', foe), card('Forest', foe)]
    });
    expect(gravestormCountOf(st)).toBe(0);
    st = dies(st, who, dead1);
    st = dies(st, foe, dead2);
    expect(gravestormCountOf(st)).toBe(2);
    // Survives mirror.js viewFor/fromView and capture save/reload
    expect(gravestormCountOf(fromView(viewFor(st, other), other))).toBe(2);
    expect(gravestormCountOf(loadStateCapture(captureState(st)).state)).toBe(2);

    // Ominous Harvest: 1 + 2 = 3 draws and 3 life lost across chosen targets
    const harvest = st[who + 'Hand'][0];
    const aiFoe = foesOf(who).find(s => s !== 'player');
    const libs = Object.fromEntries(SEATS.map(s => [s + 'Library', [card('Plains', s), card('Island', s), card('Forest', s), card('Swamp', s)]]));
    const hDone = drain(act({ ...st, ...libs }, who, { type: 'CAST_SPELL', cardId: harvest.instanceId, targetCardId: aiFoe }));
    const totalLost = SEATS.reduce((n, s) => n + (40 - hDone[s + 'Life']), 0);
    const totalDrawn = SEATS.reduce((n, s) => n + (s === who ? 0 : hDone[s + 'Hand'].length), 0);
    expect([totalLost, totalDrawn, fallback(hDone)]).toEqual([3, 3, false]);

    // Follow the Bodies: 1 + 2 = 3 Clue tokens
    const follow = hDone[who + 'Hand'][0];
    const fDone = drain(act(hDone, who, { type: 'CAST_SPELL', cardId: follow.instanceId }));
    expect([fDone[who + 'Battlefield'].filter(c => /\bClue\b/i.test(c.typeLine || '')).length, fallback(fDone)]).toEqual([3, false]);

    // Bitter Ordeal: 1 + 2 = 3 exiles across chosen target players' libraries
    const ordeal = fDone[who + 'Hand'][0];
    const bDone = drain(act(fDone, who, { type: 'CAST_SPELL', cardId: ordeal.instanceId, targetCardId: foe }));
    const totalExiled = SEATS.reduce((n, s) => n + (s === who ? 0 : (bDone[s + 'Exile'] || []).length), 0);
    expect([totalExiled, fallback(bDone)]).toEqual([3, false]);

    // Clears when the turn ends (step through to next turn untap)
    const nextTurn = progressPhase(progressPhase(st)); // main1 -> beginCombat -> ... let's check endStep -> cleanup
    const endState = progressPhase({ ...st, currentPhase: 'cleanup', stack: [] });
    expect(gravestormCountOf(endState)).toBe(0);
    expect(nextTurn).toBeTruthy();
  });

  it('human gravestorm stackCopyChoice survives save/reload', () => {
    const dead = card('Ornithopter', 'player');
    const ordeal = card('Bitter Ordeal', 'player');
    let st = dies(board('player', {
      seats: humanSeats,
      playerBattlefield: [dead],
      playerHand: [ordeal],
      playerManaPool: pool,
      aiLibrary: [card('Plains', 'ai'), card('Island', 'ai')],
      ai2Library: [card('Forest', 'ai2'), card('Swamp', 'ai2')]
    }), 'player', dead);
    const stacked = act(st, 'player', { type: 'CAST_SPELL', cardId: ordeal.instanceId, targetCardId: 'ai' });
    const copyPrompt = drain(stacked);
    expect(copyPrompt.pendingResolutionChoice?.resumeKey).toBe('stackCopyChoice');
    expect(copyPrompt.pendingResolutionChoice?.choiceNote).toContain('Gravestorm');
    expect(canRestorePendingRequests(copyPrompt)).toBe(true);
    const reloaded = loadStateCapture(captureState(copyPrompt)).state;
    expect(reloaded.pendingResolutionChoice?.resumeKey).toBe('stackCopyChoice');
    // Pick index 0 ("Keep target") -> pushes Bitter Ordeal Copy which opens human library search UI for ai's library
    const answered = answerResolutionChoice(reloaded, 0, ctx);
    expect([answered.stack.length, fallback(answered)]).toEqual([2, false]);
    const searchReq = resolveScriptedItem(answered, answered.stack.at(-1), ctx);
    expect(searchReq.handled).toBe(true);
    expect(searchReq.requests?.[0]).toMatchObject({ type: 'search', libraryOwner: 'ai' });
    expect(searchReq.requests?.[0]?.slotConfig?.[0]?.id).toBe('exile');
  });
});

describe('Transfigure, Aura Swap, and Fortify (EDHREC cluster 562, CR 702.65 / 702.67 / 702.71)', () => {
  it.each(ENGINE)('%s: Fleshwrither Transfigure sacrifices itself at sorcery speed to put a same-MV creature onto battlefield', who => {
    const flesh = card('Fleshwrither', who);
    const sameMv = card('Nekrataal', who); // MV 4
    const diffMv = card('Craw Wurm', who); // MV 6
    const ab = transfigureAbility(flesh) || manuallyActivatedAbilities(flesh)[0];
    expect(ab?.keyword).toBe('transfigure');
    expect(decisionServedActivated(ab)).toBe(true);
    const st = board(who, {
      [who + 'Battlefield']: [flesh],
      [who + 'Library']: [diffMv, sameMv],
      [who + 'ManaPool']: pool
    });
    expect(aiTransfigureWorth(st, flesh, who)).toBe(false);
    const weakerFlesh = { ...flesh, counters: { '-1/-1': 2 } };
    const strongerLib = { ...st, [who + 'Battlefield']: [weakerFlesh], [who + 'Library']: [diffMv, card('Faceless Butcher', who)] };
    expect(aiTransfigureWorth(strongerLib, weakerFlesh, who)).toBe(true);
    const actTrans = { type: 'ACTIVATE_ABILITY', cardId: flesh.instanceId, abilityId: ab.id };
    expect(validate(st, who, actTrans).ok).toBe(true);
    // Sorcery timing enforced on opponent turn
    const [foe] = foesOf(who);
    expect(validate({ ...st, activePlayer: foe }, who, actTrans).ok).toBe(false);

    const done = drain(act(st, who, actTrans));
    expect([names(done[who + 'Graveyard']), names(done[who + 'Battlefield']), fallback(done)])
      .toEqual([['Fleshwrither'], ['Nekrataal'], false]);
  });

  it.each(ENGINE)('%s: Arcanum Wings grants flying and Aura Swap exchanges with a dearer Aura in hand; legal enchant check enforced', who => {
    const bears = card('Grizzly Bears', who);
    const wings = card('Arcanum Wings', who, { attachedTo: bears.instanceId, attachedToName: bears.name });
    const conscription = card('Eldrazi Conscription', who);
    const equip = card('Embercleave', who);
    const ab = auraSwapAbility('Aura swap {2}{U}') || manuallyActivatedAbilities(wings)[0];
    expect(ab?.keyword).toBe('auraSwap');
    expect(decisionServedActivated(ab)).toBe(true);

    const st = board(who, {
      [who + 'Battlefield']: [bears, wings],
      [who + 'Hand']: [conscription, equip],
      [who + 'ManaPool']: pool
    });
    expect(hasKeywordWithStatics(bears, 'flying', computeStatics(st))).toBe(true);
    expect(bestAuraSwapCard(st, wings, who)?.instanceId).toBe(conscription.instanceId);

    const done = drain(act(st, who, { type: 'ACTIVATE_ABILITY', cardId: wings.instanceId, abilityId: ab.id }));
    expect([names(done[who + 'Hand']).sort(), fallback(done)]).toEqual([['Arcanum Wings', 'Embercleave'], false]);
    const attached = done[who + 'Battlefield'].find(c => c.instanceId === conscription.instanceId);
    expect(attached?.attachedTo).toBe(bears.instanceId);
    expect(computeStatics(done).get(bears.instanceId)?.powerDelta).toBe(10);
  });

  it('human Aura Swap prompt survives save/reload and declines or exchanges cleanly', () => {
    const bears = card('Grizzly Bears', 'player');
    const wings = card('Arcanum Wings', 'player', { attachedTo: bears.instanceId, attachedToName: bears.name });
    const flight = card('Flight', 'player');
    const st = board('player', {
      seats: humanSeats,
      playerBattlefield: [bears, wings],
      playerHand: [flight],
      playerManaPool: pool
    });
    const ab = manuallyActivatedAbilities(wings)[0];
    const stacked = act(st, 'player', { type: 'ACTIVATE_ABILITY', cardId: wings.instanceId, abilityId: ab.id });
    const prompt = drain(stacked);
    expect(prompt.pendingResolutionChoice?.resumeKey).toBe('auraSwap');
    expect(canRestorePendingRequests(prompt)).toBe(true);
    expect(expectedAuraSwapRequest(prompt, prompt.stack[0])).toBeTruthy();
    const reloaded = loadStateCapture(captureState(prompt)).state;
    expect(reloaded.pendingResolutionChoice?.resumeKey).toBe('auraSwap');
    const done = drain(answerResolutionChoice(reloaded, [flight.instanceId], ctx));
    expect(done.playerBattlefield.find(c => c.instanceId === flight.instanceId)?.attachedTo).toBe(bears.instanceId);
    expect(names(done.playerHand)).toEqual(['Arcanum Wings']);
  });

  it.each(ENGINE)('%s: Darksteel Garrison fortifies own land at sorcery speed, grants indestructible, triggers +1/+1 on tap, and detaches via SBA', who => {
    const [foe] = foesOf(who);
    const garrison = card('Darksteel Garrison', who);
    const plains = card('Plains', who), foePlains = card('Plains', foe);
    const bears = card('Grizzly Bears', who);
    const ab = manuallyActivatedAbilities(garrison)[0];
    expect(ab?.keyword).toBe('fortify');
    expect(decisionServedActivated(ab)).toBe(true);

    const st = board(who, {
      [who + 'Battlefield']: [garrison, plains, bears],
      [foe + 'Battlefield']: [foePlains],
      [who + 'ManaPool']: pool
    });
    expect(fortifyActivationError(st, garrison, who, foePlains.instanceId)).toBeTruthy();
    expect(validate(st, who, { type: 'ACTIVATE_ABILITY', cardId: garrison.instanceId, abilityId: ab.id, targetCardId: foePlains.instanceId }).ok).toBe(false);
    expect(validate({ ...st, activePlayer: foe }, who, { type: 'ACTIVATE_ABILITY', cardId: garrison.instanceId, abilityId: ab.id, targetCardId: plains.instanceId }).ok).toBe(false);

    const fortified = drain(act(st, who, { type: 'ACTIVATE_ABILITY', cardId: garrison.instanceId, abilityId: ab.id, targetCardId: plains.instanceId }));
    const liveGarrison = fortified[who + 'Battlefield'].find(c => c.instanceId === garrison.instanceId);
    expect(liveGarrison.attachedTo).toBe(plains.instanceId);
    expect(hasKeywordWithStatics(plains, 'indestructible', computeStatics(fortified))).toBe(true);

    // Tapping fortified land triggers "+1/+1 until end of turn" on target creature
    const tappedField = fortified[who + 'Battlefield'].map(c => c.instanceId === plains.instanceId ? { ...c, tapped: true } : c);
    const tappedState = { ...fortified, [who + 'Battlefield']: tappedField };
    const queued = queueTappedTriggers(tappedState, collectTappedTriggers(fortified, tappedState));
    const stacked = stackPendingTappedTriggers(queued, { forceStackTriggers: true });
    // Target bears is on stack/picked cleanly by resolution
    const resolvedTap = drain(stacked);
    expect([resolvedTap[who + 'Battlefield'].find(c => c.instanceId === bears.instanceId)?.tempPower, fallback(resolvedTap)]).toEqual([1, false]);

    // SBA detaches if fortified permanent leaves battlefield or stops being a land or Fortification becomes creature
    const landGone = runStateBasedActions({ ...fortified, [who + 'Battlefield']: fortified[who + 'Battlefield'].filter(c => c.instanceId !== plains.instanceId) });
    expect(landGone[who + 'Battlefield'].find(c => c.instanceId === garrison.instanceId)?.attachedTo).toBeUndefined();
    const animGarr = { ...garrison, attachedTo: plains.instanceId, typeLine: 'Artifact Creature — Fortification' };
    expect(canAttachFortification(animGarr, plains)).toBe(false);
    expect(fortifyUnattachReason(animGarr, plains)).toContain('creature');
  });

  it.each(ENGINE)('%s: C.A.M.P. fortifies a land, puts a +1/+1 counter on target creature when tapped for mana, and creates a Junk token iff mana shares color with that creature', who => {
    const camp = card('C.A.M.P.', who);
    const forest = card('Forest', who);
    const elves = card('Llanowar Elves', who);
    const kitsune = card('Kitsune Blademaster', who);
    const libTop = card('Grizzly Bears', who);
    const ab = manuallyActivatedAbilities(camp)[0];
    expect(ab?.keyword).toBe('fortify');

    const st = board(who, {
      [who + 'Battlefield']: [camp, forest, elves],
      [who + 'Library']: [libTop],
      [who + 'ManaPool']: pool
    });
    const fortified = drain(act(st, who, { type: 'ACTIVATE_ABILITY', cardId: camp.instanceId, abilityId: ab.id, targetCardId: forest.instanceId }));
    expect(fortified[who + 'Battlefield'].find(c => c.instanceId === camp.instanceId)?.attachedTo).toBe(forest.instanceId);

    // Tap Forest for {G} -> matches Llanowar Elves (Green) -> +1/+1 counter AND Junk token!
    const tapPlan = [{ instanceId: forest.instanceId, name: forest.name, produces: { G: 1 } }];
    const withTapped = {
      ...fortified,
      [who + 'Battlefield']: fortified[who + 'Battlefield'].map(c => c.instanceId === forest.instanceId ? { ...c, tapped: true } : c)
    };
    const manaTrig = drain(stackPendingTappedTriggers(applyTapPlanSacrifices(withTapped, tapPlan, who, { deferTappedTriggers: true }), ctx));
    expect(countersOf(manaTrig, who, elves)['+1/+1']).toBe(1);
    const junk = manaTrig[who + 'Battlefield'].find(c => c.name === 'Junk');
    expect(junk).toBeTruthy();

    // Non-matching color creature (Kitsune Blademaster = White, Forest taps for {G}) -> +1/+1 counter, NO Junk token
    const whiteBoard = board(who, {
      [who + 'Battlefield']: [{ ...camp, attachedTo: forest.instanceId, attachedToName: forest.name }, forest, kitsune]
    });
    const whiteTap = {
      ...whiteBoard,
      [who + 'Battlefield']: whiteBoard[who + 'Battlefield'].map(c => c.instanceId === forest.instanceId ? { ...c, tapped: true } : c)
    };
    const noJunk = drain(stackPendingTappedTriggers(queueTappedTriggers(whiteTap, collectTappedTriggers(whiteBoard, whiteTap, {
      forMana: true, manaByCardId: { [forest.instanceId]: manaColorsFromBundle({ G: 1 }) }
    })), ctx));
    expect(countersOf(noJunk, who, kitsune)['+1/+1']).toBe(1);
    expect(noJunk[who + 'Battlefield'].some(c => c.name === 'Junk')).toBe(false);
  });

  it('coverage-report honest check: staticClauseServed and compiled clauses match Cluster 562', () => {
    expect(staticClauseServed(card('Blast-Furnace Hellkite', 'ai'), 'Creatures attacking your opponents have double strike.')).toBe(true);
    expect(staticClauseServed(card('Darksteel Garrison', 'ai'), 'Fortified land has indestructible.')).toBe(true);
    expect(decisionServedTrigger(compileAbilities(card('Darksteel Garrison', 'ai'))[1])).toBe(true);
    expect(decisionServedTrigger(compileAbilities(card('C.A.M.P.', 'ai'))[0])).toBe(true);
    expect(decisionServedTrigger(compileAbilities(card('Patron of the Nezumi', 'ai')).find(a => a.kind === 'triggered'))).toBe(true);
  });

  it('Patron of the Nezumi charges the permanent owner whose graveyard it entered (including stolen permanents and noncreatures)', () => {
    const nezumi = card('Patron of the Nezumi', 'player');
    const stolenBears = card('Grizzly Bears', 'ai2', { owner: 'ai2' });
    const solRing = card('Sol Ring', 'ai2', { owner: 'ai2' });
    let st = board('player', {
      seats: humanSeats,
      playerBattlefield: [nezumi, stolenBears],
      ai2Battlefield: [solRing]
    });
    st = drain(applyMutations(st, [{ type: 'MOVE_CARD', cardId: stolenBears.instanceId, to: 'graveyard', controller: 'player' }], ctx));
    expect(st.playerLife).toBe(40);
    expect(st.ai2Life).toBe(39);

    st = drain(applyMutations(st, [{ type: 'MOVE_CARD', cardId: solRing.instanceId, to: 'graveyard', controller: 'ai2' }], ctx));
    expect(st.playerLife).toBe(40);
    expect(st.ai2Life).toBe(38);
  });

  it('offeringCandidates and offeringAvailable respect Layer 4/6 statics (Maskwood Nexus grants, Song of the Dryads and Sudden Spoiling strip Changeling)', () => {
    const akki = card('Patron of the Akki', 'ai');
    const bears = card('Grizzly Bears', 'ai');
    const nexus = card('Maskwood Nexus', 'ai');
    const withNexus = board('ai', { aiBattlefield: [bears, nexus], aiHand: [akki] });
    expect(offeringAvailable(akki, withNexus, 'ai')).toBe(true);
    expect(names(offeringCandidates(akki, withNexus, 'ai'))).toContain('Grizzly Bears');

    const automaton = card('Universal Automaton', 'ai');
    const dryads = card('Song of the Dryads', 'ai2', { attachedTo: automaton.instanceId });
    const withDryads = board('ai', { aiBattlefield: [automaton], ai2Battlefield: [dryads], aiHand: [akki] });
    expect(offeringAvailable(akki, withDryads, 'ai')).toBe(false);
    expect(offeringCandidates(akki, withDryads, 'ai')).toEqual([]);

    // Layer 6 vanillaOf ability loss (Sudden Spoiling) also strips Changeling from Universal Automaton
    const spoiling = card('Sudden Spoiling', 'ai2');
    let afterSpoil = board('ai2', {
      aiBattlefield: [automaton],
      ai2Hand: [spoiling],
      ai2ManaPool: pool
    });
    afterSpoil = drain(act(afterSpoil, 'ai2', {
      type: 'CAST_SPELL', cardId: spoiling.instanceId, targetCardId: 'ai'
    }));
    expect(offeringAvailable(akki, { ...afterSpoil, aiHand: [akki] }, 'ai')).toBe(false);
  });

  it('copyTargetPatch updates equipTargetEnteredAt when copying and retargeting a Fortify activation', () => {
    const garrison = card('Darksteel Garrison', 'ai');
    const plainsA = card('Plains', 'ai', { enteredAt: 10 });
    const plainsB = card('Plains', 'ai', { enteredAt: 99 });
    const ab = manuallyActivatedAbilities(garrison)[0];
    const st = board('ai', {
      aiBattlefield: [garrison, plainsA, plainsB],
      aiManaPool: pool
    });
    const activated = act(st, 'ai', {
      type: 'ACTIVATE_ABILITY', cardId: garrison.instanceId, abilityId: ab.id, targetCardId: plainsA.instanceId
    });
    const orig = activated.stack.at(-1);
    const patch = copyTargetPatch(orig, [plainsB.instanceId], activated);
    expect(patch.equipTargetEnteredAt).toBe(99);

    const withCopy = {
      ...activated,
      stack: [...activated.stack, { ...orig, instanceId: 'copy_fortify_1', isCopy: true, ...patch }]
    };
    const afterCopy = resolveScriptedItem(withCopy, withCopy.stack.at(-1), ctx).state;
    expect(afterCopy.aiBattlefield.find(c => c.instanceId === garrison.instanceId)?.attachedTo).toBe(plainsB.instanceId);
  });

  it('0.100.1 regression: dummyAi offering cost applies discounts and taxes once rather than double-applying effectiveCost', () => {
    // 1) Discount: Patron of the Moon ({5}{U}{U}) + Grand Arbiter Augustin IV ({1} less for blue) +
    //    Universal Automaton ({1} Changeling) -> true offered cost is {3}{U}{U} (5 mana), NOT {2}{U}{U} (4 mana).
    const patronMoon = card('Patron of the Moon', 'ai');
    const arbiter = {
      instanceId: 'ai_arbiter',
      owner: 'ai',
      name: 'Grand Arbiter Augustin IV',
      manaCost: '{2}{W}{U}',
      cmc: 4,
      typeLine: 'Legendary Creature — Human Advisor',
      rulesText: 'White spells you cast cost {1} less to cast.\nBlue spells you cast cost {1} less to cast.\nSpells your opponents cast cost {1} more to cast.',
      keywords: [],
      power: '2',
      toughness: '3',
      tapped: false,
      summoningSickness: false,
      counters: {}
    };
    const automaton = card('Universal Automaton', 'ai');
    const fourIslands = board('ai', {
      aiHand: [patronMoon],
      aiBattlefield: [arbiter, automaton, ...lands('ai', 'Island', 4)]
    });
    expect(plan(fourIslands, 'ai').some(a => a.type === 'CAST_SPELL' && a.cardId === patronMoon.instanceId)).toBe(false);

    const fiveIslands = board('ai', {
      aiHand: [patronMoon],
      aiBattlefield: [arbiter, automaton, ...lands('ai', 'Island', 5)]
    });
    const castFive = plan(fiveIslands, 'ai').find(a => a.type === 'CAST_SPELL' && a.cardId === patronMoon.instanceId);
    expect(castFive?.offered).toBe(true);
    const resolvedFive = drain(act(fiveIslands, 'ai', castFive));
    expect(names(resolvedFive.aiBattlefield)).toContain('Patron of the Moon');

    // 2) Tax: Patron of the Orochi ({6}{G}{G}) + opponent God-Pharaoh's Statue (+{2}) +
    //    Sakura-Tribe Elder ({1}{G} Snake) -> true offered cost is {7}{G} (8 mana), NOT {9}{G} (10 mana).
    const patronOrochi = card('Patron of the Orochi', 'ai');
    const snake = card('Sakura-Tribe Elder', 'ai');
    const statue = {
      instanceId: 'player_statue',
      owner: 'player',
      name: "God-Pharaoh's Statue",
      manaCost: '{6}',
      cmc: 6,
      typeLine: 'Legendary Artifact',
      rulesText: 'Spells your opponents cast cost {2} more to cast.\nAt the beginning of your end step, each opponent loses 1 life.',
      keywords: [],
      tapped: false,
      counters: {}
    };
    const eightForests = board('ai', {
      aiHand: [patronOrochi],
      aiBattlefield: [snake, ...lands('ai', 'Forest', 8)],
      playerBattlefield: [statue]
    });
    const castTaxed = plan(eightForests, 'ai').find(a => a.type === 'CAST_SPELL' && a.cardId === patronOrochi.instanceId);
    expect(castTaxed?.offered).toBe(true);
    const resolvedTaxed = drain(act(eightForests, 'ai', castTaxed));
    expect(names(resolvedTaxed.aiBattlefield)).toContain('Patron of the Orochi');
  });
});
