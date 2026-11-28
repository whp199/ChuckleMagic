// EDHREC cluster 550 — partner commanders, companions, draft-only lines and
// two cast conditions. Lines about building the deck, and about when and for
// how much a spell is cast: two partners share the command zone (CR 702.124),
// a companion and a draft instruction never apply at this table, a spell is
// cast only while its controller is being attacked, and a spell costs less
// for the target it was given. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-partners-550.json';
import sieges from './fixtures/edhrec-sieges-544.json';
import { declareAttackers } from '../attackers';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { chooseZoneTriggerTarget } from '../zoneTargets';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { commanderEntries, commanderIdentity } from '../commandZone';
import { resolveCombatDamageStep } from '../combatDamage';
import { lossReasonOf } from '../elimination';
import { commanderReturnChoices } from '../commanderReturn';
import {
  backgroundPair, canLeadDeck, commandPair, pairRefusal, partnerAbility, partnerAbilities, isTimeLordDoctor,
  secondCommanderChoices, secondCommanderLabel, takesSecondCommander
} from '../commanderPermission';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';
import { initializeGameFromSeats } from '../../services/gameEngine';
import { commandersOf, podStartPayload, normalizePodConfig } from '../../services/podSetup';
import { declaredSecondCommander, findCommanders } from '../../services/deckImport';
import { declaredCommanders } from '../../services/decklist';
import { effectiveCost, hasCostModifier } from '../statics';
import { targetDiscountOf } from '../targetDiscount';
import { printedCastTimingProblem } from '../castingTiming';
import { canCastNow, getManaProduction } from '../../services/rules';
import { companionLine, draftOnlyLine, draftMemoryClause } from '../deckLines';
import { matchEffect } from '../effects';
import { parseManaCost } from '../../services/rules';
import { admitCard } from '../../services/hangoutConstraints';
import { createRoom, roomReducer, act as roomAct } from '../../services/hangoutRoom';
import { deckLegality, deckText, ruleZeroAsk } from '../../services/deckRules';
import { compileHangoutPrompt } from '../../services/hangoutAi';
import { actionsFor } from '../../components/hangout/cardActions';
import { issuesByWeight } from '../../components/hangout/deckBenchModel';
import { ruleZeroView, seatWord } from '../../components/hangout/briefModel';
import { ruleZeroOf } from '../../components/hangout/useHangoutRoom';

