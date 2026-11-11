// EDHREC cluster 546 — two kinds of two-faced card that are not transforming
// double-faced permanents. A flip card (Champions of Kamigawa, CR 710) turns
// upside down for good: the same object with its counters, its other half's
// name, type line, text, power and toughness, its colour and mana cost kept,
// and the unflipped card again in every other zone. A prepare card's creature
// becomes prepared — by entering, by a trigger, by an activation — and offers
// a copy of the spell on its other face. One describe per turning line or
// card, each on the real card; then the lines of the half it turns into.
// Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-prepared-546.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, activatableAbilities } from '../abilities';
import { validateCosts } from '../abilityCosts';
import { applyAiAction } from '../aiExecutor';
import { declareAttackers } from '../attackers';
import { resolveCombatDamageStep } from '../combatDamage';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { runStateBasedActions } from '../sba';
import { computeStatics, effectiveStats } from '../statics';
import { canFlip, flipFace, flipPermanent } from '../transform';
import { announceZoneTargets, chooseZoneTriggerTarget } from '../zoneTargets';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { progressPhase } from '../../services/gameEngine';
import { hasKeywordWithStatics } from '../../services/rules';
import { toScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name.split(' // ')[0] === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_pf_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
// The flip card with its other half up, as a permanent that has flipped.
const flipped = (name, owner, extra = {}) => ({ ...flipFace(card(name, owner)), ...extra });
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingZoneTarget && !n.pendingPlayerChoice && !n.pendingDiscardRequest; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const cast = (s, who, c, extra = {}) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));
const ENGINE = SEATS.filter(s => s !== 'player');
const after = who => SEATS[(SEATS.indexOf(who) + 1) % SEATS.length];
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const logged = (s, re) => s.logHistory.some(l => re.test(l));
const fallback = s => logged(s, /\[Enactor\]|\[Validator\]|Could not resolve/);
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield']).find(c => c.instanceId === id);
const many = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', Array.from({ length: 8 }, () => card('Forest', seat))])), ...over });
// `who`'s end step (or upkeep, beginning of combat …), from the step before it, with the step's triggers raised.
const toStep = (s, step) => { let n = s; for (let i = 0; i < 14 && n.currentPhase !== step; i++) n = progressPhase(n); expect(n.currentPhase).toBe(step); return beginPhaseTriggers(n, ctx); };
const endStep = s => toStep({ ...s, currentPhase: 'main2' }, 'end');
const ability = (c, re) => compileAbilities(c).find(a => re.test(a.raw || ''));
const activate = (c, re) => ({ type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: ability(c, re).id });
const fire = (s, who, c, re, extra = {}) => drain(act(s, who, { ...activate(c, re), ...extra }));
// What a permanent is now: its name, type line and printed power/toughness.
const face = c => [c.name, c.typeLine, c.power ?? null, c.toughness ?? null];
const copies = (s, who) => (s[who + 'Exile'] || []).filter(c => c.preparedFrom);
// The practice seat's turn plan, from `who`'s chair.
const plan = (s, who) => generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai')).filter(a => a.type !== 'PASS_PHASE');
// `who` attacks `foe` with `attackers`: the declaration, its triggers on the stack.
const attack = (s, who, foe, attackers) => { const d = declareAttackers({ ...s, currentPhase: 'declareAttackers', combatOrdinal: (s.combatOrdinal || 0) + 1 }, who, attackers.map(c => ({ cardId: c.instanceId, defender: foe })), ctx); expect(d.refused).toEqual([]); return d.state; };
// The combat damage step of the attack already declared, its triggers on the stack.
const strike = s => resolveCombatDamageStep({ ...s, currentPhase: 'combatDamage', attackersDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])) }, {}, ctx);
const aura = (owner, host, n) => ({ ...card('Grizzly Bears', owner), name: `Test Aura ${n}`, typeLine: 'Enchantment — Aura', rulesText: 'Enchant creature', power: null, toughness: null, attachedTo: host.instanceId });

