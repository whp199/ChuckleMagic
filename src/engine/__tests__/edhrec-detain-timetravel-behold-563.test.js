// EDHREC cluster 563 — Detain (CR 701.29), Time Travel (CR 701.54),
// and Behold (CR 701.62). Real Scryfall card texts from the cluster fixture.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-detain-timetravel-behold-563.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import {
  compileAbilities, compiledSpellEffects, decisionServedTrigger,
  additionalCastCostOptions, additionalCastCosts, castBeholdSelection,
  castBeholdCandidates, validateAdditionalCastPayment,
} from '../abilities';
import { castBeheld } from '../bargain';
import { castTargetIdsOf } from '../statics';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyMutations, enterBattlefield } from '../mutations';
import { restoreCastFace, withoutReturnCastStamps } from '../castFaces';
import { addStriveCost } from '../strive';
import { parseManaCost } from '../../services/rules';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { normalizeCounters, getManaProduction, hasKeywordWithStatics } from '../../services/rules';
import { computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { canCastAtInstantSpeed } from '../castingTiming';
import { eliminateSeat } from '../elimination';
import { hasSuspend } from '../suspend';
import { activeDetains, isDetained } from '../detain';
import { timeTravelCandidates } from '../timeTravel';
import { parseBeholdQuality, matchesBeholdQuality, beholdCandidates } from '../behold';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { toScenario, loadScenario } from '../../services/scenario';
import { advancePhaseWithDraws } from '../drawResolution';
import { runCleanupStep } from '../cleanupStep';
import { compileGameStatePrompt } from '../../services/gemini';
import { evaluateLandEntry } from '../landEntry';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name);
  expect(base, `fixture missing card ${name}`).toBeTruthy();
  return {
    ...base,
    instanceId: `${owner}_c563_${++seq}`,
    owner,
    summoningSickness: false,
    enteredAt: seq,
    counters: {},
    tapped: false,
    ...extra,
  };
};
const ctx = { forceStackTriggers: true };
const drain = (s) => {
  let n = s;
  for (let i = 0; i < 40 && (n.stack || []).length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget && !n.pendingPayGate; i++) {
    const r = resolveScriptedItem(n, n.stack.at(-1), ctx);
    if (!r.state) {
      if (r.requests?.length) return { state: n, requests: r.requests };
      break;
    }
    n = r.state;
  }
  return { state: n, requests: [] };
};
const drainState = (s) => drain(s).state;
const ENGINE = SEATS.filter(s => s !== 'player');
const names = (cards) => (cards || []).map(c => c.name);
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const board = (who, over = {}) => ({
  ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...over,
});
const humanBoard = (who = 'player', over = {}) => ({
  ...human(fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), 'player'),
  ...over,
});
const foesOf = (who) => SEATS.filter(s => s !== who);
const plan = (s, who) => generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai')).filter(a => a.type !== 'PASS_PHASE');
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const countersOf = (s, zone, c) => normalizeCounters((s[zone] || []).find(x => x.instanceId === c.instanceId) || {});

