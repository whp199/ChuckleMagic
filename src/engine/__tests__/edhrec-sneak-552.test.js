// EDHREC cluster 552 — the newest sets' casting keywords, measured over the
// whole Commander pool. Sneak, web-slinging and beam me up are alternative
// costs with a second part — a creature its caster controls returns to its
// owner's hand — that differ in which creature and when and where: sneak
// returns an unblocked attacker in its caster's declare blockers step (and
// its creature enters tapped and attacking), web-slinging a tapped creature,
// beam me up casts the card from the graveyard and exiles it. Teamwork N is
// an additional cost, creatures with total power N tapped, that the spell
// reads as "cast using teamwork". Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-sneak-552.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, additionalCastCosts, validateAdditionalCastPayment } from '../abilities';
import { sneakCostOf, sneakAvailable, sneakCandidates, bestSneakReturn } from '../sneak';
import { teamworkOf, bestTeamworkTaps } from '../teamwork';
import { webSlingingCostOf, webSlingingAvailable, bestWebSlingingReturn } from '../webSlinging';
import { beamMeUpCostOf, bestBeamMeUpReturn, BEAM_MODE } from '../beamMeUp';
import { graveyardCastOptions, matchesSearchFilter } from '../abilities';
import { soleModalClause, modalChoiceRange } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, webSlingingEntryOf } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { respondableOptions } from '../priority';
import { printedCastTimingProblem } from '../castingTiming';
import { viewFor, fromView, swapAction } from '../mirror';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';
import { aiHasResponseWindow } from '../../services/tableSeats';
import { canCastNow } from '../../services/rules';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name || c.name.split(' // ')[0] === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_sn_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingCardPick; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const foeOf = who => SEATS.find(s => s !== who);
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const practice = (s, who) => (generateDummyActions(viewFor(s, who)).actions || []).map(a => swapAction(a, who, 'ai')).find(a => a.type === 'CAST_SPELL');
const respond = (s, who) => (generateDummyResponse(viewFor(s, who)).actions || []).map(a => swapAction(a, who, 'ai')).find(a => a.type === 'CAST_SPELL');
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const valid = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const on = (s, who, name) => s[who + 'Battlefield'].find(c => c.name === name);
const kinds = c => compiledSpellEffects(c).flatMap(a => a.effects.map(e => e.kind));
// `who`'s declare blockers step, blocks made: its attackers at `foe`, one of them blocked.
const blocks = (who, hand, over = {}) => {
  const foe = foeOf(who);
  return { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclared: true,
    blockTriggersFired: true, blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true } }),
    [who + 'Hand']: hand.map(n => card(n, who)),
    [who + 'Battlefield']: [card('Grizzly Bears', who, { attacking: true, attackingPlayer: foe, tapped: true, blockedBy: [] }),
      card('Craw Wurm', who, { attacking: true, attackingPlayer: foe, tapped: true, blockedBy: [`${foe}_blocker`] })],
    [foe + 'Battlefield']: [card('Hill Giant', foe, { instanceId: `${foe}_blocker`, blocking: true })], ...over };
};