describe('flip cards: what a flip is (EDHREC cluster 546, CR 710)', () => {
  it('reads each flip as an effect of the card that prints it: a state trigger, a rider behind a count, an offer, a return flipped', () => {
    expect(ability(card('Rune-Tail, Kitsune Ascendant', 'ai'), /30 or more life/)).toMatchObject({ kind: 'triggered', trigger: 'When you have 30 or more life', effects: [{ kind: 'flipSelf', subjectName: 'Rune-Tail' }], confidence: 'parsed' });
    expect(ability(card('Budoka Gardener', 'ai'), /ten or more lands/).effects).toMatchObject([{ kind: 'putLandFromHand', optional: true },
      { kind: 'conditional', live: true, condition: { filter: 'land', min: 10 }, then: [{ kind: 'flipSelf' }] }]);
    expect(ability(card('Nezumi Graverobber', 'ai'), /that graveyard/).effects[1]).toMatchObject({ kind: 'conditional', live: true, condition: { kind: 'thatGraveyardEmpty' }, then: [{ kind: 'flipSelf' }] });
    expect(ability(card('Nezumi Shortfang', 'ai'), /no cards in hand/).effects[1]).toMatchObject({ kind: 'conditional', live: true, condition: { kind: 'thatPlayerEmptyHand' }, then: [{ kind: 'flipSelf' }] });
    expect(ability(card('Sasaya, Orochi Ascendant', 'ai'), /Reveal your hand/)).toMatchObject({ kind: 'activated', costs: [{ kind: 'revealHand' }],
      effects: [{ kind: 'conditional', live: true, condition: { kind: 'handLandsAtLeast', min: 7 }, then: [{ kind: 'flipSelf', subjectName: 'Sasaya' }] }] });
    expect(ability(card('Callow Jushi', 'ai'), /you may flip it/)).toMatchObject({ trigger: 'At the beginning of the end step',
      interveningIf: { kind: 'boardTrigger', condition: 'sourceCounters', params: { min: 2, counterType: 'ki' } }, effects: [{ kind: 'flipSelf', optional: true }] });
    expect(ability(card('Kitsune Mystic', 'ai'), /two or more Auras/).interveningIf).toEqual({ kind: 'boardTrigger', condition: 'sourceAurasAtLeast', params: { min: 2 } });
    expect(ability(card('Homura, Human Ascendant', 'ai'), /flipped/)).toMatchObject({ trigger: 'When Homura dies', effects: [{ kind: 'returnDepartedSelf', flipped: true }] });
    expect(ability(card('Student of Elements', 'ai'), /has flying/)).toMatchObject({ trigger: 'When this creature has flying', effects: [{ kind: 'flipSelf', subjectName: 'it' }] });
  });

  it('refuses a flip on a card that is not a flip card, by another card\'s name, and a coin', () => {
    const tail = card('Rune-Tail, Kitsune Ascendant', 'ai');
    const unread = c => compileAbilities(c).flatMap(a => a.effects || []).map(e => e.kind);
    expect(unread({ ...tail, layout: 'normal', cardFaces: undefined })).toEqual(['unparsed']);
    expect(unread({ ...tail, rulesText: 'When you have 30 or more life, flip Kuon.' })).toEqual(['unparsed']);
    expect(unread({ ...card('Grizzly Bears', 'ai'), rulesText: 'When this creature dies, return it to the battlefield flipped.' })).toEqual(['unparsed']);
    expect(compileAbilities({ ...card('Grizzly Bears', 'ai'), rulesText: '{T}: Flip a coin.' })[0].effects[0].kind).toBe('coinFlip');
  });

  it('a flipped permanent is the same object: the other half\'s name, type, text and stats; its cost, colour, counters and damage kept; and it never flips back', () => {
    const gardener = card('Budoka Gardener', 'ai', { counters: { '+1/+1': 2 }, damageMarked: 1, tapped: true });
    const dokai = flipFace(gardener);
    expect(face(gardener)).toEqual(['Budoka Gardener // Dokai, Weaver of Life', 'Creature — Human Monk', '2', '1']);
    expect(face(dokai)).toEqual(['Dokai, Weaver of Life', 'Legendary Creature — Human Monk', '3', '3']);
    expect([dokai.instanceId, dokai.enteredAt, dokai.manaCost, dokai.cmc, dokai.colors, dokai.counters, dokai.damageMarked, dokai.tapped, dokai.isLegendary, dokai.flipped])
      .toEqual([gardener.instanceId, gardener.enteredAt, '{1}{G}', 2, ['G'], { '+1/+1': 2 }, 1, true, true, true]);
    expect(dokai.rulesText).toBe('{4}{G}{G}, {T}: Create an X/X green Elemental creature token, where X is the number of lands you control.');
    expect([canFlip(gardener), canFlip(dokai), flipFace(dokai), flipPermanent(dokai)]).toEqual([true, false, null, dokai]);
    const s = table('ai', { aiBattlefield: [dokai] });
    expect(applyMutations(s, [{ type: 'FLIP', cardId: dokai.instanceId }], 'ai', ctx).aiBattlefield[0]).toEqual(dokai);
    // A flip aimed at the object that printed it leaves a later one with the same id alone.
    expect(live(applyMutations(table('ai', { aiBattlefield: [gardener] }), [{ type: 'FLIP', cardId: gardener.instanceId, enteredAt: gardener.enteredAt + 1 }], 'ai', ctx), gardener.instanceId).flipped).toBeUndefined();
  });

  it.each(ENGINE)('%s: a flipped permanent that leaves the battlefield is the unflipped card in a hand, a graveyard and exile, and enters unflipped again', who => {
    for (const to of ['hand', 'graveyard', 'exile']) {
      const dokai = flipped('Budoka Gardener', who, { counters: { '+1/+1': 2 } });
      const gone = applyMutations(table(who, { [who + 'Battlefield']: [dokai] }), [{ type: 'MOVE_CARD', cardId: dokai.instanceId, to }], who, ctx);
      const [left] = gone[who + { hand: 'Hand', graveyard: 'Graveyard', exile: 'Exile' }[to]];
      expect([...face(left), left.flipped, left.flipFront]).toEqual(['Budoka Gardener // Dokai, Weaver of Life', 'Creature — Human Monk', '2', '1', undefined, undefined]);
      const back = applyMutations(gone, [{ type: 'MOVE_CARD', cardId: dokai.instanceId, to: 'battlefield', controller: who }], who, ctx);
      expect([...face(back[who + 'Battlefield'][0]), canFlip(back[who + 'Battlefield'][0])]).toEqual(['Budoka Gardener // Dokai, Weaver of Life', 'Creature — Human Monk', '2', '1', true]);
    }
  });

  it('a scenario names a flipped permanent by its unflipped card, marked flipped; a seat sees it from its own chair', () => {
    const dokai = flipped('Budoka Gardener', 'ai2', { counters: { '+1/+1': 1 } });
    const s = table('ai2', { ai2Battlefield: [dokai] });
    expect(toScenario(s).ai2.battlefield).toEqual([{ name: 'Budoka Gardener // Dokai, Weaver of Life', flipped: true, counters: { '+1/+1': 1 }, enteredAt: dokai.enteredAt }]);
    expect(fromView(viewFor(s, 'ai2'), 'ai2')).toEqual(s);
    expect(viewFor(s, 'ai2').aiBattlefield[0]).toMatchObject({ name: 'Dokai, Weaver of Life', flipped: true });
  });
});

describe('Rune-Tail, Kitsune Ascendant // Rune-Tail\'s Essence (EDHREC cluster 546)', () => {
  it.each(ENGINE)('%s: at 30 life the state trigger goes on the stack once and flips it; the Essence prevents all damage to its controller\'s creatures', who => {
    const tail = card('Rune-Tail, Kitsune Ascendant', who, { counters: { '+1/+1': 1 } }), bears = card('Grizzly Bears', who), foe = after(who);
    const low = runStateBasedActions(table(who, { [who + 'Battlefield']: [tail, bears], [who + 'Life']: 29 }), ctx);
    expect([low.stack.length, face(live(low, tail.instanceId))[0]]).toEqual([0, 'Rune-Tail, Kitsune Ascendant // Rune-Tail\'s Essence']);
    const raised = runStateBasedActions({ ...low, [who + 'Life']: 30 }, ctx);
    expect(names(raised.stack.map(i => i.card))).toEqual(['Rune-Tail, Kitsune Ascendant // Rune-Tail\'s Essence State Trigger']);
    expect(runStateBasedActions(raised, ctx).stack).toHaveLength(1);
    const done = drain(raised), essence = live(done, tail.instanceId);
    expect([...face(essence), essence.counters, done.stack.length, fallback(done)]).toEqual(['Rune-Tail\'s Essence', 'Legendary Enchantment', null, null, { '+1/+1': 1 }, 0, false]);
    expect(logged(done, /^\[Flip\] "Rune-Tail, Kitsune Ascendant" flips into "Rune-Tail's Essence"\.$/)).toBe(true);
    // No longer a creature with that trigger: nothing more is raised at 40 life.
    expect(runStateBasedActions(done, ctx).stack).toHaveLength(0);
    const bolt = card('Lightning Bolt', foe);
    const shot = cast({ ...done, activePlayer: foe, priorityPlayer: foe, [foe + 'Hand']: [bolt], [foe + 'ManaPool']: pool({ R: 1 }) }, foe, bolt, { targetCardId: bears.instanceId });
    expect([live(shot, bears.instanceId)?.damageMarked || 0, names(shot[who + 'Graveyard'])]).toEqual([0, []]);
  });

  it('a Rune-Tail that left before its trigger resolved is not flipped where it went', () => {
    const tail = card('Rune-Tail, Kitsune Ascendant', 'ai');
    const raised = runStateBasedActions(table('ai', { aiBattlefield: [tail] }), ctx);
    const gone = drain(applyMutations(raised, [{ type: 'MOVE_CARD', cardId: tail.instanceId, to: 'hand' }], 'ai', ctx));
    expect([gone.stack.length, names(gone.aiHand), gone.aiHand[0].flipped]).toEqual([0, ['Rune-Tail, Kitsune Ascendant // Rune-Tail\'s Essence'], undefined]);
  });
});

