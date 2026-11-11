// EDHREC cluster 548 — double-faced permanents that transform in place. A
// permanent that transforms is the same object, with its counters, damage
// and attachments (CR 701.28); only a double-faced permanent transforms; and
// an ability that transforms "it" after the permanent has left does nothing.
// One describe per group — a trigger that ends in the transform, an
// activated ability that does, and what happens as or when the permanent
// transforms — each on the real cards, the most played first: the line that
// turns it over, then the back face's own lines. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-transformers-548.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, decisionServedTrigger, quotedEmblemServed, toMutations } from '../abilities';
import { validateCosts } from '../abilityCosts';
import { applyAiAction } from '../aiExecutor';
import { declareAttackers } from '../attackers';
import { boardTriggerCondition, boardTriggerConditionHolds } from '../boardTriggerConditions';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { resumeRequest } from '../requests';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamageStep } from '../combatDamage';
import { runStateBasedActions } from '../sba';
import { effectiveStats } from '../statics';
import { transformFace, transformEmblemOf, isTransformEmblemLine } from '../transform';
import { validateAiAction } from '../../services/aiValidation';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name.split(' // ')[0] === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_tf_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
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
const several = (owner, name, n, extra) => Array.from({ length: n }, () => card(name, owner, extra));
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', Array.from({ length: 6 }, () => card('Forest', seat))])), ...over });
// The active player's end step (or upkeep, beginning of combat …), from the step before it, with the step's triggers raised.
const toStep = (s, step) => { let n = s; for (let i = 0; i < 14 && n.currentPhase !== step; i++) n = progressPhase(n); expect(n.currentPhase).toBe(step); return beginPhaseTriggers(n, ctx); };
const upkeep = s => toStep({ ...s, currentPhase: 'untap' }, 'upkeep');
const combat = s => toStep({ ...s, currentPhase: 'main1' }, 'beginCombat');
const endStep = s => toStep({ ...s, currentPhase: 'main2' }, 'end');
const stackOf = s => s.stack.map(i => [i.card.name, i.controller]);
const trigger = (c, re) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger));
const whole = name => fixture.cards.find(c => c.name.split(' // ')[0] === name).name;
const face = (name, i = 1) => fixture.cards.find(c => c.name.split(' // ')[0] === name).cardFaces[i];
// What the permanent shows: its name, type line, face and how often it has transformed.
const shows = (s, c) => { const p = live(s, c.instanceId); return p ? [p.name, p.typeLine, p.transformFaceIndex ?? 0, p.transformCount || 0] : null; };
const turnedOver = name => [face(name).name, face(name).typeLine, 1, 1];
const unturned = name => [whole(name), face(name, 0).typeLine, 0, 0];
const attack = (s, who, foe, attackers) => { const d = declareAttackers({ ...s, currentPhase: 'declareAttackers' }, who, attackers.map(c => ({ cardId: c.instanceId, defender: foe })), ctx); expect(d.refused).toEqual([]); return d.state; };
const lifeOf = s => SEATS.map(seat => s[seat + 'Life']);
const lives = (s, n) => ({ ...s, ...Object.fromEntries(SEATS.map((seat, i) => [seat + 'Life', Array.isArray(n) ? n[i] : n])) });
// The activated ability of `c` whose effects (inside a conditional too) transform it, and its activation.
const transforms = e => e.kind === 'transformSelf' || (e.then || []).some(transforms);
const turning = c => compileAbilities(c).find(a => ['activated', 'loyalty'].includes(a.kind) && a.effects.some(transforms));
const activate = (c, ability = turning(c), extra = {}) => ({ type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: ability.id, ...extra });
const token = (owner, name = 'Grizzly Bears', extra = {}) => card(name, owner, { isToken: true, ...extra });
// A predefined artifact token (Treasure, Blood, Clue), as the engine makes it.
const TOKEN_TEXT = { Treasure: '{T}, Sacrifice this token: Add one mana of any color.', Blood: '{1}, {T}, Discard a card, Sacrifice this token: Draw a card.', Clue: '{2}, Sacrifice this token: Draw a card.' };
const trinket = (owner, kind) => token(owner, 'Sol Ring', { name: `${kind} Token`, typeLine: `Token Artifact — ${kind}`, rulesText: TOKEN_TEXT[kind], manaCost: '', cmc: 0 });
// The human's click on a target for the trigger on top of the stack.
const aim = (s, targetId) => ({ ...s, stack: [...s.stack.slice(0, -1), { ...s.stack.at(-1), targetCardId: targetId }] });
const ask = s => resolveScriptedItem(s, s.stack.at(-1), ctx);
// Combat damage for the attack already declared, nobody blocking.
const strike = s => resolveCombatDamageStep({ ...s, currentPhase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(seat => [seat, true])) });