describe('Sneak {cost} (EDHREC cluster 552)', () => {
  it('reads the sneak line as a way to cast, and its riders on the cast', () => {
    for (const name of ["Splinter's Technique", 'Raphael, the Nightwatcher', "Donatello's Technique", 'Leonardo, Leader in Blue', "Kitsune's Technique"])
      expect(compileAbilities(card(name, 'ai')).find(a => a.property === 'sneak'), name).toMatchObject({ kind: 'property', confidence: 'exact' });
    expect([sneakCostOf(card("Splinter's Technique", 'ai')), sneakCostOf(card('Raphael, the Nightwatcher', 'ai'))]).toEqual(['{1}{B}', '{1}{R}{R}']);
    expect(kinds(card("Splinter's Technique", 'ai'))).toEqual(['search']);
    // Leonardo's entry pumps the team only when his sneak cost was paid.
    const leo = compileAbilities(card('Leonardo, Leader in Blue', 'ai')).find(a => a.kind === 'triggered');
    expect(leo.effects).toMatchObject([{ kind: 'conditional', condition: { kind: 'altKeywordPaid', keyword: 'sneak' }, then: [{ kind: 'massPump', power: 2, toughness: 0 }] }]);
  });

  it('is open only in its caster\'s declare blockers step, blocks made, with an unblocked attacker to return', () => {
    const s = blocks('ai', ["Splinter's Technique"]), tech = s.aiHand[0];
    expect(names(sneakCandidates(tech, s, 'ai'))).toEqual(['Grizzly Bears']);
    expect(sneakAvailable(tech, s, 'ai')).toBe(true);
    expect(sneakAvailable(tech, { ...s, blocksDeclared: false }, 'ai')).toBe(false);
    expect(sneakAvailable(tech, { ...s, currentPhase: 'combatDamage' }, 'ai')).toBe(false);
    expect(sneakAvailable(tech, { ...s, aiBattlefield: s.aiBattlefield.filter(c => c.name === 'Craw Wurm') }, 'ai')).toBe(false);
    // Another seat's declare blockers step: its attackers are not this seat's.
    expect(sneakAvailable(tech, { ...s, activePlayer: 'ai2' }, 'ai')).toBe(false);
    // Sneak is its timing permission, and only there.
    expect(printedCastTimingProblem({ ...tech, sneaked: true }, s, 'ai')).toBeNull();
    expect(printedCastTimingProblem({ ...tech, sneaked: true }, { ...s, currentPhase: 'main1' }, 'ai')).toMatch(/declare blockers step/);
    expect(canCastNow({ ...tech, sneaked: false }, s, 'ai').ok).toBe(false);
    expect(canCastNow(tech, s, 'ai')).toMatchObject({ ok: true, sneakOnly: true });
    expect(additionalCastCosts({ ...tech, sneaked: true }, s, 'ai')).toMatchObject([{ kind: 'sacrifice', returnToHand: true, unblockedAttacker: true }]);
    expect(validateAdditionalCastPayment({ ...tech, sneaked: true }, s, 'ai', { sacrificeIds: [s.aiBattlefield[1].instanceId] }).ok).toBe(false);
  });

  it.each(ENGINE)("%s sneaks Splinter's Technique for {1}{B}: the unblocked Bears return, the search happens", who => {
    const s = blocks(who, ["Splinter's Technique"], { [who + 'ManaPool']: pool({ B: 1, C: 1 }), [who + 'Library']: [card('Lightning Bolt', who), card('Forest', who)] });
    expect(aiHasResponseWindow(viewFor(s, who))).toBe(true);
    const action = respond(s, who);
    expect(action).toMatchObject({ cardId: s[who + 'Hand'][0].instanceId, sneaked: true, sacrificeIds: [s[who + 'Battlefield'][0].instanceId] });
    expect(valid(s, who, action).ok).toBe(true);
    expect(practice(s, who)).toMatchObject({ sneaked: true });
    const cast = act(s, who, action);
    expect([cast.stack.map(i => [i.card.name, i.card.sneaked]), names(cast[who + 'Hand']), names(cast[who + 'Battlefield']), cast[who + 'ManaPool']])
      .toEqual([[["Splinter's Technique", true]], ['Grizzly Bears'], ['Craw Wurm'], pool()]);
    const done = drain(cast);
    expect([names(done[who + 'Hand']).length, names(done[who + 'Graveyard']), done[who + 'Graveyard'][0].sneaked, fallback(done)]).toEqual([2, ["Splinter's Technique"], undefined, false]);
  });

  it.each(ENGINE)('%s sneaks Raphael, the Nightwatcher in for its 1-power Elves: he enters tapped and attacking whom they attacked', who => {
    const foe = foeOf(who), elves = card('Llanowar Elves', who, { attacking: true, attackingPlayer: foe, tapped: true, blockedBy: [] });
    const s = blocks(who, ['Raphael, the Nightwatcher'], { [who + 'ManaPool']: pool({ R: 2, C: 1 }) });
    const board = { ...s, [who + 'Battlefield']: [...s[who + 'Battlefield'], elves] };
    const action = respond(board, who);
    expect(action).toMatchObject({ sneaked: true, sacrificeIds: [elves.instanceId] });
    const done = drain(act(board, who, action));
    expect(on(done, who, 'Raphael, the Nightwatcher')).toMatchObject({ tapped: true, attacking: true, attackingPlayer: foe, blockedBy: [], sneaked: true });
    expect([names(done[who + 'Hand']), fallback(done)]).toEqual([['Llanowar Elves'], false]);
    // Without a weaker attacker to trade, the 2-power Raphael does not take the 2-power Bears' place.
    expect(respond(s, who)).toBeUndefined();
  });

  it("a sneaked Raphael returned to hand is a new card: no sneak stamp, cast for his mana cost in a main phase (CR 400.7)", () => {
    const foe = 'ai2', elves = card('Llanowar Elves', 'ai', { attacking: true, attackingPlayer: foe, tapped: true, blockedBy: [] });
    const s = blocks('ai', ['Raphael, the Nightwatcher', "Splinter's Technique"], { aiManaPool: pool({ R: 2, C: 1 }) });
    const raphId = s.aiHand[0].instanceId;
    const sneakedIn = drain(act({ ...s, aiBattlefield: [...s.aiBattlefield, elves] }, 'ai', { type: 'CAST_SPELL', cardId: raphId, sneaked: true, sacrificeIds: [elves.instanceId] }));
    expect(on(sneakedIn, 'ai', 'Raphael, the Nightwatcher')).toMatchObject({ sneaked: true, attacking: true });
    // Raphael, unblocked, is the attacker returned to sneak Splinter's Technique.
    const again = drain(act({ ...sneakedIn, aiManaPool: pool({ B: 1, C: 1 }) }, 'ai',
      { type: 'CAST_SPELL', cardId: sneakedIn.aiHand.find(c => c.name === "Splinter's Technique").instanceId, sneaked: true, sacrificeIds: [raphId] }));
    const raph = again.aiHand.find(c => c.name === 'Raphael, the Nightwatcher');
    expect([raph.sneaked, raph.sneakDefender]).toEqual([undefined, undefined]);
    // In main 2 he is cast for {2}{R}{R} by every path, the stale stamp or not.
    const main2 = { ...again, currentPhase: 'main2', stack: [], aiManaPool: pool({ R: 2, C: 2 }) };
    const stale = { ...main2, aiHand: main2.aiHand.map(c => c.instanceId === raphId ? { ...c, sneaked: true, sneakDefender: { defender: foe } } : c) };
    expect(canCastNow(main2.aiHand.find(c => c.instanceId === raphId), main2, 'ai')).toMatchObject({ ok: true });
    for (const st of [main2, stale]) {
      expect(valid(st, 'ai', { type: 'CAST_SPELL', cardId: raphId }).ok).toBe(true);
      const cast = drain(act(st, 'ai', { type: 'CAST_SPELL', cardId: raphId }));
      expect([on(cast, 'ai', 'Raphael, the Nightwatcher')?.attacking, on(cast, 'ai', 'Raphael, the Nightwatcher')?.sneaked, cast.aiManaPool, fallback(cast)]).toEqual([undefined, undefined, pool(), false]);
    }
  });

  it('the human is offered the sneak cast in their declare blockers step, picks the attacker, and Leonardo pumps the team', () => {
    const s = human(blocks('player', ['Leonardo, Leader in Blue'], { playerManaPool: pool({ W: 2, C: 3 }) }), 'player');
    const leo = s.playerHand[0];
    // The cast menu offers it: the step allows it only by sneak.
    expect(canCastNow(leo, s, 'player')).toMatchObject({ ok: true, sneakOnly: true });
    expect(respondableOptions(s, 'player').spells).toMatchObject([{ card: { name: 'Leonardo, Leader in Blue' }, sneaked: true }]);
    const done = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: leo.instanceId, sneaked: true, sacrificeIds: [s.playerBattlefield[0].instanceId] }));
    expect(on(done, 'player', 'Leonardo, Leader in Blue')).toMatchObject({ attacking: true, attackingPlayer: 'ai', sneaked: true });
    expect([effectiveStats(done, on(done, 'player', 'Craw Wurm')).power, effectiveStats(done, on(done, 'player', 'Leonardo, Leader in Blue')).power, names(done.playerHand), fallback(done)])
      .toEqual([8, 4, ['Grizzly Bears'], false]);
    // Cast for his mana cost in a main phase, he pumps nothing.
    const main = { ...human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), 'player'),
      playerHand: [card('Leonardo, Leader in Blue', 'player')], playerBattlefield: [card('Craw Wurm', 'player')], playerManaPool: pool({ W: 1 }) };
    const plain = drain(act(main, 'player', { type: 'CAST_SPELL', cardId: main.playerHand[0].instanceId }));
    expect([effectiveStats(plain, on(plain, 'player', 'Craw Wurm')).power, on(plain, 'player', 'Leonardo, Leader in Blue').sneaked]).toEqual([6, undefined]);
  });

  it("The Last Ronin's Technique's tokens enter tapped and attacking only when its sneak cost was paid", () => {
    const s = blocks('ai', ["The Last Ronin's Technique"], { aiManaPool: pool({ W: 1, C: 1 }) });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, sneaked: true }));
    const spirits = done.aiBattlefield.filter(c => c.isToken);
    expect([spirits.length, spirits.every(c => c.tapped && c.attacking && !!c.attackingPlayer), fallback(done)]).toEqual([3, true, false]);
    const main = { ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), aiHand: [card("The Last Ronin's Technique", 'ai')], aiManaPool: pool({ W: 1, C: 3 }) };
    const plain = drain(act(main, 'ai', { type: 'CAST_SPELL', cardId: main.aiHand[0].instanceId }));
    expect(plain.aiBattlefield.filter(c => c.isToken).map(c => [!!c.tapped, !!c.attacking])).toEqual([[false, false], [false, false], [false, false]]);
  });

  it('refuses a sneak cast outside its window, of a blocked attacker, and with another alternative cost', () => {
    const s = blocks('ai', ["Splinter's Technique"], { aiManaPool: pool({ B: 1, C: 1 }) }), tech = s.aiHand[0];
    expect(valid({ ...s, currentPhase: 'main1' }, 'ai', { type: 'CAST_SPELL', cardId: tech.instanceId, sneaked: true }).ok).toBe(false);
    expect(valid(s, 'ai', { type: 'CAST_SPELL', cardId: tech.instanceId, sneaked: true, sacrificeIds: [s.aiBattlefield[1].instanceId] }).ok).toBe(false);
    expect(valid(s, 'ai', { type: 'CAST_SPELL', cardId: tech.instanceId }).ok).toBe(false);
    expect(bestSneakReturn({ ...tech, sneaked: true }, s, 'ai').name).toBe('Grizzly Bears');
  });
});