describe('Budoka Gardener // Dokai, Weaver of Life (EDHREC cluster 546)', () => {
  it.each(ENGINE)('%s: the tenth land put from its hand flips it; the ninth does not; Dokai\'s token is as large as its lands are many', who => {
    const gardener = card('Budoka Gardener', who), forest = card('Forest', who);
    const nine = table(who, { [who + 'Battlefield']: [gardener, ...many(who, 'Forest', 9)], [who + 'Hand']: [forest] });
    const done = fire(nine, who, gardener, /put a land/);
    expect([face(live(done, gardener.instanceId)), done[who + 'Battlefield'].filter(c => /Land/.test(c.typeLine)).length, done[who + 'Hand'].length, fallback(done)])
      .toEqual([['Dokai, Weaver of Life', 'Legendary Creature — Human Monk', '3', '3'], 10, 0, false]);
    const short = table(who, { [who + 'Battlefield']: [card('Budoka Gardener', who), ...many(who, 'Forest', 8)], [who + 'Hand']: [card('Forest', who)] });
    const stays = fire(short, who, short[who + 'Battlefield'][0], /put a land/);
    expect([stays[who + 'Battlefield'][0].name, stays[who + 'Battlefield'].length]).toEqual(['Budoka Gardener // Dokai, Weaver of Life', 10]);
    expect(logged(stays, /condition not met/)).toBe(true);
    // Dokai, untapped again: {4}{G}{G}, {T} for an X/X Elemental, X its controller's ten lands.
    const dokai = live(done, gardener.instanceId);
    const made = fire({ ...done, [who + 'Battlefield']: done[who + 'Battlefield'].map(c => c === dokai ? { ...c, tapped: false } : c), [who + 'ManaPool']: pool({ G: 6 }) }, who, dokai, /Elemental/);
    expect(made[who + 'Battlefield'].filter(c => c.isToken).map(c => [c.name, c.power, c.toughness])).toEqual([['Elemental Token', 10, 10]]);
  });

  it.each(ENGINE)('%s: with ten lands already and no land in hand the activation still flips it; the practice seat activates it only while it holds a land', who => {
    const gardener = card('Budoka Gardener', who);
    const ten = table(who, { [who + 'Battlefield']: [gardener, ...many(who, 'Forest', 10)] });
    expect(live(fire(ten, who, gardener, /put a land/), gardener.instanceId).name).toBe('Dokai, Weaver of Life');
    const taps = s => plan(s, who).some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === gardener.instanceId);
    expect([taps(ten), taps({ ...ten, [who + 'Hand']: [card('Forest', who)], landsPlayedThisTurn: 1 })]).toEqual([false, true]);
  });

  it('the human is asked which land, and the count follows the put — taken or declined', () => {
    const gardener = card('Budoka Gardener', 'player'), forest = card('Forest', 'player');
    const s = human(table('player', { playerBattlefield: [gardener, ...many('player', 'Forest', 9)], playerHand: [forest] }), 'player');
    const on = act(s, 'player', activate(gardener, /put a land/));
    const asked = resolveScriptedItem(on, on.stack.at(-1), ctx);
    expect(asked.requests[0]).toMatchObject({ type: 'cardPick', zone: 'playerHand', filterTypes: ['land'], count: 1, min: 0, action: 'putToBattlefield',
      afterMutations: [{ type: 'CONDITIONAL', condition: { filter: 'land', min: 10 }, then: [{ type: 'FLIP', cardId: gardener.instanceId }] }] });
    const popped = { ...on, stack: on.stack.slice(0, -1) }, afterMutations = asked.requests[0].afterMutations;
    // As the table completes the pick: the land, then what follows it.
    const put = applyMutations(popped, [{ type: 'MOVE_CARD', cardId: forest.instanceId, to: 'battlefield', controller: 'player' }, ...afterMutations], 'player', ctx);
    expect([live(put, gardener.instanceId).name, put.playerBattlefield.length]).toEqual(['Dokai, Weaver of Life', 11]);
    // Declined: nine lands, no flip.
    const declined = applyMutations(popped, afterMutations, 'player', ctx);
    expect([live(declined, gardener.instanceId).name, declined.playerHand.length]).toEqual(['Budoka Gardener // Dokai, Weaver of Life', 1]);
  });
});

describe('Nezumi Graverobber // Nighteyes the Desecrator (EDHREC cluster 546)', () => {
  it.each(ENGINE)('%s: exiling the last card of an opponent\'s graveyard flips it; with a card left there it does not; Nighteyes takes a creature card from any graveyard', who => {
    const rat = card('Nezumi Graverobber', who), foe = after(who), bears = card('Grizzly Bears', foe), giant = card('Hill Giant', foe);
    const s = table(who, { [who + 'Battlefield']: [rat], [who + 'ManaPool']: pool({ B: 4 }), [foe + 'Graveyard']: [bears, giant] });
    const one = fire(s, who, rat, /Exile target card/, { targetCardId: bears.instanceId });
    expect([live(one, rat.instanceId).name, names(one[foe + 'Exile']), names(one[foe + 'Graveyard']), fallback(one)]).toEqual(['Nezumi Graverobber // Nighteyes the Desecrator', ['Grizzly Bears'], ['Hill Giant'], false]);
    const two = fire(one, who, rat, /Exile target card/, { targetCardId: giant.instanceId });
    expect([face(live(two, rat.instanceId)), names(two[foe + 'Graveyard'])]).toEqual([['Nighteyes the Desecrator', 'Legendary Creature — Rat Wizard', '4', '2'], []]);
    // Another opponent's full graveyard does not matter: only the one the card left.
    const other = SEATS.find(x => x !== who && x !== foe);
    const full = fire({ ...s, [foe + 'Graveyard']: [bears], [other + 'Graveyard']: [card('Craw Wurm', other)] }, who, rat, /Exile target card/, { targetCardId: bears.instanceId });
    expect(live(full, rat.instanceId).name).toBe('Nighteyes the Desecrator');
    const wurm = card('Craw Wurm', foe), nighteyes = live(two, rat.instanceId);
    const raised = fire({ ...two, [who + 'ManaPool']: pool({ B: 5 }), [foe + 'Graveyard']: [wurm] }, who, nighteyes, /Put target creature card/, { targetCardId: wurm.instanceId });
    expect([names(raised[who + 'Battlefield']), names(raised[foe + 'Graveyard'])]).toEqual([['Nighteyes the Desecrator', 'Craw Wurm'], []]);
  });

  it('the human names the card; the flip is checked after the exile', () => {
    const rat = card('Nezumi Graverobber', 'player'), bears = card('Grizzly Bears', 'ai2');
    const s = human(table('player', { playerBattlefield: [rat], playerManaPool: pool({ B: 2 }), ai2Graveyard: [bears] }), 'player');
    expect(validate(s, 'player', { ...activate(rat, /Exile target card/), targetCardId: bears.instanceId }).ok).toBe(true);
    const done = fire(s, 'player', rat, /Exile target card/, { targetCardId: bears.instanceId });
    expect([live(done, rat.instanceId).name, names(done.ai2Exile)]).toEqual(['Nighteyes the Desecrator', ['Grizzly Bears']]);
  });
});

