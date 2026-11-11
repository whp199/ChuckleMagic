// EDHREC cluster 541 — double-faced cards that turn over. A permanent that
// transforms is the same object and keeps its counters (CR 701.28); "exile,
// then return it transformed" and "return it … transformed" make a new one;
// a back face is never cast from a hand. One describe per card, each on the
// real card: the line that turns it over, then the back face's own lines.
// Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-turnover-541.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, soleTapGate, decisionServedTrigger, handResolutionCastShape } from '../abilities';
import { validateCosts } from '../abilityCosts';
import { applyAiAction } from '../aiExecutor';
import { declareAttackers } from '../attackers';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { pushSpellToStack } from '../events';
import { resolveScriptedItem } from '../resolution';
import { finishResolutionCast } from '../resolutionCast';
import { answerResolutionChoice } from '../resolutionChoices';
import { effectiveStats } from '../statics';
import { maxHandSizeFor } from '../handSize';
import { transformFace } from '../transform';
import { validateAiAction } from '../../services/aiValidation';
import { progressPhase } from '../../services/gameEngine';
import { toScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name.split(' // ')[0] === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_to_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
// The card with its back face up, as a permanent that has transformed once.
const back = (name, owner, extra = {}) => ({ ...transformFace(card(name, owner), 1), transformCount: 1, ...extra });
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const cast = (s, who, c, targetCardId) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...(targetCardId ? { targetCardId } : {}) }));
const ENGINE = SEATS.filter(s => s !== 'player');
const after = who => SEATS[(SEATS.indexOf(who) + 1) % SEATS.length];
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const logged = (s, re) => s.logHistory.some(l => re.test(l));
const fallback = s => logged(s, /\[Enactor\]|\[Validator\]|Could not resolve/);
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield']).find(c => c.instanceId === id);
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', Array.from({ length: 6 }, () => card('Forest', seat))])), ...over });
// `who`'s end step (or upkeep, main phase …), from the step before it, with the step's triggers raised.
const toStep = (s, step) => { let n = s; for (let i = 0; i < 14 && n.currentPhase !== step; i++) n = progressPhase(n); expect(n.currentPhase).toBe(step); return beginPhaseTriggers(n, ctx); };
const stackOf = s => s.stack.map(i => [i.card.name, i.controller]);
const trigger = (c, re) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger));
const chapter = (c, n) => compileAbilities(c).find(a => a.stage?.kind === 'chapter' && a.stage.n === n);
// `who`'s precombat main phase as it begins: a Saga gets its lore counter and the phase's triggers are raised.
const firstMain = s => toStep({ ...s, currentPhase: 'draw' }, 'main1');
// `who` attacks `foe` with `attackers` in their declare-attackers step.
const attack = (s, who, foe, attackers) => { const d = declareAttackers({ ...s, currentPhase: 'declareAttackers' }, who, attackers.map(c => ({ cardId: c.instanceId, defender: foe })), ctx); expect(d.refused).toEqual([]); return d.state; };
const lifeOf = s => SEATS.map(seat => s[seat + 'Life']);
// The ability of `c` that turns it over, and its activation by `who`.
const turning = c => compileAbilities(c).find(a => a.kind === 'activated' && a.effects.some(e => ['transformSelf', 'exileReturnSelf'].includes(e.kind)));
const turn = c => ({ type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: turning(c).id });

describe('Ojer Axonil, Deepest Might // Temple of Power (EDHREC cluster 541)', () => {
  it('reads Temple of Power\'s condition — red sources you controlled dealt 4 or more noncombat damage this turn — and its sorcery timing', () => {
    const temple = back('Ojer Axonil, Deepest Might', 'ai');
    expect(turning(temple)).toMatchObject({ timing: 'sorcery', activationCondition: { kind: 'colorNoncombatDamageAtLeast', color: 'red', min: 4 }, effects: [{ kind: 'transformSelf' }], confidence: 'parsed' });
    expect(turning(temple).costs.map(c => c.kind)).toEqual(['mana', 'tap']);
  });

  it.each(ENGINE)('%s: a Lightning Bolt is 3 — refused; a Shock on top makes 5, and the Temple turns back into Ojer Axonil, the same object, its counter kept', who => {
    const temple = back('Ojer Axonil, Deepest Might', who, { counters: { charge: 1 } }), bolt = card('Lightning Bolt', who), shock = card('Shock', who), foe = after(who);
    const wurm = card('Craw Wurm', foe);
    const s = table(who, { [who + 'Battlefield']: [temple, ...lands(who, 'Mountain', 3)], [who + 'Hand']: [bolt, shock], [who + 'ManaPool']: pool({ R: 2 }), [foe + 'Battlefield']: [wurm] });
    expect(validateCosts(turning(temple), temple, s, who)).toMatchObject({ ok: false, reason: 'Activate only if red sources you controlled dealt 4 or more noncombat damage this turn (they dealt 0).' });
    const three = cast(s, who, bolt, foe);
    expect([three.noncombatDamageByColorThisTurn, three[foe + 'Life']]).toEqual([{ [who]: { red: 3 } }, 37]);
    expect(validate(three, who, turn(temple)).ok).toBe(false);
    // Damage to a creature counts as damage to a player does.
    const five = cast(three, who, shock, wurm.instanceId);
    expect([five.noncombatDamageByColorThisTurn, live(five, wurm.instanceId).damageMarked]).toEqual([{ [who]: { red: 5 } }, 2]);
    expect(validate(five, who, turn(temple)).ok).toBe(true);
    const done = drain(act(five, who, turn(temple)));
    const ojer = live(done, temple.instanceId);
    expect([ojer.name, ojer.typeLine, ojer.enteredAt, ojer.counters, ojer.transformFaceIndex, ojer.transformCount, ojer.tapped]).toEqual(
      ['Ojer Axonil, Deepest Might // Temple of Power', 'Legendary Creature — God', temple.enteredAt, { charge: 1 }, 0, 2, true]);
    expect([done[who + 'Battlefield'].filter(c => c.tapped).length, done.stack.length, fallback(done)]).toEqual([4, 0, false]);
    expect(logged(done, /^\[Transform\] "Temple of Power" transforms into "Ojer Axonil, Deepest Might \/\/ Temple of Power"\.$/)).toBe(true);
  });

  it('only as a sorcery: not in another player\'s turn, and not over a spell on the stack', () => {
    const temple = back('Ojer Axonil, Deepest Might', 'ai'), dealt = { noncombatDamageByColorThisTurn: { ai: { red: 4 } } };
    const s = table('ai', { aiBattlefield: [temple, ...lands('ai', 'Mountain', 3)], ...dealt });
    expect(validate(s, 'ai', turn(temple)).ok).toBe(true);
    expect(validate({ ...s, activePlayer: 'ai2' }, 'ai', turn(temple)).ok).toBe(false);
    expect(validate({ ...s, stack: [{ instanceId: 'st_bolt', controller: 'ai2', card: card('Lightning Bolt', 'ai2') }] }, 'ai', turn(temple)).ok).toBe(false);
  });

  it('counts by the source\'s colour and its controller: a green source, another seat\'s red one and a source the event does not name add nothing to it', () => {
    const s = table('ai'), bears = card('Grizzly Bears', 'ai'), bolt = card('Lightning Bolt', 'ai2');
    const hit = (st, source, side, amount) => applyMutations(st, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -amount, isDamage: true, ...(source ? { sourceCard: source } : {}), sourceSide: side }], side, {});
    const green = hit(s, bears, 'ai', 3);
    expect(green.noncombatDamageByColorThisTurn).toEqual({ ai: { green: 3 } });
    const other = hit(green, bolt, 'ai2', 3);
    expect(other.noncombatDamageByColorThisTurn).toEqual({ ai: { green: 3 }, ai2: { red: 3 } });
    expect(hit(other, null, 'ai', 2).noncombatDamageByColorThisTurn).toEqual(other.noncombatDamageByColorThisTurn);
    // Life lost that is not damage is not dealt by a source.
    expect(applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -5 }], 'ai', {}).noncombatDamageByColorThisTurn).toBeUndefined();
  });

  it('the ledger is the turn\'s: it is seen from each seat\'s own chair, kept by a scenario capture, and gone when the turn ends', () => {
    const s = { ...table('ai2'), noncombatDamageByColorThisTurn: { ai2: { red: 4 }, player: { green: 1 } } };
    expect(viewFor(s, 'ai2').noncombatDamageByColorThisTurn).toEqual({ ai: { red: 4 }, player: { green: 1 } });
    expect(fromView(viewFor(s, 'ai2'), 'ai2')).toEqual(s);
    expect(toScenario(s).noncombatDamageByColorThisTurn).toEqual(s.noncombatDamageByColorThisTurn);
    // A scenario names a permanent with its back face up by its front, marked transformed.
    const temple = back('Ojer Axonil, Deepest Might', 'ai2', { tapped: true });
    expect(toScenario({ ...s, ai2Battlefield: [temple, card('Mountain', 'ai2')] }).ai2.battlefield).toEqual([{ name: 'Ojer Axonil, Deepest Might // Temple of Power', transformed: true, tapped: true, counters: {}, enteredAt: temple.enteredAt }, expect.anything()]);
    let n = { ...s, currentPhase: 'end' };
    for (let i = 0; i < 6 && n.activePlayer === 'ai2'; i++) n = progressPhase(n);
    expect([n.activePlayer, n.noncombatDamageByColorThisTurn]).toEqual(['ai3', undefined]);
  });

  it('the human is told how much was dealt, and turns the Temple once four is on the ledger', () => {
    const temple = back('Ojer Axonil, Deepest Might', 'player');
    const s = human(table('player', { playerBattlefield: [temple, ...lands('player', 'Mountain', 3)], noncombatDamageByColorThisTurn: { player: { red: 3 } } }), 'player');
    expect(validateCosts(turning(temple), temple, s, 'player').reason).toBe('Activate only if red sources you controlled dealt 4 or more noncombat damage this turn (they dealt 3).');
    const four = { ...s, noncombatDamageByColorThisTurn: { player: { red: 4 } } };
    expect(validateCosts(turning(temple), temple, four, 'player').ok).toBe(true);
    const done = drain(act(four, 'player', turn(temple)));
    expect([names(done.playerBattlefield)[0], live(done, temple.instanceId).transformFaceIndex, fallback(done)]).toEqual(['Ojer Axonil, Deepest Might // Temple of Power', 0, false]);
  });
});

