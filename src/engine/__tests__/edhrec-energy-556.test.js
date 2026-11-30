// EDHREC cluster 556 — energy's leftovers, measured over every Commander-legal
// card: getting energy by an amount (the mana spent, the life gained, the
// damage dealt, a count, "twice that many"), energy paid by an amount as an
// effect resolves (Galvanic Discharge's "any amount", Aether Refinery's "one
// or more", Confiscation Coup's mana value, "unless you pay {E}{E}"), and
// "Pay X {E}" as an activation's cost. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-energy-556.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, decisionServedTrigger, decisionServedActivated, activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { triggerEventsOf } from '../abilityTriggers';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyMutations } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { normalizeCounters } from '../../services/rules';
import { validateCosts, payNonManaCosts } from '../abilityCosts';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_en_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const lines = s => (s.logHistory || []).join('\n');
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const foeOf = who => SEATS.find(s => s !== who);
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const energy = (s, who) => s.playerCounters?.[who]?.energy || 0;
const charged = (who, n) => ({ playerCounters: { [who]: { energy: n } } });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const cast = (s, who, c, targetCardId) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...(targetCardId ? { targetCardId } : {}) }));
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const trigger = (c, re) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger || ''));
const spell = c => compiledSpellEffects(c)[0];

describe('Getting energy by an amount (EDHREC cluster 556)', () => {
  it('reads the mana spent, the event\'s number, a count, a number word and the countered spell\'s mana value; Aether Refinery doubles beside Izzet Generatorium', () => {
    const gain = a => a.effects.find(e => e.kind === 'playerCounter');
    expect(gain(trigger(card('Aetherflux Conduit', 'ai'), /cast/))).toMatchObject({ counterType: 'energy', amount: 'X', xFrom: { kind: 'subjectManaSpent' } });
    expect(gain(trigger(card('Sphinx of the Revelation', 'ai'), /gain life/))).toMatchObject({ amount: 'X', xFrom: { kind: 'eventAmount' } });
    expect(gain(trigger(card('Peema Trailblazer', 'ai'), /combat damage/))).toMatchObject({ amount: 'X', xFrom: { kind: 'eventAmount' } });
    expect(gain(trigger(card('Aethertide Whale', 'ai'), /enters/))).toMatchObject({ amount: 6 });
    expect(trigger(card('Scurry of Gremlins', 'ai'), /enters/).effects.map(e => e.kind)).toEqual(['token', 'playerCounter']);
    expect(spell(card('Electrosiphon', 'ai')).effects).toMatchObject([{ kind: 'counterSpell' }, { kind: 'playerCounter', xFrom: { kind: 'targetSpellMv' } }]);
    expect(triggerEventsOf(trigger(card('Aether Revolt', 'ai'), /get one or more/).trigger)).toEqual(['playerCountersPlaced']);
    expect(decisionServedTrigger(trigger(card('Aether Revolt', 'ai'), /get one or more/))).toBe(true);
  });

  it.each(ENGINE)('%s: Aetherflux Conduit gets the mana spent on each spell; Sphinx of the Revelation the life gained; Peema Trailblazer the combat damage', who => {
    const conduit = card('Aetherflux Conduit', who), divination = card('Divination', who);
    const cast3 = cast(board(who, { [who + 'Battlefield']: [conduit, ...lands(who, 'Island', 3)], [who + 'Hand']: [divination] }), who, divination);
    expect([energy(cast3, who), cast3[who + 'Hand'].length, fallback(cast3)]).toEqual([3, 2, false]);
    const sphinx = card('Sphinx of the Revelation', who);
    const gained = drain(applyMutations(board(who, { [who + 'Battlefield']: [sphinx] }), [{ type: 'CHANGE_LIFE', target: who, amount: 4 }], who, ctx));
    expect([gained[who + 'Life'], energy(gained, who)]).toEqual([44, 4]);
    const peema = card('Peema Trailblazer', who), foe = foeOf(who);
    const hit = drain(emitEvent(board(who, { [who + 'Battlefield']: [peema] }), { type: 'combatDamageToPlayer', controller: who, subject: peema, payload: { damage: 6, defender: foe } }, ctx).state);
    expect(energy(hit, who)).toBe(6);
  });

  it.each(ENGINE)('%s: Electrosiphon counters the spell and gets its mana value; Aethertide Whale six; Scurry of Gremlins counts its own Gremlins', who => {
    const foe = foeOf(who), dragon = card('Shivan Dragon', foe), siphon = card('Electrosiphon', who);
    const item = { instanceId: 'stack_dragon', card: dragon, controller: foe };
    const s = board(who, { stack: [item], [who + 'Hand']: [siphon], [who + 'Battlefield']: [...lands(who, 'Island', 2), card('Mountain', who)] });
    const done = cast(s, who, siphon, 'stack_dragon');
    expect([names(done[foe + 'Graveyard']), energy(done, who), done.stack, fallback(done)]).toEqual([['Shivan Dragon'], 6, [], false]);
    const whale = card('Aethertide Whale', who);
    expect(energy(drain(emitEvent(board(who, { [who + 'Battlefield']: [whale] }), { type: 'etb', controller: who, subject: whale }, ctx).state), who)).toBe(6);
    const scurry = card('Scurry of Gremlins', who);
    const entered = drain(emitEvent(board(who, { [who + 'Battlefield']: [scurry, card('Grizzly Bears', who)] }), { type: 'etb', controller: who, subject: scurry }, ctx).state);
    expect([names(entered[who + 'Battlefield']).filter(n => /Gremlin Token/.test(n)).length, energy(entered, who)]).toEqual([2, 3]);
  });

  it.each(ENGINE)('%s: Aether Refinery doubles the energy, after Izzet Generatorium\'s one more; Solemnity stops both', who => {
    const refinery = card('Aether Refinery', who), generatorium = card('Izzet Generatorium', who);
    const get = (field, n = 2) => energy(applyMutations(board(who, { [who + 'Battlefield']: field }), [{ type: 'ADD_PLAYER_COUNTER', target: who, counterType: 'energy', amount: n }], who), who);
    expect([get([refinery]), get([refinery, generatorium]), get([refinery, card('Aether Refinery', who)]), get([refinery, card('Solemnity', foeOf(who))])]).toEqual([4, 6, 8, 0]);
    // Another player's energy is not doubled.
    const foe = foeOf(who);
    expect(energy(applyMutations(board(who, { [who + 'Battlefield']: [refinery] }), [{ type: 'ADD_PLAYER_COUNTER', target: foe, counterType: 'energy', amount: 2 }], who), foe)).toBe(2);
  });

  it.each(ENGINE)('%s: Aether Revolt deals as much damage as the energy got; Fabrication Module grows a creature; another player\'s energy fires neither', who => {
    const revolt = card('Aether Revolt', who), module = card('Fabrication Module', who), bears = card('Grizzly Bears', who), foe = foeOf(who);
    const s = board(who, { [who + 'Battlefield']: [revolt, module, bears] });
    const got = drain(applyMutations(s, [{ type: 'ADD_PLAYER_COUNTER', target: who, counterType: 'energy', amount: 3 }], who, ctx));
    expect([normalizeCounters(live(got, bears.instanceId))['+1/+1'], SEATS.filter(seat => seat !== who).reduce((n, seat) => n + 40 - got[seat + 'Life'], 0), fallback(got)]).toEqual([1, 3, false]);
    const theirs = drain(applyMutations(s, [{ type: 'ADD_PLAYER_COUNTER', target: foe, counterType: 'energy', amount: 3 }], who, ctx));
    expect([theirs.stack, normalizeCounters(live(theirs, bears.instanceId))['+1/+1'] || 0]).toEqual([[], 0]);
  });
});