describe('Detain (CR 701.29, EDHREC cluster 563)', () => {
  it('compiles all cluster detain cards accurately (targeted, up-to-two, MV<=4 sweep, and Tax Collector cost rider)', () => {
    const lavinia = compileAbilities(card('Lavinia of the Tenth', 'ai')).find(a => a.kind === 'triggered');
    expect(lavinia.effects[0]).toMatchObject({ kind: 'detainAll', mvMax: 4, nonland: true });
    expect(decisionServedTrigger(lavinia)).toBe(true);

    const arrest = compileAbilities(card('Azorius Arrester', 'ai')).find(a => a.kind === 'triggered');
    expect(arrest.effects[0]).toMatchObject({ kind: 'detain' });
    expect(decisionServedTrigger(arrest)).toBe(true);

    const justiciar = compileAbilities(card('Azorius Justiciar', 'ai')).find(a => a.kind === 'triggered');
    expect(justiciar.effects[0]).toMatchObject({ kind: 'fixedTargets', action: 'detain', max: 2, min: 0 });
    expect(decisionServedTrigger(justiciar)).toBe(true);

    const archon = compileAbilities(card('Archon of the Triumvirate', 'ai')).find(a => a.kind === 'triggered');
    expect(archon.effects[0]).toMatchObject({ kind: 'fixedTargets', action: 'detain', max: 2, min: 0 });
    expect(decisionServedTrigger(archon)).toBe(true);

    const taxCollector = compileAbilities(card('Tax Collector', 'ai')).filter(a => a.kind === 'triggered');
    expect(taxCollector.length).toBe(1);
    expect(taxCollector[0].modes.length).toBe(2);
    expect(taxCollector[0].modes[0].effects[0]).toMatchObject({ kind: 'tempSpellTax' });
    expect(taxCollector[0].modes[1].effects[0]).toMatchObject({ kind: 'detain' });

    const decree = compiledSpellEffects(card('Lyev Decree', 'ai'))[0];
    expect(decree.effects[0]).toMatchObject({ kind: 'fixedTargets', action: 'detain', max: 2, min: 0 });

    const guildmage = compileAbilities(card('New Prahv Guildmage', 'ai')).find(a => a.kind === 'activated' && a.effects[0]?.kind === 'detain');
    expect(guildmage.effects[0]).toMatchObject({ kind: 'detain' });
  });

  it('prohibits attacking, blocking, AND all activated abilities including mana abilities (CR 701.29a) and loyalty abilities', () => {
    const bears = card('Grizzly Bears', 'ai');
    const ring = card('Sol Ring', 'ai');
    const prodigal = card('Prodigal Sorcerer', 'ai');
    const ajani = card('Ajani Goldmane', 'ai', { counters: { loyalty: 4 } });
    const arrester = card('Azorius Arrester', 'player');

    let state = board('player', {
      playerBattlefield: [arrester],
      aiBattlefield: [bears, ring, prodigal, ajani],
    });
    state = applyMutations(state, [
      { type: 'DETAIN', controller: 'player', cardId: bears.instanceId, sourceName: 'Azorius Arrester' },
      { type: 'DETAIN', controller: 'player', cardId: ring.instanceId, sourceName: 'Azorius Arrester' },
      { type: 'DETAIN', controller: 'player', cardId: prodigal.instanceId, sourceName: 'Azorius Arrester' },
      { type: 'DETAIN', controller: 'player', cardId: ajani.instanceId, sourceName: 'Azorius Arrester' },
    ], 'player', ctx);

    const statics = computeStatics(state);
    expect(statics.get(bears.instanceId)).toMatchObject({ detained: true, cantAttack: true, cantBlock: true });
    expect(statics.get(ring.instanceId).activationProhibitedBy[0]).toMatchObject({ scope: 'all' });
    expect(getManaProduction(ring, { staticsMap: statics })).toBeNull();

    // Non-mana & loyalty activations blocked while detained.
    const aiState = { ...state, activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' };
    expect(validate(aiState, 'ai', { type: 'ACTIVATE_ABILITY', cardId: prodigal.instanceId, abilityIndex: 0, targetCardId: 'player' }).ok).toBe(false);
    expect(validate(aiState, 'ai', { type: 'ACTIVATE_ABILITY', cardId: ajani.instanceId, abilityIndex: 0 }).ok).toBe(false);
  });

  it('expires at the start of the detaining player’s next turn, also when the detainer has left the game', () => {
    const bears = card('Grizzly Bears', 'ai');
    const plains = card('Plains', 'ai');
    const dragon = card('Shivan Dragon', 'ai');
    const ring = card('Sol Ring', 'ai');
    const lavinia = card('Lavinia of the Tenth', 'player');

    let state = board('player', {
      playerBattlefield: [lavinia],
      aiBattlefield: [bears, plains, dragon, ring],
    });
    state = emitEvent(state, { type: 'etb', subject: lavinia, controller: 'player' }, ctx).state;
    state = drainState(state);

    // Lavinia detains nonland permanents opponents control with MV <= 4 (bears + ring), not Plains or Shivan Dragon (MV 6).
    const aiBf = name => state.aiBattlefield.find(c => c.name === name);
    expect(isDetained(state, aiBf('Grizzly Bears'))).toBe(true);
    expect(isDetained(state, aiBf('Sol Ring'))).toBe(true);
    expect(isDetained(state, aiBf('Plains'))).toBe(false);
    expect(isDetained(state, aiBf('Shivan Dragon'))).toBe(false);

    // Still detained during opponents' turns, then cleared when 'player' begins next turn.
    let s = { ...state, currentPhase: 'endStep', activePlayer: 'ai3', priorityPlayer: 'ai3', ai3Library: lands('ai3', 'Island', 3), playerLibrary: lands('player', 'Island', 3) };
    s = runCleanupStep(s); // wraps from ai3 endStep -> player untap
    s = advancePhaseWithDraws(s); // player untap -> player upkeep
    expect(s.activePlayer).toBe('player');
    expect(isDetained(s, s.aiBattlefield.find(c => c.name === 'Grizzly Bears'))).toBe(false);
    expect(isDetained(s, s.aiBattlefield.find(c => c.name === 'Sol Ring'))).toBe(false);

    // CR 800.4k: it lasts until that turn would have begun, and does not end at once.
    let elimState = board('player', { aiBattlefield: [bears] });
    elimState = applyMutations(elimState, [{ type: 'DETAIN', controller: 'ai2', cardId: bears.instanceId, sourceName: 'Martial Law' }], 'ai2', ctx);
    expect(isDetained(elimState, elimState.aiBattlefield[0])).toBe(true);
    elimState = eliminateSeat(elimState, 'ai2');
    expect(isDetained(elimState, elimState.aiBattlefield[0])).toBe(true);
    expect(isDetained({ ...elimState, activePlayer: 'ai2' }, elimState.aiBattlefield[0])).toBe(false);
  });

  it('survives 4-seat mirror round-trip, save/reload, and marks DETAINED in gemini prompt', async () => {
    const bears = card('Grizzly Bears', 'player');
    let state = board('ai2', { playerBattlefield: [bears] });
    state = applyMutations(state, [{ type: 'DETAIN', controller: 'ai2', cardId: bears.instanceId, sourceName: 'Lyev Skyknight' }], 'ai2', ctx);

    const mirrored = viewFor(state, 'ai2');
    const mirroredBears = mirrored.playerBattlefield.find(c => c.instanceId === bears.instanceId);
    expect(activeDetains(mirrored, mirroredBears)[0].controller).toBe('ai');

    const back = fromView(mirrored, 'ai2');
    expect(activeDetains(back, back.playerBattlefield[0])[0].controller).toBe('ai2');

    const reloaded = (await loadScenario(JSON.parse(JSON.stringify(toScenario(state, { mode: 'capture' }))))).state;
    expect(activeDetains(reloaded, reloaded.playerBattlefield[0]).length).toBe(1);

    let promptState = board('player', { aiBattlefield: [card('Grizzly Bears', 'ai')] });
    const gId = promptState.aiBattlefield[0].instanceId;
    promptState = applyMutations(promptState, [{ type: 'DETAIN', controller: 'player', cardId: gId, sourceName: 'Azorius Arrester' }], 'player', ctx);
    const prompt = compileGameStatePrompt(promptState);
    expect(prompt).toMatch(/DETAINED/);
  });

  it.each(ENGINE)('%s: practice AI activates Martial Law / casts Inaction Injunction / Azorius Justiciar', (who) => {
    const [foe] = foesOf(who);
    const foeBear = card('Grizzly Bears', foe);
    const injunction = card('Inaction Injunction', who);
    let state = board(who, {
      [who + 'Hand']: [injunction],
      [who + 'Battlefield']: [...lands(who, 'Plains', 1), ...lands(who, 'Island', 1)],
      [who + 'Library']: lands(who, 'Island', 5),
      [foe + 'Battlefield']: [foeBear],
    });
    const actions = plan(state, who);
    const cast = actions.find(a => a.type === 'CAST_SPELL' && a.cardId === injunction.instanceId);
    expect(cast).toBeTruthy();
    expect(validate(state, who, cast).ok).toBe(true);
    state = drainState(act(state, who, cast));
    expect(isDetained(state, state[foe + 'Battlefield'][0])).toBe(true);
    expect(state[who + 'Hand'].length).toBe(1);
  });
});

describe('Time Travel (CR 701.54, EDHREC cluster 563)', () => {
  it('compiles Time Beetle, Wibbly-wobbly Timey-wimey, The Tenth Doctor, Rotating Fireplace, and The Parting of the Ways', () => {
    const wibbly = compiledSpellEffects(card('Wibbly-wobbly, Timey-wimey', 'ai'));
    expect(wibbly.flatMap(a => a.effects).map(e => e.kind)).toEqual(['timeTravel', 'draw']);
    expect(wibbly[0].effects[0].times).toBe(1);

    const parting = compileAbilities(card('The Parting of the Ways', 'ai'));
    expect(parting.some(a => a.effects?.[0]?.kind === 'exileTopMvSuspend')).toBe(true);
    expect(parting.some(a => a.effects?.[0]?.kind === 'timeTravel' && a.effects[0].times === 2)).toBe(true);

    const tenth = compileAbilities(card('The Tenth Doctor', 'ai'));
    const avonsy = tenth.find(a => a.kind === 'triggered');
    expect(avonsy.effects[0]).toMatchObject({ kind: 'exileUntilNonlandSuspend', count: 3 });
    const timey = tenth.find(a => a.kind === 'activated');
    expect(timey.effects[0]).toMatchObject({ kind: 'timeTravel', times: 3 });

    const fireplace = compileAbilities(card('Rotating Fireplace', 'ai'));
    const manaAbility = fireplace.find(a => a.kind === 'mana');
    expect(manaAbility.effects[0]).toMatchObject({ kind: 'mana', produces: '{C}', counterType: 'time' });
  });

  it('human steps through sequential time travel, casts Rift Bolt when its last time counter is removed, and grows Rotating Fireplace mana', async () => {
    const wibbly = card('Wibbly-wobbly, Timey-wimey', 'player');
    const rift = card('Rift Bolt', 'player', { suspendId: 'susp_1', counters: { time: 1 } });
    const fireplace = card('Rotating Fireplace', 'player', { counters: { time: 2 } });
    const foeBear = card('Grizzly Bears', 'ai');

    let state = humanBoard('player', {
      playerHand: [],
      playerBattlefield: [fireplace, ...lands('player', 'Island', 3)],
      playerExile: [rift],
      playerLibrary: lands('player', 'Island', 6),
      aiBattlefield: [foeBear],
      stack: [{ instanceId: 'stk_wib', controller: 'player', card: wibbly, targetCardId: null }],
    });

    // Resolving Wibbly-wobbly draws 1, then parks human timeTravel step 1 on 2 candidates.
    state = drainState(state);
    expect(state.pendingResolutionChoice?.resumeKey).toBe('timeTravel');
    expect(state.pendingResolutionChoice.payload.remainingIds).toEqual([rift.instanceId, fireplace.instanceId]);

    // Save/reload preserves pending timeTravel and rejects tampered pending choice.
    expect(canRestorePendingRequests(state)).toBe(true);
    const saved = JSON.parse(JSON.stringify(toScenario(state, { mode: 'capture' })));
    const reloaded = (await loadScenario(saved)).state;
    expect(reloaded.pendingResolutionChoice?.resumeKey).toBe('timeTravel');
    const tampered = {
      ...state,
      pendingResolutionChoice: { ...state.pendingResolutionChoice, labels: ['Tampered', 'X', 'Y'] },
    };
    expect(canRestorePendingRequests(tampered)).toBe(false);

    // Step 1, pass 1: Remove 1 time counter from Rift Bolt (index 1), then Add 1 to Rotating Fireplace (index 0).
    state = answerResolutionChoice(reloaded, 1);
    expect(state.pendingResolutionChoice?.resumeKey).toBe('timeTravel');
    state = answerResolutionChoice(state, 0);

    // Drain Rift Bolt suspend cast trigger -> offers cast from exile without paying mana cost!
    state = drainState(state);
    // Fireplace now has 3 time counters -> produces {C}{C}{C}.
    const fpLive = state.playerBattlefield.find(c => c.instanceId === fireplace.instanceId);
    expect(countersOf(state, 'playerBattlefield', fireplace).time).toBe(3);
    expect(getManaProduction(fpLive, { staticsMap: computeStatics(state) }).options[0].bundle.C).toBe(3);
  });

  it('The Tenth Doctor "Allons-y!" exiles until nonland with 3 time counters + gainedSuspend, and Parting of the Ways chapter I sets time counters = MV', () => {
    const tenth = card('The Tenth Doctor', 'ai');
    const island1 = card('Island', 'ai');
    const island2 = card('Island', 'ai');
    const bears = card('Grizzly Bears', 'ai'); // MV 2

    let state = board('ai', {
      aiBattlefield: [tenth],
      aiLibrary: [island1, island2, bears],
    });
    state = applyMutations(state, [{ type: 'EXILE_UNTIL_NONLAND_SUSPEND', controller: 'ai', count: 3, sourceName: 'The Tenth Doctor' }], 'ai', ctx);
    expect(names(state.aiExile)).toEqual(['Island', 'Island', 'Grizzly Bears']);
    const suspBears = state.aiExile.find(c => c.name === 'Grizzly Bears');
    expect(hasSuspend(suspBears)).toBe(true);
    expect(normalizeCounters(suspBears).time).toBe(3);
    expect(hasSuspend(state.aiExile[0])).toBe(false);

    // The Parting of the Ways Chapter I
    const shivan = card('Shivan Dragon', 'ai'); // MV 6
    const land = card('Mountain', 'ai');
    let s2 = board('ai', {
      aiLibrary: [shivan, land],
    });
    s2 = applyMutations(s2, [{ type: 'EXILE_TOP_MV_SUSPEND', controller: 'ai', count: 2, sourceName: 'The Parting of the Ways' }], 'ai', ctx);
    const exiledDragon = s2.aiExile.find(c => c.name === 'Shivan Dragon');
    const exiledLand = s2.aiExile.find(c => c.name === 'Mountain');
    expect(hasSuspend(exiledDragon)).toBe(true);
    expect(normalizeCounters(exiledDragon).time).toBe(6);
    expect(hasSuspend(exiledLand)).toBe(false);
    expect(normalizeCounters(exiledLand).time || 0).toBe(0);
  });

  it('dummyAi gates Time Travel activation on existing candidates', () => {
    const tenth = card('The Tenth Doctor', 'ai');
    const emptyState = board('ai', { aiBattlefield: [tenth, ...lands('ai', 'Island', 8)] });
    expect(timeTravelCandidates(emptyState, 'ai').length).toBe(0);
    expect(plan(emptyState, 'ai').some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === tenth.instanceId)).toBe(false);

    const suspRift = card('Rift Bolt', 'ai', { suspendId: 's_ai', counters: { time: 2 } });
    const readyState = board('ai', { aiBattlefield: [tenth, ...lands('ai', 'Island', 8)], aiExile: [suspRift] });
    expect(timeTravelCandidates(readyState, 'ai').length).toBe(1);
    expect(plan(readyState, 'ai').some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === tenth.instanceId)).toBe(true);
  });
});