describe('Teamwork N (EDHREC cluster 552)', () => {
  const main = (who, hand, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Hand']: hand.map(n => card(n, who)), ...over });
  const team = (who, over = {}) => [card('Grizzly Bears', who), card('Craw Wurm', who, over)];

  it('reads the teamwork line as an additional cost, and what the spell does with it', () => {
    for (const name of ['HULK SMASH!', 'We Say Thee Nay!', 'Go Nuts!', "Widow's Bite", 'Team Tactics', 'Helicarrier Strike'])
      expect(compileAbilities(card(name, 'ai')).find(a => a.keyword === 'teamwork'), name).toMatchObject({ kind: 'additionalCost', confidence: 'exact' });
    expect(['HULK SMASH!', 'We Say Thee Nay!', 'Go Nuts!'].map(n => teamworkOf(card(n, 'ai')))).toEqual([4, 2, 3]);
    // "Choose one. If this spell was cast using teamwork, choose both instead."
    for (const name of ['HULK SMASH!', 'Go Nuts!', "Widow's Bite"]) {
      const c = card(name, 'ai');
      expect([modalChoiceRange(soleModalClause(c)), modalChoiceRange(soleModalClause({ ...c, teamworked: true }))], name).toEqual([{ min: 1, max: 1 }, { min: 2, max: 2 }]);
    }
    const nay = card('We Say Thee Nay!', 'ai');
    expect([compiledSpellEffects(nay)[0].effects[0].manaCost, compiledSpellEffects({ ...nay, teamworked: true })[0].effects[0].manaCost]).toEqual(['{2}', '{4}']);
    const strike = card('Helicarrier Strike', 'ai');
    expect([compiledSpellEffects(strike)[0].effects[0].amount, compiledSpellEffects({ ...strike, teamworked: true })[0].effects[0].amount]).toEqual([2, 4]);
    expect(compiledSpellEffects(card('Team Tactics', 'ai'))[0].effects[1]).toMatchObject({ kind: 'conditional', condition: { kind: 'altKeywordPaid', keyword: 'teamwork' }, then: [{ kind: 'grantKeywordsIt', keywords: ['trample'] }] });
  });

  it('taps creatures with total power N or more: the fewest the seat needs least, never too little', () => {
    const s = main('ai', ['HULK SMASH!'], { aiBattlefield: [...team('ai'), card('Llanowar Elves', 'ai', { summoningSickness: true })] });
    const hulk = { ...s.aiHand[0], teamworked: true }, [bears, wurm, elves] = s.aiBattlefield;
    // The summoning-sick Elves first, then the least power: Elves and Bears are 3, the Wurm alone pays 4.
    expect(bestTeamworkTaps(hulk, s, 'ai')).toEqual([wurm.instanceId]);
    expect(validateAdditionalCastPayment(hulk, s, 'ai', { tapIds: [bears.instanceId, elves.instanceId] })).toMatchObject({ ok: false, reason: expect.stringMatching(/total power 4/) });
    expect(validateAdditionalCastPayment(hulk, s, 'ai', { tapIds: [bears.instanceId, wurm.instanceId] })).toMatchObject({ ok: true, tapIds: [bears.instanceId, wurm.instanceId] });
    expect(validateAdditionalCastPayment(hulk, { ...s, aiBattlefield: [bears, elves] }, 'ai', {}).ok).toBe(false);
    expect(validateAdditionalCastPayment(s.aiHand[0], s, 'ai', {})).toMatchObject({ ok: true, tapIds: [] });
  });

  it.each(ENGINE)('%s casts Go Nuts! using teamwork: both modes — a counter on its Wurm, which then fights the Hill Giant', who => {
    const foe = foeOf(who), giant = card('Hill Giant', foe);
    const s = main(who, ['Go Nuts!'], { [who + 'ManaPool']: pool({ G: 1 }), [who + 'Battlefield']: team(who), [foe + 'Battlefield']: [giant] });
    const action = practice(s, who);
    expect(action).toMatchObject({ teamwork: true, chosenModes: [0, 1] });
    expect(valid(s, who, action).ok).toBe(true);
    const done = drain(act(s, who, action));
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']), done[who + 'Battlefield'].map(c => [c.name, !!c.tapped, c.counters?.['+1/+1'] || 0]), fallback(done)])
      .toEqual([[], ['Hill Giant'], [['Grizzly Bears', false, 0], ['Craw Wurm', true, 1]], false]);
    expect(done.logHistory.some(l => /^"Craw Wurm" is tapped\.$/.test(l))).toBe(true);
    // Without teamwork it is one mode: a second is refused.
    expect(valid(s, who, { ...action, teamwork: undefined }).ok).toBe(false);
    // With only the Bears (power 2), there is no teamwork 3 to pay: one mode.
    expect(practice({ ...s, [who + 'Battlefield']: [card('Grizzly Bears', who)] }, who)).toMatchObject({ chosenModes: [expect.any(Number)] });
  });

  it('HULK SMASH! using teamwork destroys the artifact and bites; the bite alone is a mode now', () => {
    const giant = card('Hill Giant', 'ai2'), blade = card('Bonesplitter', 'ai2');
    const s = main('ai', ['HULK SMASH!'], { aiManaPool: pool({ R: 1, C: 1 }), aiBattlefield: team('ai'), ai2Battlefield: [giant, blade] });
    const wurm = s.aiBattlefield[1];
    const action = { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, teamwork: true, chosenModes: [0, 1], targetCardIds: [blade.instanceId, wurm.instanceId, giant.instanceId] };
    expect(valid(s, 'ai', action).ok).toBe(true);
    const done = drain(act(s, 'ai', action));
    expect([names(done.ai2Battlefield), names(done.ai2Graveyard).sort(), wurm.damage || 0, on(done, 'ai', 'Craw Wurm').tapped, fallback(done)]).toEqual([[], ['Bonesplitter', 'Hill Giant'], 0, true, false]);
    expect(done.logHistory.some(l => /"Craw Wurm" deals damage equal to its power to "Hill Giant"/.test(l))).toBe(true);
  });

  it.each(ENGINE)("%s answers a spell with We Say Thee Nay! using teamwork: its controller can't pay {4}", who => {
    const foe = foeOf(who), divination = card('Divination', foe);
    const s = { ...fourSeatState({ activePlayer: foe, priorityPlayer: who, currentPhase: 'main1' }),
      [who + 'Hand']: [card('We Say Thee Nay!', who)], [who + 'ManaPool']: pool({ U: 1, C: 1 }), [who + 'Battlefield']: team(who),
      [foe + 'Battlefield']: ['Island', 'Island', 'Island'].map(n => card(n, foe)),
      stack: [{ instanceId: `stack_${divination.instanceId}`, card: divination, controller: foe, targetCardId: null, countered: false }] };
    const action = respond(s, who);
    expect(action).toMatchObject({ teamwork: true, targetCardId: s.stack[0].instanceId });
    const cast = act(s, who, action);
    expect([cast.stack.at(-1).card.teamworked, compiledSpellEffects(cast.stack.at(-1).card)[0].effects[0].manaCost]).toEqual([true, '{4}']);
    const done = drain(cast);
    expect([names(done[foe + 'Graveyard']), done[foe + 'Hand'].length, fallback(done)]).toEqual([['Divination'], 0, false]);
  });

  it('Timeline Inquiry discards unless cast using teamwork; Helicarrier Strike deals 4 with it', () => {
    for (const teamwork of [false, true]) {
      const s = main('ai', ['Timeline Inquiry'], { aiManaPool: pool({ U: 1, C: 3 }), aiBattlefield: team('ai'),
        aiLibrary: ['Island', 'Forest', 'Swamp', 'Plains'].map(n => card(n, 'ai')) });
      const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, ...(teamwork ? { teamwork } : {}) }));
      expect([done.aiHand.length, done.aiGraveyard.length, on(done, 'ai', 'Grizzly Bears').tapped, fallback(done)], String(teamwork)).toEqual(teamwork ? [3, 1, true, false] : [2, 2, false, false]);
    }
    const giant = card('Hill Giant', 'ai2', { attacking: true, attackingPlayer: 'ai' });
    const s = { ...main('ai', ['Helicarrier Strike'], { aiManaPool: pool({ W: 1, C: 1 }), aiBattlefield: team('ai'), ai2Battlefield: [giant] }), activePlayer: 'ai2', currentPhase: 'declareAttackers' };
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, teamwork: true, targetCardId: giant.instanceId }));
    expect([names(done.ai2Graveyard), fallback(done)]).toEqual([['Hill Giant'], false]);
  });

  it('the human taps for teamwork in the cast-cost picker; a seat that cannot reach N is not offered it', () => {
    const s = human(main('player', ['Go Nuts!'], { playerManaPool: pool({ G: 1 }), playerBattlefield: team('player'), aiBattlefield: [card('Hill Giant', 'ai')] }), 'player');
    const nuts = s.playerHand[0], [bears, wurm] = s.playerBattlefield, giant = s.aiBattlefield[0];
    const done = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: nuts.instanceId, teamwork: true, tapIds: [bears.instanceId, wurm.instanceId], chosenModes: [0, 1], targetCardIds: [wurm.instanceId, wurm.instanceId, giant.instanceId] }));
    expect([on(done, 'player', 'Craw Wurm').counters['+1/+1'], names(done.aiGraveyard), done.playerBattlefield.every(c => c.tapped), fallback(done)]).toEqual([1, ['Hill Giant'], true, false]);
    expect(bestTeamworkTaps({ ...nuts, teamworked: true }, { ...s, playerBattlefield: [bears] }, 'player')).toBeNull();
  });
});