describe('A trigger that counts, then transforms (EDHREC cluster 548)', () => {
  it('reads each condition as the trigger\'s intervening "if", and the transform as its effect', () => {
    const iif = (name, re) => trigger(card(name, 'ai'), re).interveningIf;
    expect(trigger(card('The Everflowing Well', 'ai'), /upkeep/)).toMatchObject({ trigger: 'At the beginning of your upkeep', interveningIf: { kind: 'boardTrigger', condition: 'graveyardPermanents', params: { min: 8 } }, effects: [{ kind: 'transformSelf' }] });
    expect([iif('Exdeath, Void Warlock', /end step/), iif('Sidequest: Card Collection', /end step/), iif('Catapult Fodder', /combat/), iif('Ragged Recluse', /end step/), iif('Avacynian Missionaries', /end step/)]).toEqual([
      { kind: 'boardTrigger', condition: 'graveyardPermanents', params: { min: 6 } }, { kind: 'boardTrigger', condition: 'graveyardCards', params: { min: 8 } },
      { kind: 'boardTrigger', condition: 'toughCreatures', params: { min: 3 } }, { kind: 'boardTrigger', condition: 'discarded', params: {} }, { kind: 'boardTrigger', condition: 'sourceEquipped', params: {} }]);
    // "you may transform" is an offer: optional, behind the same "if".
    expect(['Serah Farron', 'Poppet Stitcher', "Arguel's Blood Fast"].map(name => { const a = trigger(card(name, 'ai'), /upkeep|combat/); return [a.interveningIf.condition, a.interveningIf.params, a.effects.map(e => [e.kind, !!e.optional])]; })).toEqual([
      ['otherLegendaryCreatures', { min: 2 }, [['transformSelf', true]]], ['creatureTokens', { min: 3 }, [['transformSelf', true]]], ['lifeAtMost', { max: 5 }, [['transformSelf', true]]]]);
    // A number the reader does not know is no condition at all.
    expect(boardTriggerCondition('if there are umpteen or more permanent cards in your graveyard, transform this artifact')).toBeNull();
  });

  it.each(ENGINE)('%s: The Everflowing Well — eight permanent cards in its controller\'s graveyard turn it into The Myriad Pools at their upkeep, the same object with its counter; seven and an instant do not', who => {
    const well = card('The Everflowing Well', who, { counters: { charge: 1 }, tapped: true });
    const yard = n => [...several(who, 'Grizzly Bears', n - 2), card('Forest', who), card('Sol Ring', who)];
    const s = table(who, { [who + 'Battlefield']: [well] });
    expect(upkeep({ ...s, [who + 'Graveyard']: [...yard(7), card('Opt', who), card('Lightning Bolt', who)] }).stack.length).toBe(0);
    const begun = upkeep({ ...s, [who + 'Graveyard']: yard(8) });
    expect(stackOf(begun)).toEqual([[`${whole('The Everflowing Well')} Upkeep Trigger`, who]]);
    const done = drain(begun), pools = live(done, well.instanceId);
    expect([shows(done, well), pools.counters, pools.enteredAt, pools.tapped, done.stack.length, fallback(done)]).toEqual([turnedOver('The Everflowing Well'), { charge: 1 }, well.enteredAt, true, 0, false]);
    expect(logged(done, /^\[Transform\] "The Everflowing Well \/\/ The Myriad Pools" transforms into "The Myriad Pools"\.$/)).toBe(true);
    // In another player's upkeep it does not trigger; a graveyard emptied in response leaves it as it is.
    const other = toStep({ ...s, [who + 'Graveyard']: yard(8), activePlayer: after(who), priorityPlayer: after(who), currentPhase: 'untap' }, 'upkeep');
    expect(other.stack.length).toBe(0);
    expect(shows(drain({ ...begun, [who + 'Graveyard']: [] }), well)).toEqual(unturned('The Everflowing Well'));
  });

  it.each(ENGINE)('%s: Exdeath and Sidequest: Card Collection count the graveyard at their controller\'s end step — six permanent cards, eight cards of any kind', who => {
    const exdeath = card('Exdeath, Void Warlock', who), quest = card('Sidequest: Card Collection', who);
    const s = table(who, { [who + 'Battlefield']: [exdeath, quest], [who + 'Graveyard']: [...several(who, 'Grizzly Bears', 5), ...several(who, 'Opt', 2)] });
    // Five permanent cards and seven cards: neither triggers.
    expect(endStep(s).stack.length).toBe(0);
    const eight = endStep({ ...s, [who + 'Graveyard']: [...s[who + 'Graveyard'], card('Opt', who)] });
    expect(stackOf(eight).map(([name]) => name)).toEqual([`${whole('Sidequest: Card Collection')} End Step Trigger`]);
    expect(shows(drain(eight), quest)).toEqual(turnedOver('Sidequest: Card Collection'));
    const six = drain(endStep({ ...s, [who + 'Graveyard']: [...s[who + 'Graveyard'], card('Forest', who)] })), neo = live(six, exdeath.instanceId);
    expect([shows(six, exdeath), shows(six, quest), effectiveStats(six, neo).power, fallback(six)]).toEqual([turnedOver('Exdeath, Void Warlock'), turnedOver('Sidequest: Card Collection'), 6, false]);
  });

  it.each(ENGINE)('%s: Catapult Fodder counts creatures with toughness greater than their power, itself among them; Ragged Recluse asks for a discard this turn', who => {
    const fodder = card('Catapult Fodder', who), walls = several(who, 'Wall of Omens', 2), bears = card('Grizzly Bears', who), recluse = card('Ragged Recluse', who);
    const s = table(who, { [who + 'Battlefield']: [fodder, walls[0], bears] });
    expect(combat(s).stack.length).toBe(0);
    const three = drain(combat({ ...s, [who + 'Battlefield']: [fodder, ...walls, bears] }));
    expect([shows(three, fodder), fallback(three)]).toEqual([turnedOver('Catapult Fodder'), false]);
    // A Bears pumped to 2/3 by a counter on its toughness would count; one at 3/3 does not.
    const r = table(who, { [who + 'Battlefield']: [recluse], [who + 'Hand']: [card('Opt', who)] });
    expect(endStep(r).stack.length).toBe(0);
    const discarded = applyMutations(r, [{ type: 'DISCARD', controller: who, amount: 1 }], who, ctx);
    expect(discarded.discardsThisTurn).toEqual({ [who]: 1 });
    expect(shows(drain(endStep(discarded)), recluse)).toEqual(turnedOver('Ragged Recluse'));
    // Another player's discard is not theirs.
    expect(endStep({ ...r, discardsThisTurn: { [after(who)]: 2 } }).stack.length).toBe(0);
  });

  it.each(ENGINE)('%s: Avacynian Missionaries, equipped at its controller\'s end step, becomes Lunarch Inquisitors with the Equipment still on it — and its "transforms into" trigger exiles the Craw Wurm until it leaves', who => {
    const missionaries = card('Avacynian Missionaries', who), splitter = card('Bonesplitter', who, { attachedTo: missionaries.instanceId }), foe = after(who), wurm = card('Craw Wurm', foe);
    const s = table(who, { [who + 'Battlefield']: [missionaries, splitter], [foe + 'Battlefield']: [wurm] });
    // Unequipped, nothing triggers.
    expect(endStep({ ...s, [who + 'Battlefield']: [missionaries, { ...splitter, attachedTo: null }] }).stack.length).toBe(0);
    const turned = ask(endStep(s)).state;
    expect([shows(turned, missionaries), live(turned, splitter.instanceId).attachedTo, stackOf(turned)]).toEqual([turnedOver('Avacynian Missionaries'), missionaries.instanceId, [['Lunarch Inquisitors Transform Trigger', who]]]);
    const done = drain(turned);
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Exile']), effectiveStats(done, live(done, missionaries.instanceId)).power, fallback(done)]).toEqual([[], ['Craw Wurm'], 6, false]);
    // The Inquisitors leave: the Wurm returns.
    const back1 = applyMutations(done, [{ type: 'MOVE_CARD', cardId: missionaries.instanceId, to: 'hand' }], who, ctx);
    expect([names(back1[foe + 'Battlefield']), names(back1[foe + 'Exile'])]).toEqual([['Craw Wurm'], []]);
  });

  it.each(ENGINE)('%s: Sidequest: Hunt the Mark — a creature died under an opponent\'s control, so a Treasure is made; the third Treasure turns the quest into Yiazmat, Ultimate Mark', who => {
    const quest = card('Sidequest: Hunt the Mark', who), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [quest, trinket(who, 'Treasure'), trinket(who, 'Treasure')] });
    // No death, or only its own controller's creature: no trigger.
    expect([endStep(s).stack.length, endStep({ ...s, creatureDeathsBySeatThisTurn: { [who]: 2 } }).stack.length]).toEqual([0, 0]);
    const died = { ...s, creatureDeathsBySeatThisTurn: { [foe]: 1 } };
    const done = drain(endStep(died));
    expect([shows(done, quest), names(done[who + 'Battlefield']), effectiveStats(done, live(done, quest.instanceId)).power, fallback(done)]).toEqual(
      [turnedOver('Sidequest: Hunt the Mark'), ['Yiazmat, Ultimate Mark', 'Treasure Token', 'Treasure Token', 'Treasure Token'], 5, false]);
    // With one Treasure the second is made and the quest stays.
    const two = drain(endStep({ ...died, [who + 'Battlefield']: [quest, trinket(who, 'Treasure')] }));
    expect([shows(two, quest), two[who + 'Battlefield'].length]).toEqual([unturned('Sidequest: Hunt the Mark'), 3]);
  });

  it.each(ENGINE)('%s: Foreboding Statue with three omen counters untaps, then transforms, keeping them; Voldaren Bloodcaster turns when its fifth Blood token is made', who => {
    const statue = card('Foreboding Statue', who, { counters: { omen: 3 }, tapped: true });
    const s = table(who, { [who + 'Battlefield']: [statue] });
    expect(endStep({ ...s, [who + 'Battlefield']: [{ ...statue, counters: { omen: 2 } }] }).stack.length).toBe(0);
    const done = drain(endStep(s)), thresher = live(done, statue.instanceId);
    expect([shows(done, statue), thresher.tapped, thresher.counters, fallback(done)]).toEqual([turnedOver('Foreboding Statue'), false, { omen: 3 }, false]);
    // The Bloodcaster's own death trigger makes the Blood token its other trigger counts.
    const caster = card('Voldaren Bloodcaster', who), bears = card('Grizzly Bears', who), bloods = n => Array.from({ length: n }, () => trinket(who, 'Blood'));
    const b = table(who, { [who + 'Battlefield']: [caster, bears, ...bloods(4)] });
    const died = drain(applyMutations(b, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }], who, ctx));
    expect([shows(died, caster), died[who + 'Battlefield'].filter(c => /Blood/.test(c.typeLine)).length, fallback(died)]).toEqual([turnedOver('Voldaren Bloodcaster'), 5, false]);
    const four = drain(applyMutations({ ...b, [who + 'Battlefield']: [caster, bears, ...bloods(3)] }, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }], who, ctx));
    expect([shows(four, caster), four[who + 'Battlefield'].filter(c => /Blood/.test(c.typeLine)).length]).toEqual([unturned('Voldaren Bloodcaster'), 4]);
    // A Treasure made beside five Blood tokens is no Blood token.
    const treasure = applyMutations({ ...b, [who + 'Battlefield']: [caster, ...bloods(5)] }, [{ type: 'CREATE_TOKEN', controller: who, name: 'Treasure Token', typeLine: 'Token Artifact — Treasure', amount: 1 }], who, ctx);
    expect(treasure.stack.length).toBe(0);
  });

  it.each(ENGINE)('%s: "you may transform" — the seat takes Poppet Stitcher\'s, Serah Farron\'s and Arguel\'s Blood Fast\'s offers once their conditions hold, and is not offered them otherwise', who => {
    const stitcher = card('Poppet Stitcher', who), serah = card('Serah Farron', who), fast = card("Arguel's Blood Fast", who);
    const legends = [card('Exdeath, Void Warlock', who), card('Cecil, Dark Knight', who)];
    const s = table(who, { [who + 'Battlefield']: [stitcher, serah, fast] });
    expect([upkeep(s).stack.length, combat(s).stack.length]).toEqual([0, 0]);
    // Three creature tokens and 5 life at the upkeep; a Treasure is no creature token, and 6 life is too much.
    const tokens = [token(who), token(who), token(who)];
    const partly = upkeep(lives({ ...s, [who + 'Battlefield']: [stitcher, fast, tokens[0], tokens[1], trinket(who, 'Treasure')] }, 6));
    expect(partly.stack.length).toBe(0);
    const up = drain(upkeep(lives({ ...s, [who + 'Battlefield']: [stitcher, fast, ...tokens] }, 5)));
    expect([shows(up, stitcher), shows(up, fast), fallback(up)]).toEqual([turnedOver('Poppet Stitcher'), turnedOver("Arguel's Blood Fast"), false]);
    expect(logged(up, new RegExp(`^\\[May\\] "Poppet Stitcher // Poppet Factory": ${who.toUpperCase()} takes it`))).toBe(true);
    // Serah counts legendary creatures other than herself.
    expect(combat({ ...s, [who + 'Battlefield']: [serah, legends[0]] }).stack.length).toBe(0);
    const fought = drain(combat({ ...s, [who + 'Battlefield']: [serah, ...legends] }));
    expect([shows(fought, serah), effectiveStats(fought, live(fought, legends[0].instanceId)).power - Number(legends[0].power)]).toEqual([turnedOver('Serah Farron'), 2]);
    // Poppet Factory offers the way back at each of its controller's upkeeps.
    const factory = back('Poppet Stitcher', who), home = drain(upkeep(table(who, { [who + 'Battlefield']: [factory] })));
    expect([live(home, factory.instanceId).name, live(home, factory.instanceId).transformCount]).toEqual([whole('Poppet Stitcher'), 2]);
  });

  it.each(ENGINE)('%s: Jerren, Corrupted Bishop — at exactly 13 life the seat pays {4}{B}{B} and he becomes Ormendahl; at 12 or 14 nothing triggers, and with five Swamps nothing is paid', who => {
    const jerren = card('Jerren, Corrupted Bishop', who), swamps = n => several(who, 'Swamp', n);
    const s = table(who, { [who + 'Battlefield']: [jerren, ...swamps(6)] });
    expect([endStep(lives(s, 12)).stack.length, endStep(lives(s, 14)).stack.length]).toEqual([0, 0]);
    const done = drain(endStep(lives(s, 13)));
    expect([shows(done, jerren), done[who + 'Battlefield'].filter(c => c.tapped).length, fallback(done)]).toEqual([turnedOver('Jerren, Corrupted Bishop'), 6, false]);
    expect(logged(done, new RegExp(`^\\[Pay-gate\\] "Jerren, Corrupted Bishop // Ormendahl, the Corrupter": ${who.toUpperCase()} pays \\(pay \\{4\\}\\{B\\}\\{B\\}\\)\\.$`))).toBe(true);
    const short = drain(endStep(lives({ ...s, [who + 'Battlefield']: [jerren, ...swamps(5)] }, 13)));
    expect([shows(short, jerren), short[who + 'Battlefield'].filter(c => c.tapped).length, short.stack.length]).toEqual([unturned('Jerren, Corrupted Bishop'), 0, 0]);
  });

  it('the human is asked: Poppet Stitcher\'s offer is a yes or no, Jerren\'s a payment of {4}{B}{B} — and each transforms only when taken', () => {
    const stitcher = card('Poppet Stitcher', 'player'), jerren = card('Jerren, Corrupted Bishop', 'player');
    const s = human(lives(table('player', { playerBattlefield: [stitcher, jerren, token('player'), token('player'), token('player'), ...several('player', 'Swamp', 6)] }), 13), 'player');
    const up = upkeep(s), offered = ask(up).requests?.[0];
    expect(offered).toMatchObject({ type: 'mayGate', sourceCardName: whole('Poppet Stitcher'), effectText: 'if you control three or more creature tokens, you may transform this creature.', mayEffects: [{ kind: 'transformSelf' }] });
    // The table applies what was offered when the human takes it, and nothing when they do not.
    const taken = applyMutations({ ...up, stack: [] }, toMutations({ effects: offered.mayEffects }, { controller: 'player', sourceCard: offered.sourceCard, state: up }), 'player', ctx);
    expect([shows(taken, stitcher), shows({ ...up, stack: [] }, stitcher)]).toEqual([turnedOver('Poppet Stitcher'), unturned('Poppet Stitcher')]);
    const end = endStep(s), bill = ask(end).requests?.[0];
    expect(bill).toMatchObject({ type: 'payGate', sourceCardName: whole('Jerren, Corrupted Bishop'), manaCost: '{4}{B}{B}', costLabel: 'pay {4}{B}{B}', thenEffects: [{ kind: 'transformSelf', subjectName: 'Jerren' }] });
    expect(decisionServedTrigger(trigger(jerren, /end step/))).toBe(true);
  });
});