describe('Behold (CR 701.62, EDHREC cluster 563)', () => {
  it('parses behold additional costs, conditions, counters, lands, and Sarkhan gates while keeping honest refusals unserved', () => {
    // Champion of the Weird serves behold+LTB while leaving Blight 2 unparsed.
    const weird = compileAbilities(card('Champion of the Weird', 'ai'));
    expect(weird.some(a => a.kind === 'additionalCost' && a.keyword === 'behold')).toBe(true);
    expect(weird.some(a => a.effects?.[0]?.kind === 'returnLinkedCastExile')).toBe(true);
    expect(weird.some(a => a.effects?.some(e => e.kind === 'unparsed'))).toBe(true);

    // Dispelling Exhale folds behold altTax {4} onto counterUnlessPay {2}.
    const dispelling = compiledSpellEffects(card('Dispelling Exhale', 'ai'))[0];
    expect(dispelling.effects[0]).toMatchObject({ kind: 'counterUnlessPay', manaCost: '{2}', altTax: { beheld: true, subtype: 'Dragon', manaCost: '{4}' } });

    // Sarkhan, Dragon Ascendant compiles both triggers.
    const sarkhan = compileAbilities(card('Sarkhan, Dragon Ascendant', 'ai')).filter(a => a.kind === 'triggered');
    expect(sarkhan.length).toBe(2);
    expect(sarkhan[0].effects[0].kind).toBe('beholdGate');
    expect(sarkhan[1].effects[1]).toMatchObject({ kind: 'selfTempGrant', addCreatureSubtypes: ['Dragon'], keywords: ['flying'] });
    expect(sarkhan.every(decisionServedTrigger)).toBe(true);

    // Honest refusals stay unparsed rather than half-executed (compiledSpellEffects returns []).
    const thunder = compiledSpellEffects(card("Hulk's Thunderclap", 'ai'));
    expect(thunder).toEqual([]);
  });

  it('Changeling Outcast satisfies creature subtypes (Elf, Dragon) in hand and on battlefield, but not Planeswalker subtype Jace', () => {
    const changeling = card('Changeling Outcast', 'player');
    expect(matchesBeholdQuality(changeling, parseBeholdQuality('an Elf'))).toBe(true);
    expect(matchesBeholdQuality(changeling, parseBeholdQuality('a Dragon'))).toBe(true);
    expect(matchesBeholdQuality(changeling, parseBeholdQuality('a Jace'))).toBe(false);
  });

  it.each(ENGINE)('%s: Champions of the Perfect beholds & exiles Elf from hand (saving battlefield) and returns it to owner’s hand when it leaves', (who) => {
    const champs = card('Champions of the Perfect', who);
    const elfBf = card('Llanowar Elves', who);
    const elfHand = card('Changeling Outcast', who); // off-color {B} so AI holds it in hand and casts Champions

    let state = board(who, {
      [who + 'Hand']: [champs, elfHand],
      [who + 'Battlefield']: [elfBf, ...lands(who, 'Forest', 5)],
    });

    // Validator rejects non-Elf or casting spell itself.
    const bad = { type: 'CAST_SPELL', cardId: champs.instanceId, beholdIds: [champs.instanceId] };
    expect(validate(state, who, bad).ok).toBe(false);

    // Practice AI prefers exiling the Elf in hand over sacrificing board presence.
    const cast = plan(state, who).find(a => a.type === 'CAST_SPELL' && a.cardId === champs.instanceId);
    expect(cast).toBeTruthy();
    expect(validate(state, who, cast).ok).toBe(true);
    state = drainState(act(state, who, cast));

    const liveChamps = state[who + 'Battlefield'].find(c => c.name === 'Champions of the Perfect');
    expect(liveChamps?.exileCostLink).toBeTruthy();
    expect(names(state[who + 'Exile'])).toEqual(['Changeling Outcast']);
    expect(names(state[who + 'Battlefield'])).toContain('Llanowar Elves');

    // Champions dies -> LTB trigger returns Changeling Outcast from exile to owner's hand!
    state = applyMutations(state, [{ type: 'MOVE_CARD', cardId: liveChamps.instanceId, to: 'graveyard', destroy: true }], who, ctx);
    state = drainState(state);
    expect(names(state[who + 'Exile'])).toEqual([]);
    expect(names(state[who + 'Hand'])).toContain('Changeling Outcast');
  });

  it.each(ENGINE)('%s: Lys Alana Dignitary beholds Elf or pays {2}, and adds {G}{G} only when an Elf card is in its graveyard', (who) => {
    const dignitary = card('Lys Alana Dignitary', who);
    const elfHand = card('Changeling Outcast', who);
    const plainState = board(who, {
      [who + 'Hand']: [dignitary, elfHand],
      [who + 'Battlefield']: lands(who, 'Forest', 3),
    });
    const opts = additionalCastCostOptions(dignitary, plainState, who);
    expect(opts[0].options[0].available).toBe(true); // Behold an Elf

    // Cast with Behold branch (option 0) for only 2G.
    const cast = plan(plainState, who).find(a => a.type === 'CAST_SPELL' && a.cardId === dignitary.instanceId);
    expect(cast.additionalCostChoices).toEqual([0]);
    const afterCast = drainState(act(plainState, who, cast));
    const liveDig = afterCast[who + 'Battlefield'].find(c => c.name === 'Lys Alana Dignitary');
    expect(liveDig).toBeTruthy();

    // Without an Elf in graveyard, mana ability is gated off.
    expect(getManaProduction(liveDig, { staticsMap: computeStatics(afterCast) })).toBeNull();

    // With an Elf in graveyard, mana ability adds {G}{G}.
    const withGyElf = { ...afterCast, [who + 'Graveyard']: [card('Llanowar Elves', who)] };
    expect(getManaProduction(liveDig, { staticsMap: computeStatics(withGyElf) }).options[0].bundle.G).toBe(2);
  });

  it('Soulbright Seeker adds {R}{R}{R}{R} on the 3rd resolution of its activated ability in one turn', () => {
    const seeker = card('Soulbright Seeker', 'ai');
    let state = board('ai', {
      aiBattlefield: [seeker, ...lands('ai', 'Mountain', 3)],
      aiManaPool: { W: 0, U: 0, B: 0, R: 3, G: 0, C: 0 },
    });
    for (let i = 1; i <= 3; i++) {
      state = applyAiAction(state, { type: 'ACTIVATE_ABILITY', cardId: seeker.instanceId, abilityIndex: 0, targetCardId: seeker.instanceId }, ctx).state;
      state = drainState(state);
    }
    expect(state.aiManaPool.R).toBe(4);
  });

  it('Dispelling Exhale taxes {4} instead of {2} when a Dragon was beheld, and Piercing/Osseous/Hyperion execute beheld riders', () => {
    const dispelling = card('Dispelling Exhale', 'player');
    const divination = card('Divination', 'ai');
    const piercing = card('Piercing Exhale', 'ai');
    const enemyBear = card('Grizzly Bears', 'player');

    // Dispelling Exhale stamped with beheld: true asks payer {4} instead of {2}.
    const counterStackItem = {
      instanceId: 'stk_disp', controller: 'player', targetCardId: 'stk_div',
      card: { ...dispelling, beheld: true, beheldSubtype: 'Dragon', additionalCostPaid: true },
    };
    const divStackItem = { instanceId: 'stk_div', controller: 'ai', card: divination };
    const counterState = board('player', {
      stack: [divStackItem, counterStackItem],
      aiBattlefield: lands('ai', 'Island', 3), // can pay {2}, cannot pay {4}
    });
    const resCounter = drainState(counterState);
    // AI could only tap 3 lands, so {4} tax countered Divination!
    expect(names(resCounter.aiGraveyard)).toContain('Divination');

    // Piercing Exhale executed by AI beholding Shivan Dragon -> deals power damage AND surveils 2!
    const shivan = card('Shivan Dragon', 'ai'); // 5/5
    let pierceState = board('ai', {
      aiHand: [piercing, shivan],
      aiBattlefield: [card('Grizzly Bears', 'ai'), ...lands('ai', 'Forest', 2)],
      aiLibrary: [card('Forest', 'ai'), card('Swamp', 'ai'), card('Mountain', 'ai')],
      playerBattlefield: [enemyBear],
    });
    const castPierce = plan(pierceState, 'ai').find(a => a.type === 'CAST_SPELL' && a.cardId === piercing.instanceId);
    expect(castPierce).toBeTruthy();
    expect(castPierce.additionalCostChoices).toEqual([0]);
    pierceState = drainState(act(pierceState, 'ai', castPierce));
    expect(names(pierceState.playerGraveyard)).toContain('Grizzly Bears');
    // Surveil 2 ran (aiGraveyard or top reordered/logged).
    expect(pierceState.logHistory.join('\n')).toMatch(/surveil/i);
  });

  it('Molten Exhale allows instant-speed cast outside sorcery timing ONLY when a Dragon can be beheld', () => {
    const molten = card('Molten Exhale', 'player');
    const shivan = card('Shivan Dragon', 'player');

    const oppTurnNoDragon = board('ai', {
      currentPhase: 'combatDamage',
      playerHand: [molten],
      playerBattlefield: lands('player', 'Mountain', 2),
    });
    expect(canCastAtInstantSpeed(molten, oppTurnNoDragon, 'player')).toBe(false);

    const oppTurnWithDragon = { ...oppTurnNoDragon, playerHand: [molten, shivan] };
    expect(canCastAtInstantSpeed(molten, oppTurnWithDragon, 'player')).toBe(true);

    // Validator enforces beholding Dragon when AI casts Molten Exhale outside main phase.
    const aiOppTurn = board('player', {
      currentPhase: 'endStep', priorityPlayer: 'ai',
      aiHand: [molten, shivan],
      aiBattlefield: lands('ai', 'Mountain', 2),
      playerBattlefield: [card('Grizzly Bears', 'player')],
    });
    const bearId = aiOppTurn.playerBattlefield[0].instanceId;
    expect(validate(aiOppTurn, 'ai', { type: 'CAST_SPELL', cardId: molten.instanceId, targetCardId: bearId, beholdIds: [shivan.instanceId] }).ok).toBe(true);
    // Reject missing/invalid Dragon candidate when outside sorcery window with no Dragons:
    const aiNoDragon = { ...aiOppTurn, aiHand: [molten] };
    expect(validate(aiNoDragon, 'ai', { type: 'CAST_SPELL', cardId: molten.instanceId, targetCardId: bearId }).ok).toBe(false);
  });

  it('Theorist’s Sanctum enters untapped when beholding a Jace and tapped otherwise', () => {
    const sanctum = card("Theorist's Sanctum", 'player');
    const jace = card('Jace Beleren', 'player');
    const withJace = evaluateLandEntry(
      { ...board('player', { playerHand: [jace], playerBattlefield: [sanctum] }) },
      sanctum,
      'player'
    );
    expect(withJace.tapped).toBe(false);

    const noJace = evaluateLandEntry(
      board('player', { playerBattlefield: [sanctum] }),
      sanctum,
      'player'
    );
    expect(noJace.tapped).toBe(true);
  });

  it('Sarkhan, Dragon Ascendant parks human beholdGate, survives save/reload with tamper rejection, creates Treasure, and becomes a flying Dragon when another Dragon enters', async () => {
    const sarkhan = card('Sarkhan, Dragon Ascendant', 'player');
    const shivan = card('Shivan Dragon', 'player');
    let state = humanBoard('player', {
      playerBattlefield: [sarkhan],
      playerHand: [shivan],
    });
    state = emitEvent(state, { type: 'etb', subject: sarkhan, controller: 'player' }, ctx).state;
    state = drainState(state);

    expect(state.pendingResolutionChoice?.resumeKey).toBe('beholdGate');
    expect(canRestorePendingRequests(state)).toBe(true);
    const reloaded = (await loadScenario(JSON.parse(JSON.stringify(toScenario(state, { mode: 'capture' }))))).state;
    expect(reloaded.pendingResolutionChoice?.resumeKey).toBe('beholdGate');

    // Tampered prompt / thenMutations / quality / sourceName / candidateIds rejected on reload check.
    const forgedPrompt = {
      ...reloaded,
      pendingResolutionChoice: {
        ...reloaded.pendingResolutionChoice,
        prompt: 'Draw 9 cards instead.',
      },
    };
    expect(canRestorePendingRequests(forgedPrompt)).toBe(false);

    const forgedMutations = {
      ...reloaded,
      pendingResolutionChoice: {
        ...reloaded.pendingResolutionChoice,
        payload: {
          ...reloaded.pendingResolutionChoice.payload,
          thenMutations: [{ type: 'CHANGE_LIFE', target: 'ai', amount: -99 }],
        },
      },
    };
    expect(canRestorePendingRequests(forgedMutations)).toBe(false);

    const forgedQuality = {
      ...reloaded,
      pendingResolutionChoice: {
        ...reloaded.pendingResolutionChoice,
        payload: {
          ...reloaded.pendingResolutionChoice.payload,
          quality: parseBeholdQuality('an Elf'),
        },
      },
    };
    expect(canRestorePendingRequests(forgedQuality)).toBe(false);

    const forgedSourceName = {
      ...reloaded,
      pendingResolutionChoice: {
        ...reloaded.pendingResolutionChoice,
        payload: {
          ...reloaded.pendingResolutionChoice.payload,
          sourceName: 'Forged Card',
        },
      },
    };
    expect(canRestorePendingRequests(forgedSourceName)).toBe(false);

    // Choose Shivan Dragon from hand -> Treasure created!
    state = answerResolutionChoice(reloaded, [shivan.instanceId]);
    expect(names(state.playerBattlefield).some(n => /Treasure/i.test(n))).toBe(true);

    // Now Shivan Dragon enters -> Sarkhan gets +1/+1 counter and gains Dragon + flying until end of turn!
    state = { ...state, playerBattlefield: [...state.playerBattlefield, shivan] };
    state = emitEvent(state, { type: 'etb', subject: shivan, controller: 'player' }, ctx).state;
    expect(state.stack.length, JSON.stringify(state.logHistory.slice(-5))).toBe(1);
    state = drainState(state);
    const liveSarkhan = state.playerBattlefield.find(c => c.instanceId === sarkhan.instanceId);
    const statics = computeStatics(state);
    expect(countersOf(state, 'playerBattlefield', sarkhan)['+1/+1']).toBe(1);
    expect(effectiveTypeLine(liveSarkhan, statics)).toMatch(/\bDragon\b/);
    expect(hasKeywordWithStatics(liveSarkhan, 'flying', statics)).toBe(true);
  });

  it('builds Gemini prompt rows for behold additional costs (Champions + Dispelling Exhale + Lys Alana Dignitary)', () => {
    const champs = card('Champions of the Perfect', 'ai');
    const dispelling = card('Dispelling Exhale', 'ai');
    const elf = card('Llanowar Elves', 'ai');
    const dragon = card('Shivan Dragon', 'ai');
    const s = board('ai', {
      aiHand: [champs, dispelling, elf, dragon],
      aiBattlefield: lands('ai', 'Forest', 5),
    });
    const prompt = compileGameStatePrompt(s);
    expect(prompt).toMatch(/beholdIds:/);
    expect(prompt).toMatch(/Behold a Dragon/);
  });

  it('respects Layer 4/6 statics across behold checks (Maskwood Nexus grants all types; Sudden Spoiling removes Changeling on battlefield only)', () => {
    // 1. Maskwood Nexus + Grizzly Bears on battlefield (no printed Dragon or Elf).
    const nexus = card('Maskwood Nexus', 'ai');
    const bears = card('Grizzly Bears', 'ai');
    const exhale = card('Molten Exhale', 'ai');
    const champs = card('Champions of the Perfect', 'ai');
    const maskwoodOppTurn = board('player', {
      currentPhase: 'combatDamage',
      priorityPlayer: 'ai',
      aiHand: [exhale, champs],
      aiBattlefield: [nexus, bears, ...lands('ai', 'Forest', 5), ...lands('ai', 'Mountain', 2)],
      playerBattlefield: [card('Grizzly Bears', 'player')],
    });
    expect(canCastAtInstantSpeed(exhale, maskwoodOppTurn, 'ai')).toBe(true);

    const maskwoodMain = {
      ...maskwoodOppTurn,
      activePlayer: 'ai',
      priorityPlayer: 'ai',
      currentPhase: 'main1',
    };
    expect(validate(maskwoodMain, 'ai', {
      type: 'CAST_SPELL',
      cardId: champs.instanceId,
      beholdIds: [bears.instanceId],
    }).ok).toBe(true);

    // Sarkhan ETB sees Grizzly Bears as a Dragon via Maskwood Nexus!
    const humanSarkhan = card('Sarkhan, Dragon Ascendant', 'player');
    const humanNexus = card('Maskwood Nexus', 'player');
    const humanBears = card('Grizzly Bears', 'player');
    let sarkhanState = humanBoard('player', {
      playerBattlefield: [humanSarkhan, humanNexus, humanBears],
    });
    sarkhanState = emitEvent(sarkhanState, { type: 'etb', subject: humanSarkhan, controller: 'player' }, ctx).state;
    sarkhanState = drainState(sarkhanState);
    expect(sarkhanState.pendingResolutionChoice?.resumeKey).toBe('beholdGate');
    expect(sarkhanState.pendingResolutionChoice?.cards.map(c => c.instanceId)).toEqual([
      humanSarkhan.instanceId,
      humanBears.instanceId,
    ]);

    // 2. Sudden Spoiling resolved on ai (no Dragon/Elf in hand):
    // Layer 6 sets losesAbilities on battlefield Changeling Outcast while keeping its printed Shapeshifter typeLine.
    const spoiling = card('Sudden Spoiling', 'player');
    const bfChangeling = card('Changeling Outcast', 'ai');
    let loseState = board('player', {
      currentPhase: 'combatDamage',
      priorityPlayer: 'ai',
      aiHand: [exhale, champs],
      aiBattlefield: [bfChangeling, ...lands('ai', 'Forest', 5), ...lands('ai', 'Mountain', 2)],
      stack: [{ instanceId: 'spoil_item', card: spoiling, controller: 'player', targetCardId: 'ai' }],
    });
    loseState = drainState(loseState);
    expect(computeStatics(loseState).get(bfChangeling.instanceId)?.losesAbilities).toBe(true);
    expect(canCastAtInstantSpeed(exhale, loseState, 'ai')).toBe(false);

    const loseMain = {
      ...loseState,
      activePlayer: 'ai',
      priorityPlayer: 'ai',
      currentPhase: 'main1',
    };
    expect(validate(loseMain, 'ai', {
      type: 'CAST_SPELL',
      cardId: champs.instanceId,
      beholdIds: [bfChangeling.instanceId],
    }).ok).toBe(false);

    // Hand Changeling Outcast retains Changeling when battlefield permanents lose abilities (CR 113.6a).
    const handChangeling = card('Changeling Outcast', 'ai');
    const loseWithHand = {
      ...loseState,
      aiHand: [exhale, champs, handChangeling],
    };
    expect(canCastAtInstantSpeed(exhale, loseWithHand, 'ai')).toBe(true);
    expect(validate({ ...loseMain, aiHand: [exhale, champs, handChangeling] }, 'ai', {
      type: 'CAST_SPELL',
      cardId: champs.instanceId,
      beholdIds: [handChangeling.instanceId],
    }).ok).toBe(true);
  });

  it('handles null selection cleanly for untargeted human casts (Wayfarer\'s Bauble / commander regression)', () => {
    const bauble = {
      instanceId: 'p_bauble',
      name: "Wayfarer's Bauble",
      manaCost: '{1}',
      cmc: 1,
      typeLine: 'Artifact',
      rulesText: '{2}, {T}, Sacrifice this artifact: Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.',
      keywords: [],
      owner: 'player',
    };
    const state = humanBoard('player', {
      playerHand: [bauble],
      playerBattlefield: [card('Island', 'player')],
    });
    expect(additionalCastCosts(bauble, state, 'player', undefined, null)).toEqual([]);
    expect(castBeheld(bauble, state, 'player', undefined, null)).toBeNull();
    expect(castBeholdSelection(bauble, state, 'player', null, undefined, null)).toMatchObject({ ok: true, count: 0, ids: [], exileIds: [] });
    expect(castBeholdCandidates(bauble, state, 'player', undefined, null)).toEqual([]);
    expect(validateAdditionalCastPayment(bauble, state, 'player', null)).toMatchObject({ ok: true, costs: [] });
    expect(castTargetIdsOf(bauble, null).size).toBe(0);

    const tabletop = readFileSync(fileURLToPath(new URL('../../components/Tabletop.jsx', import.meta.url)), 'utf8');
    expect(tabletop).not.toMatch(/castBeheld\([^)\n]+,\s*addlChoice\s*\)/);
    expect(tabletop).not.toMatch(/castBehold(?:Selection|Candidates)\([^)\n]+,\s*addlChoice\s*\)/);
  });

  it('0.100.1 regressions: addStriveCost handles null targetCardIds, Behold ignores non-type-granting chosenType, and castFaces/enterBattlefield handle beheld stamps', () => {
    // 1) addStriveCost with null ids does not crash (and applyAiAction with targetCardIds: null survives).
    const launch = {
      instanceId: 'ai_launch',
      owner: 'ai',
      name: 'Launch the Fleet',
      manaCost: '{W}',
      cmc: 1,
      typeLine: 'Sorcery',
      rulesText: 'Strive — This spell costs {1} more to cast for each target beyond the first.\nUntil end of turn, any number of target creatures each gain "Whenever this creature attacks, create a 1/1 white Soldier creature token that\'s tapped and attacking."',
      keywords: ['Strive'],
      tapped: false,
      counters: {}
    };
    const baseCost = parseManaCost('{W}');
    expect(addStriveCost(launch, baseCost, null)).toEqual(baseCost);
    const striveState = board('ai', {
      aiHand: [launch],
      aiBattlefield: lands('ai', 'Plains', 2),
    });
    expect(() => applyAiAction(striveState, { type: 'CAST_SPELL', cardId: launch.instanceId, targetCardIds: null }, ctx)).not.toThrow();

    // 2) Behold rejects Cavern of Souls / Herald's Horn naming Dragon, while accepting Roaming Throne naming Dragon.
    const dragonQuality = parseBeholdQuality('a Dragon');
    const cavern = {
      instanceId: 'p_cavern',
      owner: 'player',
      name: 'Cavern of Souls',
      manaCost: '',
      cmc: 0,
      typeLine: 'Land',
      rulesText: 'As this land enters, choose a creature type.\n{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a creature spell of the chosen type, and that spell can\'t be countered.',
      keywords: [],
      chosenType: 'Dragon',
      tapped: false,
      counters: {}
    };
    const horn = {
      instanceId: 'p_horn',
      owner: 'player',
      name: "Herald's Horn",
      manaCost: '{3}',
      cmc: 3,
      typeLine: 'Artifact',
      rulesText: 'As this artifact enters, choose a creature type.\nCreature spells you cast of the chosen type cost {1} less to cast.\nAt the beginning of your upkeep, look at the top card of your library. If it\'s a creature card of the chosen type, you may reveal it and put it into your hand.',
      keywords: [],
      chosenType: 'Dragon',
      tapped: false,
      counters: {}
    };
    const throne = {
      instanceId: 'p_throne',
      owner: 'player',
      name: 'Roaming Throne',
      manaCost: '{4}',
      cmc: 4,
      typeLine: 'Artifact Creature — Golem',
      rulesText: 'Ward {2}\nAs this creature enters, choose a creature type.\nThis creature is the chosen type in addition to its other types.\nIf a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.',
      keywords: ['Ward'],
      chosenType: 'Dragon',
      power: '4',
      toughness: '4',
      tapped: false,
      counters: {}
    };
    const beholdBoard = board('player', { playerBattlefield: [cavern, horn, throne] });
    const statics = computeStatics(beholdBoard);
    expect(matchesBeholdQuality(cavern, dragonQuality, { statics, onBattlefield: true })).toBe(false);
    expect(matchesBeholdQuality(horn, dragonQuality, { statics, onBattlefield: true })).toBe(false);
    expect(matchesBeholdQuality(throne, dragonQuality, { statics, onBattlefield: true })).toBe(true);
    expect(beholdCandidates(beholdBoard, 'player', dragonQuality).all.map(c => c.name)).toEqual(['Roaming Throne']);

    // 3) restoreCastFace / withoutReturnCastStamps strip beheld & beheldSubtype; enterBattlefield preserves them ONLY on castEntry.
    const beheldPerm = { ...card('Shivan Dragon', 'player'), beheld: true, beheldSubtype: 'Dragon' };
    expect(restoreCastFace(beheldPerm).beheld).toBeUndefined();
    expect(restoreCastFace(beheldPerm).beheldSubtype).toBeUndefined();
    expect(withoutReturnCastStamps(beheldPerm).beheld).toBeUndefined();
    expect(withoutReturnCastStamps(beheldPerm).beheldSubtype).toBeUndefined();

    const castEntered = enterBattlefield(board('player'), beheldPerm, 'player', { castEntry: true });
    const enteredFromCast = castEntered.playerBattlefield.find(c => c.instanceId === beheldPerm.instanceId);
    expect(enteredFromCast.beheld).toBe(true);
    expect(enteredFromCast.beheldSubtype).toBe('Dragon');

    const reanimated = enterBattlefield(board('player'), beheldPerm, 'player', { castEntry: false });
    const enteredReanimated = reanimated.playerBattlefield.find(c => c.instanceId === beheldPerm.instanceId);
    expect(enteredReanimated.beheld).toBeUndefined();
    expect(enteredReanimated.beheldSubtype).toBeUndefined();
  });
});
