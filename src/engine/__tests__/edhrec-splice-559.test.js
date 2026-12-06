// EDHREC cluster 559 — Splice (CR 702.47): "Splice onto Arcane" and
// "Splice onto instant or sorcery" across all 30 Commander-legal splice cards
// in the local Scryfall pool, plus Minamo's Meddling. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-splice-559.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compiledSpellEffects, soleEachOpponentTapGoad } from '../abilities';
import { resolveScriptedItem, advancePendingSplice } from '../resolution';
import { completeLibraryEntry } from '../libraryEntry';
import { entryTransactionContext } from '../entryTransactions';
import { restoreCastFace, withoutReturnCastStamps } from '../castFaces';
import { emitEvent } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyMutations } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { canCastNow, hasKeywordWithStatics, canDeclareAttacker } from '../../services/rules';
import { computeStatics } from '../statics';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { compileGameStatePrompt } from '../../services/gemini';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { hasPendingSlot } from '../../services/tableSeats';
import { toScenario, loadScenario } from '../../services/scenario';
import {
  parseSpliceSpec, isSpliceLine, hasSplice, canSpliceOntoSpell, hasUnpayableManaCost
} from '../spliceShape';
import {
  spliceableCardSupported, spliceCandidates,
  normalizeSplices
} from '../splice';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name);
  expect(base, `fixture missing ${name}`).toBeTruthy();
  return {
    ...base,
    instanceId: `${owner}_sp_${++seq}`,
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
  for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) {
    const r = resolveScriptedItem(n, n.stack.at(-1), ctx);
    if (!r.state) break;
    n = r.state;
  }
  return n;
};
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const lines = s => (s.logHistory || []).join('\n');
const humanSeats = human(fourSeatState(), 'player').seats;
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const foesOf = who => SEATS.filter(s => s !== who);
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const fullPool = { W: 6, U: 6, B: 6, R: 6, G: 6, C: 0 };

const plan = (s, who) => generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai')).filter(a => a.type !== 'PASS_PHASE');
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);