describe('An instruction, then the transform (EDHREC cluster 548)', () => {
  it('reads the count as a condition checked live, after the instruction before it', () => {
    const then = (name, re) => trigger(card(name, 'ai'), re).effects.at(-1);
    expect(trigger(card("Hadana's Climb", 'ai'), /combat/).effects).toEqual([expect.objectContaining({ kind: 'counter', counterType: '+1/+1', target: 'target creature you control' }),
      expect.objectContaining({ kind: 'conditional', live: true, condition: { kind: 'targetCountersAtLeast', counterType: '+1/+1', min: 3 }, then: [expect.objectContaining({ kind: 'transformSelf' })] })]);
    expect([then('Dormant Grove', /combat/).condition, then('Grasping Shadows', /attacks alone/).condition, then('Dowsing Device', /enters/).condition, then('Cecil, Dark Knight', /deals damage/).condition]).toEqual([
      { kind: 'targetToughnessAtLeast', min: 6 }, { kind: 'selfCountersAtLeast', counterType: 'dread', min: 3 }, { filter: 'artifact', min: 4, another: false }, { kind: 'board', board: 'lifeAtMostHalfStarting', params: {} }]);
    expect(trigger(card('Wedding Announcement', 'ai'), /end step/).effects.map(e => [e.kind, e.condition?.kind ?? null, (e.then || []).map(t => t.kind), (e.otherwise || []).map(t => t.kind)])).toEqual([
      ['counter', null, [], []], ['conditional', 'attackedWithAtLeast', ['draw'], ['token']], ['conditional', 'selfCountersAtLeast', ['transformSelf'], []]]);
    expect(trigger(card('Smoldering Egg', 'ai'), /cast/).effects).toEqual([expect.objectContaining({ kind: 'counter', amount: 'X', xFrom: { kind: 'subjectManaSpent' }, counterType: 'ember' }),
      expect.objectContaining({ kind: 'conditional', condition: { kind: 'selfCountersAtLeast', counterType: 'ember', min: 7 }, then: [expect.objectContaining({ kind: 'removeAllOwnCounters', counterType: 'ember' }), expect.objectContaining({ kind: 'transformSelf' })] })]);
    // A transform of anything but the card itself is not read.
    expect(compileAbilities({ ...card('Sol Ring', 'ai'), rulesText: "At the beginning of combat on your turn, put a +1/+1 counter on target creature you control. Then if that creature has three or more +1/+1 counters on it, transform Hadana's Climb." })[0].effects.some(e => e.kind === 'unparsed')).toBe(true);
  });

  it.each(ENGINE)('%s: Hadana\'s Climb puts the third +1/+1 counter on its controller\'s creature and becomes Winged Temple of Orazca; Dormant Grove turns when the creature it grew has toughness 6', who => {
    const climb = card("Hadana's Climb", who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 2 } });
    const s = table(who, { [who + 'Battlefield']: [climb, bears] });
    const done = drain(combat(s));
    expect([shows(done, climb), live(done, bears.instanceId).counters, done.stack.length, fallback(done)]).toEqual([turnedOver("Hadana's Climb"), { '+1/+1': 3 }, 0, false]);
    // A second counter is put on and nothing turns; with no creature of its controller's the trigger has no target.
    const two = drain(combat({ ...s, [who + 'Battlefield']: [climb, { ...bears, counters: { '+1/+1': 1 } }] }));
    expect([shows(two, climb), live(two, bears.instanceId).counters]).toEqual([unturned("Hadana's Climb"), { '+1/+1': 2 }]);
    expect(logged(two, /condition not met \(that creature has 3 or more \+1\/\+1 counters\)/)).toBe(true);
    expect(shows(drain(combat({ ...s, [who + 'Battlefield']: [climb] })), climb)).toEqual(unturned("Hadana's Climb"));
    const grove = card('Dormant Grove', who), wurm = card('Craw Wurm', who, { counters: { '+1/+1': 1 } }), small = card('Grizzly Bears', who);
    const grown = drain(combat(table(who, { [who + 'Battlefield']: [grove, wurm] })));
    expect([shows(grown, grove), effectiveStats(grown, live(grown, wurm.instanceId)).toughness, effectiveStats(grown, live(grown, grove.instanceId)).power]).toEqual([turnedOver('Dormant Grove'), 6, 3]);
    expect(shows(drain(combat(table(who, { [who + 'Battlefield']: [grove, small] }))), grove)).toEqual(unturned('Dormant Grove'));
  });

  it('the human chooses the creature Hadana\'s Climb grows: the one with two counters turns it, another does not', () => {
    const climb = card("Hadana's Climb", 'player'), big = card('Grizzly Bears', 'player', { counters: { '+1/+1': 2 } }), plain = card('Hill Giant', 'player');
    const s = human(table('player', { playerBattlefield: [climb, big, plain] }), 'player');
    const begun = combat(s);
    // No target yet: the table asks for a click.
    expect(ask(begun).handled).toBe(false);
    expect(shows(drain(aim(begun, plain.instanceId)), climb)).toEqual(unturned("Hadana's Climb"));
    const done = drain(aim(begun, big.instanceId));
    expect([shows(done, climb), live(done, big.instanceId).counters, fallback(done)]).toEqual([turnedOver("Hadana's Climb"), { '+1/+1': 3 }, false]);
  });

  it.each(ENGINE)('%s: Wedding Announcement — an invitation counter each end step, a card if two or more creatures attacked this turn and a Human otherwise; the third counter makes it Wedding Festivity', who => {
    const wedding = card('Wedding Announcement', who, { counters: { invitation: 2 } }), bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [wedding, bears] });
    const quiet = drain(endStep(s));
    expect([shows(quiet, wedding), live(quiet, wedding.instanceId).counters, names(quiet[who + 'Battlefield']), quiet[who + 'Hand'].length, fallback(quiet)]).toEqual(
      [turnedOver('Wedding Announcement'), { invitation: 3 }, ['Wedding Festivity', 'Grizzly Bears', 'Human Token'], 0, false]);
    // Wedding Festivity: creatures its controller controls get +1/+1.
    expect(quiet[who + 'Battlefield'].filter(c => /Creature/.test(c.typeLine)).map(c => effectiveStats(quiet, c).power)).toEqual([3, 2]);
    // Two attackers this turn: a card instead of the Human; a first counter turns nothing.
    const busy = drain(endStep({ ...s, attackedWithThisTurn: { [who]: 2 }, [who + 'Battlefield']: [{ ...wedding, counters: {} }] }));
    expect([shows(busy, wedding), live(busy, wedding.instanceId).counters, busy[who + 'Battlefield'].length, busy[who + 'Hand'].length]).toEqual([unturned('Wedding Announcement'), { invitation: 1 }, 1, 1]);
    const one = drain(endStep({ ...s, attackedWithThisTurn: { [who]: 1 }, [who + 'Battlefield']: [{ ...wedding, counters: {} }] }));
    expect([one[who + 'Battlefield'].length, one[who + 'Hand'].length]).toEqual([2, 0]);
  });

  it.each(ENGINE)('%s: Dowsing Device — a fourth artifact enters, a creature gets +1/+0 and haste, and the Device becomes Geode Grotto; with no creature to target it still transforms, and with three artifacts it does not', who => {
    const device = card('Dowsing Device', who), rings = several(who, 'Sol Ring', 2), bears = card('Grizzly Bears', who, { summoningSickness: true }), ring = card('Sol Ring', who);
    const s = table(who, { [who + 'Battlefield']: [device, ...rings, bears], [who + 'Hand']: [ring], [who + 'ManaPool']: pool({ C: 1 }) });
    const entered = ask(act(s, who, { type: 'CAST_SPELL', cardId: ring.instanceId })).state;
    expect(stackOf(entered)).toEqual([[`${whole('Dowsing Device')} ETB Trigger`, who]]);
    const done = drain(entered);
    expect([shows(done, device), effectiveStats(done, live(done, bears.instanceId)).power, fallback(done)]).toEqual([turnedOver('Dowsing Device'), 3, false]);
    const alone = drain(act({ ...s, [who + 'Battlefield']: [device, ...rings] }, who, { type: 'CAST_SPELL', cardId: ring.instanceId }));
    expect([shows(alone, device), fallback(alone)]).toEqual([turnedOver('Dowsing Device'), false]);
    const three = drain(act({ ...s, [who + 'Battlefield']: [device, rings[0], bears] }, who, { type: 'CAST_SPELL', cardId: ring.instanceId }));
    expect([shows(three, device), effectiveStats(three, live(three, bears.instanceId)).power]).toEqual([unturned('Dowsing Device'), 3]);
    // Another player's artifact entering is not its controller's.
    const foe = after(who), theirs = card('Sol Ring', foe);
    const other = drain(act({ ...s, activePlayer: foe, priorityPlayer: foe, [who + 'Hand']: [], [foe + 'Hand']: [theirs], [foe + 'ManaPool']: pool({ C: 1 }) }, foe, { type: 'CAST_SPELL', cardId: theirs.instanceId }));
    expect(shows(other, device)).toEqual(unturned('Dowsing Device'));
  });

  it.each(ENGINE)('%s: Grasping Shadows — a creature attacking alone gains deathtouch and lifelink and puts a dread counter on; the third turns it into Shadows\' Lair, which keeps them to spend', who => {
    const shadows = card('Grasping Shadows', who, { counters: { dread: 2 } }), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [shadows, bears, giant, card('Swamp', who)] });
    const done = drain(attack(s, who, foe, [bears]));
    expect([shows(done, shadows), live(done, shadows.instanceId).counters, fallback(done)]).toEqual([turnedOver('Grasping Shadows'), { dread: 3 }, false]);
    // Two attackers: nobody attacks alone.
    expect(shows(drain(attack(s, who, foe, [bears, giant])), shadows)).toEqual(unturned('Grasping Shadows'));
    // Shadows' Lair: {B}, {T}, remove a dread counter — draw a card and lose 1 life.
    const lair = live(done, shadows.instanceId), draw = compileAbilities(lair).find(a => a.kind === 'activated');
    const drawn = drain(act({ ...done, currentPhase: 'main2', [who + 'Battlefield']: done[who + 'Battlefield'].map(c => ({ ...c, attacking: false, tapped: false })) }, who, activate(lair, draw)));
    expect([live(drawn, lair.instanceId).counters, drawn[who + 'Hand'].length, drawn[who + 'Life']]).toEqual([{ dread: 2 }, 1, 39]);
  });

  it.each(ENGINE)('%s: Smoldering Egg — a Divination paid for with three mana adds three ember counters; at seven they are removed and it hatches into Ashmouth Dragon, whose own trigger then deals 2', who => {
    const egg = card('Smoldering Egg', who, { counters: { ember: 4 } }), divination = card('Divination', who), opt = card('Opt', who), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [egg, ...several(who, 'Island', 4)], [who + 'Hand']: [divination, opt] });
    const cast3 = act(s, who, { type: 'CAST_SPELL', cardId: divination.instanceId });
    expect([cast3.stack[0].card.castManaSpent, stackOf(cast3)]).toEqual([3, [['Divination', who], [`${whole('Smoldering Egg')} Cast Trigger`, who]]]);
    const hatched = resolveScriptedItem(cast3, cast3.stack.at(-1), ctx).state;
    expect([shows(hatched, egg), live(hatched, egg.instanceId).counters, fallback(hatched)]).toEqual([turnedOver('Smoldering Egg'), {}, false]);
    // One mana on an Opt: a fifth counter, no dragon.
    const one = drain(act(s, who, { type: 'CAST_SPELL', cardId: opt.instanceId }));
    expect([shows(one, egg), live(one, egg.instanceId).counters]).toEqual([unturned('Smoldering Egg'), { ember: 5 }]);
    // Ashmouth Dragon: an instant or sorcery cast deals 2 damage to any target.
    const dragon = back('Smoldering Egg', who), bolt = card('Opt', who);
    const burned = drain(act(table(who, { [who + 'Battlefield']: [dragon, card('Island', who)], [who + 'Hand']: [bolt] }), who, { type: 'CAST_SPELL', cardId: bolt.instanceId }));
    expect([lifeOf(burned).filter(n => n === 38).length, fallback(burned)]).toEqual([1, false]);
    expect(burned[foe + 'Life'] + burned[who + 'Life']).toBeLessThanOrEqual(80);
  });

  it.each(ENGINE)('%s: Cecil, Dark Knight — the damage he deals is lost by his controller, and at half their starting life or less he untaps and becomes Cecil, Redeemed Paladin', who => {
    const cecil = card('Cecil, Dark Knight', who), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [cecil] });
    const hit = strike(attack(lives(s, 22), who, foe, [cecil]));
    expect([stackOf(hit), hit[foe + 'Life']]).toEqual([[[`${whole('Cecil, Dark Knight')} Damage Trigger`, who]], 20]);
    const done = drain(hit), paladin = live(done, cecil.instanceId);
    expect([shows(done, cecil), done[who + 'Life'], paladin.tapped, fallback(done)]).toEqual([turnedOver('Cecil, Dark Knight'), 20, false, false]);
    // At 23 the 2 life lost leaves 21: he stays, tapped.
    const high = drain(strike(attack(lives(s, 23), who, foe, [cecil])));
    expect([shows(high, cecil), high[who + 'Life'], live(high, cecil.instanceId).tapped]).toEqual([unturned('Cecil, Dark Knight'), 21, true]);
  });
});