describe("Brass's Tunnel-Grinder // Tecutlan, the Searing Rift (EDHREC cluster 541)", () => {
  const GRINDER = "Brass's Tunnel-Grinder", TECUTLAN = 'Tecutlan, the Searing Rift';

  it('reads the end step trigger as an intervening "if you descended this turn", a bore counter, then the count that turns it; and Tecutlan\'s trigger as its own mana\'s', () => {
    const grinder = card(GRINDER, 'ai');
    expect(trigger(grinder, /end step/)).toMatchObject({ trigger: 'At the beginning of your end step', interveningIf: { kind: 'boardTrigger', condition: 'descended' },
      effects: [{ kind: 'counter', counterType: 'bore', amount: 1 }, { kind: 'conditional', condition: { kind: 'selfCountersAtLeast', counterType: 'bore', min: 3 }, then: [{ kind: 'removeAllOwnCounters', counterType: 'bore' }, { kind: 'transformSelf' }] }] });
    expect(trigger(back(GRINDER, 'ai'), /cast/)).toMatchObject({ trigger: 'Whenever you cast a permanent spell', manaProducedBySelf: true, effects: [{ kind: 'discover', amount: 'X', xFrom: 'subjectManaValue' }] });
    // Another permanent's mana is not this one's to ask about.
    expect(compileAbilities({ ...card('Sol Ring', 'ai'), rulesText: "Whenever you cast a permanent spell using mana produced by Tecutlan, discover X, where X is that spell's mana value." })[0].effects).toEqual([expect.objectContaining({ kind: 'unparsed' })]);
  });

  it.each(ENGINE)('%s: a creature of theirs died this turn — a bore counter at their end step; the third is removed with the others and the Grinder becomes Tecutlan, the same object', who => {
    const grinder = card(GRINDER, who, { counters: { bore: 2 } }), bears = card('Grizzly Bears', who), bolt = card('Lightning Bolt', who);
    const s = table(who, { currentPhase: 'main2', [who + 'Battlefield']: [grinder, bears], [who + 'Hand']: [bolt], [who + 'ManaPool']: pool({ R: 1 }) });
    // Nothing went to the graveyard: no trigger at all.
    expect([s.descendedThisTurn, toStep(s, 'end').stack.length]).toEqual([undefined, 0]);
    const died = cast(s, who, bolt, bears.instanceId);
    expect([names(died[who + 'Graveyard']).sort(), died.descendedThisTurn]).toEqual([['Grizzly Bears', 'Lightning Bolt'], { [who]: true }]);
    const end = toStep(died, 'end');
    expect(stackOf(end)).toEqual([["Brass's Tunnel-Grinder // Tecutlan, the Searing Rift End Step Trigger", who]]);
    const done = drain(end), land = live(done, grinder.instanceId);
    expect([land.name, land.typeLine, land.counters, land.enteredAt, land.transformFaceIndex, done.stack.length, fallback(done)]).toEqual([TECUTLAN, 'Legendary Land — Cave', {}, grinder.enteredAt, 1, 0, false]);
    expect(logged(done, /^\[Transform\] "Brass's Tunnel-Grinder \/\/ Tecutlan, the Searing Rift" transforms into "Tecutlan, the Searing Rift"\.$/)).toBe(true);
  });

  it.each(ENGINE)('%s: with one bore counter the second is put on and nothing turns; the next turn starts with nobody descended', who => {
    const grinder = card(GRINDER, who, { counters: { bore: 1 } });
    const s = { ...table(who, { currentPhase: 'main2', [who + 'Battlefield']: [grinder] }), descendedThisTurn: { [who]: true } };
    const done = drain(toStep(s, 'end'));
    expect([live(done, grinder.instanceId).name, live(done, grinder.instanceId).counters, done.stack.length]).toEqual(["Brass's Tunnel-Grinder // Tecutlan, the Searing Rift", { bore: 2 }, 0]);
    let n = done; for (let i = 0; i < 4 && n.activePlayer === who; i++) n = progressPhase(n);
    expect([n.activePlayer, n.descendedThisTurn]).toEqual([after(who), undefined]);
  });

  it('descending is a permanent card reaching your own graveyard from anywhere: a discarded land and a milled creature card do, an instant and a dying token do not, and an opponent\'s card is theirs', () => {
    const s = table('ai', { aiHand: [card('Opt', 'ai')], ai2Hand: [card('Forest', 'ai2')], aiLibrary: [card('Grizzly Bears', 'ai'), card('Forest', 'ai')] });
    const instant = applyMutations(s, [{ type: 'DISCARD', controller: 'ai', amount: 1 }], 'ai', ctx);
    expect([names(instant.aiGraveyard), instant.descendedThisTurn]).toEqual([['Opt'], undefined]);
    const land = applyMutations(instant, [{ type: 'DISCARD', controller: 'ai2', amount: 1 }], 'ai2', ctx);
    expect([names(land.ai2Graveyard), land.descendedThisTurn]).toEqual([['Forest'], { ai2: true }]);
    const milled = applyMutations(land, [{ type: 'MILL', controller: 'ai', amount: 1 }], 'ai', ctx);
    expect([names(milled.aiGraveyard), milled.descendedThisTurn]).toEqual([['Opt', 'Grizzly Bears'], { ai2: true, ai: true }]);
    const token = card('Grizzly Bears', 'ai3', { isToken: true }), shock = card('Shock', 'ai3');
    const gone = cast(table('ai3', { ai3Battlefield: [token], ai3Hand: [shock], ai3ManaPool: pool({ R: 1 }) }), 'ai3', shock, token.instanceId);
    expect([names(gone.ai3Battlefield), names(gone.ai3Graveyard), gone.descendedThisTurn]).toEqual([[], ['Shock'], undefined]);
    // From each seat's own chair, and in a scenario capture.
    expect(viewFor(milled, 'ai2').descendedThisTurn).toEqual({ ai: true, ai2: true });
    expect(viewFor({ ...s, descendedThisTurn: { ai3: true } }, 'ai3').descendedThisTurn).toEqual({ ai: true });
    expect(toScenario(milled).descendedThisTurn).toEqual({ ai2: true, ai: true });
  });

  it.each(ENGINE)('%s: Tecutlan\'s mana cast a Hill Giant — discover 4 finds the first nonland card of mana value 4 or less and the seat casts it free; a spell its other lands paid for discovers nothing', who => {
    const tecutlan = back(GRINDER, who), giant = card('Hill Giant', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who), ring = card('Sol Ring', who);
    const library = [card('Forest', who), wurm, bears, card('Island', who)];
    const s = table(who, { [who + 'Battlefield']: [tecutlan, ...lands(who, 'Mountain', 3)], [who + 'Hand']: [giant, ring], [who + 'Library']: library });
    const spent = act(s, who, { type: 'CAST_SPELL', cardId: giant.instanceId });
    expect([live(spent, tecutlan.instanceId).tapped, stackOf(spent)]).toEqual([true, [['Hill Giant', who], ['Tecutlan, the Searing Rift Cast Trigger', who]]]);
    expect(spent.stack[0].card.castManaRiders).toEqual([{ kind: 'producedBy', sourceId: tecutlan.instanceId, filter: expect.any(Object), source: TECUTLAN }]);
    const done = drain(spent);
    // The Forest and the Craw Wurm (6) are exiled past; the Grizzly Bears is cast; the rest goes to the bottom.
    expect([names(done[who + 'Battlefield']).filter(n => !/Mountain/.test(n)), names(done[who + 'Library']), names(done[who + 'Exile']), fallback(done)]).toEqual(
      [[TECUTLAN, 'Grizzly Bears', 'Hill Giant'], expect.arrayContaining(['Island', 'Forest', 'Craw Wurm']), [], false]);
    expect(logged(done, /discover/i)).toBe(true);
    // Three Mountains pay for a second Hill Giant with Tecutlan tapped: no record, no trigger.
    const second = card('Hill Giant', who), plain = act({ ...s, [who + 'Battlefield']: [{ ...tecutlan, tapped: true }, ...lands(who, 'Mountain', 4)], [who + 'Hand']: [second] }, who, { type: 'CAST_SPELL', cardId: second.instanceId });
    expect([stackOf(plain), plain.stack[0].card.castManaRiders]).toEqual([[['Hill Giant', who]], undefined]);
  });

  it.each(ENGINE)('%s: an instant paid for with Tecutlan\'s mana is no permanent spell — nothing triggers', who => {
    const tecutlan = back(GRINDER, who), bolt = card('Lightning Bolt', who);
    const s = table(who, { [who + 'Battlefield']: [tecutlan], [who + 'Hand']: [bolt] });
    const spent = act(s, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: after(who) });
    expect([live(spent, tecutlan.instanceId).tapped, stackOf(spent)]).toEqual([true, [['Lightning Bolt', who]]]);
  });

  it('the human who taps Tecutlan for a Hill Giant is shown what discover 4 found and may cast it or take it into their hand', () => {
    const tecutlan = back(GRINDER, 'player'), giant = card('Hill Giant', 'player'), bears = card('Grizzly Bears', 'player');
    const s = human(table('player', { playerBattlefield: [tecutlan, ...lands('player', 'Mountain', 3)], playerHand: [giant], playerLibrary: [card('Forest', 'player'), bears, card('Island', 'player')] }), 'player');
    const spent = act(s, 'player', { type: 'CAST_SPELL', cardId: giant.instanceId });
    expect(stackOf(spent)).toEqual([['Hill Giant', 'player'], ['Tecutlan, the Searing Rift Cast Trigger', 'player']]);
    const asked = resolveScriptedItem(spent, spent.stack.at(-1), ctx).state;
    expect(asked.pendingResolutionCast).toMatchObject({ controller: 'player', discover: { amount: 4, candidateName: 'Grizzly Bears' } });
    const kept = finishResolutionCast(asked, null);
    expect([names(kept.playerHand), names(kept.playerLibrary), stackOf(kept), fallback(kept)]).toEqual([['Grizzly Bears'], ['Island', 'Forest'], [['Hill Giant', 'player']], false]);
  });
});