describe('Nezumi Shortfang // Stabwhisker the Odious (EDHREC cluster 546)', () => {
  it.each(ENGINE)('%s: an opponent discarding their last card flips it; one left with a card does not', who => {
    const rat = card('Nezumi Shortfang', who), foes = SEATS.filter(x => x !== who);
    const hands = n => Object.fromEntries(foes.map(x => [x + 'Hand', many(x, 'Forest', n)]));
    const last = fire(table(who, { [who + 'Battlefield']: [rat], [who + 'ManaPool']: pool({ B: 2 }), ...hands(1) }), who, rat, /discards a card/);
    expect([face(live(last, rat.instanceId)), foes.map(x => last[x + 'Hand'].length).sort(), fallback(last)]).toEqual([['Stabwhisker the Odious', 'Legendary Creature — Rat Shaman', '3', '3'], [0, 1, 1], false]);
    const rat2 = card('Nezumi Shortfang', who);
    const two = fire(table(who, { [who + 'Battlefield']: [rat2], [who + 'ManaPool']: pool({ B: 2 }), ...hands(2) }), who, rat2, /discards a card/);
    expect([live(two, rat2.instanceId).name, foes.map(x => two[x + 'Hand'].length).sort()]).toEqual(['Nezumi Shortfang // Stabwhisker the Odious', [1, 2, 2]]);
    expect(logged(two, /condition not met \(that player has no cards in hand\)/)).toBe(true);
  });

  it('a human who must choose the discard is asked first, and the flip waits on that discard', () => {
    const rat = card('Nezumi Shortfang', 'ai'), bears = card('Grizzly Bears', 'player'), giant = card('Hill Giant', 'player');
    const s = human(table('ai', { aiBattlefield: [rat], aiManaPool: pool({ B: 2 }), playerHand: [bears, giant], ai2Hand: [], ai3Hand: [] }), 'player');
    const asked = fire(s, 'ai', rat, /discards a card/);
    expect(asked.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1,
      thenMutations: [{ type: 'CONDITIONAL', condition: { kind: 'seatHandEmpty', seat: 'player' }, then: [{ type: 'FLIP', cardId: rat.instanceId }] }] });
    expect(live(asked, rat.instanceId).flipped).toBeUndefined();
    // As the table completes the discard: the card, then what waited on it.
    const done = applyMutations({ ...asked, pendingDiscardRequest: null }, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }, ...asked.pendingDiscardRequest.thenMutations], 'player', ctx);
    expect([live(done, rat.instanceId).name, names(done.playerHand)]).toEqual(['Nezumi Shortfang // Stabwhisker the Odious', ['Hill Giant']]);
  });

  it('the human who controls it is asked which opponent, and the flip is read against that one', () => {
    const rat = card('Nezumi Shortfang', 'player');
    const s = human(table('player', { playerBattlefield: [rat], playerManaPool: pool({ B: 2 }), aiHand: [card('Forest', 'ai')], ai2Hand: many('ai2', 'Forest', 2), ai3Hand: [] }), 'player');
    const asked = fire(s, 'player', rat, /discards a card/);
    expect(asked.pendingPlayerChoice).toMatchObject({ type: 'choosePlayer', controller: 'player', among: ['ai', 'ai2', 'ai3'] });
    expect(asked.pendingPlayerChoice.payload.atoms.map(a => a.kind)).toEqual(['discard', 'conditional']);
  });

  it.each(ENGINE)('%s: Stabwhisker takes 1 life for each card an opponent\'s hand is short of three at that opponent\'s upkeep, and none at three', who => {
    const whisker = flipped('Nezumi Shortfang', who), foe = after(who);
    const upkeep = n => drain(toStep({ ...table(who, { [who + 'Battlefield']: [whisker], [foe + 'Hand']: many(foe, 'Forest', n) }), currentPhase: 'end' }, 'upkeep'));
    expect(upkeep(1).activePlayer).toBe(foe);
    expect([0, 1, 2, 3, 5].map(n => upkeep(n)[foe + 'Life'])).toEqual([37, 38, 39, 40, 40]);
    expect(fallback(upkeep(3))).toBe(false);
  });
});

describe('the ki-counter flip cards: Callow Jushi and four more (EDHREC cluster 546)', () => {
  it.each(ENGINE)('%s: with two ki counters the end step trigger flips each, its counters kept; with one it does not trigger', who => {
    for (const [name, into] of [['Callow Jushi', 'Jaraku the Interloper'], ['Cunning Bandit', 'Azamuki, Treachery Incarnate'], ['Faithful Squire', 'Kaiso, Memory of Loyalty'],
      ['Budoka Pupil', 'Ichiga, Who Topples Oaks'], ['Hired Muscle', 'Scarmaker']]) {
      const two = card(name, who, { counters: { ki: 2 } }), one = card(name, who, { counters: { ki: 1 } });
      const s = endStep(table(who, { [who + 'Battlefield']: [two, one] }));
      expect(s.stack).toHaveLength(1);
      const done = drain(s);
      expect([live(done, two.instanceId).name, live(done, two.instanceId).counters, live(done, one.instanceId).flipped, fallback(done)]).toEqual([into, { ki: 2 }, undefined, false]);
    }
  });

  it('the human is asked whether to flip', () => {
    const jushi = card('Callow Jushi', 'player', { counters: { ki: 2 } });
    const s = human(endStep(table('player', { playerBattlefield: [jushi] })), 'player');
    const asked = resolveScriptedItem(s, s.stack.at(-1), ctx);
    expect(asked.requests[0]).toMatchObject({ type: 'mayGate', sourceCardName: 'Callow Jushi // Jaraku the Interloper' });
    expect(live(s, jushi.instanceId).flipped).toBeUndefined();
  });

  it.each(ENGINE)('%s: the flipped halves spend their ki — Ichiga gives +2/+2, Scarmaker fear, and Kaiso has flying', who => {
    const ichiga = flipped('Budoka Pupil', who, { counters: { ki: 2 } }), scar = flipped('Hired Muscle', who, { counters: { ki: 1 } }), kaiso = flipped('Faithful Squire', who, { counters: { ki: 2 } });
    const bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [ichiga, scar, kaiso, bears] });
    expect([hasKeywordWithStatics(kaiso, 'flying', computeStatics(s)), hasKeywordWithStatics(ichiga, 'trample', computeStatics(s))]).toEqual([true, true]);
    const pumped = fire(s, who, ichiga, /\+2\/\+2/, { targetCardId: bears.instanceId });
    expect([effectiveStats(pumped, live(pumped, bears.instanceId)), live(pumped, ichiga.instanceId).counters]).toEqual([{ power: 4, toughness: 4 }, { ki: 1 }]);
    const feared = fire(pumped, who, scar, /fear/, { targetCardId: bears.instanceId });
    expect([hasKeywordWithStatics(live(feared, bears.instanceId), 'fear', computeStatics(feared)), live(feared, scar.instanceId).counters]).toEqual([true, { ki: 0 }]);
    expect(validate(feared, who, { ...activate(scar, /fear/), targetCardId: bears.instanceId }).ok).toBe(false);
  });
});

describe('Homura, Human Ascendant // Homura\'s Essence (EDHREC cluster 546)', () => {
  it.each(ENGINE)('%s: when it dies it returns flipped as the Essence: its creatures get +2/+2, flying and a firebreathing ability of their own', who => {
    const homura = card('Homura, Human Ascendant', who), bears = card('Grizzly Bears', who);
    const dead = applyMutations(table(who, { [who + 'Battlefield']: [homura, bears], [who + 'ManaPool']: pool({ R: 1 }) }), [{ type: 'MOVE_CARD', cardId: homura.instanceId, to: 'graveyard', destroy: true }], who, ctx);
    expect([names(dead.stack.map(i => i.card)), names(dead[who + 'Graveyard'])]).toEqual([['Homura, Human Ascendant // Homura\'s Essence Death Trigger'], ['Homura, Human Ascendant // Homura\'s Essence']]);
    const done = drain(dead), essence = done[who + 'Battlefield'].find(c => c.instanceId === homura.instanceId);
    expect([...face(essence), essence.flipped, essence.enteredAt === homura.enteredAt, names(done[who + 'Graveyard']), fallback(done)]).toEqual(['Homura\'s Essence', 'Legendary Enchantment', null, null, true, false, [], false]);
    const statics = computeStatics(done), bear = live(done, bears.instanceId);
    expect([effectiveStats(done, bear), hasKeywordWithStatics(bear, 'flying', statics)]).toEqual([{ power: 4, toughness: 4 }, true]);
    const breath = activatableAbilities(bear, statics).find(a => /\+1\/\+0/.test(a.raw));
    expect(breath.raw).toBe('{R}: This creature gets +1/+0 until end of turn.');
    const pumped = drain(act(done, who, { type: 'ACTIVATE_ABILITY', cardId: bear.instanceId, abilityId: breath.id }));
    expect(effectiveStats(pumped, live(pumped, bears.instanceId))).toEqual({ power: 5, toughness: 4 });
    // The Essence that goes to the graveyard in turn is Homura's card there, and does not return: the Essence has no such trigger.
    const again = drain(applyMutations(done, [{ type: 'MOVE_CARD', cardId: homura.instanceId, to: 'graveyard', destroy: true }], who, ctx));
    expect([names(again[who + 'Graveyard']), again[who + 'Graveyard'][0].flipped, again.stack.length]).toEqual([['Homura, Human Ascendant // Homura\'s Essence'], undefined, 0]);
  });

  it('a Homura that left its graveyard before the trigger resolved does not return', () => {
    const homura = card('Homura, Human Ascendant', 'ai');
    const dead = applyMutations(table('ai', { aiBattlefield: [homura] }), [{ type: 'MOVE_CARD', cardId: homura.instanceId, to: 'graveyard', destroy: true }], 'ai', ctx);
    const done = drain(applyMutations(dead, [{ type: 'MOVE_CARD', cardId: homura.instanceId, to: 'exile' }], 'ai', ctx));
    expect([names(done.aiBattlefield), names(done.aiExile)]).toEqual([[], ['Homura, Human Ascendant // Homura\'s Essence']]);
  });
});