describe('A transform at the beginning of the next upkeep, and triggers of other kinds (EDHREC cluster 548)', () => {
  // The step funnel to the next upkeep, whoever's it is, with its triggers raised.
  const nextUpkeep = s => { let n = { ...s, currentPhase: 'end' }; for (let i = 0; i < 8 && !(n.currentPhase === 'upkeep' && n.activePlayer !== s.activePlayer); i++) n = progressPhase(n); expect(n.currentPhase).toBe('upkeep'); return beginPhaseTriggers(n, ctx); };

  it('reads "transform it at the beginning of the next upkeep" as a delayed trigger, and the other triggers by their events', () => {
    expect(trigger(card('Archangel Avacyn', 'ai'), /dies/)).toMatchObject({ trigger: 'When a non-Angel creature you control dies', effects: [{ kind: 'transformSelfNextUpkeep', subjectName: 'Archangel Avacyn' }] });
    expect(trigger(card('Aang, at the Crossroads', 'ai'), /leaves/)).toMatchObject({ trigger: 'When another creature you control leaves the battlefield', effects: [{ kind: 'transformSelfNextUpkeep', subjectName: 'Aang' }] });
    expect(trigger(back('Archangel Avacyn', 'ai'), /transforms into/).effects).toEqual([expect.objectContaining({ kind: 'massDamage', amount: 3, excludeSelf: true }), expect.objectContaining({ kind: 'damage', amount: 3, target: 'each opponent' })]);
    expect([trigger(card('Daring Sleuth', 'ai'), /sacrifice/).effects, trigger(card('Alluring Suitor', 'ai'), /attack/).effects, trigger(card('Neglected Heirloom', 'ai'), /transforms/).effects].map(e => e.map(x => x.kind))).toEqual([['transformSelf'], ['transformSelf'], ['transformSelf']]);
    expect(trigger(card('Elbrus, the Binding Blade', 'ai'), /combat damage/).effects.map(e => [e.kind, e.subjectName ?? null])).toEqual([['unattachSelf', null], ['transformSelf', 'Elbrus']]);
    // Another card's name is not this card.
    expect(compileAbilities({ ...card('Serra Angel', 'ai'), rulesText: 'When a non-Angel creature you control dies, transform Archangel Avacyn at the beginning of the next upkeep.' })[0].effects).toEqual([expect.objectContaining({ kind: 'unparsed' })]);
  });

  it.each(ENGINE)('%s: Archangel Avacyn — its controller\'s Grizzly Bears dies, and at the next upkeep, the next player\'s, she becomes Avacyn, the Purifier and deals 3 damage to each other creature and each opponent', who => {
    const avacyn = card('Archangel Avacyn', who), bears = card('Grizzly Bears', who), angel = card('Serra Angel', who), foe = after(who), bolt = card('Lightning Bolt', foe);
    const s = table(who, { [who + 'Battlefield']: [avacyn, bears, angel], [foe + 'Battlefield']: [card('Grizzly Bears', foe), card('Craw Wurm', foe)], [foe + 'Hand']: [bolt], [foe + 'ManaPool']: pool({ R: 1 }), priorityPlayer: foe });
    const died = drain(act(s, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId }));
    expect([shows(died, avacyn), died.delayedDepartures.map(r => [r.action, r.at, r.controller, r.cardId, r.count]), died.stack.length]).toEqual([unturned('Archangel Avacyn'), [['transform', 'upkeep', who, avacyn.instanceId, 0]], 0]);
    expect(logged(died, /^\[Delayed\] "Archangel Avacyn \/\/ Avacyn, the Purifier" transforms at the beginning of the next upkeep\.$/)).toBe(true);
    const up = nextUpkeep(died);
    expect([up.activePlayer, stackOf(up)]).toEqual([foe, [[`${whole('Archangel Avacyn')} Delayed Transform`, who]]]);
    const turned = ask(up).state;
    expect([shows(turned, avacyn), stackOf(turned), turned.delayedDepartures]).toEqual([turnedOver('Archangel Avacyn'), [['Avacyn, the Purifier Transform Trigger', who]], []]);
    const done = runStateBasedActions(drain(turned));
    // The other Bears dies of 3; the Craw Wurm and the Serra Angel survive; each opponent loses 3.
    expect([names(done[who + 'Battlefield']), names(done[foe + 'Battlefield']), lifeOf(done), fallback(done)]).toEqual(
      [['Avacyn, the Purifier', 'Serra Angel'], ['Craw Wurm'], SEATS.map(seat => (seat === who ? 40 : 37)), false]);
  });

  it.each(ENGINE)('%s: an Angel\'s death, a token\'s that is no Angel, an opponent\'s creature\'s, and Avacyn gone before the upkeep', who => {
    const avacyn = card('Archangel Avacyn', who), angel = card('Serra Angel', who), bears = token(who), foe = after(who), theirs = card('Grizzly Bears', foe);
    const s = table(who, { [who + 'Battlefield']: [avacyn, angel, bears], [foe + 'Battlefield']: [theirs] });
    const dies = (st, c, side) => drain(applyMutations(st, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' }], side, ctx));
    expect([dies(s, angel, who).delayedDepartures, dies(s, theirs, foe).delayedDepartures]).toEqual([undefined, undefined]);
    // A token creature that is no Angel counts.
    const scheduled = dies(s, bears, who);
    expect(scheduled.delayedDepartures.length).toBe(1);
    // She leaves and returns: the new object is not the one the trigger named.
    const blinked = { ...scheduled, [who + 'Battlefield']: scheduled[who + 'Battlefield'].map(c => c.instanceId === avacyn.instanceId ? { ...c, enteredAt: 999 } : c) };
    const stayed = drain(nextUpkeep(blinked));
    expect([live(stayed, avacyn.instanceId).transformFaceIndex ?? 0, logged(stayed, /is no longer on the battlefield — it does not transform\.$/)]).toEqual([0, true]);
    // Two deaths: two delayed triggers, and the second finds her already transformed (CR 701.28g).
    const twice = dies(dies({ ...s, [who + 'Battlefield']: [avacyn, bears, token(who)] }, bears, who), s[who + 'Battlefield'][2], who);
    const both = drain(nextUpkeep({ ...twice, delayedDepartures: [...twice.delayedDepartures, { ...twice.delayedDepartures[0] }] }));
    expect([live(both, avacyn.instanceId).transformCount, logged(both, /has transformed since — it does not transform\.$/)]).toEqual([1, true]);
  });

  it.each(ENGINE)('%s: Aang, at the Crossroads — another creature of its controller\'s leaves the battlefield and he becomes Aang, Destined Savior at the next upkeep; his own departure and an opponent\'s creature do not count', who => {
    const aang = card('Aang, at the Crossroads', who), bears = card('Grizzly Bears', who), foe = after(who), theirs = card('Grizzly Bears', foe);
    const s = table(who, { [who + 'Battlefield']: [aang, bears], [foe + 'Battlefield']: [theirs] });
    const leaves = (c, side, to = 'hand') => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to }], side, ctx));
    expect([leaves(aang, who).delayedDepartures, leaves(theirs, foe, 'graveyard').delayedDepartures]).toEqual([undefined, undefined]);
    const bounced = leaves(bears, who);
    expect(bounced.delayedDepartures.map(r => [r.action, r.cardId])).toEqual([['transform', aang.instanceId]]);
    const done = drain(nextUpkeep(bounced)), savior = live(done, aang.instanceId);
    expect([shows(done, aang), effectiveStats(done, savior).power, fallback(done)]).toEqual([turnedOver('Aang, at the Crossroads'), Number(face('Aang, at the Crossroads').power), false]);
  });

  it.each(ENGINE)('%s: Daring Sleuth turns when its controller sacrifices a Clue, and Alluring Suitor when they attack with exactly two creatures — Deadly Dancer adds {R}{R}', who => {
    const sleuth = card('Daring Sleuth', who), clue = trinket(who, 'Clue'), treasure = trinket(who, 'Treasure'), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [sleuth, clue, treasure, ...several(who, 'Island', 2)] });
    const crack = compileAbilities(clue).find(a => a.kind === 'activated');
    const done = drain(act(s, who, activate(clue, crack)));
    expect([shows(done, sleuth), names(done[who + 'Battlefield']).includes('Clue Token'), done[who + 'Hand'].length, fallback(done)]).toEqual([turnedOver('Daring Sleuth'), false, 1, false]);
    // A Treasure sacrificed for mana is no Clue.
    const spent = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: treasure.instanceId, to: 'graveyard', sacrifice: true, controller: who }], who, ctx));
    expect(shows(spent, sleuth)).toEqual(unturned('Daring Sleuth'));
    const suitor = card('Alluring Suitor', who), bears = several(who, 'Grizzly Bears', 2), giant = card('Hill Giant', who);
    const a = table(who, { [who + 'Battlefield']: [suitor, ...bears, giant] });
    const two = drain(attack(a, who, foe, bears));
    expect([shows(two, suitor), two[who + 'ManaPool'].R, fallback(two)]).toEqual([turnedOver('Alluring Suitor'), 2, false]);
    expect([shows(drain(attack(a, who, foe, [bears[0]])), suitor), shows(drain(attack(a, who, foe, [...bears, giant])), suitor)]).toEqual([unturned('Alluring Suitor'), unturned('Alluring Suitor')]);
  });

  it.each(ENGINE)('%s: Elbrus, the Binding Blade comes off the creature that dealt combat damage to a player and becomes Withengar Unbound; Neglected Heirloom turns with the creature it is on', who => {
    const bears = card('Grizzly Bears', who), elbrus = card('Elbrus, the Binding Blade', who, { attachedTo: bears.instanceId }), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [bears, elbrus] });
    const hit = strike(attack(s, who, foe, [bears]));
    expect(hit[foe + 'Life']).toBe(37);
    const done = drain(hit), demon = live(done, elbrus.instanceId);
    expect([shows(done, elbrus), demon.attachedTo ?? null, effectiveStats(done, demon).power, effectiveStats(done, live(done, bears.instanceId)).power, fallback(done)]).toEqual([turnedOver('Elbrus, the Binding Blade'), null, 13, 2, false]);
    // Neglected Heirloom on Avacynian Missionaries: equipped at the end step, the creature turns and so does the Equipment, still attached.
    const missionaries = card('Avacynian Missionaries', who), heirloom = card('Neglected Heirloom', who, { attachedTo: missionaries.instanceId });
    const both = drain(endStep(table(who, { [who + 'Battlefield']: [missionaries, heirloom] })));
    expect([shows(both, missionaries), shows(both, heirloom), live(both, heirloom.instanceId).attachedTo, effectiveStats(both, live(both, missionaries.instanceId)).power, fallback(both)]).toEqual(
      [turnedOver('Avacynian Missionaries'), turnedOver('Neglected Heirloom'), missionaries.instanceId, Number(face('Avacynian Missionaries').power) + 3, false]);
    // On a creature that does not transform, or unattached, it hears nothing.
    const idle = applyMutations(table(who, { [who + 'Battlefield']: [missionaries, { ...heirloom, attachedTo: null }] }), [{ type: 'TRANSFORM', cardId: missionaries.instanceId }], who, ctx);
    expect([shows(idle, missionaries), shows(idle, heirloom), idle.stack.filter(i => /Neglected/.test(i.card.name)).length]).toEqual([turnedOver('Avacynian Missionaries'), unturned('Neglected Heirloom'), 0]);
  });
});