describe('Energy paid by an amount as it resolves (EDHREC cluster 556)', () => {
  it('reads each payment and its payoff; a payoff it does not check keeps refusing', () => {
    const gate = a => a.effects.at(-1);
    expect(spell(card('Galvanic Discharge', 'ai')).effects).toMatchObject([{ kind: 'playerCounter', amount: 3 },
      { kind: 'energyPayment', pay: 'any', target: 'creature or planeswalker', then: [{ kind: 'damage', amount: 'thatMuch' }] }]);
    expect(gate(spell(card('Die Young', 'ai')))).toMatchObject({ pay: 'any', then: [{ kind: 'pumpX', sign: -1, xFrom: { kind: 'eventAmount' } }] });
    expect(gate(spell(card('Wrath of the Skies', 'ai')))).toMatchObject({ pay: 'any', then: [{ kind: 'wipe', mvMax: 'X', xFrom: { kind: 'eventAmount' } }] });
    expect(gate(spell(card('Confiscation Coup', 'ai')))).toMatchObject({ pay: 'targetMv', then: [{ kind: 'gainControl' }] });
    expect(gate(spell(card('Rush of Inspiration // Crackling Falls', 'ai')))).toMatchObject({ pay: 2, unless: true, then: [{ kind: 'discard', random: true }] });
    const refinery = compileAbilities(card('Aether Refinery', 'ai')).find(a => a.kind === 'activated');
    expect([gate(refinery).pay, gate(refinery).then[0].kind, decisionServedActivated(refinery)]).toEqual(['oneOrMore', 'token', true]);
    expect(gate(trigger(card('Electrozoa', 'ai'), /first main/))).toMatchObject({ pay: 1, unless: true, then: [{ kind: 'tapSelf' }] });
    expect(gate(trigger(card('Pia Nalaar, Chief Mechanic', 'ai'), /end step/))).toMatchObject({ pay: 'oneOrMore', then: [{ kind: 'token', name: 'Nalaar Aetherjet' }] });
  });

  it.each(ENGINE)('%s: Galvanic Discharge pays what kills its target and keeps the rest; Harnessed Lightning on a bigger creature pays all it has', who => {
    const foe = foeOf(who), wurm = card('Craw Wurm', foe), bears = card('Grizzly Bears', foe), bolt = card('Galvanic Discharge', who);
    const s = board(who, { [who + 'Hand']: [bolt], [who + 'Battlefield']: lands(who, 'Mountain', 1), [foe + 'Battlefield']: [bears, wurm], ...charged(who, 1) });
    const done = cast(s, who, bolt, bears.instanceId);
    expect([names(done[foe + 'Graveyard']), energy(done, who), names(done[who + 'Graveyard']), fallback(done)]).toEqual([['Grizzly Bears'], 2, ['Galvanic Discharge'], false]);
    expect(lines(done)).toMatch(/\[Energy\] "Galvanic Discharge": \w+ pays 2 \{E\}\./);
    const lightning = card('Harnessed Lightning', who);
    const big = cast({ ...s, playerCounters: {}, [who + 'Hand']: [lightning], [who + 'Battlefield']: lands(who, 'Mountain', 2) }, who, lightning, wurm.instanceId);
    expect([live(big, wurm.instanceId)?.damageMarked, energy(big, who)]).toEqual([3, 0]);
  });

  it.each(ENGINE)('%s: Die Young shrinks its target by the energy paid; Wrath of the Skies pays for the sweep that takes the most from the table', who => {
    const foe = foeOf(who), elves = card('Llanowar Elves', foe), young = card('Die Young', who);
    const shrunk = cast(board(who, { [who + 'Hand']: [young], [who + 'Battlefield']: lands(who, 'Swamp', 2), [foe + 'Battlefield']: [elves] }), who, young, elves.instanceId);
    expect([names(shrunk[foe + 'Graveyard']), energy(shrunk, who)]).toEqual([['Llanowar Elves'], 1]);
    const wrath = card('Wrath of the Skies', who), mine = card('Shivan Dragon', who), stone = card('Mind Stone', foe), giant = card('Hill Giant', foe);
    const s = board(who, { [who + 'Hand']: [wrath], [who + 'Battlefield']: [mine, ...lands(who, 'Plains', 6)], [foe + 'Battlefield']: [stone, giant] });
    const swept = drain(act(s, who, { type: 'CAST_SPELL', cardId: wrath.instanceId, xValue: 4 }));
    expect([names(swept[foe + 'Graveyard']).sort(), names(swept[who + 'Battlefield']).includes('Shivan Dragon'), energy(swept, who), fallback(swept)])
      .toEqual([['Hill Giant', 'Mind Stone'], true, 0, false]);
  });

  it.each(ENGINE)('%s: Wrath of the Skies paying zero still destroys what costs zero: X = 0 takes three opposing tokens, and against them its own Bears are kept', who => {
    const foe = foeOf(who), wrath = card('Wrath of the Skies', who), bears = card('Grizzly Bears', who);
    const tokens = () => [1, 2, 3].map(() => card('Memnite', foe, { name: 'Servo Token', isToken: true, cmc: 0, manaCost: '' }));
    const swept = drain(act(board(who, { [who + 'Hand']: [wrath], [who + 'Battlefield']: lands(who, 'Plains', 2), [foe + 'Battlefield']: tokens() }), who, { type: 'CAST_SPELL', cardId: wrath.instanceId, xValue: 0 }));
    expect([swept[foe + 'Battlefield'].length, energy(swept, who), fallback(swept)]).toEqual([0, 0, false]);
    expect(lines(swept)).toMatch(/\[Energy\] "Wrath of the Skies": \w+ pays no \{E\}\./);
    const kept = drain(act(board(who, { [who + 'Hand']: [wrath], [who + 'Battlefield']: [bears, ...lands(who, 'Plains', 4)], [foe + 'Battlefield']: tokens() }), who, { type: 'CAST_SPELL', cardId: wrath.instanceId, xValue: 2 }));
    expect([kept[foe + 'Battlefield'].length, names(kept[who + 'Battlefield']).includes('Grizzly Bears'), energy(kept, who)]).toEqual([0, true, 2]);
  });

  it('the human\'s "Pay nothing" for Wrath of the Skies still destroys every artifact, creature and enchantment of mana value 0; with no energy it is not asked', () => {
    const wrath = card('Wrath of the Skies', 'player'), stone = card('Mind Stone', 'ai');
    const zero = () => [card('Memnite', 'ai'), card('Memnite', 'ai')];
    const s = human(board('player', { playerHand: [wrath], playerBattlefield: lands('player', 'Plains', 3), aiBattlefield: [...zero(), stone] }), 'player');
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: wrath.instanceId, xValue: 1 }));
    expect(asked.pendingResolutionChoice).toMatchObject({ labels: ['Pay {E}', 'Pay nothing'] });
    const none = drain(answerResolutionChoice(asked, 1, ctx));
    expect([names(none.aiBattlefield), names(none.aiGraveyard), energy(none, 'player')]).toEqual([['Mind Stone'], ['Memnite', 'Memnite'], 1]);
    const silent = drain(act({ ...s, playerBattlefield: lands('player', 'Plains', 2) }, 'player', { type: 'CAST_SPELL', cardId: wrath.instanceId, xValue: 0 }));
    expect([silent.pendingResolutionChoice || null, names(silent.aiBattlefield)]).toEqual([null, ['Mind Stone']]);
  });

  it('the human\'s amounts run all the way up to the energy they have', () => {
    const bears = card('Grizzly Bears', 'ai'), bolt = card('Galvanic Discharge', 'player');
    const s = human(board('player', { playerHand: [bolt], playerBattlefield: lands('player', 'Mountain', 1), aiBattlefield: [bears], ...charged('player', 50) }), 'player');
    const labels = cast(s, 'player', bolt, bears.instanceId).pendingResolutionChoice.labels;
    expect([labels.length, labels[0], labels.at(-2), labels.at(-1)]).toEqual([54, 'Pay 53 {E}', 'Pay {E}', 'Pay nothing']);
  });

  it.each(ENGINE)('%s: Aether Refinery pays all its energy for an X/X Aetherborn; Rampaging Aetherhood puts its power back on as counters', who => {
    const refinery = card('Aether Refinery', who), tap = compileAbilities(refinery).find(a => a.kind === 'activated');
    const made = drain(act(board(who, { [who + 'Battlefield']: [refinery], ...charged(who, 2) }), who, { type: 'ACTIVATE_ABILITY', cardId: refinery.instanceId, abilityId: tap.id }));
    const token = made[who + 'Battlefield'].find(c => /Aetherborn/.test(c.name));
    // {E} doubled by Refinery itself is two, and five energy in all is paid.
    expect([token?.power, token?.toughness, energy(made, who), fallback(made)]).toEqual([4, 4, 0, false]);
    const hood = card('Rampaging Aetherhood', who);
    const upkeep = drain(emitEvent(board(who, { currentPhase: 'upkeep', [who + 'Battlefield']: [hood] }), { type: 'upkeep', controller: who }, ctx).state);
    expect([normalizeCounters(live(upkeep, hood.instanceId))['+1/+1'], energy(upkeep, who)]).toEqual([4, 0]);
  });

  it.each(ENGINE)('%s: Confiscation Coup pays the mana value it can afford; Rush of Inspiration pays {E}{E} or discards at random; Electrozoa pays {E} or taps', who => {
    const foe = foeOf(who), dragon = card('Shivan Dragon', foe), bears = card('Grizzly Bears', foe), coup = card('Confiscation Coup', who);
    const s = board(who, { [who + 'Hand']: [coup], [who + 'Battlefield']: lands(who, 'Island', 5), [foe + 'Battlefield']: [dragon, bears] });
    const taken = cast(s, who, coup, bears.instanceId);
    expect([names(taken[who + 'Battlefield']).includes('Grizzly Bears'), energy(taken, who)]).toEqual([true, 2]);
    const kept = cast(s, who, coup, dragon.instanceId);
    expect([names(kept[foe + 'Battlefield']).includes('Shivan Dragon'), energy(kept, who)]).toEqual([true, 4]);
    const rush = card('Rush of Inspiration // Crackling Falls', who);
    const r = { [who + 'Hand']: [rush], [who + 'Battlefield']: lands(who, 'Island', 3) };
    const paid = cast(board(who, { ...r, ...charged(who, 2) }), who, rush);
    expect([paid[who + 'Hand'].length, energy(paid, who)]).toEqual([2, 0]);
    const shed = cast(board(who, r), who, rush);
    expect([shed[who + 'Hand'].length, shed[who + 'Graveyard'].length]).toEqual([1, 2]);
    const zoa = card('Electrozoa', who);
    const main = s0 => drain(emitEvent({ ...s0, currentPhase: 'main1' }, { type: 'firstMain', controller: who }, ctx).state);
    const untapped = main(board(who, { [who + 'Battlefield']: [zoa], ...charged(who, 1) }));
    expect([live(untapped, zoa.instanceId).tapped, energy(untapped, who)]).toEqual([false, 0]);
    expect(live(main(board(who, { [who + 'Battlefield']: [zoa] })), zoa.instanceId).tapped).toBe(true);
  });

  it('the human chooses how much energy Galvanic Discharge pays, or none', () => {
    const bears = card('Grizzly Bears', 'ai'), bolt = card('Galvanic Discharge', 'player');
    const s = human(board('player', { playerHand: [bolt], playerBattlefield: lands('player', 'Mountain', 1), aiBattlefield: [bears], ...charged('player', 2) }), 'player');
    const asked = cast(s, 'player', bolt, bears.instanceId);
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'options', who: 'player', resumeKey: 'energyPayment',
      labels: ['Pay {E}{E}{E}{E}{E}', 'Pay {E}{E}{E}{E}', 'Pay {E}{E}{E}', 'Pay {E}{E}', 'Pay {E}', 'Pay nothing'] });
    expect(asked.pendingResolutionChoice.choiceNote).toMatch(/^You have 5 \{E\}\./);
    const paid = drain(answerResolutionChoice(asked, 3, ctx));
    expect([names(paid.aiGraveyard), energy(paid, 'player'), fallback(paid)]).toEqual([['Grizzly Bears'], 3, false]);
    const none = drain(answerResolutionChoice(asked, 5, ctx));
    expect([names(none.aiBattlefield), energy(none, 'player')]).toEqual([['Grizzly Bears'], 5]);
  });

  it('a draw\'s own choice comes first: the human dredges Life from the Loam for the first draw, draws the second, and only then is asked to pay', () => {
    const rush = card('Rush of Inspiration // Crackling Falls', 'player'), loam = card('Life from the Loam', 'player');
    const s = human(board('player', { playerHand: [rush], playerBattlefield: lands('player', 'Island', 3), playerGraveyard: [loam], ...charged('player', 3) }), 'player');
    const dredge = cast(s, 'player', rush);
    expect([dredge.pendingResolutionChoice?.resumeKey, dredge.playerHand.length, dredge.stack.map(i => i.card.name)]).toEqual(['dredgeDraw', 0, ['Rush of Inspiration // Crackling Falls']]);
    const asked = drain(answerResolutionChoice(dredge, 0, ctx));
    expect([asked.pendingResolutionChoice?.resumeKey, asked.pendingResolutionChoice?.labels, names(asked.playerHand)])
      .toEqual(['energyPayment', ['Pay {E}{E}', "Don't pay (discard a card at random)"], ['Life from the Loam', 'Island']]);
    const kept = drain(answerResolutionChoice(asked, 1, ctx));
    expect([kept.playerHand.length, kept.playerGraveyard.length, energy(kept, 'player'), kept.stack, fallback(kept)]).toEqual([1, 5, 3, [], false]);
    // Drawing both instead: two prompts for the draws, then the payment.
    const first = drain(answerResolutionChoice(dredge, 1, ctx));
    expect(first.pendingResolutionChoice?.resumeKey).toBe('dredgeDraw');
    const paid = drain(answerResolutionChoice(drain(answerResolutionChoice(first, 1, ctx)), 0, ctx));
    expect([paid.playerHand.length, energy(paid, 'player'), names(paid.playerGraveyard)]).toEqual([2, 1, ['Life from the Loam', 'Rush of Inspiration // Crackling Falls']]);
  });

  it('the human pays {E}{E} for Rush of Inspiration with the two cards it drew in hand, or keeps the energy and discards at random', () => {
    const rush = card('Rush of Inspiration // Crackling Falls', 'player');
    const s = human(board('player', { playerHand: [rush], playerBattlefield: lands('player', 'Island', 3), ...charged('player', 3) }), 'player');
    const asked = cast(s, 'player', rush);
    // The two cards are drawn before the question, and the spell waits on top of the stack.
    expect(asked.pendingResolutionChoice).toMatchObject({ labels: ['Pay {E}{E}', "Don't pay (discard a card at random)"] });
    expect([asked.playerHand.length, asked.stack.map(i => i.card.name)]).toEqual([2, ['Rush of Inspiration // Crackling Falls']]);
    const kept = drain(answerResolutionChoice(asked, 1, ctx));
    expect([kept.playerHand.length, energy(kept, 'player')]).toEqual([1, 3]);
  });
});