describe('Sasaya, Orochi Ascendant: "Reveal your hand" (EDHREC cluster 546)', () => {
  it.each(ENGINE)('%s: the cost shows every card; seven land cards flip it and six do not; the practice seat reveals only with seven', who => {
    const sasaya = card('Sasaya, Orochi Ascendant', who);
    const seven = table(who, { [who + 'Battlefield']: [sasaya], [who + 'Hand']: many(who, 'Forest', 7) });
    const done = fire(seven, who, sasaya, /Reveal your hand/);
    expect([face(live(done, sasaya.instanceId)), done[who + 'Hand'].length, fallback(done)]).toEqual([['Sasaya\'s Essence', 'Legendary Enchantment', null, null], 7, false]);
    expect(logged(done, /^\[Cost\] \S+ reveals their hand: "Forest", "Forest", "Forest", "Forest", "Forest", "Forest", "Forest"\.$/)).toBe(true);
    const six = table(who, { [who + 'Battlefield']: [sasaya], [who + 'Hand']: [...many(who, 'Forest', 6), card('Grizzly Bears', who)] });
    const stays = fire(six, who, sasaya, /Reveal your hand/);
    expect([live(stays, sasaya.instanceId).name, logged(stays, /reveals their hand: .*"Grizzly Bears"\./)]).toEqual(['Sasaya, Orochi Ascendant // Sasaya\'s Essence', true]);
    const reveals = s => plan(s, who).some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === sasaya.instanceId);
    expect([reveals({ ...seven, landsPlayedThisTurn: 1 }), reveals({ ...six, landsPlayedThisTurn: 1 })]).toEqual([true, false]);
    // An empty hand is still revealed.
    expect(logged(fire(table(who, { [who + 'Battlefield']: [sasaya] }), who, sasaya, /Reveal your hand/), /reveals their hand: no cards\./)).toBe(true);
  });
});

describe('the other flips: a turn\'s deaths, Auras, flying, damage, a draw, a token (EDHREC cluster 546)', () => {
  it.each(ENGINE)('%s: Kuon flips at the end step after three deaths and its Essence makes each player sacrifice at their upkeep; Kitsune Mystic flips under two Auras', who => {
    const kuon = card('Kuon, Ogre Ascendant', who), mystic = card('Kitsune Mystic', who), foe = after(who);
    const board = over => table(who, { [who + 'Battlefield']: [kuon, mystic, aura(who, mystic, 1)], ...over });
    expect(endStep(board({ creaturesDiedThisTurn: 2 })).stack).toHaveLength(0);
    const done = drain(endStep(board({ creaturesDiedThisTurn: 3, [who + 'Battlefield']: [kuon, mystic, aura(who, mystic, 1), aura(who, mystic, 2)] })));
    expect([face(live(done, kuon.instanceId)), face(live(done, mystic.instanceId)), fallback(done)]).toEqual([['Kuon\'s Essence', 'Legendary Enchantment', null, null], ['Autumn-Tail, Kitsune Sage', 'Legendary Creature — Fox Wizard', '4', '5'], false]);
    const bears = card('Grizzly Bears', foe);
    const up = drain(toStep({ ...done, [foe + 'Battlefield']: [bears], currentPhase: 'end' }, 'upkeep'));
    expect([up.activePlayer, names(up[foe + 'Graveyard'])]).toEqual([foe, ['Grizzly Bears']]);
  });

  it.each(ENGINE)('%s: Student of Elements flips the moment it has flying, and Tobita gives the rest flying', who => {
    const student = card('Student of Elements', who), bears = card('Grizzly Bears', who);
    const grounded = runStateBasedActions(table(who, { [who + 'Battlefield']: [student, bears] }), ctx);
    expect(grounded.stack).toHaveLength(0);
    const flying = applyMutations(grounded, [{ type: 'GRANT_TEMP', cardIds: [student.instanceId], flags: ['flying'] }], who, ctx);
    const done = drain(runStateBasedActions(flying, ctx));
    expect([face(live(done, student.instanceId)), hasKeywordWithStatics(live(done, bears.instanceId), 'flying', computeStatics(done))]).toEqual([['Tobita, Master of Winds', 'Legendary Creature — Human Wizard', '3', '3'], true]);
  });

  it.each(ENGINE)('%s: Akki Lavarunner flips when it deals damage to an opponent; Tok-Tok adds 1 to a red source\'s damage to any player and none to a green one\'s', who => {
    const akki = card('Akki Lavarunner', who), foe = after(who);
    const hit = (s, source, side, target, amount) => applyMutations(s, [{ type: 'CHANGE_LIFE', target, amount: -amount, isDamage: true, sourceCard: source, sourceSide: side }], side, ctx);
    const done = drain(hit(table(who, { [who + 'Battlefield']: [akki] }), akki, who, foe, 1));
    const tok = live(done, akki.instanceId);
    expect([...face(tok), done[foe + 'Life'], hasKeywordWithStatics(tok, 'haste', computeStatics(done)), fallback(done)]).toEqual(['Tok-Tok, Volcano Born', 'Legendary Creature — Goblin Shaman', '2', '2', 39, false, false]);
    const bolt = card('Lightning Bolt', foe);
    expect([hit(done, bolt, foe, who, 3)[who + 'Life'], hit(done, bolt, foe, foe, 3)[foe + 'Life'], hit(done, card('Grizzly Bears', foe), foe, who, 2)[who + 'Life']]).toEqual([36, 35, 38]);
    // To a creature, as printed: no more.
    const bears = card('Grizzly Bears', foe);
    const burnt = applyMutations({ ...done, [foe + 'Battlefield']: [bears] }, [{ type: 'DAMAGE_CREATURE', cardId: bears.instanceId, amount: 1, sourceCard: bolt, sourceSide: who }], who, ctx);
    expect(live(burnt, bears.instanceId).damageMarked).toBe(1);
  });

  it.each(ENGINE)('%s: Bushi Tenderfoot flips when a creature it damaged this turn dies; Kenzo has double strike and bushido 2', who => {
    const bushi = card('Bushi Tenderfoot', who), foe = after(who), bears = card('Grizzly Bears', foe);
    const s = table(who, { [who + 'Battlefield']: [bushi], [foe + 'Battlefield']: [bears] });
    const hurt = applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: bears.instanceId, amount: 1, sourceCard: bushi, sourceSide: who }], who, ctx);
    const done = drain(applyMutations(hurt, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], who, ctx));
    const kenzo = live(done, bushi.instanceId);
    expect([...face(kenzo), hasKeywordWithStatics(kenzo, 'double strike', computeStatics(done)), fallback(done)]).toEqual(['Kenzo the Hardhearted', 'Legendary Creature — Human Samurai', '3', '4', true, false]);
    expect(compileAbilities(kenzo).map(a => [a.keyword || a.kind, a.effects])).toContainEqual(['bushido', [{ kind: 'selfPump', power: 2, toughness: 2 }]]);
    // A creature it never damaged dying flips nothing.
    const idle = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], who, ctx));
    expect(live(idle, bushi.instanceId).flipped).toBeUndefined();
  });

  it.each(ENGINE)('%s: Jushi Apprentice flips on the draw that makes nine cards, and Tomoya draws its controller as many cards as they hold; Orochi Eggwatcher flips with its tenth creature', who => {
    const jushi = card('Jushi Apprentice', who);
    const eight = table(who, { [who + 'Battlefield']: [jushi], [who + 'ManaPool']: pool({ U: 3 }), [who + 'Hand']: many(who, 'Island', 8) });
    const done = fire(eight, who, jushi, /Draw a card/);
    expect([live(done, jushi.instanceId).name, done[who + 'Hand'].length, fallback(done)]).toEqual(['Tomoya the Revealer', 9, false]);
    const seven = fire({ ...eight, [who + 'Hand']: many(who, 'Island', 7) }, who, jushi, /Draw a card/);
    expect([live(seven, jushi.instanceId).name, seven[who + 'Hand'].length]).toEqual(['Jushi Apprentice // Tomoya the Revealer', 8]);
    const tomoya = flipped('Jushi Apprentice', who);
    const drew = fire(table(who, { [who + 'Battlefield']: [tomoya], [who + 'ManaPool']: pool({ U: 5 }), [who + 'Hand']: many(who, 'Island', 3) }), who, tomoya, /draws X cards/);
    expect(drew[who + 'Hand']).toHaveLength(6);
    const watcher = card('Orochi Eggwatcher', who);
    const snakes = n => fire(table(who, { [who + 'Battlefield']: [watcher, ...many(who, 'Grizzly Bears', n)], [who + 'ManaPool']: pool({ G: 3 }) }), who, watcher, /Snake/);
    expect([live(snakes(8), watcher.instanceId).name, live(snakes(7), watcher.instanceId).name]).toEqual(['Shidako, Broodmistress', 'Orochi Eggwatcher // Shidako, Broodmistress']);
  });
});