describe('An activated ability that transforms (EDHREC cluster 548)', () => {
  it('reads the condition after the instruction, the activation restriction, the untap after the transform, and a planeswalker\'s loyalty ability', () => {
    const effects = name => turning(card(name, 'ai')).effects;
    expect(effects('Chalice of Life')).toEqual([expect.objectContaining({ kind: 'life', amount: 1 }),
      expect.objectContaining({ kind: 'conditional', live: true, condition: { kind: 'board', board: 'lifeOverStarting', params: { over: 10 } }, then: [expect.objectContaining({ kind: 'transformSelf' })] })]);
    expect(effects('Hostile Hostel').at(-1)).toMatchObject({ kind: 'conditional', condition: { kind: 'selfCountersAtLeast', counterType: 'soul', min: 3 }, then: [{ kind: 'removeAllOwnCounters', counterType: 'soul' }, { kind: 'transformSelf', untap: true }] });
    expect(turning(card('Hostile Hostel', 'ai'))).toMatchObject({ timing: 'sorcery' });
    expect(effects('Heirloom Mirror').map(e => e.kind)).toEqual(['draw', 'mill', 'counter', 'conditional']);
    expect(effects('Grizzled Angler').at(-1)).toMatchObject({ kind: 'conditional', live: true, condition: { kind: 'board', board: 'graveyardColorlessCreature' }, then: [{ kind: 'transformSelf' }] });
    expect(turning(card('Ambitious Farmhand', 'ai'))).toMatchObject({ activationCondition: { kind: 'differentPowersAtLeast', min: 3 }, effects: [{ kind: 'transformSelf' }], confidence: 'parsed' });
    const arlinn = compileAbilities(card('Arlinn Kord', 'ai'));
    expect(arlinn.map(a => [a.kind, a.costs[0].amount, a.effects.map(e => e.kind)])).toEqual([['loyalty', 1, ['targetPumpGrant']], ['loyalty', 0, ['token', 'transformSelf']]]);
    expect(arlinn[0].effects[0]).toMatchObject({ target: 'creature', power: 2, toughness: 2, keywords: ['vigilance', 'haste'], targetMin: 0 });
    // From the graveyard, with the back face up: a return, not a transform.
    const returns = name => compileAbilities(card(name, 'ai')).find(a => a.kind === 'activated');
    expect([returns('Garland, Knight of Cornelia'), returns('Startled Awake')].map(a => [a.timing, a.effects])).toEqual([
      ['sorcery', [expect.objectContaining({ kind: 'returnSelfFromGraveyard', destination: 'battlefield', transformed: true })]], ['sorcery', [expect.objectContaining({ kind: 'returnSelfFromGraveyard', transformed: true })]]]);
  });

  it.each(ENGINE)('%s: Chalice of Life — at 49 the life gained makes 50, ten over the starting 40, and it becomes Chalice of Death, tapped; at 40 it only gains', who => {
    const chalice = card('Chalice of Life', who);
    const s = table(who, { [who + 'Battlefield']: [chalice] });
    const low = drain(act(s, who, activate(chalice)));
    expect([shows(low, chalice), low[who + 'Life'], live(low, chalice.instanceId).tapped]).toEqual([unturned('Chalice of Life'), 41, true]);
    expect(logged(low, /condition not met \(you have at least 10 life more than your starting life total\)/)).toBe(true);
    const done = drain(act(lives(s, [49, 49, 49, 49]), who, activate(chalice))), death = live(done, chalice.instanceId);
    expect([shows(done, chalice), done[who + 'Life'], death.tapped, fallback(done)]).toEqual([turnedOver('Chalice of Life'), 50, true, false]);
    // Chalice of Death: {T}: Target player loses 5 life — the seat names an opponent.
    const drained = drain(act({ ...done, [who + 'Battlefield']: [{ ...death, tapped: false }] }, who, activate(death, compileAbilities(death)[0])));
    expect([lifeOf(drained).filter(n => n === 44).length, drained[who + 'Life'], fallback(drained)]).toEqual([1, 50, false]);
  });

  it.each(ENGINE)('%s: Hostile Hostel — a creature sacrificed for the third soul counter: the counters are removed, it becomes Creeping Inn and untaps; only as a sorcery', who => {
    const hostel = card('Hostile Hostel', who, { counters: { soul: 2 } }), bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [hostel, bears, card('Swamp', who)] });
    expect([validate(s, who, activate(hostel)).ok, validate({ ...s, activePlayer: after(who) }, who, activate(hostel)).ok]).toEqual([true, false]);
    const done = drain(act(s, who, activate(hostel))), inn = live(done, hostel.instanceId);
    expect([shows(done, hostel), inn.counters, inn.tapped, names(done[who + 'Graveyard']), effectiveStats(done, inn).power, fallback(done)]).toEqual([turnedOver('Hostile Hostel'), {}, false, ['Grizzly Bears'], 3, false]);
    // A second counter: put on, and the land stays tapped.
    const two = drain(act({ ...s, [who + 'Battlefield']: [{ ...hostel, counters: { soul: 1 } }, bears, card('Swamp', who)] }, who, activate(hostel)));
    expect([shows(two, hostel), live(two, hostel.instanceId).counters, live(two, hostel.instanceId).tapped]).toEqual([unturned('Hostile Hostel'), { soul: 2 }, true]);
  });

  it.each(ENGINE)('%s: Ambitious Farmhand\'s coven — three creatures with different powers let it become Seasoned Cathar; two do not', who => {
    const farmhand = card('Ambitious Farmhand', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who), plains = several(who, 'Plains', 3);
    const s = table(who, { [who + 'Battlefield']: [farmhand, bears, wurm, ...plains] });
    // Farmhand 1, Bears 2, Wurm 6. A second Bears in the Wurm's place repeats a power.
    const same = { ...s, [who + 'Battlefield']: [farmhand, bears, card('Grizzly Bears', who), ...plains] };
    expect(validateCosts(turning(farmhand), farmhand, same, who)).toMatchObject({ ok: false, reason: 'Activate only if you control 3 or more creatures with different powers (you control 2).' });
    expect([validate(same, who, activate(farmhand)).ok, validate(s, who, activate(farmhand)).ok]).toEqual([false, true]);
    const done = drain(act(s, who, activate(farmhand)));
    expect([shows(done, farmhand), done[who + 'Battlefield'].filter(c => c.tapped).length, fallback(done)]).toEqual([turnedOver('Ambitious Farmhand'), 3, false]);
  });

  it.each(ENGINE)('%s: Heirloom Mirror\'s third ritual counter makes it Inherited Fiend; Grizzled Angler transforms when the cards it mills leave a colorless creature card in the graveyard', who => {
    const mirror = card('Heirloom Mirror', who, { counters: { ritual: 2 } }), angler = card('Grizzled Angler', who);
    const s = table(who, { [who + 'Battlefield']: [mirror, angler, card('Swamp', who)], [who + 'Hand']: [card('Opt', who)], [who + 'Library']: [card('Sol Ring', who), card('Forest', who), card('Island', who), card('Forest', who)] });
    const done = drain(act(s, who, activate(mirror)));
    expect([shows(done, mirror), live(done, mirror.instanceId).counters, done[who + 'Life'], names(done[who + 'Graveyard']), names(done[who + 'Hand']), fallback(done)]).toEqual(
      [turnedOver('Heirloom Mirror'), {}, 39, ['Opt', 'Forest'], ['Sol Ring'], false]);
    // A Sol Ring is colorless but no creature; a Grizzly Bears is a creature but green; a Foreboding Statue is both.
    const mills = library => drain(act({ ...s, [who + 'Library']: library }, who, activate(angler)));
    expect([shows(mills([card('Sol Ring', who), card('Grizzly Bears', who), card('Forest', who)]), angler), shows(mills([card('Forest', who), card('Foreboding Statue', who), card('Forest', who)]), angler)]).toEqual(
      [unturned('Grizzled Angler'), turnedOver('Grizzled Angler')]);
    // One already there is enough, whatever is milled.
    expect(shows(drain(act({ ...s, [who + 'Graveyard']: [card('Foreboding Statue', who)] }, who, activate(angler))), angler)).toEqual(turnedOver('Grizzled Angler'));
  });

  it.each(ENGINE)('%s: Arlinn Kord\'s 0 makes a Wolf and turns her into Arlinn, Embraced by the Moon, her loyalty kept; the −1 deals 3 and turns her back', who => {
    const arlinn = card('Arlinn Kord', who, { counters: { loyalty: 3 } }), foe = after(who);
    const s = table(who, { [who + 'Battlefield']: [arlinn] });
    const done = drain(act(s, who, activate(arlinn))), moon = live(done, arlinn.instanceId);
    expect([shows(done, arlinn), moon.counters, names(done[who + 'Battlefield']), moon.enteredAt, fallback(done)]).toEqual([turnedOver('Arlinn Kord'), { loyalty: 3 }, ['Arlinn, Embraced by the Moon', 'Wolf Token'], arlinn.enteredAt, false]);
    // The next turn: −1, 3 damage to a player, and she is Arlinn Kord again.
    const minus = compileAbilities(moon).find(a => a.costs[0].amount === -1);
    const fresh = { ...done, [who + 'Battlefield']: done[who + 'Battlefield'].map(c => { const rest = { ...c }; delete rest.loyaltyActivatedThisTurn; return rest; }), loyaltyActivationsThisTurn: undefined };
    // "Any target" is aimed as she is activated: none named is no activation.
    expect([validate(fresh, who, activate(moon, minus)).ok, validate(fresh, who, activate(moon, minus, { targetCardId: foe })).ok]).toEqual([false, true]);
    const struck = drain(act(fresh, who, activate(moon, minus, { targetCardId: foe })));
    const kord = live(struck, arlinn.instanceId);
    expect([kord.name, kord.transformFaceIndex, kord.transformCount, kord.counters, struck[foe + 'Life'], fallback(struck)]).toEqual([whole('Arlinn Kord'), 0, 2, { loyalty: 2 }, 37, false]);
  });

  it('the human\'s Arlinn Kord: the +1 may be given to no creature at all, and the 0 turns her', () => {
    const arlinn = card('Arlinn Kord', 'player', { counters: { loyalty: 3 } }), bears = card('Grizzly Bears', 'player');
    const s = human(table('player', { playerBattlefield: [arlinn, bears] }), 'player');
    const [plus, zero] = compileAbilities(arlinn);
    const pumped = drain(act(s, 'player', activate(arlinn, plus, { targetCardId: bears.instanceId })));
    expect([live(pumped, arlinn.instanceId).counters, effectiveStats(pumped, live(pumped, bears.instanceId)).power, fallback(pumped)]).toEqual([{ loyalty: 4 }, 4, false]);
    expect(validate({ ...s, playerBattlefield: [arlinn] }, 'player', activate(arlinn, plus)).ok).toBe(true);
    const turned = drain(act(s, 'player', activate(arlinn, zero)));
    expect([shows(turned, arlinn), fallback(turned)]).toEqual([turnedOver('Arlinn Kord'), false]);
  });

  it.each(ENGINE)('%s: Garland, Knight of Cornelia returns from its owner\'s graveyard as Chaos, the Endless, a new object; Startled Awake mills thirteen and comes back as Persistent Nightmare', who => {
    const garland = card('Garland, Knight of Cornelia', who), foe = after(who);
    const lands = [...several(who, 'Swamp', 4), ...several(who, 'Mountain', 3)];
    const s = table(who, { [who + 'Graveyard']: [garland], [who + 'Battlefield']: lands });
    const back1 = compileAbilities(garland).find(a => a.kind === 'activated');
    expect([validate(s, who, activate(garland, back1)).ok, validate({ ...s, activePlayer: foe }, who, activate(garland, back1)).ok]).toEqual([true, false]);
    const done = drain(act(s, who, activate(garland, back1))), chaos = done[who + 'Battlefield'].find(c => c.name === 'Chaos, the Endless');
    expect([chaos.typeLine, chaos.transformFaceIndex, chaos.transformCount || 0, names(done[who + 'Graveyard']), done[who + 'Battlefield'].filter(c => c.tapped).length, fallback(done)]).toEqual(
      [face('Garland, Knight of Cornelia').typeLine, 1, 0, [], 7, false]);
    // Chaos dies: to the bottom of its owner's library, the front face again.
    const dead = drain(applyMutations(done, [{ type: 'MOVE_CARD', cardId: chaos.instanceId, to: 'graveyard' }], who, ctx));
    expect([names(dead[who + 'Graveyard']), dead[who + 'Library'].at(-1).name, dead[who + 'Library'].at(-1).typeLine]).toEqual([[], whole('Garland, Knight of Cornelia'), face('Garland, Knight of Cornelia', 0).typeLine]);
    // Startled Awake: the sorcery, then its return from the graveyard.
    const awake = card('Startled Awake', who), islands = several(who, 'Island', 9);
    const a = table(who, { [who + 'Hand']: [awake], [who + 'Battlefield']: islands, [foe + 'Library']: several(foe, 'Forest', 20) });
    const milled = cast(a, who, awake, foe);
    expect([milled[foe + 'Library'].length, milled[foe + 'Graveyard'].length, names(milled[who + 'Graveyard']), fallback(milled)]).toEqual([7, 13, [whole('Startled Awake')], false]);
    const inYard = milled[who + 'Graveyard'][0], returning = compileAbilities(inYard).find(x => x.kind === 'activated');
    const woke = drain(act(milled, who, activate(inYard, returning))), nightmare = woke[who + 'Battlefield'].find(c => c.name === 'Persistent Nightmare');
    expect([nightmare.typeLine, nightmare.transformFaceIndex, names(woke[who + 'Graveyard']), woke[who + 'Battlefield'].filter(c => c.tapped).length, fallback(woke)]).toEqual([face('Startled Awake').typeLine, 1, [], 9, false]);
  });
});