describe('Splice shape & coverage honesty (CR 702.47)', () => {
  const SUPPORTED_SPLICE_CARDS = [
    'Blessed Breath', 'Consuming Vortex', 'Dampen Thought', 'Desperate Ritual',
    'Everdream', 'Evermind', "Fell Beast's Shriek", 'Glacial Ray',
    "Goryo's Vengeance", 'Hideous Laughter', "Horobi's Whisper", 'Hundred-Talon Strike',
    'Into the Fray', "Kodama's Might", 'Lifted by Clouds', 'Psychic Puppetry',
    'Roar of Jukai', 'Shifting Borders', 'Soulless Revival', 'Spiritual Visit',
    "Splicer's Skill", 'Through the Breach', 'Torrent of Stone', 'Veil of Secrecy',
    'Vital Surge', 'Wear Away'
  ];
  const UNSUPPORTED_SPLICE_CARDS = ['Overblaze', 'Reweave', "Candles' Glow", 'Strange Inversion'];

  it('parses all 30 Commander-legal splice cards and classifies supported vs honestly refused costs/effects', () => {
    const allSpliceInFixture = fixture.cards.filter(hasSplice);
    expect(allSpliceInFixture).toHaveLength(30);

    for (const name of SUPPORTED_SPLICE_CARDS) {
      const c = card(name, 'player');
      const spec = parseSpliceSpec(c);
      expect(spec, name).toBeTruthy();
      expect(spec.supported, `${name} cost supported`).toBe(true);
      expect(spliceableCardSupported(c), `${name} card supported`).toBe(true);
    }

    for (const name of UNSUPPORTED_SPLICE_CARDS) {
      const c = card(name, 'player');
      const spec = parseSpliceSpec(c);
      expect(spec, name).toBeTruthy();
      expect(spec.supported, `${name} cost supported`).toBe(true);
      // Printed spell text is genuinely unparsed, so spliceableCardSupported refuses honestly.
      expect(spliceableCardSupported(c), `${name} must be refused`).toBe(false);
    }

    expect(parseSpliceSpec(card('Everdream', 'player')).scope).toBe('instantOrSorcery');
    expect(parseSpliceSpec(card("Splicer's Skill", 'player')).scope).toBe('instantOrSorcery');
    expect(parseSpliceSpec(card("Fell Beast's Shriek", 'player')).scope).toBe('instantOrSorcery');
    expect(parseSpliceSpec(card('Desperate Ritual', 'player')).scope).toBe('arcane');

    expect(parseSpliceSpec(card('Torrent of Stone', 'player')).extraCosts).toEqual([
      { kind: 'sacrifice', self: false, count: 2, filter: 'Mountain', spliceCost: true }
    ]);
    expect(parseSpliceSpec(card('Veil of Secrecy', 'player')).extraCosts).toEqual([
      { kind: 'sacrifice', self: false, count: 1, filter: 'creature', color: 'blue', returnToHand: true, spliceCost: true }
    ]);
    expect(parseSpliceSpec(card('Hundred-Talon Strike', 'player')).extraCosts).toEqual([
      { kind: 'tapOther', count: 1, filter: 'creature', color: 'white', spliceCost: true }
    ]);
    expect(parseSpliceSpec(card('Roar of Jukai', 'player')).extraCosts).toEqual([
      { kind: 'opponentLife', amount: 5, spliceCost: true }
    ]);

    // Unsupported mana pips / unknown cost clauses flag supported: false
    const snowSplice = { name: 'Snow Splice', typeLine: 'Instant', rulesText: 'Draw a card.\nSplice onto Arcane {S}' };
    const weirdCost = { name: 'Weird Splice', typeLine: 'Instant', rulesText: 'Draw a card.\nSplice onto Arcane—Sacrifice your commander unless an opponent laughs.' };
    expect(parseSpliceSpec(snowSplice).supported).toBe(false);
    expect(parseSpliceSpec(weirdCost).supported).toBe(false);
    expect(spliceableCardSupported(snowSplice)).toBe(false);
    expect(spliceableCardSupported(weirdCost)).toBe(false);
    expect(isSpliceLine('Splice onto instant or sorcery {2}{U} (Reminder text.)')).toBe(true);
  });

  it('enforces subtype matching, face-down/self exclusions, and Evermind nonexistent mana cost blocking', () => {
    const arcaneHost = card('Reach Through Mists', 'ai');
    const instantHost = card('Opt', 'ai');
    const sorceryHost = card("Kodama's Reach", 'ai');
    const creatureHost = card('Grizzly Bears', 'ai');
    const faceDownHost = { ...arcaneHost, castFaceDown: true };

    const ritual = card('Desperate Ritual', 'ai');
    const everdream = card('Everdream', 'ai');
    const evermind = card('Evermind', 'ai');
    const overblaze = card('Overblaze', 'ai');

    expect(canSpliceOntoSpell(ritual, arcaneHost)).toBe(true);
    expect(canSpliceOntoSpell(ritual, instantHost)).toBe(false);
    expect(canSpliceOntoSpell(everdream, instantHost)).toBe(true);
    expect(canSpliceOntoSpell(everdream, sorceryHost)).toBe(true);
    expect(canSpliceOntoSpell(everdream, creatureHost)).toBe(false);
    expect(canSpliceOntoSpell(ritual, faceDownHost)).toBe(false);
    expect(canSpliceOntoSpell(ritual, ritual)).toBe(false);

    // spliceCandidates filters out Overblaze (unimplemented) and non-Arcane mismatch
    const st = board('ai', { aiHand: [ritual, everdream, evermind, overblaze, arcaneHost, instantHost] });
    expect(names(spliceCandidates(arcaneHost, st, 'ai'))).toEqual(['Desperate Ritual', 'Everdream', 'Evermind']);
    expect(names(spliceCandidates(instantHost, st, 'ai'))).toEqual(['Everdream']);

    // Duplicate splice card in hand rejected (CR 702.47b)
    const dup = normalizeSplices(arcaneHost, st, 'ai', { spliceIds: [ritual.instanceId, ritual.instanceId] });
    expect(dup.ok).toBe(false);

    // Evermind cannot be cast normally without a free/alternative permission
    expect(hasUnpayableManaCost(evermind)).toBe(true);
    expect(hasUnpayableManaCost(ritual)).toBe(false);
    expect(canCastNow(evermind, board('player', { playerHand: [evermind] }), 'player').ok).toBe(false);
    expect(validate(board('ai', { aiHand: [evermind], aiManaPool: fullPool }), 'ai', { type: 'CAST_SPELL', cardId: evermind.instanceId }).ok).toBe(false);
    // Allowed when free permission is granted (e.g., Cascade/Omniscience)
    const freeEvermind = { ...evermind, castPermission: { free: true, from: 'exile', by: 'player' } };
    expect(canCastNow(freeEvermind, board('player', { playerExile: [freeEvermind] }), 'player').ok).toBe(true);

    // Minamo's Meddling compiles with discardSpliced
    const meddling = card("Minamo's Meddling", 'ai');
    expect(compiledSpellEffects(meddling)[0].effects[0]).toMatchObject({ kind: 'counterSpell', discardSpliced: true });
    // Fell Beast's Shriek uses dedicated decision rung
    const shriek = card("Fell Beast's Shriek", 'ai');
    expect(soleEachOpponentTapGoad(compiledSpellEffects(shriek)[0])).toBeTruthy();
  });
});