describe('prepare: "enters prepared" by the creature\'s own name (EDHREC cluster 546)', () => {
  it('reads the entry line under the card\'s own name, and only its own', () => {
    for (const name of ['Sanar, Unfinished Genius', 'Lluwen, Exchange Student', 'Jadzi, Steward of Fate'])
      expect(compileAbilities(card(name, 'ai')).some(a => a.entersPrepared)).toBe(true);
    const sanar = card('Sanar, Unfinished Genius', 'ai');
    expect(compileAbilities({ ...sanar, rulesText: 'Jadzi enters prepared.' }).some(a => a.entersPrepared)).toBe(false);
  });

  it.each(ENGINE)('%s: Sanar enters prepared; its Wild Idea copy finds an instant; only then may it make its Treasure', who => {
    const sanar = card('Sanar, Unfinished Genius', who, { summoningSickness: true });
    const on = cast(table(who, { [who + 'Hand']: [sanar], [who + 'ManaPool']: pool({ U: 1, R: 1 }), [who + 'Library']: [card('Forest', who), card('Opt', who), card('Forest', who)] }), who, sanar);
    const [copy] = copies(on, who);
    expect([live(on, sanar.instanceId).prepared, copy.name, copy.manaCost]).toEqual([true, 'Wild Idea', '{3}{U}{R}']);
    const ready = { ...on, [who + 'Battlefield']: on[who + 'Battlefield'].map(c => ({ ...c, summoningSickness: false })), [who + 'ManaPool']: pool({ U: 3, R: 2 }) };
    expect(validateCosts(ability(sanar, /Treasure/), live(ready, sanar.instanceId), ready, who)).toMatchObject({ ok: false, reason: 'Activate only if you\'ve cast an instant or sorcery spell this turn.' });
    const found = cast(ready, who, copy);
    expect([names(found[who + 'Hand']), live(found, sanar.instanceId).prepared, copies(found, who), fallback(found)]).toEqual([['Opt'], false, [], false]);
    expect(validate(found, who, activate(sanar, /Treasure/)).ok).toBe(true);
    const rich = fire(found, who, sanar, /Treasure/);
    expect(names(rich[who + 'Battlefield'])).toEqual(['Sanar, Unfinished Genius // Wild Idea', 'Treasure Token']);
  });

  it.each(ENGINE)('%s: Lluwen enters prepared, and prepares again at sorcery speed by exiling a creature card from its graveyard; its Pest Friend copy makes the Pest', who => {
    const lluwen = card('Lluwen, Exchange Student', who), giant = card('Hill Giant', who), foe = after(who);
    const on = cast(table(who, { [who + 'Hand']: [lluwen], [who + 'ManaPool']: pool({ B: 2, G: 3 }), [who + 'Graveyard']: [giant, card('Forest', who)] }), who, lluwen);
    const pest = cast(on, who, copies(on, who)[0]);
    expect([live(pest, lluwen.instanceId).prepared, pest[who + 'Battlefield'].filter(c => c.isToken).map(c => [c.name, c.power, c.toughness])]).toEqual([false, [['Pest Token', 1, 1]]]);
    const again = activate(lluwen, /Exile a creature card/);
    expect([validate(pest, who, again).ok, validate({ ...pest, activePlayer: foe }, who, again).ok, validate({ ...pest, [who + 'Graveyard']: [card('Forest', who)] }, who, again).ok]).toEqual([true, false, false]);
    const ready = fire(pest, who, lluwen, /Exile a creature card/);
    expect([live(ready, lluwen.instanceId).prepared, names(ready[who + 'Exile'].filter(c => !c.preparedFrom)), names(copies(ready, who)), fallback(ready)]).toEqual([true, ['Hill Giant'], ['Pest Friend'], false]);
  });
});