describe('As it transforms: Sephiroth, Fabled SOLDIER // Sephiroth, One-Winged Angel (EDHREC cluster 548)', () => {
  const SEPHIROTH = 'Sephiroth, Fabled SOLDIER', EMBLEM = 'Whenever a creature dies, target opponent loses 1 life and you gain 1 life.';
  const dies = (s, c, side) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' }], side, ctx));

  it('reads the fourth resolution as the transform, and Super Nova as what happens as he turns into that face', () => {
    const front = card(SEPHIROTH, 'ai'), angel = back(SEPHIROTH, 'ai');
    expect(trigger(front, /another creature dies/)).toMatchObject({ effects: [{ kind: 'life', amount: -1 }, { kind: 'life', amount: 1 }], nthResolution: [{ n: 4, effects: [{ kind: 'transformSelf', subjectName: 'Sephiroth' }] }] });
    const nova = compileAbilities(angel).find(a => /^Super Nova/.test(a.raw));
    expect([nova.kind, nova.property, nova.confidence, isTransformEmblemLine(nova.raw)]).toEqual(['static', 'transformEmblem', 'exact', true]);
    expect([transformEmblemOf(angel), transformEmblemOf(front), quotedEmblemServed(EMBLEM)]).toEqual([`you get an emblem with "${EMBLEM}"`, null, true]);
    // The line read on a face it does not name, or on a card with one face, gives nothing.
    expect([transformEmblemOf({ ...angel, name: 'Someone Else' }), transformEmblemOf({ ...card('Grizzly Bears', 'ai'), rulesText: angel.rulesText })]).toEqual([null, null]);
    expect(trigger(angel, /attacks/).effects).toEqual([expect.objectContaining({ kind: 'numberThenDraw', action: 'sacrifice', optional: true })]);
  });

  it.each(ENGINE)('%s: four creatures die in a turn — the fourth resolution drains, transforms him, and his controller gets the emblem as he turns; a fifth death is the emblem\'s', who => {
    const sephiroth = card(SEPHIROTH, who, { counters: { '+1/+1': 1 } }), bears = several(who, 'Grizzly Bears', 4), foe = after(who), wurm = card('Craw Wurm', foe);
    let s = table(who, { [who + 'Battlefield']: [sephiroth, ...bears], [foe + 'Battlefield']: [wurm] });
    for (const b of bears.slice(0, 3)) s = dies(s, b, who);
    expect([shows(s, sephiroth), s[who + 'Life'], s.emblems]).toEqual([unturned(SEPHIROTH), 43, undefined]);
    const fourth = dies(s, bears[3], who), angel = live(fourth, sephiroth.instanceId);
    expect([shows(fourth, sephiroth), angel.counters, angel.enteredAt, fourth[who + 'Life'], fallback(fourth)]).toEqual([turnedOver(SEPHIROTH), { '+1/+1': 1 }, sephiroth.enteredAt, 44, false]);
    expect(fourth.emblems.map(e => [e.controller, e.kind, e.name, e.text])).toEqual([[who, 'quoted', 'Sephiroth, One-Winged Angel Emblem', EMBLEM]]);
    expect(logged(fourth, new RegExp(`^${who.toUpperCase()} gets an emblem \\(Sephiroth, One-Winged Angel Emblem\\): "Whenever a creature dies`))).toBe(true);
    // An opponent's creature dies: the emblem's trigger, its controller's — and it outlives him.
    const fifth = dies(fourth, wurm, foe);
    expect([fifth[who + 'Life'], lifeOf(fifth).reduce((a, b) => a + b, 0), fallback(fifth)]).toEqual([45, 160, false]);
    const gone = dies({ ...fifth, [who + 'Battlefield']: [angel, card('Grizzly Bears', who)] }, angel, who);
    expect([gone.emblems.length, gone[who + 'Life']]).toEqual([1, 46]);
  });

  it.each(ENGINE)('%s: turned back and over again he gives a second emblem; a permanent with one face does not transform, and one that has left is not looked for', who => {
    const angel = back(SEPHIROTH, who);
    const s = table(who, { [who + 'Battlefield']: [angel] });
    const front = applyMutations(s, [{ type: 'TRANSFORM', cardId: angel.instanceId }], who, ctx);
    expect([live(front, angel.instanceId).transformFaceIndex, front.emblems]).toEqual([0, undefined]);
    const again = applyMutations(front, [{ type: 'TRANSFORM', cardId: angel.instanceId }], who, ctx);
    expect([live(again, angel.instanceId).transformFaceIndex, again.emblems.length]).toEqual([1, 1]);
    // "Transform this creature" on a card with one face, and on a permanent no longer there.
    const bears = { ...card('Grizzly Bears', who), rulesText: '{T}: Transform this creature.' };
    const plain = drain(act(table(who, { [who + 'Battlefield']: [bears] }), who, activate(bears, compileAbilities(bears)[0])));
    expect([live(plain, bears.instanceId).name, live(plain, bears.instanceId).transformCount, logged(plain, /\[Transform\]/)]).toEqual(['Grizzly Bears', undefined, false]);
    const farmhand = card('Ambitious Farmhand', who), stacked = act(table(who, { [who + 'Battlefield']: [farmhand, card('Grizzly Bears', who), card('Craw Wurm', who), ...several(who, 'Plains', 3)] }), who, activate(farmhand));
    const left = drain(applyMutations(stacked, [{ type: 'MOVE_CARD', cardId: farmhand.instanceId, to: 'hand' }], who, ctx));
    expect([names(left[who + 'Hand']), left[who + 'Hand'][0].transformFaceIndex ?? 0, logged(left, /\[Transform\]/), left.stack.length]).toEqual([[whole('Ambitious Farmhand')], 0, false, 0]);
  });

  it('a turning line that stays unread turns nothing: Havengul Laboratory keeps its face — and turned by an effect, the land\'s own "transforms into" trigger is stacked', () => {
    const lab = card('Havengul Laboratory', 'ai');
    expect(trigger(lab, /end step/).effects).toEqual([expect.objectContaining({ kind: 'unparsed' })]);
    const s = { ...table('ai', { aiBattlefield: [lab] }), creatureDeathsBySeatThisTurn: { ai: 3 } };
    expect(shows(drain(endStep(s)), lab)).toEqual(unturned('Havengul Laboratory'));
    const turned = applyMutations(s, [{ type: 'TRANSFORM', cardId: lab.instanceId }], 'ai', ctx);
    expect([shows(turned, lab), stackOf(turned)]).toEqual([turnedOver('Havengul Laboratory'), [['Havengul Mystery Transform Trigger', 'ai']]]);
  });

  it('the human\'s Sephiroth turns the same way, and the emblem is theirs', () => {
    const sephiroth = card(SEPHIROTH, 'player'), bears = several('player', 'Grizzly Bears', 4);
    let s = human(table('player', { playerBattlefield: [sephiroth, ...bears] }), 'player');
    for (const b of bears) {
      const died = applyMutations(s, [{ type: 'MOVE_CARD', cardId: b.instanceId, to: 'graveyard' }], 'player', ctx);
      // The human names the opponent who loses the life.
      const asked = ask(died).state;
      expect(asked.pendingPlayerChoice).toMatchObject({ type: 'choosePlayer', who: 'player', among: ['ai', 'ai2', 'ai3'], prompt: `"${whole(SEPHIROTH)}" — choose a target opponent` });
      s = drain(resumeRequest(asked, asked.pendingPlayerChoice, 'ai', ctx).state);
    }
    expect([shows(s, sephiroth), s.emblems?.map(e => e.controller), s.aiLife, s.playerLife, fallback(s)]).toEqual([turnedOver(SEPHIROTH), ['player'], 36, 44, false]);
  });
});