describe('Web-slinging {cost} (EDHREC cluster 552)', () => {
  // Peter Parker's back face, turned face up.
  const amazingSpiderMan = who => { const peter = card('Peter Parker // Amazing Spider-Man', who), back = peter.cardFaces[1];
    return { ...peter, name: back.name, typeLine: back.typeLine, rulesText: back.rulesText, manaCost: back.manaCost, colors: back.colors, power: back.power, toughness: back.toughness }; };
  const main = (who, hand, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main2' }),
    [who + 'Hand']: hand.map(n => card(n, who)), ...over });
  const tappedTeam = who => [card('Grizzly Bears', who, { tapped: true }), card('Craw Wurm', who, { tapped: true }), card('Hill Giant', who)];

  it('reads the web-slinging line, its grant and its riders', () => {
    for (const name of ['Spider-Sense', 'Spider-Man, Brooklyn Visionary', 'Silk, Web Weaver', 'Spider-Man, Web-Slinger', 'Scarlet Spider, Ben Reilly', 'Spiders-Man, Heroic Horde'])
      expect(compileAbilities(card(name, 'ai')).find(a => a.property === 'webSlinging'), name).toMatchObject({ kind: 'property', confidence: 'exact' });
    expect([webSlingingCostOf(card('Spider-Sense', 'ai')), webSlingingCostOf(card('Silk, Web Weaver', 'ai'))]).toEqual(['{U}', '{1}{G}{W}']);
    expect(webSlingingEntryOf(card('Scarlet Spider, Ben Reilly', 'ai'))).toBe(true);
    expect(compileAbilities(card('Spiders-Man, Heroic Horde', 'ai')).find(a => a.kind === 'triggered').effects)
      .toMatchObject([{ kind: 'conditional', condition: { kind: 'altKeywordPaid', keyword: 'webSlinging' }, then: [{ kind: 'life', amount: 3 }, { kind: 'token', amount: 2 }] }]);
    expect(compileAbilities(amazingSpiderMan('ai')).some(a => a.property === 'webSlingingGrant')).toBe(true);
  });

  it('returns only a tapped creature; the seat returns the cheapest nontoken one, never its commander', () => {
    const s = main('ai', ['Spider-Man, Brooklyn Visionary'], { aiBattlefield: tappedTeam('ai') });
    const spidey = { ...s.aiHand[0], webSlung: true };
    expect(webSlingingAvailable(s.aiHand[0], s, 'ai')).toBe(true);
    expect(bestWebSlingingReturn(spidey, s, 'ai').name).toBe('Grizzly Bears');
    expect(bestWebSlingingReturn(spidey, { ...s, aiBattlefield: [card('Grizzly Bears', 'ai', { tapped: true, isCommander: true }), card('Craw Wurm', 'ai', { tapped: true })] }, 'ai').name).toBe('Craw Wurm');
    expect(validateAdditionalCastPayment(spidey, s, 'ai', { sacrificeIds: [s.aiBattlefield[2].instanceId] }).ok).toBe(false);
    expect(webSlingingAvailable(s.aiHand[0], { ...s, aiBattlefield: [card('Hill Giant', 'ai')] }, 'ai')).toBe(false);
  });

  it.each(ENGINE)('%s web-slings Spider-Man, Brooklyn Visionary for {2}{G}: the tapped Bears return, the land is found', who => {
    const s = main(who, ['Spider-Man, Brooklyn Visionary'], { [who + 'ManaPool']: pool({ G: 1, C: 2 }), [who + 'Battlefield']: tappedTeam(who),
      [who + 'Library']: [card('Forest', who), card('Lightning Bolt', who)] });
    const action = practice(s, who);
    expect(action).toMatchObject({ cardId: s[who + 'Hand'][0].instanceId, webSlinging: true });
    expect(valid(s, who, action).ok).toBe(true);
    const done = drain(act(s, who, action));
    expect([names(done[who + 'Hand']), names(done[who + 'Battlefield']).sort(), on(done, who, 'Forest')?.tapped, done[who + 'ManaPool'], fallback(done)])
      .toEqual([['Grizzly Bears'], ['Craw Wurm', 'Forest', 'Hill Giant', 'Spider-Man, Brooklyn Visionary'], true, pool(), false]);
  });

  it.each(ENGINE)('%s counters a sorcery with Spider-Sense for {U}, returning its tapped Bears', who => {
    const foe = foeOf(who), divination = card('Divination', foe);
    const s = { ...fourSeatState({ activePlayer: foe, priorityPlayer: who, currentPhase: 'main1' }),
      [who + 'Hand']: [card('Spider-Sense', who)], [who + 'ManaPool']: pool({ U: 1 }), [who + 'Battlefield']: [card('Grizzly Bears', who, { tapped: true })],
      stack: [{ instanceId: `stack_${divination.instanceId}`, card: divination, controller: foe, targetCardId: null, countered: false }] };
    const action = respond(s, who);
    expect(action).toMatchObject({ webSlinging: true, targetCardId: s.stack[0].instanceId });
    const done = drain(act(s, who, action));
    expect([names(done[foe + 'Graveyard']), names(done[who + 'Hand']), fallback(done)]).toEqual([['Divination'], ['Grizzly Bears'], false]);
  });

  it('Scarlet Spider web-slung over the Wurm enters with six +1/+1 counters; cast for his mana cost, with none', () => {
    const s = human(main('player', ['Scarlet Spider, Ben Reilly'], { playerManaPool: pool({ R: 1, G: 1, C: 1 }), playerBattlefield: tappedTeam('player') }), 'player');
    const wurm = s.playerBattlefield[1];
    const slung = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: s.playerHand[0].instanceId, webSlinging: true, sacrificeIds: [wurm.instanceId] }));
    expect([on(slung, 'player', 'Scarlet Spider, Ben Reilly').counters['+1/+1'], names(slung.playerHand), slung.playerManaPool.C, fallback(slung)]).toEqual([6, ['Craw Wurm'], 1, false]);
    const plain = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: s.playerHand[0].instanceId }));
    expect([on(plain, 'player', 'Scarlet Spider, Ben Reilly').counters?.['+1/+1'] || 0, plain.playerHand.length]).toEqual([0, 0]);
  });

  it('a web-slung Scarlet Spider bounced to hand is cast again for {1}{R}{G} with no return and no counters from the old record', () => {
    const s = main('ai', ['Scarlet Spider, Ben Reilly'], { aiManaPool: pool({ R: 1, G: 1 }), aiBattlefield: tappedTeam('ai') });
    const spiderId = s.aiHand[0].instanceId, wurm = s.aiBattlefield[1];
    const slung = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: spiderId, webSlinging: true, sacrificeIds: [wurm.instanceId] }));
    expect(on(slung, 'ai', 'Scarlet Spider, Ben Reilly').counters['+1/+1']).toBe(6);
    const bounced = applyMutations(slung, [{ type: 'MOVE_CARD', cardId: spiderId, to: 'hand' }], 'ai');
    const back = bounced.aiHand.find(c => c.instanceId === spiderId);
    expect([back.webSlung, back.webSlingReturned]).toEqual([undefined, undefined]);
    // Even a card that kept the stamps is cast as the action asks: {1}{R}{G}, nothing returned, no counters.
    for (const card of [back, { ...back, webSlung: true, webSlingReturned: { name: 'Craw Wurm', manaValue: 6 } }]) {
      const st = { ...bounced, aiHand: bounced.aiHand.map(c => c.instanceId === spiderId ? card : c), aiManaPool: pool({ R: 1, G: 1, C: 1 }) };
      expect(valid(st, 'ai', { type: 'CAST_SPELL', cardId: spiderId }).ok).toBe(true);
      const cast = drain(act(st, 'ai', { type: 'CAST_SPELL', cardId: spiderId }));
      expect([on(cast, 'ai', 'Scarlet Spider, Ben Reilly').counters?.['+1/+1'] || 0, on(cast, 'ai', 'Grizzly Bears')?.tapped, cast.aiManaPool, fallback(cast)]).toEqual([0, true, pool(), false]);
    }
    // A later web-slung cast records its own returned creature, not the old one.
    const reslung = { ...bounced, aiHand: bounced.aiHand.map(c => c.instanceId === spiderId ? { ...back, webSlingReturned: { name: 'Craw Wurm', manaValue: 6 } } : c), aiManaPool: pool({ R: 1, G: 1 }) };
    const bears = reslung.aiBattlefield.find(c => c.name === 'Grizzly Bears');
    const done = drain(act(reslung, 'ai', { type: 'CAST_SPELL', cardId: spiderId, webSlinging: true, sacrificeIds: [bears.instanceId] }));
    expect(on(done, 'ai', 'Scarlet Spider, Ben Reilly').counters['+1/+1']).toBe(2);
  });

  it('Spiders-Man cast using web-slinging gains 3 life and makes two Spiders; cast for its mana cost, nothing', () => {
    for (const slinging of [true, false]) {
      const s = main('ai', ['Spiders-Man, Heroic Horde'], { aiManaPool: pool({ G: 2, C: 4 }), aiBattlefield: tappedTeam('ai') });
      const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, ...(slinging ? { webSlinging: true } : {}) }));
      expect([done.aiLife, done.aiBattlefield.filter(c => c.isToken).length, fallback(done)], String(slinging)).toEqual(slinging ? [43, 2, false] : [40, 0, false]);
    }
  });

  it('Amazing Spider-Man gives each legendary colored spell its controller casts web-slinging {G}{W}{U}', () => {
    const amazing = amazingSpiderMan('ai');
    const s = main('ai', ['Raphael, the Nightwatcher', 'Splinter\'s Technique', 'Silk, Web Weaver'], { aiBattlefield: [amazing, card('Grizzly Bears', 'ai', { tapped: true })], aiManaPool: pool({ G: 1, W: 1, U: 1 }) });
    const [raph, tech, silk] = s.aiHand;
    expect([webSlingingCostOf(raph, s, 'ai'), webSlingingCostOf(tech, s, 'ai'), webSlingingCostOf(silk, s, 'ai'), webSlingingCostOf(raph, { ...s, aiBattlefield: [] }, 'ai')])
      .toEqual(['{G}{W}{U}', null, '{1}{G}{W}', null]);
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: raph.instanceId, webSlinging: true }));
    expect([!!on(done, 'ai', 'Raphael, the Nightwatcher'), names(done.aiHand).sort(), fallback(done)]).toEqual([true, ['Grizzly Bears', 'Silk, Web Weaver', "Splinter's Technique"], false]);
  });
});