describe('Thousand Moons Smithy // Barracks of the Thousand (EDHREC cluster 541)', () => {
  const SMITHY = 'Thousand Moons Smithy', BARRACKS = 'Barracks of the Thousand';
  const tappedNames = (s, who) => names(s[who + 'Battlefield'].filter(c => c.tapped)).sort();

  it('reads the first-main trigger as a tap of five untapped artifacts and/or creatures, then "if you do" the transform; and Barracks\' trigger as its own mana\'s', () => {
    const smithy = card(SMITHY, 'ai');
    expect(trigger(smithy, /first main/).effects).toEqual([expect.objectContaining({ kind: 'tapGate', count: 5, types: ['artifact', 'creature'] }),
      expect.objectContaining({ kind: 'ifYouDo', then: [expect.objectContaining({ kind: 'transformSelf' })] })]);
    expect(soleTapGate(trigger(smithy, /first main/))).toMatchObject({ count: 5, types: ['artifact', 'creature'] });
    expect(decisionServedTrigger(trigger(smithy, /first main/))).toBe(true);
    expect(trigger(back(SMITHY, 'ai'), /cast/)).toMatchObject({ trigger: 'Whenever you cast an artifact or creature spell', manaProducedBySelf: true, effects: [{ kind: 'token', subtype: 'Gnome Soldier', cdaToken: true }] });
    // A payoff the emitters cannot carry out whole is no tap gate.
    expect(soleTapGate({ effects: [{ kind: 'tapGate', count: 5, types: ['creature'] }, { kind: 'ifYouDo', then: [{ kind: 'unparsed' }] }] })).toBeNull();
  });

  it.each(ENGINE)('%s: with seven to choose from the seat taps the summoning-sick Bears, the plain artifact and its three smallest creatures — not the Smithy, the Sol Ring or the Craw Wurm — and the Smithy becomes Barracks, untapped, the same object', who => {
    const smithy = card(SMITHY, who, { counters: { charge: 2 } }), sick = card('Grizzly Bears', who, { summoningSickness: true }), ring = card('Sol Ring', who), fragment = card('Cryptolith Fragment', who, { rulesText: '' });
    const giants = [card('Hill Giant', who), card('Grizzly Bears', who), card('Grizzly Bears', who)], wurm = card('Craw Wurm', who);
    const s = table(who, { [who + 'Battlefield']: [smithy, wurm, ring, sick, fragment, ...giants, ...lands(who, 'Plains', 2)] });
    const begun = firstMain(s);
    expect(stackOf(begun)).toEqual([['Thousand Moons Smithy // Barracks of the Thousand First Main Phase Trigger', who]]);
    const done = drain(begun), barracks = live(done, smithy.instanceId);
    expect(tappedNames(done, who)).toEqual(['Cryptolith Fragment // Aurora of Emrakul', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Hill Giant']);
    expect([barracks.name, barracks.typeLine, barracks.tapped, barracks.counters, barracks.enteredAt, barracks.transformFaceIndex, done.stack.length, fallback(done)]).toEqual(
      [BARRACKS, 'Legendary Artifact Land', false, { charge: 2 }, smithy.enteredAt, 1, 0, false]);
    expect(logged(done, new RegExp(`^\\[Pay-gate\\] "Thousand Moons Smithy // Barracks of the Thousand": ${who.toUpperCase()} taps `))).toBe(true);
  });

  it.each(ENGINE)('%s: with exactly five — the Smithy among them — it taps itself too and Barracks stays tapped; with four nothing is tapped and nothing turns', who => {
    const smithy = card(SMITHY, who), others = [card('Hill Giant', who), card('Grizzly Bears', who), card('Craw Wurm', who), card('Sol Ring', who)];
    const five = drain(firstMain(table(who, { [who + 'Battlefield']: [smithy, ...others, ...lands(who, 'Plains', 3)] })));
    expect([tappedNames(five, who), live(five, smithy.instanceId).typeLine]).toEqual([['Barracks of the Thousand', 'Craw Wurm', 'Grizzly Bears', 'Hill Giant', 'Sol Ring'], 'Legendary Artifact Land']);
    // A tapped Hill Giant leaves four: the lands do not count.
    const four = drain(firstMain(table(who, { [who + 'Battlefield']: [smithy, { ...others[0], tapped: true }, ...others.slice(1), ...lands(who, 'Plains', 3)] })));
    expect([tappedNames(four, who), live(four, smithy.instanceId).name, four.stack.length]).toEqual([['Hill Giant'], 'Thousand Moons Smithy // Barracks of the Thousand', 0]);
    expect(logged(four, new RegExp(`^\\[Pay-gate\\] "Thousand Moons Smithy // Barracks of the Thousand": ${who.toUpperCase()} taps nothing\\.$`))).toBe(true);
  });

  it('the human is shown their untapped artifacts and creatures and must choose exactly five or none; five tap and turn the Smithy, none leave it', () => {
    const smithy = card(SMITHY, 'player'), bears = [1, 2, 3, 4].map(() => card('Grizzly Bears', 'player')), ring = card('Sol Ring', 'player'), spent = card('Hill Giant', 'player', { tapped: true });
    const s = human(table('player', { playerBattlefield: [smithy, ...bears, ring, spent, ...lands('player', 'Plains', 2)] }), 'player');
    const begun = firstMain(s), asked = resolveScriptedItem(begun, begun.stack.at(-1), ctx).state;
    const q = asked.pendingResolutionChoice;
    expect([q.kind, q.min, q.max, q.exactOrNone, q.audience, names(q.cards), q.prompt]).toEqual(['cards', 0, 5, true, 'player',
      ['Thousand Moons Smithy // Barracks of the Thousand', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Sol Ring'],
      '"Thousand Moons Smithy // Barracks of the Thousand": you may tap 5 untapped artifacts and/or creatures you control. Choose exactly 5, or none to decline.']);
    // Four is no answer; a tapped creature or a land is not offered.
    expect(answerResolutionChoice(asked, bears.map(c => c.instanceId), ctx)).toBe(asked);
    expect(answerResolutionChoice(asked, [...bears.map(c => c.instanceId), spent.instanceId], ctx)).toBe(asked);
    const paid = answerResolutionChoice(asked, [...bears, ring].map(c => c.instanceId), ctx);
    expect([tappedNames(paid, 'player'), live(paid, smithy.instanceId).name, live(paid, smithy.instanceId).tapped, !!paid.pendingResolutionChoice, paid.stack.length, fallback(paid)]).toEqual(
      [['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Hill Giant', 'Sol Ring'], BARRACKS, false, false, 0, false]);
    const declined = answerResolutionChoice(asked, [], ctx);
    expect([tappedNames(declined, 'player'), live(declined, smithy.instanceId).name, declined.stack.length]).toEqual([['Hill Giant'], 'Thousand Moons Smithy // Barracks of the Thousand', 0]);
  });

  it.each(ENGINE)('%s: Barracks\' mana cast a Grizzly Bears — a Gnome Soldier as large as the artifacts and creatures its controller controls; an instant, or a creature other lands paid for, makes none', who => {
    const barracks = back(SMITHY, who), bears = card('Grizzly Bears', who), ring = card('Sol Ring', who);
    const s = table(who, { [who + 'Battlefield']: [barracks, ring, card('Forest', who)], [who + 'Hand']: [bears] });
    const spent = act(s, who, { type: 'CAST_SPELL', cardId: bears.instanceId });
    expect([live(spent, barracks.instanceId).tapped, stackOf(spent)]).toEqual([true, [['Grizzly Bears', who], ['Barracks of the Thousand Cast Trigger', who]]]);
    // The trigger resolves first: the Gnome counts itself, the Sol Ring and Barracks — an artifact land — then the Bears.
    const made = resolveScriptedItem(spent, spent.stack.at(-1), ctx).state, gnome = made[who + 'Battlefield'].find(c => c.isToken);
    expect([gnome.name, gnome.typeLine, effectiveStats(made, gnome).power, effectiveStats(made, gnome).toughness]).toEqual(['Gnome Soldier Token', 'Token Artifact Creature — Gnome Soldier', 3, 3]);
    const done = drain(made);
    expect([effectiveStats(done, live(done, gnome.instanceId)).power, names(done[who + 'Battlefield']).includes('Grizzly Bears'), fallback(done)]).toEqual([4, true, false]);
    const opt = card('Opt', who), instant = act(table(who, { [who + 'Battlefield']: [barracks, card('Island', who)], [who + 'Hand']: [opt] }), who, { type: 'CAST_SPELL', cardId: opt.instanceId });
    expect(stackOf(instant)).toEqual([['Opt', who]]);
    const second = card('Grizzly Bears', who), other = act(table(who, { [who + 'Battlefield']: [{ ...barracks, tapped: true }, ...lands(who, 'Forest', 2)], [who + 'Hand']: [second] }), who, { type: 'CAST_SPELL', cardId: second.instanceId });
    expect(stackOf(other)).toEqual([['Grizzly Bears', who]]);
  });
});

describe('Jin-Gitaxias // The Great Synthesis (EDHREC cluster 541)', () => {
  const JIN = 'Jin-Gitaxias', SYNTHESIS = 'The Great Synthesis';
  const hand = (who, n, name = 'Opt') => Array.from({ length: n }, () => card(name, who));
  const library = (who, n) => Array.from({ length: n }, () => card('Island', who));

  it('reads the Praetor\'s condition — seven or more cards in hand, as a sorcery — and each chapter of The Great Synthesis', () => {
    const jin = card(JIN, 'ai'), saga = back(JIN, 'ai');
    expect(turning(jin)).toMatchObject({ timing: 'sorcery', activationCondition: { kind: 'handAtLeast', min: 7 }, effects: [{ kind: 'exileReturnSelf', transformed: true, control: 'owner' }] });
    expect(chapter(saga, 1).effects).toEqual([expect.objectContaining({ kind: 'draw', who: 'you', variable: 'handSize' }), expect.objectContaining({ kind: 'noMaxHandSizeWhileControlled' })]);
    expect(chapter(saga, 2).effects).toEqual([expect.objectContaining({ kind: 'massBounce', filter: 'creature', exceptSubtype: 'Phyrexian' })]);
    expect(chapter(saga, 3).effects).toEqual([expect.objectContaining({ kind: 'castFromHandFree', maxManaValue: null, anyNumber: true }), expect.objectContaining({ kind: 'exileReturnSelf', transformed: false })]);
    expect(handResolutionCastShape([chapter(saga, 3)])).toMatchObject({ multiple: true, after: [{ kind: 'exileReturnSelf' }] });
    expect([1, 2, 3].map(n => decisionServedTrigger(chapter(saga, n)) || chapter(saga, n).effects.every(e => e.kind !== 'unparsed'))).toEqual([true, true, true]);
  });

  it.each(ENGINE)('%s: six cards in hand refuse; with seven Jin-Gitaxias is exiled and returns as The Great Synthesis, a new object — chapter I draws seven more and lifts the maximum hand size while the Saga is theirs', who => {
    const jin = card(JIN, who, { counters: { '+1/+1': 2 } }), islands = lands(who, 'Island', 4);
    const s = table(who, { [who + 'Battlefield']: [jin, ...islands], [who + 'Hand']: hand(who, 7), [who + 'Library']: library(who, 12) });
    expect(validateCosts(turning(jin), jin, { ...s, [who + 'Hand']: hand(who, 6) }, who)).toMatchObject({ ok: false, reason: 'Activate only if you have 7 or more cards in your hand (you have 6).' });
    expect(validate({ ...s, activePlayer: after(who) }, who, turn(jin)).ok).toBe(false);
    const stacked = act(s, who, turn(jin));
    const returned = resolveScriptedItem(stacked, stacked.stack.at(-1), ctx).state, saga = returned[who + 'Battlefield'].find(c => c.name === SYNTHESIS);
    expect([saga.typeLine, saga.counters, saga.instanceId === jin.instanceId && saga.enteredAt === jin.enteredAt, saga.transformFaceIndex, stackOf(returned), maxHandSizeFor(returned, who)]).toEqual(
      ['Enchantment — Saga', { lore: 1 }, false, 1, [['The Great Synthesis Chapter', who]], 7]);
    const done = drain(returned);
    expect([done[who + 'Hand'].length, done[who + 'Library'].length, maxHandSizeFor(done, who), maxHandSizeFor(done, after(who)), done.stack.length, fallback(done)]).toEqual([14, 5, Infinity, 7, 0, false]);
    expect(done[who + 'Battlefield'].find(c => c.name === SYNTHESIS).noMaxHandFor).toBe(who);
    expect(logged(done, new RegExp(`^${who.toUpperCase()} has no maximum hand size for as long as they control "The Great Synthesis"\\.$`))).toBe(true);
    // The stamp is the Saga's under that player: it is seen from their own chair, and gone when the Saga leaves.
    expect(maxHandSizeFor(viewFor(done, who), 'ai')).toBe(Infinity);
    const gone = applyMutations(done, [{ type: 'MOVE_CARD', cardId: done[who + 'Battlefield'].find(c => c.name === SYNTHESIS).instanceId, to: 'hand' }], who, ctx);
    expect(maxHandSizeFor(gone, who)).toBe(7);
    // Under another player's control it lifts nobody's maximum: the stamp names who resolved the chapter.
    const stolen = { ...done, [who + 'Battlefield']: [], [after(who) + 'Battlefield']: done[who + 'Battlefield'] };
    expect([maxHandSizeFor(stolen, who), maxHandSizeFor(stolen, after(who))]).toEqual([7, 7]);
  });

  it.each(ENGINE)('%s: chapter II returns every non-Phyrexian creature to its owner\'s hand, every player\'s — Vorinclex, a Phyrexian, stays', who => {
    const saga = back(JIN, who, { counters: { lore: 1 } }), foe = after(who);
    const vorinclex = card('Vorinclex', foe), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', foe), ring = card('Sol Ring', foe);
    const s = table(who, { [who + 'Battlefield']: [saga, bears], [foe + 'Battlefield']: [vorinclex, wurm, ring] });
    const done = drain(firstMain(s));
    expect([names(done[who + 'Battlefield']), names(done[foe + 'Battlefield']), names(done[who + 'Hand']).includes('Grizzly Bears'), names(done[foe + 'Hand']), done[who + 'Battlefield'][0].counters, fallback(done)]).toEqual(
      [[SYNTHESIS], ['Vorinclex // The Grand Evolution', 'Sol Ring'], true, ['Craw Wurm'], { lore: 2 }, false]);
  });

  it.each(ENGINE)('%s: chapter III — the seat casts the Hill Giant and the Sol Ring from its hand without paying, keeps the land, and the Saga is exiled and returns as Jin-Gitaxias, a new object, before they resolve', who => {
    const saga = back(JIN, who, { counters: { lore: 2 } }), giant = card('Hill Giant', who), ring = card('Sol Ring', who), island = card('Island', who);
    const s = table(who, { [who + 'Battlefield']: [saga], [who + 'Hand']: [giant, ring, island] });
    const begun = firstMain(s);
    expect([stackOf(begun), begun[who + 'Battlefield'][0].counters]).toEqual([[['The Great Synthesis Chapter', who]], { lore: 3 }]);
    const cast3 = resolveScriptedItem(begun, begun.stack.at(-1), ctx).state, jin = cast3[who + 'Battlefield'].find(c => /^Jin-Gitaxias/.test(c.name));
    expect([stackOf(cast3).map(([name]) => name).sort(), names(cast3[who + 'Hand']), !!cast3.pendingResolutionCast, cast3[who + 'ManaPool']]).toEqual([['Hill Giant', 'Sol Ring'], ['Island'], false, pool({})]);
    expect([jin.name, jin.typeLine, jin.instanceId === saga.instanceId && jin.enteredAt === saga.enteredAt, jin.counters, jin.transformFaceIndex ?? 0, maxHandSizeFor(cast3, who)]).toEqual(
      ['Jin-Gitaxias // The Great Synthesis', 'Legendary Creature — Phyrexian Praetor', false, {}, 0, 7]);
    const done = drain(cast3);
    expect([names(done[who + 'Battlefield']).sort(), done.stack.length, fallback(done)]).toEqual([['Hill Giant', 'Jin-Gitaxias // The Great Synthesis', 'Sol Ring'], 0, false]);
  });

  it.each(ENGINE)('%s: chapter III with nothing to cast still exiles the Saga and returns it', who => {
    const saga = back(JIN, who, { counters: { lore: 2 } });
    const done = drain(firstMain(table(who, { [who + 'Battlefield']: [saga], [who + 'Hand']: [card('Island', who)] })));
    expect([names(done[who + 'Battlefield']), names(done[who + 'Hand']), names(done[who + 'Graveyard']), names(done[who + 'Exile']), done.stack.length]).toEqual([['Jin-Gitaxias // The Great Synthesis'], ['Island'], [], [], 0]);
  });

  it('the human\'s chapter III is one window over the spells in their hand: each cast leaves it open for the rest, and "finish" exiles the Saga and returns it', () => {
    const saga = back(JIN, 'player', { counters: { lore: 2 } }), giant = card('Hill Giant', 'player'), ring = card('Sol Ring', 'player'), opt = card('Opt', 'player'), island = card('Island', 'player');
    const s = human(table('player', { playerBattlefield: [saga], playerHand: [giant, ring, opt, island] }), 'player');
    const begun = firstMain(s), asked = resolveScriptedItem(begun, begun.stack.at(-1), ctx).state;
    expect(asked.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: SYNTHESIS, sourceZone: 'Hand', multiple: true, cardIds: [giant.instanceId, ring.instanceId, opt.instanceId] });
    expect(names(asked.playerBattlefield)).toEqual([SYNTHESIS]);
    const one = act(asked, 'player', { type: 'CAST_SPELL', cardId: ring.instanceId });
    expect([one.pendingResolutionCast.cardIds, stackOf(one).map(([name]) => name), one.playerManaPool, names(one.playerBattlefield)]).toEqual(
      [[giant.instanceId, opt.instanceId], ['The Great Synthesis Chapter', 'Sol Ring'], pool({}), [SYNTHESIS]]);
    const finished = finishResolutionCast(one, null, ctx);
    expect([!!finished.pendingResolutionCast, stackOf(finished).map(([name]) => name), names(finished.playerBattlefield), names(finished.playerHand).sort(), fallback(finished)]).toEqual(
      [false, ['Sol Ring'], ['Jin-Gitaxias // The Great Synthesis'], ['Hill Giant', 'Island', 'Opt'], false]);
  });
});

describe('The Emperor of Palamecia // The Lord Master of Hell (EDHREC cluster 541)', () => {
  const EMPEROR = 'The Emperor of Palamecia', MASTER = 'The Lord Master of Hell';
  const island = who => lands(who, 'Island', 5);

  it('reads the cast trigger as an intervening "if at least four mana was spent to cast it", a counter, then the count that turns it', () => {
    const emperor = card(EMPEROR, 'ai');
    expect(trigger(emperor, /cast/)).toMatchObject({ trigger: 'Whenever you cast a noncreature spell', interveningIf: { kind: 'manaSpentAtLeast', min: 4 },
      effects: [{ kind: 'counter', counterType: '+1/+1', amount: 1 }, { kind: 'conditional', condition: { kind: 'selfCountersAtLeast', counterType: '+1/+1', min: 3 }, then: [{ kind: 'transformSelf' }] }] });
    expect(trigger(back(EMPEROR, 'ai'), /attacks/).effects).toEqual([expect.objectContaining({ kind: 'damage', amount: 'X', target: 'each opponent' })]);
  });

  it.each(ENGINE)('%s: a Harmonize paid for with four mana puts the third counter on and the Emperor becomes The Lord Master of Hell, the same object with its counters; three mana, a creature spell or a first counter turn nothing', who => {
    const emperor = card(EMPEROR, who, { counters: { '+1/+1': 2 } }), harmonize = card('Harmonize', who), divination = card('Divination', who), giant = card('Hill Giant', who);
    const s = table(who, { [who + 'Battlefield']: [emperor, ...lands(who, 'Forest', 4), ...lands(who, 'Island', 3), card('Mountain', who)], [who + 'Hand']: [harmonize, divination, giant] });
    const cheap = act(s, who, { type: 'CAST_SPELL', cardId: divination.instanceId });
    expect([cheap.stack[0].card.castManaSpent, stackOf(cheap)]).toEqual([3, [['Divination', who]]]);
    const creature = act(s, who, { type: 'CAST_SPELL', cardId: giant.instanceId });
    expect([creature.stack[0].card.castManaSpent, stackOf(creature)]).toEqual([4, [['Hill Giant', who]]]);
    const four = act(s, who, { type: 'CAST_SPELL', cardId: harmonize.instanceId });
    expect([four.stack[0].card.castManaSpent, stackOf(four)]).toEqual([4, [['Harmonize', who], ['The Emperor of Palamecia // The Lord Master of Hell Cast Trigger', who]]]);
    const turned = resolveScriptedItem(four, four.stack.at(-1), ctx).state, master = live(turned, emperor.instanceId);
    expect([master.name, master.typeLine, master.counters, master.enteredAt, master.transformFaceIndex, effectiveStats(turned, master).power, stackOf(turned), fallback(turned)]).toEqual(
      [MASTER, 'Legendary Creature — Demon Noble Wizard', { '+1/+1': 3 }, emperor.enteredAt, 1, Number(master.power) + 3, [['Harmonize', who]], false]);
    // With no counter yet the first is put on and the Emperor stays.
    const first = drain(act({ ...s, [who + 'Battlefield']: s[who + 'Battlefield'].map(c => c.instanceId === emperor.instanceId ? { ...c, counters: {} } : c) }, who, { type: 'CAST_SPELL', cardId: harmonize.instanceId }));
    expect([live(first, emperor.instanceId).name, live(first, emperor.instanceId).counters, first.stack.length]).toEqual(['The Emperor of Palamecia // The Lord Master of Hell', { '+1/+1': 1 }, 0]);
  });

  it.each(ENGINE)('%s: The Lord Master of Hell attacks — damage to each opponent equal to the noncreature, nonland cards in its controller\'s graveyard', who => {
    const master = back(EMPEROR, who), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [master], [who + 'Graveyard']: [card('Opt', who), card('Harmonize', who), card('Sol Ring', who), card('Grizzly Bears', who), card('Island', who)] });
    const done = drain(attack(s, who, foe, [master]));
    expect([lifeOf(done), done.stack.length, fallback(done)]).toEqual([SEATS.map(seat => (seat === who ? 40 : 37)), 0, false]);
    // An empty graveyard deals none.
    const none = drain(attack({ ...s, [who + 'Graveyard']: [card('Grizzly Bears', who)] }, who, foe, [master]));
    expect(lifeOf(none)).toEqual([40, 40, 40, 40]);
  });

  it('the human\'s Emperor: a spell cast without paying its mana cost spent no mana and adds no counter; four Islands do', () => {
    const emperor = card(EMPEROR, 'player', { counters: { '+1/+1': 2 } }), harmonize = card('Harmonize', 'player');
    const s = human(table('player', { playerBattlefield: [emperor, ...island('player')], playerHand: [harmonize], playerManaPool: pool({ G: 2 }) }), 'player');
    const paid = act(s, 'player', { type: 'CAST_SPELL', cardId: harmonize.instanceId });
    expect(stackOf(paid).map(([name]) => name)).toEqual(['Harmonize', 'The Emperor of Palamecia // The Lord Master of Hell Cast Trigger']);
    expect(live(drain(paid), emperor.instanceId).name).toBe(MASTER);
    // The same spell put on the stack for no mana (a free cast), and one whose cast never said what it spent.
    const free = pushSpellToStack(s, { instanceId: 'st_free', controller: 'player', castFrom: 'hand', card: { ...harmonize, castManaSpent: 0 } }, ctx).state;
    const unsaid = pushSpellToStack(s, { instanceId: 'st_unsaid', controller: 'player', castFrom: 'hand', card: harmonize }, ctx).state;
    expect([stackOf(free).map(([name]) => name), stackOf(unsaid).map(([name]) => name)]).toEqual([['Harmonize'], ['Harmonize']]);
  });
});