describe('Pay X {E} (EDHREC cluster 556)', () => {
  const sphinxDraw = c => compileAbilities(c).find(a => a.kind === 'activated');
  it('reads "Pay X {E}" as an X its activator names, and binds "Draw X cards" to it; HELIOS One\'s X that must match a target keeps refusing; Aethersquall Ancient\'s eight', () => {
    expect(sphinxDraw(card('Sphinx of the Revelation', 'ai'))).toMatchObject({ costs: [{ kind: 'mana' }, { kind: 'tap' }, { kind: 'energy', x: true }],
      effects: [{ kind: 'draw', amount: 'X', xFrom: { kind: 'activationX' } }] });
    // Review — an X that must match a target leaves the line unread, as before: nothing to activate.
    for (const name of ['HELIOS One', 'Chthonian Nightmare']) {
      const c = card(name, 'ai');
      expect([compileAbilities(c).filter(a => (a.costs || []).some(x => x.kind === 'energy' && x.x)), activatableAbilities(c).filter(a => /Pay X \{E\}/.test(a.raw || ''))]).toEqual([[], []]);
    }
    const ancient = compileAbilities(card('Aethersquall Ancient', 'ai')).find(a => a.kind === 'activated');
    expect([ancient.costs.filter(c => c.kind === 'energy').length, ancient.effects]).toEqual([8, [expect.objectContaining({ kind: 'massBounce', other: true })]]);
  });

  it.each(ENGINE)('%s: Sphinx of the Revelation pays the X it names and draws X; more than its energy is refused; the practice seat names every {E} it has', who => {
    const sphinx = card('Sphinx of the Revelation', who), ability = sphinxDraw(sphinx);
    const s = board(who, { [who + 'Battlefield']: [sphinx, card('Plains', who), ...lands(who, 'Island', 2)], ...charged(who, 3) });
    const drew = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: sphinx.instanceId, abilityId: ability.id, xValue: 3 }));
    expect([drew[who + 'Hand'].length, energy(drew, who), drew.energySpentThisTurn?.[who], fallback(drew)]).toEqual([3, 0, 3, false]);
    expect(validateAiAction(viewFor(s, who), swapAction({ type: 'ACTIVATE_ABILITY', cardId: sphinx.instanceId, abilityId: ability.id, xValue: 4 }, who, 'ai')).ok).toBe(false);
    const blocked = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: sphinx.instanceId, abilityId: ability.id, xValue: 4 });
    expect([blocked.stack, energy(blocked, who), live(blocked, sphinx.instanceId).tapped]).toEqual([[], 3, false]);
    const planned = generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai')).find(a => a.cardId === sphinx.instanceId);
    expect(planned).toMatchObject({ type: 'ACTIVATE_ABILITY', abilityId: ability.id, xValue: 3 });
  });

  it('the human\'s X is checked against their energy and paid as the cost', () => {
    const sphinx = card('Sphinx of the Revelation', 'player'), ability = sphinxDraw(sphinx), s = board('player', { playerBattlefield: [sphinx], ...charged('player', 2) });
    expect([validateCosts(ability, sphinx, s, 'player', { energyX: 2 }).ok, validateCosts(ability, sphinx, s, 'player', { energyX: 3 }).ok]).toEqual([true, false]);
    const paid = payNonManaCosts(s, ability, sphinx, 'player', { energyX: 2 });
    expect([energy(paid.state, 'player'), paid.logs.join(' ')]).toEqual([0, expect.stringMatching(/pays 2 \{E\} \(X=2\)/)]);
  });

  it.each(ENGINE)('%s: Aethersquall Ancient pays eight {E} and returns every creature but itself', who => {
    const ancient = card('Aethersquall Ancient', who), foe = foeOf(who), bears = card('Grizzly Bears', foe), elves = card('Llanowar Elves', who);
    const bounce = compileAbilities(ancient).find(a => a.kind === 'activated');
    const s = drain(act(board(who, { [who + 'Battlefield']: [ancient, elves], [foe + 'Battlefield']: [bears], ...charged(who, 9) }), who, { type: 'ACTIVATE_ABILITY', cardId: ancient.instanceId, abilityId: bounce.id }));
    expect([names(s[who + 'Battlefield']), names(s[who + 'Hand']), names(s[foe + 'Hand']), energy(s, who)]).toEqual([['Aethersquall Ancient'], ['Llanowar Elves'], ['Grizzly Bears'], 1]);
  });

  it.each(ENGINE)('%s: Inventor\'s Axe equips for {E}{E}; Liberty Prime, Recharged gets {E}{E} and draws; Greenbelt Rampager pays {E}{E} or goes back to hand with {E}; Aethersphere Harvester gains lifelink', who => {
    const axe = card("Inventor's Axe", who), bears = card('Grizzly Bears', who), equip = compileAbilities(axe).find(a => a.keyword === 'equip');
    const s = board(who, { [who + 'Battlefield']: [axe, bears], ...charged(who, 3) });
    const equipped = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: axe.instanceId, abilityId: equip.id, targetCardId: bears.instanceId }));
    expect([live(equipped, axe.instanceId).attachedTo, energy(equipped, who), fallback(equipped)]).toEqual([bears.instanceId, 1, false]);
    const prime = card('Liberty Prime, Recharged', who), stone = card('Mind Stone', who), draw = compileAbilities(prime).find(a => a.kind === 'activated');
    const drew = drain(act(board(who, { [who + 'Battlefield']: [prime, stone, ...lands(who, 'Plains', 2)] }), who, { type: 'ACTIVATE_ABILITY', cardId: prime.instanceId, abilityId: draw.id }));
    expect([names(drew[who + 'Graveyard']), drew[who + 'Hand'].length, energy(drew, who)]).toEqual([['Mind Stone'], 1, 2]);
    const rampager = card('Greenbelt Rampager', who);
    const enter = n => drain(emitEvent(board(who, { [who + 'Battlefield']: [rampager], ...charged(who, n) }), { type: 'etb', controller: who, subject: rampager }, ctx).state);
    const stayed = enter(2), bounced = enter(1);
    // Aethersphere Harvester's "This Vehicle" is itself.
    const harvester = card('Aethersphere Harvester', who), lifelink = compileAbilities(harvester).find(a => a.kind === 'activated' && a.effects[0].kind === 'grantKeywordsSelf');
    const linked = drain(act(board(who, { [who + 'Battlefield']: [harvester], ...charged(who, 1) }), who, { type: 'ACTIVATE_ABILITY', cardId: harvester.instanceId, abilityId: lifelink.id }));
    expect([live(linked, harvester.instanceId).tempGrants, energy(linked, who)]).toEqual([['lifelink'], 0]);
    expect([names(stayed[who + 'Battlefield']), energy(stayed, who), names(bounced[who + 'Hand']), energy(bounced, who)]).toEqual([['Greenbelt Rampager'], 0, ['Greenbelt Rampager'], 2]);
  });
});