describe('Beam me up {cost} (EDHREC cluster 552)', () => {
  const main = (who, grave, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Graveyard']: grave.map(n => card(n, who)), ...over });

  it('reads the beam me up line as a route from the graveyard: its cost, a creature returned, the spell exiled', () => {
    for (const name of ['Federation Resupply', 'Final Frontier', 'Open Communications', 'Boarding Action', 'Transporter Malfunction'])
      expect(compileAbilities(card(name, 'ai')).find(a => a.property === 'beamMeUp'), name).toMatchObject({ kind: 'property', confidence: 'exact' });
    expect(beamMeUpCostOf(card('Transporter Malfunction', 'ai'))).toBe('{3}{R}{R}{R}');
    const s = main('ai', ['Open Communications'], { aiBattlefield: [card('Grizzly Bears', 'ai')] });
    expect(graveyardCastOptions(s.aiGraveyard[0], s, 'ai')).toMatchObject([{ id: BEAM_MODE, keyword: 'beam me up', cost: { generic: 2, pips: { U: 1 } }, exileOnResolve: true,
      additionalCosts: [{ kind: 'sacrifice', returnToHand: true, filter: 'creature' }] }]);
    // Final Frontier's search takes "a basic land card or Planet card" — not a basic land alone — and
    // Federation Resupply's an Aura, Equipment or Spacecraft card.
    const frontier = compiledSpellEffects(card('Final Frontier', 'ai'))[0].effects[0].filter;
    const lands = [{ name: 'Forest', typeLine: 'Basic Land — Forest' }, { name: 'Uthros, Titanic Godcore', typeLine: 'Land — Planet' }, { name: 'Command Tower', typeLine: 'Land' }];
    expect(lands.map(c => matchesSearchFilter(c, frontier))).toEqual([true, true, false]);
    const resupply = compiledSpellEffects(card('Federation Resupply', 'ai'))[0].effects[0].filter;
    expect([{ typeLine: 'Legendary Artifact — Spacecraft' }, { typeLine: 'Artifact — Equipment' }, { typeLine: 'Artifact' }].map(c => matchesSearchFilter(c, resupply))).toEqual([true, true, false]);
    // The same reading beyond the family: Scampering Surveyor's "a basic land card or Cave card", and
    // Starfield Shepherd's "a basic Plains card or a creature card with mana value 1 or less", whose cap is the creature's alone.
    const etbFilter = name => compileAbilities(card(name, 'ai')).find(a => a.kind === 'triggered').effects[0].filter;
    expect([{ typeLine: 'Basic Land — Swamp' }, { typeLine: 'Land — Cave' }, { typeLine: 'Land — Desert' }].map(c => matchesSearchFilter(c, etbFilter('Scampering Surveyor')))).toEqual([true, true, false]);
    expect([{ typeLine: 'Basic Land — Plains', cmc: 0 }, { typeLine: 'Creature — Human', cmc: 1 }, { typeLine: 'Creature — Bear', cmc: 2 }, { typeLine: 'Basic Land — Island', cmc: 0 }]
      .map(c => matchesSearchFilter(c, etbFilter('Starfield Shepherd')))).toEqual([true, true, false, false]);
  });

  it.each(ENGINE)('%s beams up Open Communications for {2}{U}: its Bears return, it draws, the spell is exiled', who => {
    const s = main(who, ['Open Communications'], { [who + 'ManaPool']: pool({ U: 1, C: 2 }), [who + 'Battlefield']: [card('Grizzly Bears', who), card('Craw Wurm', who)],
      [who + 'Library']: [card('Island', who)], landsPlayedThisTurn: 1 });
    const action = practice(s, who);
    expect(action).toMatchObject({ cardId: s[who + 'Graveyard'][0].instanceId, graveyardMode: BEAM_MODE });
    expect(valid(s, who, action).ok).toBe(true);
    const done = drain(act(s, who, action));
    expect([names(done[who + 'Hand']).sort(), names(done[who + 'Battlefield']), names(done[who + 'Exile']), done[who + 'Graveyard'].length, fallback(done)])
      .toEqual([['Grizzly Bears', 'Island'], ['Craw Wurm'], ['Open Communications'], 0, false]);
  });

  it.each(ENGINE)("%s casts Divination from its graveyard under Scotty, Miracle Worker for {2}{U}, returning its Bears — never Scotty", who => {
    const scotty = card('Scotty, Miracle Worker', who);
    const s = main(who, ['Divination'], { [who + 'ManaPool']: pool({ U: 1, C: 2 }), [who + 'Battlefield']: [scotty, card('Grizzly Bears', who)],
      [who + 'Library']: [card('Island', who), card('Forest', who)], landsPlayedThisTurn: 1 });
    const route = graveyardCastOptions(s[who + 'Graveyard'][0], s, who);
    expect(route).toMatchObject([{ id: 'granted-beam-me-up', cost: { generic: 2, pips: { U: 1 } }, exileOnResolve: true, additionalCosts: [{ returnToHand: true, exceptIds: [scotty.instanceId] }] }]);
    // Outside its controller's main phase, and without Scotty, there is no route.
    expect([graveyardCastOptions(s[who + 'Graveyard'][0], { ...s, currentPhase: 'combatDamage' }, who), graveyardCastOptions(s[who + 'Graveyard'][0], { ...s, [who + 'Battlefield']: s[who + 'Battlefield'].slice(1) }, who)]).toEqual([[], []]);
    const action = practice(s, who);
    expect(action).toMatchObject({ graveyardMode: 'granted-beam-me-up' });
    const done = drain(act(s, who, action));
    expect([names(done[who + 'Hand']).sort(), names(done[who + 'Battlefield']), names(done[who + 'Exile']), fallback(done)])
      .toEqual([['Forest', 'Grizzly Bears', 'Island'], ['Scotty, Miracle Worker'], ['Divination'], false]);
    // With only Scotty to return, the route cannot be paid.
    const alone = { ...s, [who + 'Battlefield']: [scotty] };
    expect(validateAdditionalCastPayment({ ...alone[who + 'Graveyard'][0], graveyardMode: 'granted-beam-me-up' }, alone, who, {}).ok).toBe(false);
  });

  it("Deadly Dispute under Scotty: its own sacrifice and beam me up's return are two choices, taken in printed order", () => {
    const scotty = card('Scotty, Miracle Worker', 'player'), bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'player');
    const s = human(main('player', ['Deadly Dispute'], { playerManaPool: pool({ B: 1, C: 1 }), playerBattlefield: [scotty, bears, wurm],
      playerLibrary: [card('Island', 'player'), card('Forest', 'player')] }), 'player');
    const dispute = { ...s.playerGraveyard[0], graveyardMode: 'granted-beam-me-up' };
    expect(additionalCastCosts(dispute, s, 'player').map(a => [a.kind, !!a.returnToHand])).toEqual([['sacrifice', false], ['sacrifice', true]]);
    // Sacrifice first, return second — whichever creature is which, as named.
    expect(validateAdditionalCastPayment(dispute, s, 'player', { sacrificeIds: [wurm.instanceId, bears.instanceId] })).toMatchObject({ ok: true, sacrificeIds: [wurm.instanceId], returnIds: [bears.instanceId] });
    expect(validateAdditionalCastPayment(dispute, s, 'player', { sacrificeIds: [bears.instanceId, wurm.instanceId] })).toMatchObject({ ok: true, sacrificeIds: [bears.instanceId], returnIds: [wurm.instanceId] });
    // Scotty may be sacrificed, never returned: named second, the assignment is the other way round.
    expect(validateAdditionalCastPayment(dispute, s, 'player', { sacrificeIds: [bears.instanceId, scotty.instanceId] })).toMatchObject({ ok: true, sacrificeIds: [scotty.instanceId], returnIds: [bears.instanceId] });
    const done = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: dispute.instanceId, graveyardMode: 'granted-beam-me-up', sacrificeIds: [bears.instanceId, wurm.instanceId] }));
    expect([names(done.playerGraveyard), names(done.playerHand).sort(), names(done.playerBattlefield).sort(), names(done.playerExile), fallback(done)])
      .toEqual([['Grizzly Bears'], ['Craw Wurm', 'Forest', 'Island'], ['Scotty, Miracle Worker', 'Treasure Token'], ['Deadly Dispute'], false]);
  });

  it.each(ENGINE)('%s plans both of Deadly Dispute\'s costs under Scotty: its Bears sacrificed, its Wurm returned', who => {
    const scotty = card('Scotty, Miracle Worker', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who, { tapped: true });
    const s = { ...main(who, ['Deadly Dispute'], { [who + 'ManaPool']: pool({ B: 1, C: 1 }), [who + 'Battlefield']: [scotty, bears, wurm],
      [who + 'Library']: [card('Island', who), card('Forest', who)], landsPlayedThisTurn: 1 }) };
    const action = practice(s, who);
    expect(action).toMatchObject({ cardId: s[who + 'Graveyard'][0].instanceId, graveyardMode: 'granted-beam-me-up', sacrificeIds: [bears.instanceId, wurm.instanceId] });
    expect(valid(s, who, action).ok).toBe(true);
    const done = drain(act(s, who, action));
    expect([names(done[who + 'Graveyard']), names(done[who + 'Exile']), done[who + 'Battlefield'].some(c => c.name === 'Scotty, Miracle Worker'), done[who + 'Hand'].length, fallback(done)])
      .toEqual([['Grizzly Bears'], ['Deadly Dispute'], true, 3, false]);
  });

  it('the human beams up Boarding Action returning the creature they pick; a sorcery waits for a main phase, and no creature means no route', () => {
    const s = human(main('player', ['Boarding Action'], { playerManaPool: pool({ R: 1, C: 2 }), playerBattlefield: [card('Grizzly Bears', 'player'), card('Craw Wurm', 'player')] }), 'player');
    const [, wurm] = s.playerBattlefield;
    const done = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: s.playerGraveyard[0].instanceId, graveyardMode: BEAM_MODE, sacrificeIds: [wurm.instanceId] }));
    expect([names(done.playerHand), done.playerBattlefield.map(c => c.name).sort(), names(done.playerExile), fallback(done)])
      .toEqual([['Craw Wurm'], ['Grizzly Bears', 'Klingon Warrior Token'].sort(), ['Boarding Action'], false]);
    expect(canCastNow(s.playerGraveyard[0], { ...s, currentPhase: 'combatDamage' }, 'player').ok).toBe(false);
    const none = { ...s, playerBattlefield: [] };
    expect([validateAdditionalCastPayment({ ...none.playerGraveyard[0], graveyardMode: BEAM_MODE }, none, 'player', {}).ok, bestBeamMeUpReturn(none.playerGraveyard[0], none, 'player')]).toEqual([false, null]);
    // The engine seat never returns its commander for it.
    expect(bestBeamMeUpReturn(null, { ...s, playerBattlefield: [card('Craw Wurm', 'player', { isCommander: true })] }, 'player')).toBeNull();
  });
});