describe('prepare: the lines that make a creature prepared (EDHREC cluster 546)', () => {
  it('reads each condition as an intervening "if", and "becomes prepared" under a name or "it" as the card\'s own', () => {
    const cond = (name, re) => ability(card(name, 'ai'), re).interveningIf;
    expect(cond('Joined Researchers', /end step/)).toEqual({ kind: 'boardTrigger', condition: 'opponentMoreCards', params: {} });
    expect(cond('Naktamun Lorespinner', /upkeep/)).toEqual({ kind: 'boardTrigger', condition: 'anyHandAtMost', params: { max: 1 } });
    expect(cond('Lorehold Archivist', /upkeep/)).toEqual({ kind: 'boardTrigger', condition: 'graveyardTypesAtLeast', params: { min: 3, types: ['artifact', 'creature'] } });
    expect(cond('Woodwork Prodigy', /upkeep/)).toEqual({ kind: 'boardTrigger', condition: 'sourceNotPrepared', params: {} });
    expect(ability(card('Tam, Observant Sequencer', 'ai'), /Landfall/).effects).toEqual([expect.objectContaining({ kind: 'becomePrepared', subjectName: 'Tam' })]);
    expect(ability(card('Encouraging Aviator', 'ai'), /attacks/).effects).toEqual([expect.objectContaining({ kind: 'becomePrepared', subjectName: 'it' })]);
    // Another creature's name prepares nothing, and a card with no spell face has no such effect.
    const tam = card('Tam, Observant Sequencer', 'ai');
    expect(compileAbilities({ ...tam, rulesText: 'Landfall — Whenever a land you control enters, Abigale becomes prepared.' })[0].effects[0].kind).toBe('unparsed');
    expect(compileAbilities({ ...card('Grizzly Bears', 'ai'), rulesText: 'Whenever this creature attacks, it becomes prepared.' })[0].effects[0].kind).toBe('unparsed');
  });

  it.each(ENGINE)('%s: at its upkeep Naktamun Lorespinner, Lorehold Archivist and Woodwork Prodigy prepare while their conditions hold; one already prepared does not trigger', who => {
    const lore = card('Naktamun Lorespinner', who), arch = card('Lorehold Archivist', who), wood = card('Woodwork Prodigy', who), sting = card('Stingerquill Voxmancer', who, { prepared: true, preparedSerial: 1 });
    const grave = [card('Sol Ring', who), card('Grizzly Bears', who), card('Hill Giant', who)];
    const up = over => toStep({ ...table(who, { [who + 'Battlefield']: [lore, arch, wood, sting], [who + 'Graveyard']: grave, ...Object.fromEntries(SEATS.map(x => [x + 'Hand', many(x, 'Forest', 2)])), ...over }), activePlayer: SEATS[(SEATS.indexOf(who) + 3) % 4], currentPhase: 'end' }, 'upkeep');
    const holds = up({ [after(who) + 'Hand']: [card('Forest', after(who))] });
    expect([holds.activePlayer, holds.stack.length]).toEqual([who, 3]);
    const done = runStateBasedActions(drain(holds), ctx);
    expect([lore, arch, wood, sting].map(c => live(done, c.instanceId).prepared)).toEqual([true, true, true, true]);
    expect([names(copies(done, who)).sort(), fallback(done)]).toEqual([['Restore Relic', 'Soul Tether', 'Vicious Verse', 'Wheel of Fortune'], false]);
    // Every hand at two, and only two artifact and/or creature cards: Woodwork Prodigy alone.
    const fails = drain(up({ [who + 'Graveyard']: grave.slice(0, 2) }));
    expect([lore, arch, wood].map(c => !!live(fails, c.instanceId).prepared)).toEqual([false, false, true]);
  });

  it.each(ENGINE)('%s: Joined Researchers prepares at any end step while an opponent holds more cards; its Secret Rendezvous copy draws three each', who => {
    const res = card('Joined Researchers', who), foe = after(who);
    const board = over => table(who, { [who + 'Battlefield']: [res], [who + 'Hand']: many(who, 'Forest', 2), [foe + 'Hand']: many(foe, 'Forest', 3), ...over });
    const mine = runStateBasedActions(drain(endStep(board())), ctx);
    const theirs = drain(endStep({ ...board(), activePlayer: foe }));
    expect([live(mine, res.instanceId).prepared, live(theirs, res.instanceId).prepared]).toEqual([true, true]);
    expect(endStep(board({ [foe + 'Hand']: many(foe, 'Forest', 2) })).stack).toHaveLength(0);
    const drew = cast({ ...mine, currentPhase: 'main1', [who + 'ManaPool']: pool({ W: 3 }) }, who, copies(mine, who)[0], { targetCardId: foe });
    expect([drew[who + 'Hand'].length, SEATS.filter(x => x !== who).map(x => drew[x + 'Hand'].length).sort(), live(drew, res.instanceId).prepared]).toEqual([5, [0, 0, 6], false]);
  });

  it.each(ENGINE)('%s: a land, a creature spell, a card leaving its graveyard and an attack prepare Tam, Abigale, Kirol and Encouraging Aviator', who => {
    const tam = card('Tam, Observant Sequencer', who), abi = card('Abigale, Poet Laureate', who), kirol = card('Kirol, History Buff', who), avi = card('Encouraging Aviator', who), foe = after(who);
    const forest = card('Forest', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s = table(who, { [who + 'Battlefield']: [tam, abi, kirol, avi], [who + 'Hand']: [forest, bears], [who + 'ManaPool']: pool({ G: 2 }), [who + 'Graveyard']: [giant] });
    const prepared = n => [tam, abi, kirol, avi].map(c => !!live(n, c.instanceId).prepared);
    const land = drain(act(s, who, { type: 'PLAY_LAND', cardId: forest.instanceId }));
    expect(prepared(land)).toEqual([true, false, false, false]);
    const spell = cast(land, who, bears);
    expect(prepared(spell)).toEqual([true, true, false, false]);
    const left = drain(applyMutations(spell, [{ type: 'MOVE_CARD', cardId: giant.instanceId, to: 'exile' }], who, ctx));
    expect(prepared(left)).toEqual([true, true, true, false]);
    const swung = runStateBasedActions(drain(attack(left, who, foe, [avi])), ctx);
    expect([prepared(swung), names(copies(swung, who)).sort(), fallback(swung)]).toEqual([[true, true, true, true], ['Deep Sight', 'Heroic Stanza', 'Jump', 'Pack a Punch'], false]);
  });

  it.each(ENGINE)('%s: Emeritus of Truce prepares when an opponent has more creatures after its Inkling, and its Swords to Plowshares copy exiles one', who => {
    const foe = after(who), wurm = card('Craw Wurm', foe);
    const enter = n => {
      const em = card('Emeritus of Truce', who);
      let s = act(table(who, { [who + 'Hand']: [em], [who + 'ManaPool']: pool({ W: 3 }), [foe + 'Battlefield']: [wurm, ...many(foe, 'Grizzly Bears', n - 1)] }), who, { type: 'CAST_SPELL', cardId: em.instanceId });
      for (let i = 0; i < 6 && s.stack.length; i++) { s = announceZoneTargets(s); s = resolveScriptedItem(s, s.stack.at(-1), ctx).state; }
      return [runStateBasedActions(s, ctx), em];
    };
    const [more, em] = enter(3), [same, em2] = enter(2);
    // The engine seat makes the Inkling its own: two creatures against three, then against two.
    expect([names(more[who + 'Battlefield']), live(more, em.instanceId).prepared, !!live(same, em2.instanceId).prepared, fallback(more)]).toEqual([['Emeritus of Truce // Swords to Plowshares', 'Inkling Token'], true, false, false]);
    const [copy] = copies(more, who);
    const done = cast({ ...more, [who + 'ManaPool']: pool({ W: 1 }) }, who, copy, { targetCardId: wurm.instanceId });
    expect([names(done[foe + 'Exile']), done[foe + 'Life'], live(done, em.instanceId).prepared]).toEqual([['Craw Wurm'], 46, false]);
  });

  it('the human names the player who gets Emeritus of Truce\'s Inkling; given to an opponent, that opponent\'s creatures are counted with it', () => {
    const em = card('Emeritus of Truce', 'player'), bears = card('Grizzly Bears', 'ai2');
    const s = human(table('player', { playerHand: [em], playerManaPool: pool({ W: 3 }), ai2Battlefield: [bears] }), 'player');
    const on = act(s, 'player', { type: 'CAST_SPELL', cardId: em.instanceId });
    const entered = resolveScriptedItem(on, on.stack.at(-1), ctx).state;
    const asked = announceZoneTargets(entered);
    expect(asked.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Emeritus of Truce // Swords to Plowshares' });
    const done = drain(chooseZoneTriggerTarget(asked, 'ai2'));
    expect([names(done.ai2Battlefield), live(done, em.instanceId).prepared]).toEqual([['Grizzly Bears', 'Inkling Token'], true]);
  });

  it.each(ENGINE)('%s: Yavimaya Bloomsage prepares when its counter brings the target to power 7, and not at 6', who => {
    const sage = card('Yavimaya Bloomsage', who), wurm = card('Craw Wurm', who), giant = card('Hill Giant', who, { counters: { '+1/+1': 2 } });
    const end = target => { const s = endStep(table(who, { [who + 'Battlefield']: [sage, wurm, giant] }));
      return drain({ ...s, stack: s.stack.map(i => ({ ...i, targetCardId: target.instanceId })) }); };
    const seven = end(wurm), six = end(giant);
    expect([effectiveStats(seven, live(seven, wurm.instanceId)).power, live(seven, sage.instanceId).prepared, fallback(seven)]).toEqual([7, true, false]);
    expect([effectiveStats(six, live(six, giant.instanceId)).power, !!live(six, sage.instanceId).prepared]).toEqual([6, false]);
  });
});

describe('Stensian Sanguinist // Exsanguinate (EDHREC cluster 546)', () => {
  it('reads the attack trigger as deathtouch for a target and a watch on that creature for this combat', () => {
    expect(ability(card('Stensian Sanguinist', 'ai'), /Whenever you attack/)).toMatchObject({ trigger: 'Whenever you attack', confidence: 'parsed',
      effects: [{ kind: 'targetGrant', target: 'creature', keywords: ['deathtouch'] }, { kind: 'prepareOnCombatHit' }] });
    // On a card with no spell to prepare, the watch is not read.
    expect(compileAbilities({ ...card('Grizzly Bears', 'ai'), rulesText: 'Whenever you attack, target creature gains deathtouch until end of turn. Whenever that creature deals combat damage to a player this combat, this creature becomes prepared.' })[0].effects.map(e => e.kind)).toEqual(['targetGrant', 'unparsed']);
  });

  it.each(ENGINE)('%s: its attacker gains deathtouch, connects, and the delayed trigger prepares it; the Exsanguinate copy drains each opponent for X', who => {
    const san = card('Stensian Sanguinist', who), bears = card('Grizzly Bears', who), foe = after(who);
    const aimed = drain(attack(table(who, { [who + 'Battlefield']: [san, bears] }), who, foe, [bears]));
    const watched = live(aimed, bears.instanceId);
    expect([hasKeywordWithStatics(watched, 'deathtouch', computeStatics(aimed)), watched.combatHitPrepares, !!live(aimed, san.instanceId).prepared]).toEqual([true,
      [{ controller: who, sourceId: san.instanceId, sourceEnteredAt: san.enteredAt, sourceName: san.name, turn: watched.combatHitPrepares[0].turn, combat: 1 }], false]);
    const hit = strike(aimed);
    expect([names(hit.stack.map(i => i.card)), hit[foe + 'Life']]).toEqual([['Stensian Sanguinist Delayed Trigger'], 38]);
    const done = runStateBasedActions(drain(hit), ctx);
    expect([live(done, san.instanceId).prepared, names(copies(done, who)), fallback(done)]).toEqual([true, ['Exsanguinate'], false]);
    const drained = cast({ ...done, currentPhase: 'main2', [who + 'ManaPool']: pool({ B: 5 }) }, who, copies(done, who)[0], { xValue: 3 });
    expect([SEATS.filter(x => x !== who).map(x => drained[x + 'Life']).sort(), drained[who + 'Life'], live(drained, san.instanceId).prepared]).toEqual([[35, 37, 37], 49, false]);
  });

  it.each(ENGINE)('%s: the watch is for that combat alone — the same creature connecting in the next one prepares nothing — and is gone at end of turn', who => {
    const san = card('Stensian Sanguinist', who), bears = card('Grizzly Bears', who), foe = after(who);
    const aimed = drain(attack(table(who, { [who + 'Battlefield']: [san, bears] }), who, foe, [bears]));
    const later = strike({ ...aimed, combatOrdinal: 2 });
    expect([later.stack.length, later[foe + 'Life']]).toEqual([0, 38]);
    let n = { ...aimed, currentPhase: 'end', stack: [] };
    for (let i = 0; i < 8 && n.activePlayer === who; i++) n = progressPhase(n);
    expect(live(n, bears.instanceId).combatHitPrepares).toBeUndefined();
  });

  it('the human names the creature', () => {
    const san = card('Stensian Sanguinist', 'player'), bears = card('Grizzly Bears', 'player');
    const s = attack(human(table('player', { playerBattlefield: [san, bears] }), 'player'), 'player', 'ai', [bears]);
    // The table asks: the trigger waits for its target.
    expect(resolveScriptedItem(s, s.stack.at(-1), ctx)).toEqual({ handled: false });
    const done = drain({ ...s, stack: s.stack.map(i => ({ ...i, targetCardId: bears.instanceId })) });
    expect(live(done, bears.instanceId).combatHitPrepares).toHaveLength(1);
  });
});

describe('Henrika Domnathi // Henrika, Infernal Seer (EDHREC cluster 546)', () => {
  it('reads "Transform Henrika." as the card\'s own transform, by the first name its two faces share', () => {
    const henrika = card('Henrika Domnathi', 'ai');
    expect(ability(henrika, /hasn't been chosen/).modes.map(m => m.effects.map(e => e.kind))).toEqual([['keepSacrifice'], ['draw', 'life'], ['transformSelf']]);
    expect(compileAbilities({ ...henrika, cardFaces: henrika.cardFaces.map((f, i) => i ? { ...f, name: 'Sorin, Infernal Seer' } : f) }).find(a => a.modes).modes[2].effects[0].kind).toBe('unparsed');
  });

  it.each(ENGINE)('%s: with the other two modes chosen it transforms at its combat; the Seer has all three keywords and pumps the creatures that have any', who => {
    const henrika = card('Henrika Domnathi', who), bears = card('Grizzly Bears', who), hawk = { ...card('Grizzly Bears', who), name: 'Test Hawk', keywords: ['Flying'] };
    const id = ability(henrika, /hasn't been chosen/).id;
    const used = [0, 1].map(mode => ({ sourceId: henrika.instanceId, enteredAt: henrika.enteredAt, abilityId: id, turn: 'x', mode, ever: true }));
    const s = toStep({ ...table(who, { [who + 'Battlefield']: [henrika, bears, hawk], chosenTriggerModes: used }), currentPhase: 'main1' }, 'beginCombat');
    const done = drain(announceZoneTargets(s)), seer = live(done, henrika.instanceId);
    expect([...face(seer), seer.transformFaceIndex, fallback(done)]).toEqual(['Henrika, Infernal Seer', 'Legendary Creature — Vampire', '3', '4', 1, false]);
    expect(['flying', 'deathtouch', 'lifelink'].map(k => hasKeywordWithStatics(seer, k, computeStatics(done)))).toEqual([true, true, true]);
    const pumped = fire({ ...done, [who + 'ManaPool']: pool({ B: 3 }) }, who, seer, /gets \+1\/\+0/);
    expect([seer, hawk, bears].map(c => effectiveStats(pumped, live(pumped, c.instanceId)).power)).toEqual([4, 3, 2]);
  });
});