describe('Cryptolith Fragment // Aurora of Emrakul (EDHREC cluster 541)', () => {
  const FRAGMENT = 'Cryptolith Fragment', AURORA = 'Aurora of Emrakul';
  const lives = (s, n) => ({ ...s, ...Object.fromEntries(SEATS.map((seat, i) => [seat + 'Life', Array.isArray(n) ? n[i] : n])) });
  const upkeep = s => toStep({ ...s, currentPhase: 'untap' }, 'upkeep');

  it('reads the upkeep trigger as an intervening "if each player has 10 or less life" and a transform', () => {
    expect(trigger(card(FRAGMENT, 'ai'), /upkeep/)).toMatchObject({ trigger: 'At the beginning of your upkeep', interveningIf: { kind: 'boardTrigger', condition: 'eachPlayerLifeAtMost', params: { max: 10 } }, effects: [{ kind: 'transformSelf' }] });
  });

  it.each(ENGINE)('%s: with every player at 10 or less the Fragment becomes Aurora of Emrakul at its controller\'s upkeep, the same object; one player at 11 and nothing triggers', who => {
    const fragment = card(FRAGMENT, who, { tapped: true, counters: { charge: 1 } });
    const s = table(who, { [who + 'Battlefield']: [fragment] });
    expect(upkeep(lives(s, [10, 9, 11, 3])).stack.length).toBe(0);
    const begun = upkeep(lives(s, [10, 9, 10, 3]));
    expect(stackOf(begun)).toEqual([['Cryptolith Fragment // Aurora of Emrakul Upkeep Trigger', who]]);
    const done = drain(begun), aurora = live(done, fragment.instanceId);
    expect([aurora.name, aurora.typeLine, aurora.counters, aurora.enteredAt, aurora.transformFaceIndex, aurora.tapped, effectiveStats(done, aurora).power, effectiveStats(done, aurora).toughness, fallback(done)]).toEqual(
      [AURORA, 'Creature — Eldrazi Reflection', { charge: 1 }, fragment.enteredAt, 1, true, 1, 4, false]);
    // In another player's upkeep it does not trigger.
    const other = toStep({ ...lives(s, 5), activePlayer: after(who), priorityPlayer: after(who), currentPhase: 'untap' }, 'upkeep');
    expect(other.stack.length).toBe(0);
  });

  it.each(ENGINE)('%s: a player back above 10 as the trigger resolves — the Fragment stays; a player who has left the game is not counted', who => {
    const fragment = card(FRAGMENT, who), foe = after(who);
    const begun = upkeep(lives(table(who, { [who + 'Battlefield']: [fragment] }), 10));
    const healed = drain({ ...begun, [foe + 'Life']: 14 });
    expect([live(healed, fragment.instanceId).name, healed.stack.length]).toEqual(['Cryptolith Fragment // Aurora of Emrakul', 0]);
    const s = lives(table(who, { [who + 'Battlefield']: [fragment] }), 10), gone = { ...s, [foe + 'Life']: 40, seats: { ...s.seats, [foe]: { ...s.seats[foe], eliminated: { reason: 'life', turn: 1 } } } };
    expect(live(drain(upkeep(gone)), fragment.instanceId).name).toBe(AURORA);
  });

  it.each(ENGINE)('%s: Aurora of Emrakul attacks — each opponent loses 3 life', who => {
    const aurora = back(FRAGMENT, who), foe = after(who);
    const done = drain(attack(table(who, { [who + 'Battlefield']: [aurora] }), who, foe, [aurora]));
    expect([lifeOf(done), done.stack.length, fallback(done)]).toEqual([SEATS.map(seat => (seat === who ? 40 : 37)), 0, false]);
  });
});