const siegeCard = (name, owner) => ({ ...sieges.cards.find(c => c.name.split(" // ")[0] === name), instanceId: `${owner}_pt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, tapped: false });
let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_pt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const lines = s => (s.logHistory || []).join('\n');
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const plan = (s, who) => generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai')).filter(a => a.type !== 'PASS_PHASE');
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));

const TYMNA = 'Tymna the Weaver', THRASIOS = 'Thrasios, Triton Hero';
const PIPPIN = 'Pippin, Warden of Isengard', MERRY = 'Merry, Warden of Isengard';
const filler = owner => Array.from({ length: 98 }, () => card('Island', owner));
const partnerSeats = (pair = [TYMNA, THRASIOS], kind = 'ai') => initializeGameFromSeats({ pod: { seats: SEATS.map(id => ({ id, kind,
  deck: [...pair.map(n => card(n, id)), ...filler(id)], commanders: pair.map(n => card(n, id)) })) } });
const entry = (s, seat, name) => commanderEntries(s[seat + 'CommandZone']).find(e => e.commander.name === name);
const castCommander = (s, seat, name) => {
  const action = { type: 'CAST_SPELL', cardId: entry(s, seat, name).commander.instanceId };
  expect(validate(s, seat, action).ok).toBe(true);
  return act(s, seat, action);
};

describe('Partner pairs: Partner, Partner with, Partner—<group>, Doctor\'s companion (EDHREC cluster 550)', () => {
  it('reads each partner ability off its own line, the reminder text set aside, and pairs only the same ability', () => {
    const c = n => card(n, 'ai');
    expect([TYMNA, PIPPIN, 'Donatello, the Brains', 'Wernog, Rider\'s Chaplain', 'K-9, Mark I', 'Grizzly Bears'].map(n => partnerAbility(c(n)))).toEqual([
      { kind: 'partner' }, { kind: 'with', name: MERRY }, { kind: 'group', group: 'Character select' }, { kind: 'group', group: 'Friends forever' }, { kind: 'companion' }, null]);
    expect(commandPair(c(TYMNA), c(THRASIOS))).toBe(true);
    expect(commandPair(c(PIPPIN), c(MERRY))).toBe(true);
    expect(commandPair(c(MERRY), c(PIPPIN))).toBe(true);
    expect(commandPair(c('Brallin, Skyshark Rider'), c('Shabraz, the Skyshark'))).toBe(true);
    expect(commandPair(c('Donatello, the Brains'), c('Raphael, the Muscle'))).toBe(true);
    expect(commandPair(c('Wernog, Rider\'s Chaplain'), c('Bjorna, Nightfall Alchemist'))).toBe(true);
    // 702.124m — a companion beside a legendary Time Lord Doctor, either way round.
    expect(isTimeLordDoctor(c('The Fourteenth Doctor'))).toBe(true);
    expect(commandPair(c('K-9, Mark I'), c('The Fourteenth Doctor'))).toBe(true);
    expect(commandPair(c('The Tenth Doctor'), c('Barbara Wright'))).toBe(true);
    // Different partner abilities do not pair, nor does "Partner with" with anyone but its name.
    expect([[TYMNA, 'Donatello, the Brains'], [PIPPIN, THRASIOS], [PIPPIN, 'Shabraz, the Skyshark'], ['Donatello, the Brains', 'Wernog, Rider\'s Chaplain'],
      ['K-9, Mark I', 'Barbara Wright'], ['K-9, Mark I', TYMNA], ['The Fourteenth Doctor', 'The Tenth Doctor'], [TYMNA, 'Isamaru, Hound of Konda'], [TYMNA, TYMNA]]
      .map(([a, b]) => commandPair(c(a), c(b)))).toEqual([false, false, false, false, false, false, false, false, false]);
    // A Background pair is exactly what it was.
    expect(commandPair(c('Abdel Adrian, Gorion\'s Ward'), c('Haunted One'))).toBe(backgroundPair(c('Abdel Adrian, Gorion\'s Ward'), c('Haunted One')));
    expect(commandPair(c(TYMNA), c('Haunted One'))).toBe(false);
  });

  it('says in one sentence why a pair may not share the command zone', () => {
    const c = n => card(n, 'ai');
    expect(pairRefusal(c(TYMNA), c(THRASIOS))).toBeNull();
    expect(pairRefusal(c(PIPPIN), c(THRASIOS))).toBe('Pippin, Warden of Isengard partners only with Merry, Warden of Isengard.');
    expect(pairRefusal(c(TYMNA), c('Donatello, the Brains'))).toBe('Tymna the Weaver has partner and Donatello, the Brains has Partner—Character select — only the same partner ability pairs.');
    expect(pairRefusal(c('Isamaru, Hound of Konda'), c(TYMNA))).toBe('Isamaru, Hound of Konda has no partner ability, so it leads alone.');
    expect(pairRefusal(c(TYMNA), c('Isamaru, Hound of Konda'))).toBe('Isamaru, Hound of Konda has no partner ability.');
    expect(pairRefusal(c('K-9, Mark I'), c(TYMNA))).toBe('K-9, Mark I is a Doctor\'s companion — it stands beside a Time Lord Doctor, and Tymna the Weaver is not one.');
    expect(pairRefusal(c(TYMNA), c('Grizzly Bears'))).toBe('Grizzly Bears cannot be a commander.');
    expect(pairRefusal(c(TYMNA), c('Haunted One'))).toBe('Tymna the Weaver does not choose a Background.');
  });

  // Review: a card may print two partner abilities (Amy Pond: "Partner with Rory Williams" and "Doctor's companion").
  it('reads every partner line of a card: Amy Pond pairs with Rory Williams and with a Time Lord Doctor, either way round', () => {
    const c = n => card(n, 'ai');
    const [amy, rory, doctor] = ['Amy Pond', 'Rory Williams', 'The Tenth Doctor'].map(c);
    expect(partnerAbilities(amy)).toEqual([{ kind: 'with', name: 'Rory Williams' }, { kind: 'companion' }]);
    expect(partnerAbility(amy)).toEqual({ kind: 'with', name: 'Rory Williams' });
    expect([commandPair(amy, rory), commandPair(rory, amy), commandPair(doctor, amy), commandPair(amy, doctor)]).toEqual([true, true, true, true]);
    expect([pairRefusal(doctor, amy), pairRefusal(amy, doctor)]).toEqual([null, null]);
    expect(names(secondCommanderChoices([amy, rory, doctor, c(TYMNA)], doctor))).toEqual(['Amy Pond']);
    expect(names(secondCommanderChoices([amy, rory, doctor, c(TYMNA)], amy)).sort()).toEqual(['Rory Williams', 'The Tenth Doctor']);
    // Rory prints no Doctor's companion line; a plain partner pairs with neither of Amy's abilities.
    expect([commandPair(rory, doctor), commandPair(doctor, rory), commandPair(amy, c(TYMNA)), commandPair(c(TYMNA), amy)]).toEqual([false, false, false, false]);
    expect(pairRefusal(doctor, rory)).toBe('Rory Williams is not a Doctor\'s companion.');
    expect(pairRefusal(amy, c(TYMNA))).toBe('Amy Pond partners only with Rory Williams or a Time Lord Doctor.');
    expect(pairRefusal(c(TYMNA), amy)).toBe('Amy Pond partners only with Rory Williams or a Time Lord Doctor.');
    expect(pairRefusal(amy, c('Isamaru, Hound of Konda'))).toBe('Amy Pond partners only with Rory Williams or a Time Lord Doctor.');
    // Her trigger is still the search for Rory.
    expect(compileAbilities(amy).find(a => a.keyword === 'partnerWith').effects[0].filter.exactName).toBe('Rory Williams');
  });

  it('offers the second seat to every commander that takes one, labelled by what it holds', () => {
    const deck = [TYMNA, THRASIOS, THRASIOS, PIPPIN, MERRY, 'Grizzly Bears', 'Haunted One', 'The Fourteenth Doctor', 'K-9, Mark I'].map(n => card(n, 'ai'));
    expect(names(secondCommanderChoices(deck, deck[0]))).toEqual([THRASIOS]);
    expect(names(secondCommanderChoices(deck, deck[3]))).toEqual([MERRY]);
    expect(names(secondCommanderChoices(deck, deck[7]))).toEqual(['K-9, Mark I']);
    expect([TYMNA, 'The Fourteenth Doctor', 'Abdel Adrian, Gorion\'s Ward', 'Isamaru, Hound of Konda'].map(n => [takesSecondCommander(card(n, 'ai')), secondCommanderLabel(card(n, 'ai'))]))
      .toEqual([[true, 'Partner'], [true, 'Partner'], [true, 'Background'], [false, 'Partner']]);
    expect(canLeadDeck(card(THRASIOS, 'ai'))).toBe(true);
  });

  it.each(SEATS)('%s begins with both partners in the command zone, the identity their union, and a 98-card library', seat => {
    const s = partnerSeats();
    const both = commanderEntries(s[seat + 'CommandZone']);
    expect(both.map(e => e.commander.name)).toEqual([TYMNA, THRASIOS]);
    expect(both.every(e => e.inZone && e.taxCount === 0 && e.commander.isCommander && e.commander.owner === seat)).toBe(true);
    expect(commanderIdentity(s[seat + 'CommandZone'])).toEqual(['W', 'U', 'B', 'G']);
    expect(s[seat + 'Library'].length + s[seat + 'Hand'].length).toBe(98);
    expect([...s[seat + 'Library'], ...s[seat + 'Hand']].some(c => [TYMNA, THRASIOS].includes(c.name))).toBe(false);
  });

  it('refuses two creatures that do not pair, and a third commander', () => {
    const seat = (pair) => ({ pod: { seats: [{ id: 'player', commanders: pair.map(n => card(n, 'player')), deck: pair.map(n => card(n, 'player')) }, { id: 'ai' }] } });
    expect(() => initializeGameFromSeats(seat([TYMNA, PIPPIN]))).toThrow(/partner/);
    expect(() => initializeGameFromSeats(seat([TYMNA, THRASIOS, 'Bjorna, Nightfall Alchemist']))).toThrow();
    expect(() => commandersOf({ deck: [card(TYMNA, 'ai'), card(PIPPIN, 'ai')], commanderName: TYMNA, backgroundName: PIPPIN })).toThrow(/partner/);
    expect(names(commandersOf({ deck: [card(TYMNA, 'ai'), card(THRASIOS, 'ai')], commanderName: TYMNA, backgroundName: THRASIOS }))).toEqual([TYMNA, THRASIOS]);
  });

  it('seats a pod whose seats name a partner, through the programmatic entry', () => {
    const pod = normalizePodConfig({ seats: [{ id: 'player', commanderName: TYMNA, backgroundName: THRASIOS }, { id: 'ai' }, { id: 'ai2', personaId: 'liliana' }] });
    const record = id => ({ deck: [card(TYMNA, id), card(THRASIOS, id), ...filler(id)], commanderName: TYMNA, backgroundName: THRASIOS });
    const s = initializeGameFromSeats(podStartPayload(pod, Object.fromEntries(pod.seats.map(x => [x.id, record(x.id)]))));
    expect(names(commanderEntries(s.ai2CommandZone).map(e => e.commander))).toEqual([TYMNA, THRASIOS]);
  });

  it.each(ENGINE)('%s casts each partner from the command zone with its own tax; each deals its own commander damage', seat => {
    let s = { ...partnerSeats(), mulliganPhase: false, currentPhase: 'main1', activePlayer: seat, priorityPlayer: seat };
    s = { ...s, [seat + 'ManaPool']: { W: 9, U: 9, B: 9, R: 0, G: 9, C: 9 }, [seat + 'Hand']: [] };
    s = drain(castCommander(s, seat, THRASIOS));
    expect([entry(s, seat, THRASIOS).inZone, entry(s, seat, THRASIOS).taxCount, entry(s, seat, TYMNA).taxCount]).toEqual([false, 1, 0]);
    s = drain(castCommander(s, seat, TYMNA));
    expect(names(s[seat + 'Battlefield']).sort()).toEqual([THRASIOS, TYMNA]);
    expect(s[seat + 'Battlefield'].every(c => c.isCommander)).toBe(true);
    // Both attack one opponent: each commander's damage is its own count (CR 903.10a).
    const foe = SEATS.find(x => x !== seat);
    const attacking = s[seat + 'Battlefield'].map(c => ({ ...c, attacking: true, attackingPlayer: foe, blockedBy: [] }));
    const hit = resolveCombatDamageStep({ ...s, [seat + 'Battlefield']: attacking, currentPhase: 'combatDamage', attackersDeclared: true, blocksDeclared: true, blockTriggersFired: true,
      blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])) }, {}, ctx);
    const row = hit.commanderDamage[foe];
    expect(attacking.map(c => row[c.instanceId]).sort()).toEqual([1, 2]);
    expect(lossReasonOf({ ...hit, commanderDamage: { ...hit.commanderDamage, [foe]: { [attacking[0].instanceId]: 20, [attacking[1].instanceId]: 20 } } }, foe)).toBeNull();
  });

  it('two partners that die together are two separate returns for the human', () => {
    let s = { ...partnerSeats(), mulliganPhase: false };
    s = { ...s, seats: human(s, 'player').seats };
    const ids = commanderEntries(s.playerCommandZone).map(e => e.commander);
    s = { ...s, playerBattlefield: ids.map(c => ({ ...c })), playerCommandZone: { ...s.playerCommandZone, inZone: false, additional: s.playerCommandZone.additional.map(e => ({ ...e, inZone: false })) } };
    s = applyMutations(s, ids.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' })), 'player');
    expect(commanderReturnChoices(s).map(c => c.card.name).sort()).toEqual([THRASIOS, TYMNA]);
  });

  it('reads "Partner with" as its trigger too: a targeted player\'s search for the named card (CR 702.124j)', () => {
    const ab = compileAbilities(card(PIPPIN, 'ai')).find(a => a.keyword === 'partnerWith');
    expect(ab).toMatchObject({ kind: 'triggered', trigger: 'When this creature enters',
      effects: [{ kind: 'search', filter: { any: true, exactName: MERRY }, destination: 'hand', amount: 1, who: 'targetPlayer', optional: true }] });
    expect(compileAbilities(card('Brallin, Skyshark Rider', 'ai')).find(a => a.keyword === 'partnerWith').effects[0].filter.exactName).toBe('Shabraz, the Skyshark');
    expect(compileAbilities(card(TYMNA, 'ai')).some(a => a.keyword === 'partnerWith')).toBe(false);
  });

  it.each(ENGINE)('%s: Pippin enters, the seat names itself, and finds Merry — not the Bears — then shuffles', who => {
    const pippin = card(PIPPIN, who);
    let s = board(who, { [who + 'Hand']: [pippin], [who + 'Library']: [card('Grizzly Bears', who), card(MERRY, who), card('Island', who)] });
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: pippin.instanceId, to: 'battlefield' }], who, ctx);
    expect(s.stack.map(i => [i.card.ability?.keyword, i.targetCardId])).toEqual([['partnerWith', who]]);
    const done = drain(s);
    expect([names(done[who + 'Hand']), names(done[who + 'Library']).sort(), done.stack, fallback(done)]).toEqual([[MERRY], ['Grizzly Bears', 'Island'], [], false]);
  });

  it.each(ENGINE)('%s: outside the family too — Alisaie Leveilleur finds Alphinaud; the planeswalker Will Kenrith finds Rowan Kenrith', who => {
    for (const [arriving, partner] of [['Alisaie Leveilleur', 'Alphinaud Leveilleur'], ['Will Kenrith', 'Rowan Kenrith']]) {
      const c = card(arriving, who, /Kenrith/.test(arriving) ? { counters: { loyalty: 4 } } : {});
      let s = board(who, { [who + 'Hand']: [c], [who + 'Library']: [card('Grizzly Bears', who), card(partner, who)] });
      s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield' }], who, ctx);
      expect(s.stack.map(i => i.card.ability?.keyword), arriving).toEqual(['partnerWith']);
      const done = drain(s);
      expect([names(done[who + 'Hand']), names(done[who + 'Library']), fallback(done)], arriving).toEqual([[partner], ['Grizzly Bears'], false]);
    }
  });

  it.each(ENGINE)('%s: Brallin enters with no Shabraz in the library: nothing is found, and the library is shuffled', who => {
    const brallin = card('Brallin, Skyshark Rider', who);
    let s = board(who, { [who + 'Hand']: [brallin], [who + 'Library']: [card('Grizzly Bears', who), card(MERRY, who)] });
    s = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: brallin.instanceId, to: 'battlefield' }], who, ctx));
    expect([names(s[who + 'Hand']), s[who + 'Library'].length, fallback(s)]).toEqual([[], 2, false]);
    expect(lines(s)).toMatch(/no legal card to find/);
  });

  // Review: CR 702.124j — "search their library for a card named [name], reveal it, put it into their hand".
  it.each(ENGINE)('%s: the card Pippin finds is revealed — that card and nothing else of the library — and nothing is revealed when none is found', who => {
    const pippin = card(PIPPIN, who);
    let s = board(who, { [who + 'Hand']: [pippin], [who + 'Library']: [card('Grizzly Bears', who), card(MERRY, who), card('Island', who)] });
    const done = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: pippin.instanceId, to: 'battlefield' }], who, ctx));
    const reveals = done.logHistory.filter(l => /\breveals?\b/i.test(l));
    expect(reveals).toEqual([expect.stringMatching(new RegExp(`reveals "${MERRY}" from their library\\.$`))]);
    expect(lines(done)).not.toMatch(/Grizzly Bears|Island/);
    const brallin = card('Brallin, Skyshark Rider', who);
    s = board(who, { [who + 'Hand']: [brallin], [who + 'Library']: [card('Grizzly Bears', who)] });
    expect(lines(drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: brallin.instanceId, to: 'battlefield' }], who, ctx)))).not.toMatch(/\breveals?\b/i);
  });

  it('the human aims Pippin\'s trigger at a player, and searches for Merry when it is aimed at them', () => {
    const pippin = card(PIPPIN, 'player');
    let s = board('player', { playerHand: [pippin], playerLibrary: [card('Grizzly Bears', 'player'), card(MERRY, 'player')] });
    s = { ...s, seats: human(s, 'player').seats };
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: pippin.instanceId, to: 'battlefield' }], 'player', ctx);
    expect(s.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: PIPPIN });
    const aimed = chooseZoneTriggerTarget(s, 'player');
    expect(aimed.pendingZoneTarget).toBeFalsy();
    const r = resolveScriptedItem(aimed, aimed.stack.at(-1), ctx);
    expect(r.requests?.[0]).toMatchObject({ type: 'search', who: 'player', optional: true, reveal: true, cardFilter: { exactName: MERRY }, slotConfig: [{ id: 'hand' }] });
  });

  it('a list that names two partners seats both; two partners that only open a list are not guessed', () => {
    const deck = [card(TYMNA, 'ai'), card(THRASIOS, 'ai'), card('Grizzly Bears', 'ai')];
    const named = declaredCommanders(`1 ${TYMNA} *CMDR*\n1 ${THRASIOS} *CMDR*\n1 Grizzly Bears`);
    expect(named).toEqual([TYMNA, THRASIOS]);
    expect(declaredSecondCommander(deck, named)).toBe(THRASIOS);
    expect(declaredSecondCommander(deck, [])).toBe('');
    expect(declaredSecondCommander(deck, [TYMNA])).toBe('');
    expect(declaredSecondCommander([card(TYMNA, 'ai'), card(PIPPIN, 'ai')], [TYMNA, PIPPIN])).toBe('');
    expect(names(findCommanders(deck, named))).toEqual([TYMNA, THRASIOS]);
  });

  it.each(ENGINE)('%s practice seat plays a partner it can afford from the command zone', seat => {
    let s = { ...partnerSeats(), mulliganPhase: false, currentPhase: 'main1', activePlayer: seat, priorityPlayer: seat };
    s = { ...s, [seat + 'Hand']: [], [seat + 'Battlefield']: [...lands(seat, 'Island', 2), card('Forest', seat)] };
    const actions = plan(s, seat);
    expect(actions.some(a => a.type === 'CAST_SPELL' && a.cardId === entry(s, seat, THRASIOS).commander.instanceId)).toBe(true);
  });
});

describe('Brew Night: the second seat takes a partner (EDHREC cluster 550)', () => {
  const cat = name => ({ ...fixture.cards.find(c => c.name === name), id: `cat-${name}`, frontName: name, legalCommander: 'legal', known: { legality: true } });
  const play = (room, ...actions) => actions.reduce((state, a) => roomReducer(state, a), room);
  const table = (...cards) => play(createRoom({ id: 'room-550', seed: 7, guests: ['liliana'], now: '2026-11-27T20:00:00.000Z' }), roomAct.cardsLearn({ cards }));
  const [tymna, thrasios, pippin, isamaru] = [TYMNA, THRASIOS, PIPPIN, 'Isamaru, Hound of Konda'].map(cat);

  it('stands Thrasios beside Tymna — outside her colours, it brings its own — and refuses a creature that does not pair, with the reason', () => {
    const led = play(table(tymna, thrasios, pippin, isamaru), roomAct.deckCrown({ cardId: tymna.id }));
    expect(admitCard(thrasios, led, { as: 'background' }).ok).toBe(true);
    expect(admitCard(thrasios, led).code).toBe('identity');
    expect(admitCard(pippin, led, { as: 'background' })).toMatchObject({ ok: false, code: 'not-a-background',
      reason: 'Pippin, Warden of Isengard partners only with Merry, Warden of Isengard.' });
    const paired = play(led, roomAct.deckBackground({ cardId: thrasios.id }));
    expect(paired.deck.backgroundId).toBe(thrasios.id);
    expect(admitCard(thrasios, paired, { as: 'background' }).reason).toBe('Thrasios, Triton Hero is already standing beside the commander.');
    expect(deckLegality(paired).issues.some(i => i.code === 'background')).toBe(false);
    // The list names both, so the importer seats both.
    expect(deckText(paired).split('\n').slice(0, 2)).toEqual([`1 ${TYMNA} *CMDR*`, `1 ${THRASIOS} *CMDR*`]);
    // A new commander that does not pair sends the partner to the Maybe board, with the reason.
    const crowned = play(paired, roomAct.deckCrown({ cardId: isamaru.id }));
    expect(crowned.deck.backgroundId).toBe(null);
    expect(crowned.maybe.find(m => m.cardId === thrasios.id)?.reason).toBe('Isamaru, Hound of Konda has no partner ability, so it leads alone.');
  });

  it('Brew Night and the pod setup take Amy Pond beside a Time Lord Doctor — her second partner line', () => {
    const [doctor, amy] = ['The Tenth Doctor', 'Amy Pond'].map(cat);
    const led = play(table(doctor, amy), roomAct.deckCrown({ cardId: doctor.id }));
    expect(admitCard(amy, led, { as: 'background' }).ok).toBe(true);
    expect(play(led, roomAct.deckBackground({ cardId: amy.id })).deck.backgroundId).toBe(amy.id);
    expect(names(commandersOf({ deck: [card('The Tenth Doctor', 'ai'), card('Amy Pond', 'ai')], commanderName: 'The Tenth Doctor', backgroundName: 'Amy Pond' }))).toEqual(['The Tenth Doctor', 'Amy Pond']);
  });

  // Review: crowning the card that already stands beside the commander is a swap.
  const seats = room => ({ cmd: room.deck.commanderId, bg: room.deck.backgroundId, maybe: room.maybe.map(m => m.cardId) });
  it('crowning the partner beside the commander swaps the two — directly, or by a guest\'s crown offer the player takes — and one Undo restores the pair', () => {
    const paired = play(table(tymna, thrasios), roomAct.deckCrown({ cardId: tymna.id }), roomAct.deckBackground({ cardId: thrasios.id }));
    const direct = play(paired, roomAct.deckCrown({ cardId: thrasios.id }));
    expect(seats(direct)).toEqual({ cmd: thrasios.id, bg: tymna.id, maybe: [] });
    expect(deckText(direct).split('\n').slice(0, 2)).toEqual([`1 ${THRASIOS} *CMDR*`, `1 ${TYMNA} *CMDR*`]);
    const offered = play(paired, roomAct.offersPost({ offers: [{ id: 'o1', by: 'liliana', kind: 'crown', cardId: thrasios.id }] }));
    const taken = play(offered, roomAct.offerTake({ offerId: 'o1' }));
    expect(seats(taken)).toEqual({ cmd: thrasios.id, bg: tymna.id, maybe: [] });
    expect(seats(play(direct, roomAct.deckUndo()))).toEqual(seats(paired));
  });

  it('under Rule 0 a Background crowned from beside its commander leads, the old commander benched, and it is not left on the Maybe board', () => {
    const [abdel, haunted] = ['Abdel Adrian, Gorion\'s Ward', 'Haunted One'].map(cat);
    const paired = play(table(abdel, haunted), roomAct.ruleZero({ on: true }), roomAct.deckCrown({ cardId: abdel.id }), roomAct.deckBackground({ cardId: haunted.id }));
    expect(seats(paired)).toEqual({ cmd: abdel.id, bg: haunted.id, maybe: [] });
    const crowned = play(paired, roomAct.deckCrown({ cardId: haunted.id }));
    expect(seats(crowned)).toEqual({ cmd: haunted.id, bg: null, maybe: [abdel.id] });
    expect(crowned.maybe[0].reason).toBe('Led the deck before Haunted One.');
    expect(seats(play(crowned, roomAct.deckUndo()))).toEqual(seats(paired));
  });

  // Review: a partner in the second seat is called a partner wherever the player or a guest reads it.
  it('calls a seated partner a partner — its tile, the Rule 0 ask, a guest\'s prompt, the fix for a bad pair — and a Background exactly as before', () => {
    const paired = play(table(tymna, thrasios, isamaru), roomAct.deckCrown({ cardId: tymna.id }), roomAct.deckBackground({ cardId: thrasios.id }));
    const tile = actionsFor(thrasios, paired, {});
    expect([tile.stateNote, tile.actions.map(a => [a.label, a.title])]).toEqual(['the deck’s partner', [['Remove', 'Send the partner away']]]);
    expect(compileHangoutPrompt(paired, 'liliana', {})).toContain(`Commander: ${TYMNA} {1}{W}{B}, with the partner ${THRASIOS} — colour identity`);
    const banned = { ...thrasios, legalCommander: 'banned' };
    const ruled = play(table(tymna, banned), roomAct.ruleZero({ on: true }), roomAct.deckCrown({ cardId: tymna.id }), roomAct.deckBackground({ cardId: banned.id }));
    expect(ruleZeroAsk(ruled).split('\n')[1]).toBe(`Partner: ${THRASIOS} — banned in Commander.`);
    const view = ruleZeroView(ruleZeroOf(ruled));
    expect(view.cards.map(c => seatWord(c.slot, c.partner))).toEqual(['Partner']);
    // A pair that does not stand (a saved night's commander that leads alone) is fixed the way a partner is.
    const unpaired = { ...paired, deck: { ...paired.deck, commanderId: isamaru.id } };
    const bad = deckLegality(unpaired).issues.find(i => i.code === 'background');
    expect(issuesByWeight({ issues: [bad], lights: { legality: 'bad' } }).blocking[0].fix).toBe('Send the partner away, or choose another.');
    // A Background reads as it did in 0.97.0.
    const [abdel, haunted] = ['Abdel Adrian, Gorion\'s Ward', 'Haunted One'].map(cat);
    const bg = play(table(abdel, haunted), roomAct.deckCrown({ cardId: abdel.id }), roomAct.deckBackground({ cardId: haunted.id }));
    const bgTile = actionsFor(haunted, bg, {});
    expect([bgTile.stateNote, bgTile.actions.map(a => [a.label, a.title])]).toEqual(['the deck’s Background', [['Remove', 'Send the Background away']]]);
    expect(compileHangoutPrompt(bg, 'liliana', {})).toContain(', with the Background Haunted One — colour identity');
    expect([seatWord('background'), seatWord('commander'), seatWord('main')]).toEqual(['Background', 'Commander', '']);
    expect(issuesByWeight({ issues: [{ code: 'background', light: 'legality', text: 'x' }], lights: { legality: 'bad' } }).blocking[0].fix).toBe('Send the Background away, or choose another.');
  });
});

describe('"This spell costs {N} less to cast if it targets <kind>" (EDHREC cluster 550)', () => {
  const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
  const price = (s, spell, who, selection) => { const c = effectiveCost(spell, parseManaCost(spell.manaCost), s, who, selection); return [c.generic, Object.entries(c.pips).filter(([, n]) => n).map(([k, n]) => k.repeat(n)).join('')]; };
  const cast = (s, who, c, action) => act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...action });
  const line = n => card(n, 'ai').rulesText.split('\n').find(l => /less to cast if it targets/.test(l));

  it('reads the kind whole, and refuses a kind it does not read', () => {
    expect(targetDiscountOf(line('Price of Fame'))).toMatchObject({ amount: 2, kind: { adjectives: ['legendary'], noun: 'creature', control: null } });
    expect(targetDiscountOf(line('Savage Stomp'))).toMatchObject({ amount: 2, kind: { noun: 'subtype', subtypes: ['Dinosaur'], control: 'you' } });
    expect(targetDiscountOf(line('Titanic Brawl'))).toMatchObject({ amount: 1, kind: { noun: 'creature', control: 'you', plusCounter: true } });
    expect(targetDiscountOf(line('Luminous Rebuke'))).toMatchObject({ amount: 3, kind: { adjectives: ['tapped'], noun: 'creature' } });
    expect(targetDiscountOf(line('Mystical Dispute'))).toMatchObject({ amount: 2, kind: { adjectives: ['blue'], noun: 'spell' } });
    expect(targetDiscountOf('This spell costs {1} less to cast if it targets an attacking or tapped creature.')).toMatchObject({ kind: { either: ['attacking', 'tapped'] } });
    // A card in a graveyard (Revoke Demise) is picked as the spell resolves, so no target earns its discount: refused.
    expect(targetDiscountOf('This spell costs {2} less to cast if it targets a creature card with mana value 3 or less.')).toBeNull();
    // Not read: a spell aimed at what a spell targets, a creature dealt damage, a coloured discount.
    expect([line('Not of This World'), 'This spell costs {3} less to cast if it targets a creature that was dealt damage this turn.',
      'This spell costs {1}{U} less to cast if it targets an instant or sorcery spell.', 'This spell costs {2} less to cast if it targets a tapped spell.'].map(targetDiscountOf)).toEqual([null, null, null, null]);
    expect(hasCostModifier({ rulesText: line('Price of Fame') })).toBe(true);
    expect(compileAbilities(card('Price of Fame', 'ai')).map(a => a.kind === 'property' ? a.property : a.effects[0].kind)).toEqual(['selfCostReduction', 'destroy', 'surveil']);
  });

  it('prices the spell from its targets: the discount for any target of the kind, none for another or none chosen', () => {
    const who = 'ai', foe = 'ai2';
    const isamaru = card('Isamaru, Hound of Konda', foe), wurm = card('Craw Wurm', foe), tapped = card('Hill Giant', foe, { tapped: true });
    const s = board(who, { [foe + 'Battlefield']: [isamaru, wurm, tapped] });
    const fame = card('Price of Fame', who), rebuke = card('Luminous Rebuke', who);
    expect([price(s, fame, who, { targetCardId: isamaru.instanceId }), price(s, fame, who, { targetCardId: wurm.instanceId }), price(s, fame, who, {})])
      .toEqual([[1, 'B'], [3, 'B'], [3, 'B']]);
    expect([price(s, rebuke, who, { targetCardId: tapped.instanceId }), price(s, rebuke, who, { targetCardId: wurm.instanceId })]).toEqual([[1, 'W'], [4, 'W']]);
    // Before targets are chosen, the cheaper price is open while a target of the kind is at the table.
    expect([price(s, fame, who, null), price(board(who, { [foe + 'Battlefield']: [wurm] }), fame, who, null)]).toEqual([[1, 'B'], [3, 'B']]);
    // Titanic Brawl: either target; the seat's own creature with a +1/+1 counter.
    const brawl = card('Titanic Brawl', who), grown = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } }), bare = card('Grizzly Bears', who);
    const fight = board(who, { [who + 'Battlefield']: [grown, bare], [foe + 'Battlefield']: [wurm, card('Grizzly Bears', foe, { counters: { '+1/+1': 2 } })] });
    expect([price(fight, brawl, who, { targetCardIds: [grown.instanceId, wurm.instanceId] }), price(fight, brawl, who, { targetCardIds: [bare.instanceId, wurm.instanceId] }),
      price(fight, brawl, who, { targetCardIds: [bare.instanceId, fight[foe + 'Battlefield'][1].instanceId] })]).toEqual([[0, 'G'], [1, 'G'], [1, 'G']]);
    // Mystical Dispute: a blue spell on the stack.
    const blue = { instanceId: 'st_blue', card: card('Counterspell', foe), controller: foe }, red = { instanceId: 'st_red', card: card('Lightning Bolt', foe), controller: foe };
    const dispute = card('Mystical Dispute', who), stacked = board(who, { stack: [red, blue] });
    expect([price(stacked, dispute, who, { targetCardId: 'st_blue' }), price(stacked, dispute, who, { targetCardId: 'st_red' })]).toEqual([[0, 'U'], [2, 'U']]);
  });

  it.each(ENGINE)('%s: Price of Fame on {1}{B} destroys the legendary Isamaru, paid in full; aimed at the Craw Wurm it is refused', who => {
    const foe = SEATS.find(x => x !== who);
    const isamaru = card('Isamaru, Hound of Konda', foe), wurm = card('Craw Wurm', foe), fame = card('Price of Fame', who);
    const s = board(who, { [who + 'Hand']: [fame], [who + 'ManaPool']: pool({ B: 1, C: 1 }), [foe + 'Battlefield']: [isamaru, wurm], [who + 'Library']: lands(who, 'Swamp', 3) });
    const refused = cast(s, who, fame, { targetCardId: wurm.instanceId });
    expect([refused.stack.length, names(refused[who + 'Hand']), refused[who + 'ManaPool'].B]).toEqual([0, ['Price of Fame'], 1]);
    const done = drain(cast(s, who, fame, { targetCardId: isamaru.instanceId }));
    expect([names(done[foe + 'Graveyard']), names(done[foe + 'Battlefield']), done[who + 'ManaPool'].B + done[who + 'ManaPool'].C, fallback(done)]).toEqual([['Isamaru, Hound of Konda'], ['Craw Wurm'], 0, false]);
  });

  it.each(ENGINE)('%s: attacked by a Craw Wurm and Isamaru, the practice seat with two Swamps removes the legend it can pay for, not the bigger Wurm', who => {
    const foe = SEATS.find(x => x !== who);
    const isamaru = card('Isamaru, Hound of Konda', foe, { attacking: true, attackingPlayer: who }), wurm = card('Craw Wurm', foe, { attacking: true, attackingPlayer: who });
    const fame = card('Price of Fame', who);
    const s = board(foe, { priorityPlayer: who, currentPhase: 'declareAttackers', attackersDeclared: true, [who + 'Hand']: [fame],
      [who + 'Battlefield']: lands(who, 'Swamp', 2), [foe + 'Battlefield']: [wurm, isamaru] });
    const respond = st => (generateDummyResponse(viewFor(st, who)).actions || []).map(a => swapAction(a, who, 'ai')).find(a => a.type === 'CAST_SPELL');
    const planned = respond(s);
    expect(planned).toMatchObject({ cardId: fame.instanceId, targetCardId: isamaru.instanceId });
    expect(validate(s, who, planned).ok).toBe(true);
    const done = drain(act(s, who, planned));
    expect([names(done[foe + 'Graveyard']), done[who + 'Battlefield'].every(c => c.tapped), fallback(done)]).toEqual([['Isamaru, Hound of Konda'], true, false]);
    // With four Swamps it takes the Wurm, at full price.
    expect(respond({ ...s, [who + 'Battlefield']: lands(who, 'Swamp', 4) })).toMatchObject({ targetCardId: wurm.instanceId });
  });

  // Review: an engine seat proposes a discounted cast only where it can pay the price its target sets.
  const casts = (s, who, response) => {
    const view = viewFor(s, who);
    const planned = ((response ? generateDummyResponse(view) : generateDummyActions(view)).actions || []).filter(a => a.type === 'CAST_SPELL');
    return planned.map(a => { const r = applyAiAction(view, a, ctx); return { targetCardId: a.targetCardId ?? a.targetCardIds?.[0], notes: (r.notes || []).filter(n => /\[Validator\] Blocked/.test(n)), stacked: r.state.stack.length }; });
  };
  it.each(ENGINE)('%s: a counter with a target discount is proposed only when the spell it aims at earns it — Mystical Dispute, Out of Air', who => {
    const foe = SEATS.find(x => x !== who);
    const bolt = { instanceId: 'r', card: card('Lightning Bolt', foe), controller: foe, targetCardId: who };
    const at = (stack, hand, islands) => board(foe, { priorityPlayer: who, stack, [who + 'Hand']: [hand], [who + 'Battlefield']: lands(who, 'Island', islands) });
    // A blue spell under the red one, or the seat's own blue spell: neither is the top, so neither is a discount.
    expect(casts(at([{ instanceId: 'b', card: card('Counterspell', foe), controller: foe }, bolt], card('Mystical Dispute', who), 1), who, true)).toEqual([]);
    expect(casts(at([{ instanceId: 'b', card: card('Counterspell', who), controller: who }, bolt], card('Mystical Dispute', who), 1), who, true)).toEqual([]);
    expect(casts(at([{ instanceId: 'w', card: card('Craw Wurm', foe), controller: foe }, bolt], card('Out of Air', who), 2), who, true)).toEqual([]);
    // Aimed where it earns the discount, it is cast and paid.
    expect(casts(at([bolt, { instanceId: 'b', card: card('Counterspell', foe), controller: foe }], card('Mystical Dispute', who), 1), who, true))
      .toEqual([{ targetCardId: 'b', notes: [], stacked: 3 }]);
    expect(casts(at([bolt, { instanceId: 'w', card: card('Craw Wurm', foe), controller: foe }], card('Out of Air', who), 2), who, true))
      .toEqual([{ targetCardId: 'w', notes: [], stacked: 3 }]);
  });

  it.each(ENGINE)('%s: an Aura and a reanimation spell with a target discount are aimed where the seat can pay — Swampsnare Trap, Revoke Demise', who => {
    const foe = SEATS.find(x => x !== who);
    const angel = card('Serra Angel', foe), dreadmaw = card('Colossal Dreadmaw', foe);
    const snare = board(who, { [who + 'Hand']: [card('Swampsnare Trap', who)], [who + 'Battlefield']: lands(who, 'Swamp', 2), [foe + 'Battlefield']: [angel, dreadmaw] });
    expect(casts(snare, who, false)).toEqual([{ targetCardId: angel.instanceId, notes: [], stacked: 1 }]);
    // Revoke Demise picks its card as it resolves, so its discount is refused: three Swamps cast nothing, five cast it in full.
    const bears = card('Grizzly Bears', who), maw = card('Colossal Dreadmaw', who);
    const demise = (n, over) => board(who, { [who + 'Hand']: [card('Revoke Demise', who)], [who + 'Battlefield']: lands(who, 'Swamp', n), ...over });
    expect(casts(demise(3, { [who + 'Graveyard']: [maw, bears] }), who, false)).toEqual([]);
    expect(casts(demise(3, { [who + 'Graveyard']: [maw], [foe + 'Graveyard']: [card('Grizzly Bears', foe)] }), who, false)).toEqual([]);
    expect(casts(demise(5, { [who + 'Graveyard']: [maw, bears] }), who, false).map(c => [c.notes, c.stacked])).toEqual([[[], 1]]);
  });

  it('the human pays {W}{1} for Luminous Rebuke at a tapped creature, the price the payment prompt is given', () => {
    const tapped = card('Hill Giant', 'ai', { tapped: true }), rebuke = card('Luminous Rebuke', 'player');
    let s = board('player', { playerHand: [rebuke], playerManaPool: pool({ W: 1, C: 1 }), aiBattlefield: [tapped, card('Craw Wurm', 'ai')] });
    s = { ...s, seats: human(s, 'player').seats };
    expect(price(s, rebuke, 'player', { targetCardId: tapped.instanceId })).toEqual([1, 'W']);
    const done = drain(cast(s, 'player', rebuke, { targetCardId: tapped.instanceId }));
    expect([names(done.aiGraveyard), done.playerManaPool.W + done.playerManaPool.C, fallback(done)]).toEqual([['Hill Giant'], 0, false]);
  });
});

describe('"Cast this spell only during the declare attackers step and only if you\'ve been attacked this step." (EDHREC cluster 550)', () => {
  const attackedBy = (who, foe, over = {}, target = { attackingPlayer: who }) => board(foe, { priorityPlayer: who, currentPhase: 'declareAttackers', attackersDeclared: true,
    [foe + 'Battlefield']: [card('Craw Wurm', foe, { attacking: true, ...target })], ...over });

  it('reads it as a cast restriction, not a line that resolves', () => {
    expect(compileAbilities(card('Heavy Fog', 'ai')).map(a => a.kind === 'property' ? a.property : a.effects[0].kind)).toEqual(['castTiming', 'combatShield']);
    expect(compileAbilities(card('Tears of Rage', 'ai'))[0]).toMatchObject({ kind: 'property', property: 'castTiming' });
  });

  it('is open only in the declare attackers step, and only to a player a creature attacks, or whose planeswalker it attacks', () => {
    const fog = card('Heavy Fog', 'ai');
    expect(printedCastTimingProblem(fog, board('ai2', { currentPhase: 'main1' }), 'ai')).toBe("Cast this spell only during the declare attackers step and only if you've been attacked this step.");
    expect(printedCastTimingProblem(fog, attackedBy('ai', 'ai2', { currentPhase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])) }), 'ai')).toMatch(/only during the declare attackers step/);
    expect(printedCastTimingProblem(fog, attackedBy('ai', 'ai2'), 'ai')).toBeNull();
    expect(printedCastTimingProblem(fog, attackedBy('ai3', 'ai2'), 'ai')).toBe("Cast this spell only if you've been attacked this step.");
    const walker = { ...card('Grizzly Bears', 'ai'), name: 'A Walker', typeLine: 'Legendary Planeswalker — Test', instanceId: 'ai_walker' };
    expect(printedCastTimingProblem(fog, attackedBy('ai', 'ai2', { aiBattlefield: [walker] }, { attackingWalkerId: 'ai_walker' }), 'ai')).toBeNull();
    // Tears of Rage asks only for the step.
    expect(printedCastTimingProblem(card('Tears of Rage', 'ai'), attackedBy('ai3', 'ai2'), 'ai')).toBeNull();
    expect(printedCastTimingProblem(card('Tears of Rage', 'ai'), board('ai', { currentPhase: 'main1' }), 'ai')).toBe('Cast this spell only during the declare attackers step.');
  });

  it.each(ENGINE)('%s, attacked by a Craw Wurm, casts Heavy Fog in the declare attackers step and takes no damage; in its main phase it may not', who => {
    const foe = SEATS.find(x => x !== who), fog = card('Heavy Fog', who);
    const mana = { [who + 'Hand']: [fog], [who + 'Battlefield']: lands(who, 'Forest', 2) };
    expect(validate(board(who, mana), who, { type: 'CAST_SPELL', cardId: fog.instanceId }).ok).toBe(false);
    const s = attackedBy(who, foe, mana);
    expect(validate(s, who, { type: 'CAST_SPELL', cardId: fog.instanceId }).ok).toBe(true);
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: fog.instanceId }));
    expect([names(done[who + 'Graveyard']), done.stack]).toEqual([['Heavy Fog'], []]);
    const hit = resolveCombatDamageStep({ ...done, currentPhase: 'combatDamage', blocksDeclared: true, blockTriggersFired: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])),
      [foe + 'Battlefield']: done[foe + 'Battlefield'].map(c => ({ ...c, blockedBy: [] })) }, {}, ctx);
    expect([hit[who + 'Life'], fallback(hit)]).toEqual([40, false]);
  });

  // Review: "you've been attacked this step" is past tense — it stays true once the attacker has left combat.
  it.each(ENGINE)('%s was attacked this step though its attacker has left combat or died; a later combat, or a battle it protects, is no attack on it', who => {
    const foe = SEATS.find(x => x !== who), third = SEATS.find(x => x !== who && x !== foe);
    const fog = card('Heavy Fog', who), wurm = card('Craw Wurm', foe);
    const declare = (s, entries) => ({ ...declareAttackers({ ...s, currentPhase: 'declareAttackers' }, foe, entries, ctx).state, priorityPlayer: who });
    const hit = declare(board(foe, { [foe + 'Battlefield']: [wurm] }), [{ cardId: wurm.instanceId, defender: who }]);
    expect(printedCastTimingProblem(fog, hit, who)).toBeNull();
    const left = { ...hit, [foe + 'Battlefield']: hit[foe + 'Battlefield'].map(c => ({ ...c, attacking: false, attackingPlayer: undefined })) };
    expect([printedCastTimingProblem(fog, left, who), printedCastTimingProblem(fog, { ...hit, [foe + 'Battlefield']: [] }, who),
      printedCastTimingProblem(fog, JSON.parse(JSON.stringify(left)), who)]).toEqual([null, null, null]);
    expect(printedCastTimingProblem(card('Heavy Fog', third), left, third)).toBe("Cast this spell only if you've been attacked this step.");
    // An additional combat this turn asks afresh, and so does the next turn.
    expect(printedCastTimingProblem(fog, { ...left, combatOrdinal: (left.combatOrdinal || 1) + 1 }, who)).toBe("Cast this spell only if you've been attacked this step.");
    expect(printedCastTimingProblem(fog, { ...left, turnNumber: (left.turnNumber || 1) + 4 }, who)).toBe("Cast this spell only if you've been attacked this step.");
    // A planeswalker the caster controls, attacked and then left alone, counts; a battle the caster protects does not.
    const will = card('Will Kenrith', who, { counters: { loyalty: 4 } });
    const walked = declare(board(foe, { [foe + 'Battlefield']: [wurm], [who + 'Battlefield']: [will] }), [{ cardId: wurm.instanceId, walkerId: will.instanceId, defender: who }]);
    expect(printedCastTimingProblem(fog, { ...walked, [foe + 'Battlefield']: [] }, who)).toBeNull();
    const zendikar = { ...siegeCard('Invasion of Zendikar', third), counters: { defense: 3 }, protector: who };
    const sieged = declare(board(foe, { [foe + 'Battlefield']: [wurm], [third + 'Battlefield']: [zendikar] }), [{ cardId: wurm.instanceId, walkerId: zendikar.instanceId, defender: who }]);
    expect(sieged[foe + "Battlefield"].find(c => c.instanceId === wurm.instanceId), sieged.logHistory.slice(-3).join(" | ")).toMatchObject({ attacking: true, attackingWalkerId: zendikar.instanceId });
    expect(printedCastTimingProblem(fog, sieged, who)).toBe("Cast this spell only if you've been attacked this step.");
  });

  // Review: an engine seat asks through its own view of the table (mirror.js),
  // where the record's seats must be its own: attacked with the attacker gone
  // it may cast, and a seat that was not attacked while another was may not.
  it.each(ENGINE)('%s, asking through its own view, may cast Heavy Fog after its attacker has gone — and may not when another player was the one attacked', who => {
    const foe = SEATS.find(x => x !== who), other = SEATS.find(x => x !== who && x !== foe);
    const fog = card('Heavy Fog', who), wurm = card('Craw Wurm', foe);
    const gone = victim => {
      const s = declareAttackers({ ...board(foe, { [foe + 'Battlefield']: [wurm], [who + 'Hand']: [fog], [who + 'Battlefield']: lands(who, 'Forest', 2) }), currentPhase: 'declareAttackers' }, foe, [{ cardId: wurm.instanceId, defender: victim }], ctx).state;
      return { ...s, priorityPlayer: who, [foe + 'Battlefield']: [] };
    };
    const cast = { type: 'CAST_SPELL', cardId: fog.instanceId, side: who };
    const hit = gone(who);
    expect(hit.attackedThisStep.attackedSeats).toEqual([who]);
    expect(viewFor(hit, who).attackedThisStep.attackedSeats).toEqual(['ai']);
    expect(validate(hit, who, cast).ok, JSON.stringify(validate(hit, who, cast))).toBe(true);
    const done = act(hit, who, cast);
    expect([names(done.stack.map(i => i.card)), fallback(done)]).toEqual([['Heavy Fog'], false]);
    const spared = gone(other);
    expect(validate(spared, who, cast)).toMatchObject({ ok: false });
    expect(names(act(spared, who, cast).stack.map(i => i.card))).toEqual([]);
  });

  it('the human may cast Deep Wood when attacked, and is told why not when another player is', () => {
    const wood = card('Deep Wood', 'player');
    const open = attackedBy('player', 'ai', { playerHand: [wood], playerBattlefield: lands('player', 'Forest', 2) });
    expect(canCastNow(wood, { ...open, seats: human(open, 'player').seats }, 'player').ok).toBe(true);
    const shut = attackedBy('ai2', 'ai', { playerHand: [wood], playerBattlefield: lands('player', 'Forest', 2) });
    expect(canCastNow(wood, { ...shut, seats: human(shut, 'player').seats }, 'player')).toEqual({ ok: false, reason: "Cast this spell only if you've been attacked this step." });
  });
});

describe('Companion — <condition> (EDHREC cluster 550)', () => {
  const companions = ['Lurrus of the Dream-Den', 'Jegantha, the Wellspring', 'Zirda, the Dawnwaker'];
  it('reads the line as a deck-building condition that never applies here — no sideboard, nothing outside the game (CR 702.139)', () => {
    for (const name of companions) expect(companionLine(card(name, 'ai').rulesText.split('\n')[0]), name).toBe(true);
    expect(companionLine('Lifelink')).toBe(false);
    expect(companionLine("Companion's tears")).toBe(false);
    // The rest of Lurrus reads as it always did.
    expect(compileAbilities(card('Lurrus of the Dream-Den', 'ai')).filter(a => a.confidence !== 'unparsed').length).toBeGreaterThan(0);
  });

  it.each(ENGINE)('%s leads with Lurrus: it is cast from the command zone as the creature it is', seat => {
    let s = initializeGameFromSeats({ pod: { seats: SEATS.map(id => ({ id, kind: 'ai', deck: [card('Lurrus of the Dream-Den', id), ...filler(id)], commanders: [card('Lurrus of the Dream-Den', id)] })) } });
    s = { ...s, mulliganPhase: false, currentPhase: 'main1', activePlayer: seat, priorityPlayer: seat, [seat + 'Hand']: [], [seat + 'ManaPool']: { W: 1, U: 0, B: 1, R: 0, G: 0, C: 2 } };
    s = drain(castCommander(s, seat, 'Lurrus of the Dream-Den'));
    expect([names(s[seat + 'Battlefield']), s[seat + 'Battlefield'][0].isCommander, fallback(s)]).toEqual([['Lurrus of the Dream-Den'], true, false]);
  });

  it.each(ENGINE)('%s casts Jegantha from its hand as an ordinary creature of the ninety-nine', who => {
    const jegantha = card('Jegantha, the Wellspring', who);
    const s = board(who, { [who + 'Hand']: [jegantha], [who + 'ManaPool']: { W: 0, U: 0, B: 0, R: 1, G: 1, C: 3 } });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: jegantha.instanceId }));
    expect([names(done[who + 'Battlefield']), fallback(done)]).toEqual([['Jegantha, the Wellspring'], false]);
  });
});

describe('Draft-matters lines on Conspiracy cards (EDHREC cluster 550)', () => {
  const firstLine = n => card(n, 'ai').rulesText.split('\n')[0];
  it('reads the pure draft instructions as lines that do nothing outside a draft', () => {
    expect(['Canal Dredger', 'Cogwork Librarian', 'Paliano, the High City'].map(n => draftOnlyLine(firstLine(n)))).toEqual([true, true, true]);
    expect(draftOnlyLine(card('Canal Dredger', 'ai').rulesText.split('\n')[1])).toBe(true);
    expect(draftOnlyLine(card('Cogwork Librarian', 'ai').rulesText.split('\n')[1])).toBe(true);
    // Not a draft line: the tap ability, and a reveal line followed by something else.
    expect(draftOnlyLine(card('Canal Dredger', 'ai').rulesText.split('\n')[2])).toBe(false);
    expect(draftOnlyLine('Reveal this card as you draft it. Draw a card.')).toBe(false);
  });

  it('refuses what reads what a draft noted or chose: nothing was drafted, so nothing was', () => {
    const paliano = card('Paliano, the High City', 'ai'), regicide = card('Regicide', 'ai');
    expect(draftMemoryClause(paliano.rulesText.split('\n')[1], paliano)).toBe(true);
    expect(draftMemoryClause(regicide.rulesText.split('\n')[1], regicide)).toBe(true);
    expect(draftMemoryClause('Destroy target creature.', regicide)).toBe(false);
    // Paliano taps for nothing; Regicide is no registry entry's and its spell is unread.
    expect(getManaProduction(paliano)).toBeNull();
    expect(matchEffect(regicide)).toBeNull();
    expect(compileAbilities(regicide).every(a => a.confidence === 'unparsed')).toBe(true);
  });

  it.each(ENGINE)('%s: Canal Dredger is a creature whose tap ability still works — its draft lines did nothing', who => {
    const dredger = card('Canal Dredger', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [dredger], [who + 'Graveyard']: [bears], [who + 'Library']: [card('Island', who)] });
    const ability = compileAbilities(dredger).find(a => a.kind === 'activated');
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: dredger.instanceId, abilityId: ability.id, targetCardId: bears.instanceId }));
    expect([names(done[who + 'Library']), done[who + 'Graveyard'], fallback(done)]).toEqual([['Island', 'Grizzly Bears'], [], false]);
  });
});