describe('Casting, non-mana costs, ordered resolution, CR 608.2b fizzle, counter & copy', () => {
  it.each(ENGINE)('%s: splices multiple cards onto an Arcane spell, keeps them in hand, resolves host then spliced in order', who => {
    const [foe] = foesOf(who);
    const mists = card('Reach Through Mists', who);
    const ray = card('Glacial Ray', who);
    const might = card("Kodama's Might", who);
    const visit = card('Spiritual Visit', who);
    const bear = card('Grizzly Bears', who);
    const draw1 = card('Forest', who);

    const s = board(who, {
      [who + 'Hand']: [mists, ray, might, visit],
      [who + 'Battlefield']: [bear],
      [who + 'Library']: [draw1],
      [who + 'ManaPool']: fullPool
    });

    const castAction = {
      type: 'CAST_SPELL',
      cardId: mists.instanceId,
      splices: [
        { cardId: might.instanceId, targetCardId: bear.instanceId },
        { cardId: ray.instanceId, targetCardId: foe },
        { cardId: visit.instanceId }
      ]
    };
    expect(validate(s, who, castAction).ok).toBe(true);
    const stacked = act(s, who, castAction);

    // Host left hand; all 3 spliced cards remained in hand; stack holds combined spliced array
    expect(names(stacked[who + 'Hand'])).toEqual(['Glacial Ray', "Kodama's Might", 'Spiritual Visit']);
    expect(stacked.stack).toHaveLength(1);
    expect(stacked.stack[0].spliced.map(x => x.name)).toEqual(["Kodama's Might", 'Glacial Ray', 'Spiritual Visit']);

    const done = drain(stacked);
    // Drew 1 from Reach Through Mists, +2/+2 on bear, 2 damage to foe, 1/1 Spirit token created; host in graveyard once
    expect(names(done[who + 'Hand'])).toContain('Forest');
    expect(names(done[who + 'Hand'])).toEqual(expect.arrayContaining(['Glacial Ray', "Kodama's Might", 'Spiritual Visit', 'Forest']));
    expect(done[who + 'Graveyard'].filter(c => c.name === 'Reach Through Mists')).toHaveLength(1);
    const liveBear = done[who + 'Battlefield'].find(c => c.instanceId === bear.instanceId);
    expect(liveBear.tempPower).toBe(2);
    expect(done[foe + 'Life']).toBe(38);
    expect(done[who + 'Battlefield'].some(c => /Spirit/i.test(c.name))).toBe(true);
  });

  it('pays non-mana splice costs (Veil of Secrecy, Torrent of Stone, Horobi\'s Whisper, Hundred-Talon Strike, Roar of Jukai) and blocks double-use', () => {
    const [foe] = foesOf('ai');
    const mists = card('Reach Through Mists', 'ai');
    const blueBear = card('Grizzly Bears', 'ai', { colors: ['U'], color: 'U' });
    const whiteBear = card('Grizzly Bears', 'ai', { colors: ['W'], color: 'W' });
    const attacker = card('Krenko, Mob Boss', 'ai');
    const veil = card('Veil of Secrecy', 'ai');
    const strike = card('Hundred-Talon Strike', 'ai');

    const s1 = board('ai', {
      aiHand: [mists, veil, strike],
      aiBattlefield: [blueBear, whiteBear, attacker],
      aiLibrary: [card('Island', 'ai')],
      aiManaPool: { W: 1, U: 1, B: 0, R: 0, G: 0, C: 0 }
    });
    const a1 = {
      type: 'CAST_SPELL',
      cardId: mists.instanceId,
      splices: [
        { cardId: strike.instanceId, targetCardId: attacker.instanceId, tapIds: [whiteBear.instanceId] },
        { cardId: veil.instanceId, targetCardId: attacker.instanceId, returnIds: [blueBear.instanceId] }
      ]
    };
    const r1 = drain(act(s1, 'ai', a1));
    expect(names(r1.aiHand)).toEqual(expect.arrayContaining(['Veil of Secrecy', 'Hundred-Talon Strike', 'Grizzly Bears']));
    const liveAttacker = r1.aiBattlefield.find(c => c.instanceId === attacker.instanceId);
    const liveWhite = r1.aiBattlefield.find(c => c.instanceId === whiteBear.instanceId);
    expect(liveWhite.tapped).toBe(true);
    const statics = computeStatics(r1);
    expect(hasKeywordWithStatics(liveAttacker, 'shroud', statics)).toBe(true);
    expect(hasKeywordWithStatics(liveAttacker, 'unblockable', statics)).toBe(true);
    expect(hasKeywordWithStatics(liveAttacker, 'first strike', statics)).toBe(true);

    // Reject using a white mana creature for BOTH Hundred-Talon Strike's tap cost and its {U} mana cost
    const whiteDork = { ...card('Llanowar Elves', 'ai'), colors: ['W'], color: 'W', rulesText: '{T}: Add {U}.' };
    const sOverlap = board('ai', {
      aiHand: [mists, strike],
      aiBattlefield: [whiteDork],
      aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }
    });
    const badOverlap = { type: 'CAST_SPELL', cardId: mists.instanceId, splices: [{ cardId: strike.instanceId, targetCardId: whiteDork.instanceId, tapIds: [whiteDork.instanceId] }] };
    expect(validate(sOverlap, 'ai', badOverlap).ok).toBe(true); // validated post-payment inside executor
    const blockedOverlapRes = applyAiAction(sOverlap, badOverlap, ctx);
    expect(blockedOverlapRes.state.stack).toHaveLength(0);
    expect((blockedOverlapRes.notes || []).join('\n')).toMatch(/Blocked AI casting/i);

    // Torrent of Stone sacrifices two Mountains; Horobi's Whisper exiles four graveyard cards; Roar of Jukai gives foe 5 life
    const lava = card('Lava Spike', 'ai');
    const torrent = card('Torrent of Stone', 'ai');
    const whisper = card("Horobi's Whisper", 'ai');
    const roar = card('Roar of Jukai', 'ai');
    const m1 = card('Mountain', 'ai'), m2 = card('Mountain', 'ai'), forest = card('Forest', 'ai'), swamp = card('Swamp', 'ai');
    const gCards = [card('Island', 'ai'), card('Island', 'ai'), card('Island', 'ai'), card('Island', 'ai')];
    const prey = card('Grizzly Bears', foe);
    const blocker = card('Llanowar Elves', foe);
    const blockedAttacker = card('Krenko, Mob Boss', 'ai', { attacking: true, blockedBy: [blocker.instanceId] });

    const s2 = board('ai', {
      aiHand: [lava, torrent, whisper, roar],
      aiBattlefield: [m1, m2, forest, swamp, blockedAttacker],
      aiGraveyard: gCards,
      aiManaPool: { W: 0, U: 0, B: 0, R: 4, G: 0, C: 0 },
      [foe + 'Battlefield']: [prey, blocker]
    });
    const a2 = {
      type: 'CAST_SPELL',
      cardId: lava.instanceId,
      targetCardId: foe,
      splices: [
        { cardId: torrent.instanceId, targetCardId: prey.instanceId, sacrificeIds: [m1.instanceId, m2.instanceId] },
        { cardId: whisper.instanceId, targetCardId: blocker.instanceId, exileIds: gCards.map(c => c.instanceId) },
        { cardId: roar.instanceId, chosenPlayer: foe }
      ]
    };
    const r2 = drain(act(s2, 'ai', a2));
    expect(r2[foe + 'Battlefield']).toHaveLength(0); // prey killed (4 damage) + blocker destroyed
    expect(r2.aiExile).toHaveLength(4);
    expect(r2.aiGraveyard.filter(c => c.name === 'Mountain')).toHaveLength(2);
    expect(r2[foe + 'Life']).toBe(40 + 5 - 3); // gained 5 life as cost, took 3 from Lava Spike
    const boosted = r2.aiBattlefield.find(c => c.instanceId === blockedAttacker.instanceId);
    expect(boosted.tempPower).toBe(2);
    expect(boosted.tempToughness).toBe(2);
  });

  it('implements CR 608.2b partial/full fizzle, countering, copy spells, and Minamo\'s Meddling discard', () => {
    const [foe] = foesOf('ai');
    const mists = card('Reach Through Mists', 'ai');
    const ray = card('Glacial Ray', 'ai');
    const might = card("Kodama's Might", 'ai');
    const prey = card('Grizzly Bears', foe);
    const drawCard = card('Island', 'ai');

    // Case 1: Untargeted host + targeted spliced card whose target left -> entire spell fizzles (CR 608.2b)
    const stacked1 = act(
      board('ai', { aiHand: [mists, ray], aiLibrary: [drawCard], aiManaPool: fullPool, [foe + 'Battlefield']: [prey] }),
      'ai',
      { type: 'CAST_SPELL', cardId: mists.instanceId, splices: [{ cardId: ray.instanceId, targetCardId: prey.instanceId }] }
    );
    const preyRemoved = { ...stacked1, [foe + 'Battlefield']: [] };
    const fizzledAll = drain(preyRemoved);
    expect(names(fizzledAll.aiHand)).toEqual(['Glacial Ray']); // spliced card stays in hand, Reach Through Mists drew nothing
    expect(names(fizzledAll.aiGraveyard)).toEqual(['Reach Through Mists']);
    expect(lines(fizzledAll)).toMatch(/\[Fizzle\]/);

    // Case 2: Host target illegal while second spliced target still legal -> host skipped, spliced still resolves
    const pRay = card('Glacial Ray', 'ai');
    const aiBear = card('Grizzly Bears', 'ai');
    const sPartial = act(
      board('ai', { aiHand: [pRay, might], aiBattlefield: [aiBear], [foe + 'Battlefield']: [prey], aiManaPool: fullPool }),
      'ai',
      { type: 'CAST_SPELL', cardId: pRay.instanceId, targetCardId: prey.instanceId, splices: [{ cardId: might.instanceId, targetCardId: aiBear.instanceId }] }
    );
    const partialRes = drain({ ...sPartial, [foe + 'Battlefield']: [] });
    expect(partialRes.aiBattlefield[0].tempPower).toBe(2);
    expect(lines(partialRes)).toMatch(/has no legal targets and is skipped/);

    // Case 3: Copying a spliced spell copies spliced effects; Minamo's Meddling counters and discards matching cards from hand
    const lava = card('Lava Spike', 'ai');
    const spiral = card('Glacial Ray', 'ai');
    const meddling = card("Minamo's Meddling", foe);

    const castBase = act(
      board('ai', { aiHand: [lava, spiral], aiManaPool: fullPool }),
      'ai',
      { type: 'CAST_SPELL', cardId: lava.instanceId, targetCardId: foe, splices: [{ cardId: spiral.instanceId, targetCardId: foe }] }
    );
    // Copy spliced spell
    const withCopy = drain(applyMutations(
      castBase,
      [{ type: 'COPY_SPELL', stackItemId: castBase.stack[0].instanceId, controller: foe }],
      foe,
      ctx
    ));
    // Original + Copy each deal 3 (Lava Spike) + 2 (Glacial Ray) = 10 total!
    expect(withCopy[foe + 'Life']).toBe(30);
    expect(names(withCopy.aiHand)).toEqual(['Glacial Ray']);

    // Minamo's Meddling counters the spliced spell and makes AI discard Glacial Ray from hand!
    const afterMeddling = drain(act(
      { ...castBase, activePlayer: foe, priorityPlayer: foe, [foe + 'Hand']: [meddling], [foe + 'ManaPool']: fullPool },
      foe,
      { type: 'CAST_SPELL', cardId: meddling.instanceId, targetCardId: castBase.stack[0].instanceId }
    ));
    expect(afterMeddling[foe + 'Life']).toBe(40);
    expect(afterMeddling.aiHand).toHaveLength(0);
    expect(names(afterMeddling.aiGraveyard)).toEqual(expect.arrayContaining(['Lava Spike', 'Glacial Ray']));
    expect(lines(afterMeddling)).toMatch(/reveals their hand[\s\S]*discards/i);
  });

  it('serves Goryo\'s Vengeance, Soulless Revival, Through the Breach, Shifting Borders, Into the Fray, Blessed Breath, and Fell Beast\'s Shriek', () => {
    const [foe] = foesOf('ai');
    const mists = card('Reach Through Mists', 'ai');
    const goryo = card("Goryo's Vengeance", 'ai');
    const revival = card('Soulless Revival', 'ai');
    const breach = card('Through the Breach', 'ai');
    const borders = card('Shifting Borders', 'ai');
    const fray = card('Into the Fray', 'ai');

    const bears = card('Grizzly Bears', 'ai');
    const krenko = card('Krenko, Mob Boss', 'ai'); // Legendary Creature
    const handBeast = card('Grizzly Bears', 'ai');
    const ownIsland = card('Island', 'ai');
    const oppForest = card('Forest', foe);
    const oppWall = card('Grizzly Bears', foe);

    // Goryo's Vengeance only targets legendary creature cards (rejects nonlegendary Grizzly Bears)
    const badGoryo = validate(
      board('ai', { aiHand: [mists, goryo], aiGraveyard: [bears], aiManaPool: fullPool }),
      'ai',
      { type: 'CAST_SPELL', cardId: mists.instanceId, splices: [{ cardId: goryo.instanceId, targetCardId: bears.instanceId }] }
    );
    expect(badGoryo.ok).toBe(false);

    // Combined cast: Goryo's Vengeance (Krenko from graveyard, haste + end-step exile), Soulless Revival (bears to hand), Through the Breach (handBeast), Shifting Borders (swap lands), Into the Fray
    const comboState = board('ai', {
      aiHand: [mists, goryo, revival, breach, borders, fray, handBeast],
      aiGraveyard: [krenko, bears],
      aiBattlefield: [ownIsland],
      aiLibrary: [card('Forest', 'ai'), card('Island', 'ai')],
      [foe + 'Battlefield']: [oppForest, oppWall],
      aiManaPool: { W: 10, U: 10, B: 10, R: 10, G: 10, C: 10 }
    });
    const afterCombo = drain(act(comboState, 'ai', {
      type: 'CAST_SPELL',
      cardId: mists.instanceId,
      splices: [
        { cardId: goryo.instanceId, targetCardId: krenko.instanceId },
        { cardId: revival.instanceId, targetCardId: bears.instanceId },
        { cardId: borders.instanceId, targetCardIds: [ownIsland.instanceId, oppForest.instanceId] },
        { cardId: fray.instanceId, targetCardId: oppWall.instanceId }
      ]
    }));

    expect(names(afterCombo.aiBattlefield)).toEqual(expect.arrayContaining(['Krenko, Mob Boss', 'Forest']));
    expect(names(afterCombo[foe + 'Battlefield'])).toEqual(expect.arrayContaining(['Island', 'Grizzly Bears']));
    expect(names(afterCombo.aiHand)).toContain('Grizzly Bears'); // returned by Soulless Revival
    const liveKrenko = afterCombo.aiBattlefield.find(c => c.instanceId === krenko.instanceId);
    expect(liveKrenko.putHaste).toBe(true);
    expect(canDeclareAttacker(liveKrenko, computeStatics(afterCombo)).ok).toBe(true);
    const liveOppWall = afterCombo[foe + 'Battlefield'].find(c => c.instanceId === oppWall.instanceId);
    expect(liveOppWall.mustAttackThisTurn).toBe(true);

    // End step exiles Goryo's Krenko
    const atEnd = drain(emitEvent({ ...afterCombo, currentPhase: 'end' }, { type: 'endStep', controller: 'ai' }, ctx).state);
    expect(names(atEnd.aiBattlefield)).not.toContain('Krenko, Mob Boss');
    expect(names(atEnd.aiExile)).toContain('Krenko, Mob Boss');

    // Through the Breach spliced onto Arcane puts creature from hand onto battlefield with haste & delayed sacrifice
    const afterBreach = drain(act(
      board('ai', { aiHand: [mists, breach, handBeast], aiLibrary: [card('Mountain', 'ai')], aiManaPool: fullPool }),
      'ai',
      { type: 'CAST_SPELL', cardId: mists.instanceId, splices: [{ cardId: breach.instanceId }] }
    ));
    expect(names(afterBreach.aiBattlefield)).toContain('Grizzly Bears');
    const afterEndSac = drain(emitEvent({ ...afterBreach, currentPhase: 'end' }, { type: 'endStep', controller: 'ai' }, ctx).state);
    expect(names(afterEndSac.aiGraveyard)).toContain('Grizzly Bears');
  });

  it('pauses on human choices inside Splice (Blessed Breath color & Fell Beast\'s Shriek each-opponent pick) and resumes remaining splice parts + save/reload validation', async () => {
    const opt = card('Opt', 'ai');
    const shriek = card("Fell Beast's Shriek", 'ai');
    const everdream = card('Everdream', 'ai');
    const mists = card('Reach Through Mists', 'player');
    const breath = card('Blessed Breath', 'player');
    const ray = card('Glacial Ray', 'player');
    const pCre1 = card('Grizzly Bears', 'player');
    const pCre2 = card('Krenko, Mob Boss', 'player');
    const aiCre1 = card('Grizzly Bears', 'ai');

    // 1) Human controller splicing Blessed Breath + Glacial Ray onto Reach Through Mists
    const hStack = {
      ...board('player', {
        seats: humanSeats,
        playerHand: [breath, ray],
        playerBattlefield: [pCre1],
        aiBattlefield: [aiCre1],
        playerLibrary: [card('Forest', 'player')]
      }),
      stack: [{
        instanceId: 'st_player_splice',
        controller: 'player',
        card: mists,
        countered: false,
        spliced: [
          { cardId: breath.instanceId, name: breath.name, rulesText: breath.rulesText, targetCardId: pCre1.instanceId, targetEnteredAt: pCre1.enteredAt },
          { cardId: ray.instanceId, name: ray.name, rulesText: ray.rulesText, targetCardId: 'ai' }
        ]
      }]
    };
    const pausedBreath = resolveScriptedItem(hStack, hStack.stack[0], ctx);
    expect(pausedBreath.handled).toBe(true);
    expect(pausedBreath.state.pendingResolutionChoice?.resumeKey).toBe('spliceChoice');
    expect(pausedBreath.state.pendingSplice?.nextIndex).toBe(2);
    expect(canRestorePendingRequests(pausedBreath.state)).toBe(true);
    // Reject tampered choice label and tampered optionMutations
    expect(canRestorePendingRequests({
      ...pausedBreath.state,
      pendingResolutionChoice: { ...pausedBreath.state.pendingResolutionChoice, labels: ['Tampered'] }
    })).toBe(false);
    expect(canRestorePendingRequests({
      ...pausedBreath.state,
      pendingResolutionChoice: {
        ...pausedBreath.state.pendingResolutionChoice,
        payload: {
          ...pausedBreath.state.pendingResolutionChoice.payload,
          optionMutations: pausedBreath.state.pendingResolutionChoice.payload.optionMutations.map((opt, idx) =>
            idx === 0 ? [{ type: 'CHANGE_LIFE', target: 'ai', amount: -99 }] : opt)
        }
      }
    })).toBe(false);

    const resumedBreath = drain(answerResolutionChoice(pausedBreath.state, 0, ctx));
    expect(resumedBreath.aiLife).toBe(38); // Glacial Ray part ran after human chose Blessed Breath color!
    expect(resumedBreath.pendingSplice).toBeNull();
    expect(names(resumedBreath.playerGraveyard)).toContain('Reach Through Mists');

    // 2) Multi-seat Fell Beast's Shriek spliced onto Opt with human ('player') having 2 creatures (pauses), AI seats auto-pick
    const shrieking = act(
      board('ai', {
        seats: humanSeats,
        aiHand: [opt, shriek, everdream],
        aiManaPool: fullPool,
        playerBattlefield: [pCre1, pCre2],
        ai2Battlefield: [card('Llanowar Elves', 'ai2'), card('Krenko, Mob Boss', 'ai2')],
        ai3Battlefield: [card('Grizzly Bears', 'ai3')],
        aiLibrary: [card('Island', 'ai'), card('Island', 'ai')]
      }),
      'ai',
      {
        type: 'CAST_SPELL',
        cardId: opt.instanceId,
        splices: [
          { cardId: shriek.instanceId },
          { cardId: everdream.instanceId }
        ]
      }
    );
    const pausedShriek = resolveScriptedItem(shrieking, shrieking.stack[0], ctx);
    expect(pausedShriek.handled).toBe(true);
    expect(pausedShriek.state.pendingResolutionChoice?.resumeKey).toBe('eachOpponentTapGoad');
    expect(pausedShriek.state.pendingResolutionChoice?.who).toBe('player');
    expect(canRestorePendingRequests(pausedShriek.state)).toBe(true);
    expect(canRestorePendingRequests({
      ...pausedShriek.state,
      pendingResolutionChoice: { ...pausedShriek.state.pendingResolutionChoice, prompt: 'tampered' }
    })).toBe(false);

    const finishedShriek = drain(answerResolutionChoice(pausedShriek.state, [pCre2.instanceId], ctx));
    expect(finishedShriek.pendingSplice).toBeNull();
    // Human picked Krenko, ai2 & ai3 picked a creature -> tapped and goaded, then Everdream drew a card!
    const liveP2 = finishedShriek.playerBattlefield.find(c => c.instanceId === pCre2.instanceId);
    expect(liveP2.tapped).toBe(true);
    expect(liveP2.goads.some(g => g.controller === 'ai')).toBe(true);
    expect(finishedShriek.aiHand.some(c => c.name === 'Island')).toBe(true);

    // 3) Save/reload round-trip (`toScenario` capture mode & stack `spliced` serialization)
    const savedScenario = toScenario(shrieking);
    expect(savedScenario.stack[0].spliced?.map(sp => sp.name)).toEqual(["Fell Beast's Shriek", 'Everdream']);
    const captured = JSON.parse(JSON.stringify(toScenario(pausedShriek.state, { mode: 'capture' })));
    const { state: reloadedShriek } = await loadScenario(captured);
    expect(reloadedShriek.stack?.[0]?.spliced?.map(sp => sp.name) || reloadedShriek.pendingSplice?.item?.spliced?.map(sp => sp.name)).toEqual(["Fell Beast's Shriek", 'Everdream']);
    const resumedReloaded = drain(answerResolutionChoice(reloadedShriek, [pCre1.instanceId], ctx));
    expect(resumedReloaded.pendingSplice).toBeNull();
    expect(resumedReloaded.playerBattlefield.find(c => c.instanceId === pCre1.instanceId).tapped).toBe(true);
  });

  it('Practice AI (all 3 engine seats) & Gemini prompt support splice end-to-end', () => {
    for (const who of ENGINE) {
      const [foe] = foesOf(who);
      const lava = card('Lava Spike', who);
      const ray = card('Glacial Ray', who);
      const everdream = card('Everdream', who);
      const evermind = card('Evermind', who);
      const draw1 = card('Island', who);

      const s = board(who, {
        [who + 'Hand']: [lava, ray, evermind, everdream],
        [who + 'Battlefield']: [...lands(who, 'Mountain', 3), ...lands(who, 'Island', 3)],
        [who + 'Library']: [draw1],
        [foe + 'Battlefield']: [card('Llanowar Elves', foe)]
      });
      const actions = plan(s, who);
      const cast = actions.find(a => a.type === 'CAST_SPELL');
      expect(cast, `${who} should cast Lava Spike`).toBeTruthy();
      expect(cast.cardId).toBe(lava.instanceId);
      expect(cast.splices?.length).toBeGreaterThan(0);

      const after = drain(act(s, who, cast));
      // Evermind/Glacial Ray/Everdream stayed in hand while resolving their effects
      expect(names(after[who + 'Hand'])).toContain('Evermind');
      expect(names(after[who + 'Graveyard'])).toEqual(['Lava Spike']);
    }

    // Gemini user prompt mentions available splice cards and omits unsupported Overblaze
    const promptState = board('ai', {
      aiHand: [card('Desperate Ritual', 'ai'), card('Overblaze', 'ai'), card("Fell Beast's Shriek", 'ai')],
      aiBattlefield: lands('ai', 'Mountain', 3)
    });
    const prompt = compileGameStatePrompt(promptState, 'balanced');
    expect(prompt).toContain('splice onto Arcane {1}{R}');
    expect(prompt).toContain('splice onto instant or sorcery {2}{U}{R}');
    expect(prompt).not.toContain('"Overblaze": splice');
  });

  it('0.100.1 regressions: splice multi-part UI requests, continuations, libraryEntry deferSpellDisposal, Omniscience+Evermind, host/splice cost reservation, and restoreCastFace', () => {
    // 1) Part 0 (Reach Through Mists) draws a card before Part 1 (Through the Breach) returns cardPick request.
    const reach = card('Reach Through Mists', 'player');
    const breach = card('Through the Breach', 'player');
    const bear = card('Grizzly Bears', 'player');
    const topIsland = card('Island', 'player');
    const p1State = board('player', {
      seats: humanSeats,
      playerHand: [bear],
      playerLibrary: [topIsland],
      stack: [{
        instanceId: 'sp_rtm_breach',
        controller: 'player',
        castBy: 'player',
        castFrom: 'hand',
        card: reach,
        spliced: [{
          cardId: breach.instanceId,
          name: breach.name,
          manaCost: breach.manaCost,
          typeLine: breach.typeLine,
          rulesText: breach.rulesText,
          keywords: breach.keywords
        }]
      }]
    });
    const rtmBreach = resolveScriptedItem(p1State, p1State.stack[0], ctx);
    expect(rtmBreach.handled).toBe(true);
    expect(rtmBreach.requests?.[0]?.type).toBe('cardPick');
    expect(rtmBreach.splicePending?.nextIndex).toBe(2);
    expect(rtmBreach.state).toBeTruthy();
    expect(names(rtmBreach.state.playerHand)).toContain('Island');
    expect(rtmBreach.state.playerLibrary).toHaveLength(0);
    expect(rtmBreach.state.stack).toHaveLength(0);

    // 2) Resuming pendingSplice after Blessed Breath color choice into Through the Breach preserves
    //    the resumed UI request on pendingSplice.request, avoids dropping host disposal, and disposes once done.
    const breath = card('Blessed Breath', 'player');
    const pCre = card('Grizzly Bears', 'player');
    const p2State = board('player', {
      seats: humanSeats,
      playerHand: [bear],
      playerBattlefield: [pCre],
      stack: [{
        instanceId: 'sp_breath_breach',
        controller: 'player',
        castBy: 'player',
        castFrom: 'hand',
        targetCardId: pCre.instanceId,
        targetEnteredAt: pCre.enteredAt,
        card: breath,
        spliced: [{
          cardId: breach.instanceId,
          name: breach.name,
          manaCost: breach.manaCost,
          typeLine: breach.typeLine,
          rulesText: breach.rulesText,
          keywords: breach.keywords
        }]
      }]
    });
    const pausedBb = resolveScriptedItem(p2State, p2State.stack[0], ctx);
    expect(pausedBb.state?.pendingResolutionChoice?.resumeKey).toBe('spliceChoice');
    expect(Array.isArray(pausedBb.state.pendingResolutionChoice.payload.continuations)).toBe(true);

    // 3) applyMutations while parked on spliceChoice queues onto continuations without throwing and flushes on answer.
    const withQueued = applyMutations(pausedBb.state, [{ type: 'CHANGE_LIFE', target: 'ai', amount: -3 }], 'player', ctx);
    expect(withQueued.pendingResolutionChoice?.payload?.continuations).toHaveLength(1);
    const afterBreath = answerResolutionChoice(withQueued, 0, ctx);
    expect(afterBreath.aiLife).toBe(37);
    expect(afterBreath.pendingSplice?.request?.type).toBe('cardPick');
    expect(afterBreath.pendingSplice?.nextIndex).toBe(2);
    expect(hasPendingSlot(afterBreath)).toBe(true);
    expect(canRestorePendingRequests(afterBreath)).toBe(false);
    // While pendingSplice.request is waiting to be consumed by UI, advancePendingSplice is a no-op.
    expect(advancePendingSplice(afterBreath, ctx)).toBe(afterBreath);
    // Once Tabletop consumes `.request` and finishes the cardPick, advancing disposes Blessed Breath cleanly.
    const consumed = { ...afterBreath, pendingSplice: { item: afterBreath.pendingSplice.item, nextIndex: afterBreath.pendingSplice.nextIndex, controller: 'player' } };
    const disposed = advancePendingSplice(consumed, ctx);
    expect(disposed.pendingSplice).toBeNull();
    expect(names(disposed.playerGraveyard)).toContain('Blessed Breath');

    // Also verify applyMutations while parked on eachOpponentTapGoad queues and flushes cleanly.
    const shriek = card("Fell Beast's Shriek", 'ai');
    const opt = card('Opt', 'ai');
    const pCreA = card('Grizzly Bears', 'player');
    const pCreB = card('Llanowar Elves', 'player');
    const shriekCast = act(
      board('ai', {
        seats: humanSeats,
        aiHand: [opt, shriek],
        aiManaPool: fullPool,
        playerBattlefield: [pCreA, pCreB],
        aiLibrary: [card('Island', 'ai')]
      }),
      'ai',
      { type: 'CAST_SPELL', cardId: opt.instanceId, splices: [{ cardId: shriek.instanceId }] }
    );
    const pausedTapGoad = resolveScriptedItem(shriekCast, shriekCast.stack[0], ctx);
    expect(pausedTapGoad.state?.pendingResolutionChoice?.resumeKey).toBe('eachOpponentTapGoad');
    expect(Array.isArray(pausedTapGoad.state.pendingResolutionChoice.payload.continuations)).toBe(true);
    const tapGoadQueued = applyMutations(pausedTapGoad.state, [{ type: 'CHANGE_LIFE', target: 'ai2', amount: -2 }], 'ai', ctx);
    expect(tapGoadQueued.pendingResolutionChoice?.payload?.continuations).toHaveLength(1);
    const afterTapGoad = answerResolutionChoice(tapGoadQueued, [pCreA.instanceId], ctx);
    expect(afterTapGoad.ai2Life).toBe(38);

    // 4) entryTransactionContext and completeLibraryEntry respect deferSpellDisposal and advance pendingSplice.
    expect(entryTransactionContext({ deferSpellDisposal: true, rebound: true })).toEqual({ deferSpellDisposal: true, rebound: true });
    const kodama = card("Kodama's Reach", 'player');
    const everdream = card('Everdream', 'player');
    const libForest = card('Forest', 'player');
    const libIsland = card('Island', 'player');
    const spliceItem = {
      instanceId: 'sp_kodama_ever',
      controller: 'player',
      card: kodama,
      spliced: [{
        cardId: everdream.instanceId,
        name: everdream.name,
        manaCost: everdream.manaCost,
        typeLine: everdream.typeLine,
        rulesText: everdream.rulesText,
        keywords: everdream.keywords
      }]
    };
    const searchDone = completeLibraryEntry(
      board('player', {
        seats: humanSeats,
        playerLibrary: [libForest, libIsland],
        pendingSplice: { item: spliceItem, nextIndex: 1, controller: 'player' }
      }),
      {
        controller: 'player',
        assignments: { battlefield: [libForest] },
        newLibrary: [libIsland],
        request: {
          card: kodama,
          newStack: [],
          slotConfig: [{ id: 'battlefield', tapped: true }],
          deferSpellDisposal: true
        }
      },
      ctx
    );
    expect(searchDone.pendingSplice).toBeNull();
    expect(names(searchDone.playerHand)).toContain('Island'); // Everdream spliced part resolved!
    expect(searchDone.playerGraveyard.filter(c => c.name === "Kodama's Reach")).toHaveLength(1);

    // 5) canCastNow allows Evermind from hand under Omniscience (canCastFree), blocks without.
    const evermind = card('Evermind', 'player');
    const omni = {
      instanceId: 'p_omniscience',
      owner: 'player',
      name: 'Omniscience',
      manaCost: '{7}{U}{U}{U}',
      cmc: 10,
      typeLine: 'Enchantment',
      rulesText: 'You may cast spells from your hand without paying their mana costs.',
      keywords: [],
      tapped: false,
      counters: {}
    };
    expect(canCastNow(evermind, board('player', { playerHand: [evermind] }), 'player').ok).toBe(false);
    expect(canCastNow(evermind, board('player', { playerHand: [evermind], playerBattlefield: [omni] }), 'player').ok).toBe(true);

    // 6) aiValidation and aiExecutor reject double-spending a permanent across host additional cost + splice cost.
    const sacHost = {
      ...card('Reach Through Mists', 'ai'),
      rulesText: 'As an additional cost to cast this spell, sacrifice a creature.\nDraw a card.'
    };
    const veil = card('Veil of Secrecy', 'ai');
    const blueCre1 = {
      ...card('Grizzly Bears', 'ai'),
      name: 'Coral Merfolk',
      manaCost: '{1}{U}',
      colors: ['U'],
      color: 'U',
      typeLine: 'Creature — Merfolk'
    };
    const blueCre2 = { ...blueCre1, instanceId: 'ai_merfolk_2' };
    const oneBlueState = board('ai', {
      aiHand: [sacHost, veil],
      aiBattlefield: [blueCre1, ...lands('ai', 'Island', 3)],
      aiLibrary: [card('Island', 'ai')]
    });
    const doubleSpendAction = {
      type: 'CAST_SPELL',
      cardId: sacHost.instanceId,
      sacrificeIds: [blueCre1.instanceId],
      splices: [{ cardId: veil.instanceId, targetCardId: blueCre1.instanceId, returnIds: [blueCre1.instanceId] }]
    };
    expect(validate(oneBlueState, 'ai', doubleSpendAction).ok).toBe(false);
    const blockedExec = applyAiAction(oneBlueState, doubleSpendAction, ctx);
    expect(blockedExec.state.stack).toHaveLength(0);
    expect((blockedExec.notes || []).join('\n')).toMatch(/\[Validator\] Blocked/);

    // With 2 distinct blue creatures, sacrificing one for host and returning the other for Veil of Secrecy succeeds.
    const twoBlueState = board('ai', {
      aiHand: [sacHost, veil],
      aiBattlefield: [blueCre1, blueCre2, ...lands('ai', 'Island', 3)],
      aiLibrary: [card('Island', 'ai')]
    });
    const legalAction = {
      type: 'CAST_SPELL',
      cardId: sacHost.instanceId,
      sacrificeIds: [blueCre1.instanceId],
      splices: [{ cardId: veil.instanceId, targetCardId: blueCre2.instanceId, returnIds: [blueCre2.instanceId] }]
    };
    // Target is distinct from returned creature? Wait: returnIds takes blueCre2, target blueCre2 would still be on battlefield during target step (CR 601.2c before 601.2h)!
    expect(validate(twoBlueState, 'ai', legalAction).ok).toBe(true);
    const okExec = applyAiAction(twoBlueState, legalAction, ctx);
    expect(okExec.state.stack).toHaveLength(1);
    expect(names(okExec.state.aiGraveyard)).toContain('Coral Merfolk');
    expect(names(okExec.state.aiHand)).toContain('Coral Merfolk');

    // 7) restoreCastFace and withoutReturnCastStamps strip `spliced`.
    const stamped = { ...reach, spliced: [{ name: 'Glacial Ray' }] };
    expect(restoreCastFace(stamped).spliced).toBeUndefined();
    expect(withoutReturnCastStamps(stamped).spliced).toBeUndefined();
  });
});