describe('Journey to Eternity // Atzal, Cave of Eternity (EDHREC cluster 541)', () => {
  const JOURNEY = 'Journey to Eternity', ATZAL = 'Atzal, Cave of Eternity';
  const onField = (s, who) => s[who + 'Battlefield'].map(c => [c.name, c.attachedTo ?? null, !!c.tapped]);
  // `who`'s creature wearing the Journey, and an opponent's Lightning Bolt for it.
  const worn = (who, host = card('Grizzly Bears', who)) => {
    const foe = after(who), journey = card(JOURNEY, who, { attachedTo: host.instanceId, attachedAt: 2 }), bolt = card('Lightning Bolt', foe);
    return { host, journey, bolt, foe, s: table(who, { [who + 'Battlefield']: [host, journey], [foe + 'Hand']: [bolt], [foe + 'ManaPool']: pool({ R: 1 }), priorityPlayer: foe }) };
  };
  const reanimation = c => compileAbilities(c).find(a => a.kind === 'activated' && a.effects.some(e => e.kind === 'reanimate'));

  it('reads the death trigger as the creature\'s return, then the Aura\'s as its back face; and Atzal\'s mana and its return of a creature card', () => {
    const journey = card(JOURNEY, 'ai'), atzal = back(JOURNEY, 'ai');
    expect(trigger(journey, /dies/)).toMatchObject({ trigger: 'When enchanted creature dies', effects: [{ kind: 'returnHostThenSelfTransformed' }] });
    expect(decisionServedTrigger(trigger(journey, /dies/))).toBe(true);
    expect(compileAbilities(atzal).map(a => [a.kind, a.effects.map(e => e.kind)])).toEqual([['mana', ['mana']], ['activated', ['reanimate']]]);
    expect(reanimation(atzal).costs.map(c => c.kind)).toEqual(['mana', 'tap']);
  });

  it.each(ENGINE)('%s: the enchanted Grizzly Bears dies — it returns under its controller\'s control, then the Journey returns from the graveyard as Atzal, Cave of Eternity, a land attached to nothing', who => {
    const { s, host, journey, bolt, foe } = worn(who);
    const died = act(s, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: host.instanceId });
    const struck = resolveScriptedItem(died, died.stack.at(-1), ctx).state;
    expect([onField(struck, who), names(struck[who + 'Graveyard']).sort(), stackOf(struck)]).toEqual([[], ['Grizzly Bears', 'Journey to Eternity // Atzal, Cave of Eternity'], [['Journey to Eternity // Atzal, Cave of Eternity Death Trigger', who]]]);
    const done = drain(struck), atzal = done[who + 'Battlefield'].find(c => c.name === ATZAL);
    expect([onField(done, who), names(done[who + 'Graveyard']), done.stack.length, fallback(done)]).toEqual([[['Grizzly Bears', null, false], [ATZAL, null, false]], [], 0, false]);
    expect([atzal.typeLine, atzal.transformFaceIndex, atzal.instanceId === journey.instanceId && atzal.enteredAt === journey.enteredAt, live(done, host.instanceId).damageMarked || 0]).toEqual(['Legendary Land', 1, false, 0]);
  });

  it.each(ENGINE)('%s: a token it enchanted is no card — Atzal returns alone; a creature card exiled from the graveyard in response stays exiled; a Journey gone from the graveyard does not return', who => {
    const token = worn(who, card('Grizzly Bears', who, { isToken: true }));
    const gone = drain(act(token.s, token.foe, { type: 'CAST_SPELL', cardId: token.bolt.instanceId, targetCardId: token.host.instanceId }));
    expect([onField(gone, who), names(gone[who + 'Graveyard']), gone.stack.length]).toEqual([[[ATZAL, null, false]], [], 0]);
    const { s, host, journey, bolt, foe } = worn(who);
    const cast1 = act(s, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: host.instanceId });
    const struck = resolveScriptedItem(cast1, cast1.stack.at(-1), ctx).state;
    const exiled = drain(applyMutations(struck, [{ type: 'MOVE_CARD', cardId: host.instanceId, to: 'exile' }], foe, ctx));
    expect([onField(exiled, who), names(exiled[who + 'Exile'])]).toEqual([[[ATZAL, null, false]], ['Grizzly Bears']]);
    const lost = drain(applyMutations(struck, [{ type: 'MOVE_CARD', cardId: journey.instanceId, to: 'exile' }], foe, ctx));
    expect([onField(lost, who), names(lost[who + 'Exile'])]).toEqual([[['Grizzly Bears', null, false]], ['Journey to Eternity // Atzal, Cave of Eternity']]);
  });

  it.each(ENGINE)('%s: Atzal taps for mana of any color, and for {3}{B}{G} returns the Craw Wurm from its controller\'s graveyard to the battlefield', who => {
    const atzal = back(JOURNEY, who), wurm = card('Craw Wurm', who), bolt = card('Lightning Bolt', who), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [atzal, ...lands(who, 'Swamp', 3), ...lands(who, 'Forest', 2)], [who + 'Graveyard']: [wurm], [who + 'Hand']: [bolt] });
    // The land alone pays for a red spell.
    const red = act({ ...s, [who + 'Battlefield']: [atzal] }, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: foe });
    expect([live(red, atzal.instanceId).tapped, stackOf(red)]).toEqual([true, [['Lightning Bolt', who]]]);
    const ability = reanimation(atzal);
    const activated = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: atzal.instanceId, abilityId: ability.id, targetCardId: wurm.instanceId });
    expect([live(activated, atzal.instanceId).tapped, activated[who + 'Battlefield'].filter(c => c.tapped).length, activated.stack.length]).toEqual([true, 6, 1]);
    const done = drain(activated);
    expect([names(done[who + 'Battlefield']).includes('Craw Wurm'), names(done[who + 'Graveyard']), done.stack.length, fallback(done)]).toEqual([true, [], 0, false]);
  });

  it('the human\'s Journey returns their creature and the land the same way, and their Atzal asks for the creature card to return', () => {
    const { s, host, bolt, foe } = worn('player');
    const cast1 = act(human(s, 'player'), foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: host.instanceId });
    const done = drain(cast1);
    expect([onField(done, 'player'), done.stack.length, fallback(done)]).toEqual([[['Grizzly Bears', null, false], [ATZAL, null, false]], 0, false]);
    const atzal = done.playerBattlefield.find(c => c.name === ATZAL), wurm = card('Craw Wurm', 'player'), other = card('Hill Giant', 'ai');
    const board = { ...done, activePlayer: 'player', priorityPlayer: 'player', playerGraveyard: [wurm, card('Opt', 'player')], aiGraveyard: [other], playerBattlefield: [...done.playerBattlefield, ...lands('player', 'Swamp', 3), ...lands('player', 'Forest', 2)] };
    const ability = reanimation(atzal);
    expect(validate(board, 'player', { type: 'ACTIVATE_ABILITY', cardId: atzal.instanceId, abilityId: ability.id, targetCardId: other.instanceId }).ok).toBe(false);
    expect(validate(board, 'player', { type: 'ACTIVATE_ABILITY', cardId: atzal.instanceId, abilityId: ability.id, targetCardId: wurm.instanceId }).ok).toBe(true);
    const back1 = drain(act(board, 'player', { type: 'ACTIVATE_ABILITY', cardId: atzal.instanceId, abilityId: ability.id, targetCardId: wurm.instanceId }));
    expect([names(back1.playerBattlefield).includes('Craw Wurm'), names(back1.playerGraveyard)]).toEqual([true, ['Opt']]);
  });
});