describe('The conditions themselves (EDHREC cluster 548)', () => {
  const holds = (kind, s, who, params = {}, source = null) => boardTriggerConditionHolds(kind, { state: s, controller: who, sourceCard: source }, params);

  it('each new condition reads its controller\'s own board, life, graveyard and turn', () => {
    const s = table('ai', { aiBattlefield: [card('Exdeath, Void Warlock', 'ai'), card('Cecil, Dark Knight', 'ai'), token('ai'), trinket('ai', 'Blood'), card('Wall of Omens', 'ai')],
      aiGraveyard: [card('Opt', 'ai'), card('Forest', 'ai'), card('Foreboding Statue', 'ai')], ai2Graveyard: several('ai2', 'Grizzly Bears', 9) });
    expect([holds('graveyardPermanents', s, 'ai', { min: 2 }), holds('graveyardPermanents', s, 'ai', { min: 3 }), holds('graveyardCards', s, 'ai', { min: 3 }), holds('graveyardCards', s, 'ai', { min: 4 }), holds('graveyardColorlessCreature', s, 'ai'), holds('graveyardColorlessCreature', s, 'ai2')]).toEqual([true, false, true, false, true, false]);
    expect([holds('otherLegendaryCreatures', s, 'ai', { min: 2 }), holds('otherLegendaryCreatures', s, 'ai', { min: 2 }, s.aiBattlefield[0]), holds('creatureTokens', s, 'ai', { min: 1 }), holds('creatureTokens', s, 'ai', { min: 2 }),
      holds('subtypeTokens', s, 'ai', { min: 1, type: 'Blood' }), holds('subtypeTokens', s, 'ai', { min: 1, type: 'Clue' }), holds('toughCreatures', s, 'ai', { min: 1 }), holds('toughCreatures', s, 'ai', { min: 3 })]).toEqual([true, false, true, false, true, false, true, false]);
    const life = lives(s, [20, 5, 13, 21]);
    expect([holds('lifeAtMost', life, 'ai', { max: 5 }), holds('lifeAtMost', life, 'player', { max: 5 }), holds('lifeExactly', life, 'ai2', { count: 13 }), holds('lifeExactly', life, 'ai', { count: 13 }), holds('lifeAtMostHalfStarting', life, 'player'), holds('lifeAtMostHalfStarting', life, 'ai3'),
      holds('lifeAtMostHalfStarting', { ...life, startingLife: { ai3: 42 } }, 'ai3')]).toEqual([true, false, true, false, true, false, true]);
    const turn = { ...s, discardsThisTurn: { ai2: 1 }, creatureDeathsBySeatThisTurn: { ai: 1 }, combatPlayerDamageThisTurn: [{ defender: 'ai3', amount: 4 }, { defender: 'ai3', amount: 2 }, { defender: 'ai2', amount: 5 }],
      attackedCreatureRefsThisTurn: [{ controller: 'ai', cardId: s.aiBattlefield[1].instanceId, enteredAt: s.aiBattlefield[1].enteredAt }] };
    expect([holds('discarded', turn, 'ai2'), holds('discarded', turn, 'ai'), holds('opponentCreatureDied', turn, 'ai2'), holds('opponentCreatureDied', turn, 'ai'), holds('playerCombatDamage', turn, 'ai', { min: 6 }), holds('playerCombatDamage', turn, 'ai', { min: 7 }),
      holds('sourceDidNotAttack', turn, 'ai', {}, s.aiBattlefield[0]), holds('sourceDidNotAttack', turn, 'ai', {}, s.aiBattlefield[1])]).toEqual([true, false, true, false, true, false, true, false]);
  });
});

