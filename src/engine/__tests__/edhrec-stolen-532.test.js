// EDHREC cluster 532 — other players' cards, played from exile. Each card
// exiles cards (most of them an opponent's) and stamps a permission on them:
// who may play or cast them, for how long, with what mana. The card stays in
// its owner's exile (CR 400.3), is cast by the permitted player, enters under
// that player's control and goes to its owner's graveyard afterwards.
// Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-stolen-532.json';
import { fourSeatState, SEATS, human, eliminated, spellItem } from './deckd.fixture';
import { compileAbilities, collapsedModeAbility, soleDamagedPlayerImpulse, soleAttackerImpulse, soleDamagedLookSteal, soleOpponentLookSteal, soleLookPick, soleSelfImpulse, solePayGateShape,
  toMutations, castableFromExile, castCostUnderPermission, ghostHandEntries,
  additionalCastCosts, validateAdditionalCastPayment, permissionLifeCost, canCastFree, compiledSpellTargetSpec } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { declareAttackers } from '../attackers';
import { resolveCombatDamageStep } from '../combatDamage';
import { emitEvent } from '../events';
import { completeLibraryEntry } from '../libraryEntry';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { finishResolutionCast } from '../resolutionCast';
import { resolutionCastAllowed, resolutionCastCandidates } from '../resolutionCastPermission';
import { resolveScriptedItem } from '../resolution';
import { chooseZoneTriggerTarget, announcedTriggerSpec, zoneTargetCandidates } from '../zoneTargets';
import { goadersOf } from '../goad';
import { publicExileCard } from '../concealedCard';
import { staticClauseServed } from '../statics';
import { stashPlayLine, stashPlaySources } from '../stash';
import '../fight';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { compileGameStatePrompt } from '../../services/gemini';
import { clearCleanupEffects } from '../../services/gameEngine';
import { parseManaCost } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_st_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const names = cards => (cards || []).map(c => c.name);
const lines = s => (s.logHistory || []).join('\n');
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const library = (owner, cards) => cards.map(n => card(n, owner));
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const attacking = (c, at) => ({ ...c, attacking: true, attackingPlayer: at, tapped: true, blockedBy: [] });
// `who` attacks `foe` with `attackers`, unblocked: the damage step, its triggers on the stack.
const strike = (who, foe, attackers, over = {}) => resolveCombatDamageStep({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'combatDamage' }),
  attackersDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])), ...over,
  [who + 'Battlefield']: [...(over[who + 'Battlefield'] || []), ...attackers.map(a => attacking(a, foe))] });
const hit = (...args) => drain(strike(...args));
const humanSeats = human(fourSeatState(), 'player').seats;
// The practice seat's turn plan and its actions through the executor, from `who`'s chair.
const plan = (s, who) => generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai')).filter(a => a.type !== 'PASS_PHASE');
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const play = (s, who) => { let n = s; for (const a of plan(s, who)) { expect(validate(n, who, a).ok, JSON.stringify(a)).toBe(true); n = act(n, who, a); } return drain(n); };
const main2 = s => ({ ...s, currentPhase: 'main2' });
// The beginning of `currentPhase`: its triggers, resolved.
const phase = (s, currentPhase) => drain(beginPhaseTriggers({ ...s, currentPhase, phaseTriggersFiredFor: null }, ctx));
const lost = s => SEATS.map(seat => 40 - s[seat + 'Life']);
const stamp = (s, seat, name) => s[seat + 'Exile'].find(c => c.name === name)?.castPermission;

describe('Grenzo, Havoc Raiser (EDHREC cluster 532)', () => {
  const grenzo = who => card('Grenzo, Havoc Raiser', who);
  it('reads a modal trigger whose mode is chosen as it is put on the stack: the goad of that player’s creature, or their top card to cast this turn with mana of any color', () => {
    const ab = compileAbilities(grenzo('ai')).find(a => a.kind === 'triggered');
    expect(ab).toMatchObject({ announcedModes: true, collapseModes: true, confidence: 'parsed', trigger: 'Whenever a creature you control deals combat damage to a player' });
    expect(ab.modes.map(m => m.effects.map(e => e.kind))).toEqual([['goad'], ['exileTopThatPlayer', 'playExiledWindow']]);
    expect(soleDamagedPlayerImpulse(collapsedModeAbility(ab, 1))).toEqual({ tokens: [], amount: 1, verb: 'cast', duration: 'endOfTurn', free: false, anyColor: true });
    // Ragavan's own window carries no rider.
    expect(soleDamagedPlayerImpulse(compileAbilities(card('Ragavan, Nimble Pilferer', 'ai')).find(a => a.kind === 'triggered')).anyColor).toBeUndefined();
  });

  it.each(ENGINE)('%s: with no creature to goad it exiles the damaged player’s Lightning Bolt, casts it with a Forest, and the Bolt goes to its owner’s graveyard', who => {
    const [foe, other] = foesOf(who);
    const done = hit(who, foe, [card('Grizzly Bears', who)], { [who + 'Battlefield']: [grenzo(who), ...lands(who, 'Forest', 2)],
      [foe + 'Library']: library(foe, ['Lightning Bolt', 'Island']), [other + 'Battlefield']: [card('Hill Giant', other)] });
    expect(names(done[foe + 'Exile'])).toEqual(['Lightning Bolt']);
    expect(stamp(done, foe, 'Lightning Bolt')).toMatchObject({ by: who, free: false, includeLands: false, anyColor: true, sourceName: 'Grenzo, Havoc Raiser' });
    expect(goadersOf(done, done[other + 'Battlefield'][0])).toEqual([]);
    const bolt = done[foe + 'Exile'][0];
    expect(SEATS.map(seat => castableFromExile(bolt, done, seat))).toEqual(SEATS.map(seat => seat === who));
    const cast = play(main2(done), who);
    expect([names(cast[foe + 'Graveyard']), names(cast[foe + 'Exile']), names(cast[who + 'Graveyard']), cast[who + 'Battlefield'].filter(c => c.tapped && c.name === 'Forest').length])
      .toEqual([['Lightning Bolt'], [], [], 1]);
    // 2 combat damage and the Bolt's 3, all of it on the seat's opponents.
    expect([SEATS.reduce((n, seat) => n + 40 - cast[seat + 'Life'], 0), cast[who + 'Life']]).toEqual([5, 40]);
    expect(fallback(cast)).toBe(false);
  });

  it.each(ENGINE)('%s: a stolen Hill Giant enters under its control; a land it may not cast stays exiled, unstamped; the window closes with the turn', who => {
    const [foe] = foesOf(who);
    const board = top => hit(who, foe, [card('Grizzly Bears', who)], { [who + 'Battlefield']: [grenzo(who), ...lands(who, 'Forest', 4)], [foe + 'Library']: library(foe, [top, 'Island']) });
    const giant = play(main2(board('Hill Giant')), who);
    expect([names(giant[who + 'Battlefield']).includes('Hill Giant'), giant[who + 'Battlefield'].find(c => c.name === 'Hill Giant').owner, names(giant[foe + 'Exile'])]).toEqual([true, foe, []]);
    const island = board('Island');
    expect([names(island[foe + 'Exile']), stamp(island, foe, 'Island'), plan(main2(island), who)]).toEqual([['Island'], undefined, []]);
    const held = clearCleanupEffects({ ...board('Craw Wurm'), currentPhase: 'cleanup' });
    expect([names(held[foe + 'Exile']), stamp(held, foe, 'Craw Wurm')]).toEqual([['Craw Wurm'], undefined]);
    expect(lines(held)).toMatch(/\[Window\] "Craw Wurm" can no longer be played from exile — Grenzo, Havoc Raiser's window has closed\./);
  });

  it.each(ENGINE)('%s: with a creature of the damaged player to goad it goads that one, never another opponent’s, and exiles nothing', who => {
    const [foe, other] = foesOf(who);
    const done = hit(who, foe, [card('Grizzly Bears', who)], { [who + 'Battlefield']: [grenzo(who)], [foe + 'Library']: library(foe, ['Lightning Bolt']),
      [foe + 'Battlefield']: [card('Hill Giant', foe)], [other + 'Battlefield']: [card('Craw Wurm', other)] });
    expect([goadersOf(done, done[foe + 'Battlefield'][0]), goadersOf(done, done[other + 'Battlefield'][0]), names(done[foe + 'Exile']), names(done[foe + 'Library'])])
      .toEqual([[who], [], [], ['Lightning Bolt']]);
  });

  it('the human is asked the mode, then only that player’s creatures; the exile mode puts the Bolt in their hand fan, {R} payable with any color', () => {
    const asked = strike('player', 'ai2', [card('Grizzly Bears', 'player')], { seats: humanSeats, playerBattlefield: [grenzo('player')], ai2Library: library('ai2', ['Lightning Bolt', 'Island']),
      ai2Battlefield: [card('Hill Giant', 'ai2')], ai3Battlefield: [card('Craw Wurm', 'ai3')] });
    const item = s => s.stack.find(i => i.instanceId === s.pendingZoneTarget?.stackItemId);
    expect(asked.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Grenzo, Havoc Raiser' });
    expect(zoneTargetCandidates(asked, announcedTriggerSpec(item(asked)), 'player').map(c => c.instanceId)).toEqual(['mode_0', 'mode_1']);
    const goad = chooseZoneTriggerTarget(asked, 'mode_0');
    expect(names(zoneTargetCandidates(goad, announcedTriggerSpec(item(goad)), 'player'))).toEqual(['Hill Giant']);
    const goaded = drain(chooseZoneTriggerTarget(goad, goad.ai2Battlefield[0].instanceId));
    expect([goadersOf(goaded, goaded.ai2Battlefield[0]), names(goaded.ai2Exile)]).toEqual([['player'], []]);
    const exiled = drain(chooseZoneTriggerTarget(asked, 'mode_1'));
    expect([exiled.pendingZoneTarget, names(exiled.ai2Exile), names(exiled.ai2Library)]).toEqual([null, ['Lightning Bolt'], ['Island']]);
    const bolt = exiled.ai2Exile[0];
    expect(ghostHandEntries(exiled, 'player').map(e => [e.card.name, e.zone])).toEqual([['Lightning Bolt', 'exile']]);
    expect(castCostUnderPermission(bolt, exiled, 'player', parseManaCost('{R}'))).toMatchObject({ generic: 1, pips: { R: 0 } });
    expect(castCostUnderPermission(bolt, exiled, 'ai', parseManaCost('{R}'))).toMatchObject({ generic: 0, pips: { R: 1 } });
    expect(fallback(exiled)).toBe(false);
  });

  it('an empty library gives nothing; a damaged player who has left the game gives nothing', () => {
    const empty = hit('ai', 'ai2', [card('Grizzly Bears', 'ai')], { aiBattlefield: [grenzo('ai')] });
    expect([names(empty.ai2Exile), empty.stack]).toEqual([[], []]);
    expect(lines(empty)).toMatch(/AI2 exiles nothing — the library is empty\./);
    const struck = strike('ai', 'ai2', [card('Grizzly Bears', 'ai')], { aiBattlefield: [grenzo('ai')], ai2Library: library('ai2', ['Lightning Bolt']) });
    const gone = drain(eliminated(struck, 'ai2'));
    expect([names(gone.ai2Exile), names(gone.ai2Library), gone.stack]).toEqual([[], ['Lightning Bolt'], []]);
    expect(lines(gone)).toMatch(/"Grenzo, Havoc Raiser": the damaged player has left the game — nothing is exiled\./);
  });
});

describe("Nashi, Moon Sage's Scion (EDHREC cluster 532)", () => {
  const nashi = who => card("Nashi, Moon Sage's Scion", who);
  // Nashi connects with `foe`; each seat's library holds `tops[seat]` over an Island.
  const struck = (who, tops, over = {}) => strike(who, foesOf(who)[0], [nashi(who)], { landsPlayedThisTurn: 1,
    ...Object.fromEntries(SEATS.map((seat, i) => [seat + 'Library', library(seat, [tops[i], 'Island'])])), ...over });
  const exiled = s => SEATS.map(seat => names(s[seat + 'Exile']));

  it('reads every player’s top card, one play between them until end of turn, a spell’s mana cost replaced by that much life', () => {
    const ab = compileAbilities(nashi('ai')).find(a => a.kind === 'triggered');
    expect([ab.trigger, ab.effects, ab.confidence]).toEqual(['Whenever Nashi deals combat damage to a player',
      [expect.objectContaining({ kind: 'exileTopPlayersPlay', who: 'eachPlayer', amount: 1, verb: 'play', free: false, oneOf: true, lifeForMana: true, duration: 'endOfTurn' })], 'parsed']);
  });

  it.each(ENGINE)('%s exiles all four top cards, casts the Bolt from its own for 1 life and no mana, and the other three may no longer be played', who => {
    const tops = SEATS.map(seat => (seat === who ? 'Lightning Bolt' : seat === 'player' ? 'Hill Giant' : 'Island'));
    const done = drain(struck(who, tops));
    expect(exiled(done)).toEqual(tops.map(n => [n]));
    const ids = SEATS.map(seat => done[seat + 'Exile'][0].instanceId);
    for (const seat of SEATS) expect(done[seat + 'Exile'][0].castPermission).toMatchObject({ by: who, free: true, lifeForMana: true, includeLands: true, oneOf: ids, sourceName: "Nashi, Moon Sage's Scion" });
    expect(lines(done)).toMatch(/"Nashi, Moon Sage's Scion": only one of those cards may be played\./);
    expect(lines(done)).not.toMatch(/without paying mana costs/);
    const bolt = done[who + 'Exile'][0];
    expect([additionalCastCosts(bolt, done, who), additionalCastCosts(bolt, done, foesOf(who)[0]), permissionLifeCost(done.playerExile[0], done, who)]).toEqual([[{ kind: 'life', amount: 1 }], [], 4]);
    const cast = play(main2(done), who);
    expect([cast[who + 'Life'], names(cast[who + 'Graveyard']), exiled(cast).flat().sort(), SEATS.flatMap(seat => cast[seat + 'Exile']).some(c => castableFromExile(c, cast, who))])
      .toEqual([39, ['Lightning Bolt'], tops.filter(n => n !== 'Lightning Bolt').sort(), false]);
    expect(lines(cast)).toMatch(/\[Alt cost\] AI casts "Lightning Bolt" for life equal to its mana value rather than its mana cost\.\n\[Cost\] AI pays 1 life as an additional cost\./);
    expect([plan(cast, who), fallback(cast)]).toEqual([[], false]);
  });

  it.each(ENGINE)('%s with its land drop left plays a stolen land under its own control; at 13 life it will not pay 4 for the Giant', who => {
    const [foe] = foesOf(who);
    const tops = SEATS.map(seat => (seat === foe ? 'Mountain' : 'Hill Giant'));
    const land = play(main2({ ...drain(struck(who, tops)), landsPlayedThisTurn: 0, currentPhase: 'main1' }), who);
    const mountain = land[who + 'Battlefield'].find(c => c.name === 'Mountain');
    expect([mountain?.owner, names(land[foe + 'Exile']), land[who + 'Life'], SEATS.flatMap(seat => land[seat + 'Exile']).some(c => castableFromExile(c, land, who))]).toEqual([foe, [], 40, false]);
    const giants = SEATS.map(() => 'Hill Giant');
    const poor = main2(drain(struck(who, giants, { [who + 'Life']: 13 })));
    expect(plan(poor, who)).toEqual([]);
    const rich = play(main2(drain(struck(who, giants, { [who + 'Life']: 14 }))), who);
    expect([rich[who + 'Life'], names(rich[who + 'Battlefield']).filter(n => n === 'Hill Giant').length]).toEqual([10, 1]);
  });

  it('the human sees all four in the hand fan; the cast waives the mana and charges the life, which 3 life cannot pay; the window closes with the turn', () => {
    const done = drain(struck('player', ['Island', 'Hill Giant', 'Craw Wurm', 'Sol Ring'], { seats: humanSeats }));
    expect(ghostHandEntries(done, 'player').map(e => e.card.name).sort()).toEqual(['Craw Wurm', 'Hill Giant', 'Island', 'Sol Ring']);
    const [giant] = done.aiExile, [ring] = done.ai3Exile;
    expect([castableFromExile(giant, done, 'player') && giant.castPermission.free, additionalCastCosts(giant, done, 'player'), additionalCastCosts(ring, done, 'player')])
      .toEqual([true, [{ kind: 'life', amount: 4 }], [{ kind: 'life', amount: 1 }]]);
    expect(validateAdditionalCastPayment(giant, done, 'player')).toMatchObject({ ok: true, lifeCost: 4 });
    expect(validateAdditionalCastPayment(giant, { ...done, playerLife: 3 }, 'player')).toMatchObject({ ok: false, reason: 'You do not have 4 life available after paying for mana.' });
    const closed = clearCleanupEffects({ ...done, currentPhase: 'cleanup' });
    expect([ghostHandEntries(closed, 'player'), SEATS.flatMap(seat => closed[seat + 'Exile']).map(c => c.castPermission), additionalCastCosts(closed.aiExile[0], closed, 'player')])
      .toEqual([[], [undefined, undefined, undefined, undefined], []]);
  });

  it('a seat with an empty library gives no card, and the others still share one play', () => {
    const done = drain(struck('ai', ['Hill Giant', 'Lightning Bolt', 'Craw Wurm', 'Island'], { ai3Library: [] }));
    expect([exiled(done), done.playerExile[0].castPermission.oneOf.length]).toEqual([[['Hill Giant'], ['Lightning Bolt'], ['Craw Wurm'], []], 3]);
  });
});

describe('Party Thrasher (EDHREC cluster 532)', () => {
  const thrasher = who => card('Party Thrasher', who);
  // `who`'s first main phase begins with Party Thrasher out: its trigger, on the stack.
  const begins = (who, hand, lib, n = 2, over = {}) => beginPhaseTriggers({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), phaseTriggersFiredFor: null,
    [who + 'Battlefield']: [thrasher(who), ...lands(who, 'Mountain', n)], [who + 'Hand']: library(who, hand), [who + 'Library']: library(who, lib), ...over }, ctx);
  const kept = (s, who) => s[who + 'Exile'].filter(c => c.castPermission).map(c => c.name);

  it('reads the discard as a pay gate whose payoff exiles two and keeps one to play this turn', () => {
    const ab = compileAbilities(thrasher('ai')).find(a => a.kind === 'triggered');
    expect([ab.trigger, ab.confidence]).toEqual(['At the beginning of your first main phase', 'parsed']);
    expect(solePayGateShape(ab)).toMatchObject({ pre: [], gate: { kind: 'payGate', discard: 1 }, then: [{ kind: 'exileTopChoose', amount: 2, verb: 'play', duration: 'endOfTurn' }] });
    expect(toMutations({ effects: solePayGateShape(ab).then }, { controller: 'ai', sourceCard: thrasher('ai') }))
      .toEqual([{ type: 'EXILE_TOP_CHOOSE', controller: 'ai', amount: 2, includeLands: true, duration: 'endOfTurn', sourceName: 'Party Thrasher' }]);
  });

  it.each(ENGINE)('%s discards, exiles two and keeps the spell its lands can pay for: the Bolt over the Giant, and casts it; the Giant stays exiled, unplayable', who => {
    const done = drain(begins(who, ['Island'], ['Hill Giant', 'Lightning Bolt', 'Craw Wurm']));
    expect([names(done[who + 'Graveyard']), names(done[who + 'Exile']), kept(done, who), names(done[who + 'Library'])]).toEqual([['Island'], ['Hill Giant', 'Lightning Bolt'], ['Lightning Bolt'], ['Craw Wurm']]);
    expect(done[who + 'Exile'][1].castPermission).toMatchObject({ by: who, free: false, includeLands: true, sourceName: 'Party Thrasher' });
    expect(lines(done)).toMatch(/chooses "Lightning Bolt" and may play it this turn\./);
    const cast = play(done, who);
    expect([names(cast[who + 'Graveyard']), names(cast[who + 'Exile']), ghostHandEntries(cast, who), fallback(cast)]).toEqual([['Island', 'Lightning Bolt'], ['Hill Giant'], [], false]);
    const closed = clearCleanupEffects({ ...done, currentPhase: 'cleanup' });
    expect([kept(closed, who), names(closed[who + 'Exile'])]).toEqual([[], ['Hill Giant', 'Lightning Bolt']]);
  });

  it.each(ENGINE)('%s keeps a land while its land drop is open when it can pay for neither spell, the dearer card when it has no drop, and never discards into an empty library or from an empty hand', who => {
    const land = drain(begins(who, ['Island'], ['Craw Wurm', 'Forest']));
    expect(kept(land, who)).toEqual(['Forest']);
    expect(plan(land, who)).toEqual([{ type: 'PLAY_LAND', cardId: land[who + 'Exile'][1].instanceId }]);
    expect(kept(drain(begins(who, ['Island'], ['Hill Giant', 'Craw Wurm'], 2, { landsPlayedThisTurn: 1 })), who)).toEqual(['Craw Wurm']);
    expect(kept(drain(begins(who, ['Island'], ['Hill Giant', 'Forest'], 3)), who)).toEqual(['Hill Giant']);
    const one = drain(begins(who, ['Island'], ['Craw Wurm']));
    expect([names(one[who + 'Exile']), kept(one, who)]).toEqual([['Craw Wurm'], ['Craw Wurm']]);
    for (const [hand, lib] of [[['Island'], []], [[], ['Hill Giant', 'Forest']]]) {
      const declined = drain(begins(who, hand, lib));
      expect([names(declined[who + 'Hand']), names(declined[who + 'Exile']), names(declined[who + 'Library'])]).toEqual([hand, [], lib]);
      expect(lines(declined)).toMatch(/\[Pay-gate\] "Party Thrasher": \S+ declines \(discard 1 card\(s\)\)\./);
    }
  });

  it('the human is asked to discard, then to choose one of the two exiled cards: only that one joins the hand fan', () => {
    const s = begins('player', ['Island'], ['Hill Giant', 'Lightning Bolt', 'Craw Wurm'], 2, { seats: humanSeats });
    const asked = resolveScriptedItem(s, s.stack.at(-1), ctx);
    const [req] = asked.requests;
    expect(req).toMatchObject({ type: 'payGate', sourceCardName: 'Party Thrasher', discard: 1, costLabel: 'discard 1 card(s)', thenEffects: [{ kind: 'exileTopChoose', amount: 2 }] });
    // The table pays: the discard, then the payoff it compiles once the cost is real.
    const paid = applyMutations({ ...s, stack: [] }, [{ type: 'DISCARD', controller: 'player', amount: 1 },
      ...toMutations({ effects: req.thenEffects }, { controller: 'player', sourceCard: req.sourceCard, state: s })], 'player', {});
    expect(paid.pendingResolutionChoice).toMatchObject({ kind: 'cards', resumeKey: 'exiledPick', min: 1, max: 1, controller: 'player', sourceCardName: 'Party Thrasher',
      prompt: '"Party Thrasher": choose one of the exiled cards. You may play it this turn.' });
    expect([names(paid.pendingResolutionChoice.cards), names(paid.playerExile), kept(paid, 'player'), ghostHandEntries(paid, 'player')]).toEqual([['Hill Giant', 'Lightning Bolt'], ['Hill Giant', 'Lightning Bolt'], [], []]);
    // A card that was not exiled this way is no answer.
    expect(answerResolutionChoice(paid, [paid.playerLibrary[0].instanceId]).pendingResolutionChoice).toMatchObject({ resumeKey: 'exiledPick' });
    const chosen = answerResolutionChoice(paid, [paid.playerExile[0].instanceId]);
    expect([chosen.pendingResolutionChoice, kept(chosen, 'player'), ghostHandEntries(chosen, 'player').map(e => e.card.name), names(chosen.playerGraveyard)]).toEqual([null, ['Hill Giant'], ['Hill Giant'], ['Island']]);
    expect(lines(chosen)).toMatch(/PLAYER chooses "Hill Giant" and may play it this turn\./);
    // Declining the discard exiles nothing.
    const declined = applyMutations({ ...s, stack: [] }, req.preMutations, 'player', {});
    expect([names(declined.playerExile), names(declined.playerHand)]).toEqual([[], ['Island']]);
  });
});

describe("Dragonhawk, Fate's Tempest (EDHREC cluster 532)", () => {
  const hawk = who => card("Dragonhawk, Fate's Tempest", who);
  // Dragonhawk enters under `who`, whose board holds `field` and three Mountains.
  const enters = (who, field, lib, over = {}) => {
    const dragon = hawk(who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), landsPlayedThisTurn: 1, [who + 'Battlefield']: [...library(who, field), ...lands(who, 'Mountain', 3)],
      [who + 'Hand']: [dragon], [who + 'Library']: library(who, lib), ...over };
    return { dragon, s: drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: dragon.instanceId, to: 'battlefield' }], who, ctx)) };
  };
  const others = who => SEATS.map(seat => (seat === who ? 0 : 1));

  it('reads the exile sized by its creatures with power 4 or greater, the window to its next end step and the damage for what was not played', () => {
    const ab = compileAbilities(hawk('ai')).find(a => a.kind === 'triggered');
    expect([ab.trigger, ab.effects.map(e => e.kind), ab.confidence]).toEqual(['Whenever Dragonhawk enters or attacks', ['exileTopSelf', 'playExiledWindow', 'delayedExiledBurn'], 'parsed']);
    expect(soleSelfImpulse(ab)).toEqual({ amount: null, fromX: false, duration: 'untilNextEndStep', verb: 'play', free: false,
      delayed: expect.objectContaining({ kind: 'delayedExiledBurn', amount: 2 }), countFrom: { kind: 'creaturesWithPower', min: 4 } });
    // The count is a trigger's: the same atoms on anything else are no shape.
    expect(soleSelfImpulse({ ...ab, kind: 'activated' })).toBe(null);
  });

  it.each(ENGINE)('%s: entering beside a Craw Wurm it exiles two, casts the Bolt, and at its end step deals 2 to each opponent for the Giant it left exiled', who => {
    const { s: done } = enters(who, ['Craw Wurm', 'Grizzly Bears'], ['Hill Giant', 'Lightning Bolt', 'Forest']);
    expect([names(done[who + 'Exile']), names(done[who + 'Library'])]).toEqual([['Hill Giant', 'Lightning Bolt'], ['Forest']]);
    expect(done[who + 'Exile'].map(c => c.castPermission)).toEqual([0, 1].map(() => expect.objectContaining({ by: who, free: false, includeLands: true, closesAtEndStep: true, sourceName: "Dragonhawk, Fate's Tempest" })));
    expect(done.delayedDepartures).toEqual([expect.objectContaining({ action: 'exiledWithBurn', ownEnd: true, controller: who, amount: 2 })]);
    const cast = play(done, who);
    const bolt = lost(cast);
    expect([names(cast[who + 'Graveyard']), names(cast[who + 'Exile']), bolt.reduce((n, v) => n + v, 0)]).toEqual([['Lightning Bolt'], ['Hill Giant'], 3]);
    // Another player's end step is not "your next end step".
    const theirs = phase({ ...cast, activePlayer: foesOf(who)[0] }, 'end');
    expect([lost(theirs), theirs.delayedDepartures.length]).toEqual([bolt, 1]);
    const end = phase(cast, 'end');
    expect([lost(end).map((v, i) => v - bolt[i]), names(end[who + 'Exile']), end.delayedDepartures, ghostHandEntries(end, who)]).toEqual([others(who).map(v => v * 2), ['Hill Giant'], [], []]);
    expect(lines(end)).toMatch(/\[Delayed\] "Dragonhawk, Fate's Tempest": 1 of those cards is still exiled — it deals 2 damage to each opponent\./);
    expect(fallback(end)).toBe(false);
  });

  it.each(ENGINE)('%s: alone it exiles one; every card played, the end step deals nothing; attacking exiles again, counted as the trigger resolves', who => {
    const { s: done, dragon } = enters(who, ['Grizzly Bears'], ['Lightning Bolt', 'Island', 'Hill Giant', 'Forest']);
    expect(names(done[who + 'Exile'])).toEqual(['Lightning Bolt']);
    const end = phase(play(done, who), 'end');
    expect([lost(end).reduce((n, v) => n + v, 0), end.delayedDepartures]).toEqual([3, []]);
    expect(lines(end)).toMatch(/0 of those cards are still exiled\./);
    // Next turn it attacks beside a Craw Wurm: two more cards, a second record of their own.
    const [foe] = foesOf(who);
    const next = { ...done, turnNumber: done.turnNumber + 1, currentPhase: 'declareAttackers', [who + 'Battlefield']: [...done[who + 'Battlefield'], card('Craw Wurm', who)] };
    const attacked = drain(emitEvent(next, { type: 'attack', controller: who, subject: next[who + 'Battlefield'].find(c => c.instanceId === dragon.instanceId), payload: { defender: foe, firstAttackThisTurn: true } }, ctx).state);
    expect([names(attacked[who + 'Exile']), attacked.delayedDepartures.length, new Set(attacked[who + 'Exile'].map(c => c.exiledWith)).size]).toEqual([['Lightning Bolt', 'Island', 'Hill Giant'], 2, 2]);
  });

  it('the human may play the exiled land and spell until their end step begins; with no creature of power 4 or greater nothing is exiled and nothing is owed', () => {
    const { s: done } = enters('player', [], ['Island', 'Hill Giant'], { seats: humanSeats, landsPlayedThisTurn: 0, playerBattlefield: [card('Craw Wurm', 'player')] });
    expect(ghostHandEntries(done, 'player').map(e => e.card.name)).toEqual(['Island', 'Hill Giant']);
    expect(ghostHandEntries({ ...done, currentPhase: 'end' }, 'player')).toEqual([]);
    const end = phase(done, 'end');
    expect(lost(end)).toEqual([0, 4, 4, 4]);
    // Dragonhawk shrunk to a 3/3 as its trigger resolves counts nothing.
    const dragon = hawk('ai'), small = { ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), aiHand: [{ ...dragon, power: '3', toughness: '3' }], aiLibrary: library('ai', ['Island']) };
    const none = drain(applyMutations(small, [{ type: 'MOVE_CARD', cardId: dragon.instanceId, to: 'battlefield' }], 'ai', ctx));
    expect([names(none.aiExile), names(none.aiLibrary), none.delayedDepartures || []]).toEqual([[], ['Island'], []]);
    expect(lines(none)).toMatch(/"Dragonhawk, Fate's Tempest" exiles nothing\./);
  });

  it('Dragonhawk gone before the end step, the damage is still dealt, by the Dragonhawk that last existed', () => {
    const { s: done, dragon } = enters('ai', ['Craw Wurm'], ['Hill Giant', 'Island']);
    const gone = { ...done, aiBattlefield: done.aiBattlefield.filter(c => c.instanceId !== dragon.instanceId), aiGraveyard: [dragon] };
    expect(lost(phase(gone, 'end'))).toEqual([4, 0, 4, 4]);
  });
});

describe('Gonti, Night Minister (EDHREC cluster 532)', () => {
  const gonti = who => card('Gonti, Night Minister', who);
  // `host` controls Gonti; `who`'s Grizzly Bears connect with `foe`, whose library holds `top` over an Island.
  const struck = (host, who, foe, top, over = {}) => strike(who, foe, [card('Grizzly Bears', who)], { [foe + 'Library']: library(foe, [top, 'Island']), ...over,
    [host + 'Battlefield']: [gonti(host), ...(over[host + 'Battlefield'] || [])] });
  const seen = c => SEATS.map(seat => publicExileCard(c, seat).name);

  it('reads the damaged opponent’s top card exiled face down for the controller of the creature that dealt the damage, to play with mana of any type while it stays exiled', () => {
    const ab = compileAbilities(gonti('ai')).find(a => /deals combat damage/.test(a.trigger || ''));
    expect([ab.trigger, ab.confidence]).toEqual(['Whenever a creature deals combat damage to one of your opponents', 'parsed']);
    expect(soleDamagedPlayerImpulse(ab)).toEqual({ tokens: [], amount: 1, verb: 'play', duration: 'unbounded', free: false, anyColor: true, anyType: true, faceDown: true, bySubject: true });
  });

  it.each(ENGINE)('%s controls Gonti: another seat’s creature connects with a third, and that seat alone looks at the face-down card and may play it; no log line names it', host => {
    const [who, foe] = foesOf(host).filter(seat => seat !== 'player');
    const done = drain(struck(host, who, foe, 'Lightning Bolt'));
    const [bolt] = done[foe + 'Exile'];
    expect([names(done[foe + 'Exile']), bolt.faceDown, names(done[foe + 'Library'])]).toEqual([['Lightning Bolt'], true, ['Island']]);
    expect(bolt.castPermission).toEqual({ by: who, maxMv: null, free: false, includeLands: true, sourceName: 'Gonti, Night Minister', anyColor: true, anyType: true, faceDown: true });
    expect([SEATS.map(seat => castableFromExile(bolt, done, seat)), seen(bolt)]).toEqual([SEATS.map(seat => seat === who), SEATS.map(seat => (seat === who ? 'Lightning Bolt' : 'Face-down card'))]);
    expect(lines(done)).not.toMatch(/Lightning Bolt/);
    expect(lines(done)).toMatch(/looks at the top card of \S+'s library, exiles it face down and may play it for as long as it remains exiled\.\n\S+ exiles 1 card\(s\) from the top of their library face down\.\n\S+ may play it from exile\./);
    // Only its holder's prompt names it; the end of the turn does not close it.
    expect(compileGameStatePrompt(viewFor(done, who), 'default')).toMatch(/"Lightning Bolt"[^\n]*Exiled FACE DOWN: only you know what it is/);
    expect(compileGameStatePrompt(viewFor(done, host), 'default')).not.toMatch(/Lightning Bolt/);
    expect(stamp(clearCleanupEffects({ ...done, currentPhase: 'cleanup' }), foe, 'Lightning Bolt')).toEqual(bolt.castPermission);
  });

  it.each(ENGINE)('%s: its own creature connects, and it casts the stolen Thought-Knot Seer with four Forests ({C} paid with any type), face up and under its control; Gonti pays a Treasure for the spell it does not own', host => {
    const [foe] = foesOf(host);
    const done = play(main2(drain(struck(host, host, foe, 'Thought-Knot Seer', { [host + 'Battlefield']: lands(host, 'Forest', 4) }))), host);
    const seer = done[host + 'Battlefield'].find(c => c.name === 'Thought-Knot Seer');
    expect([seer?.owner, seer?.faceDown, seer?.castPermission, names(done[foe + 'Exile']), done[host + 'Battlefield'].filter(c => c.isToken && /Treasure/.test(c.name)).length])
      .toEqual([foe, undefined, undefined, [], 1]);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s plays a stolen land face up under its own control; a creature that hits Gonti’s controller exiles nothing', host => {
    const [foe, other] = foesOf(host);
    const land = play(main2(drain(struck(host, host, foe, 'Mountain'))), host);
    const mountain = land[host + 'Battlefield'].find(c => c.name === 'Mountain');
    expect([mountain?.owner, mountain?.faceDown, names(land[foe + 'Exile']), land.landsPlayedThisTurn]).toEqual([foe, undefined, [], 1]);
    const self = drain(struck(host, other, host, 'Lightning Bolt'));
    expect([self.stack, names(self[host + 'Exile']), names(self[host + 'Library'])]).toEqual([[], [], ['Lightning Bolt', 'Island']]);
  });

  it('the human’s creature connects under an engine seat’s Gonti: the human looks at the card in their hand fan; an engine seat’s own stolen card is a face-down card to them', () => {
    const mine = drain(struck('ai', 'player', 'ai2', 'Hill Giant', { seats: humanSeats }));
    const [giant] = mine.ai2Exile;
    expect([ghostHandEntries(mine, 'player').map(e => e.card.name), publicExileCard(giant, 'player'), castCostUnderPermission(giant, mine, 'player', parseManaCost('{3}{R}'))])
      .toEqual([['Hill Giant'], expect.objectContaining({ name: 'Hill Giant', stolenPeek: true }), expect.objectContaining({ generic: 4, pips: expect.objectContaining({ R: 0 }) })]);
    const theirs = drain(struck('ai', 'ai3', 'ai2', 'Hill Giant', { seats: humanSeats }));
    expect([ghostHandEntries(theirs, 'player'), publicExileCard(theirs.ai2Exile[0], 'player')])
      .toEqual([[], { instanceId: theirs.ai2Exile[0].instanceId, owner: 'ai2', faceDown: true, name: 'Face-down card', typeLine: '', rulesText: '', manaCost: '', keywords: [] }]);
    expect(lines(theirs)).not.toMatch(/Hill Giant/);
  });

  it('the creature’s controller gone from the game, nobody looks and nothing is exiled; an empty library gives nothing', () => {
    const gone = drain(eliminated(struck('ai', 'ai2', 'ai3', 'Lightning Bolt'), 'ai2'));
    expect([names(gone.ai3Exile), names(gone.ai3Library)]).toEqual([[], ['Lightning Bolt', 'Island']]);
    expect(lines(gone)).toMatch(/"Gonti, Night Minister": the creature's controller has left the game — nothing is exiled\./);
    const empty = drain(struck('ai', 'ai2', 'ai3', 'Lightning Bolt', { ai3Library: [] }));
    expect([names(empty.ai3Exile), empty.stack]).toEqual([[], []]);
  });
});

describe('Mnemonic Betrayal (EDHREC cluster 532)', () => {
  // `who` holds Mnemonic Betrayal over four Swamps and four Islands; each other seat's graveyard holds `yards[seat]`.
  const table = (who, yards, over = {}) => {
    const betrayal = card('Mnemonic Betrayal', who);
    return { betrayal, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), landsPlayedThisTurn: 1,
      [who + 'Battlefield']: [...lands(who, 'Swamp', 4), ...lands(who, 'Island', 4)], [who + 'Hand']: [betrayal], [who + 'Graveyard']: [card('Shock', who)],
      ...Object.fromEntries(foesOf(who).map((seat, i) => [seat + 'Graveyard', library(seat, yards[i])])), ...over } };
  };
  // The practice seat's whole main phase: plan and play until it has nothing more to do.
  const turn = (s, who) => { let n = s; for (let i = 0; i < 6 && plan(n, who).length; i++) n = play(n, who); return n; };
  const yards = s => SEATS.map(seat => names(s[seat + 'Graveyard']));
  const stamped = s => SEATS.flatMap(seat => s[seat + 'Exile']).filter(c => c.castPermission).map(c => c.name);

  it('reads every opponent’s graveyard exiled to cast from this turn with mana of any type, the return at the next end step, and its own exile', () => {
    const spells = compileAbilities(card('Mnemonic Betrayal', 'ai')).filter(a => a.kind === 'spell');
    expect(spells.map(a => [a.effects.map(e => e.kind), a.confidence])).toEqual([[['exileGraveyardsCast'], 'parsed'], [['exileSelfSpell'], 'parsed']]);
    expect(spells[0].effects[0]).toMatchObject({ anyType: true, duration: 'endOfTurn' });
  });

  it.each(ENGINE)('%s exiles the three opposing graveyards, casts the Bolt with a Swamp and the Giant under its control, and at the end step the rest go back to their owners’ graveyards', who => {
    const [a, b, c] = foesOf(who);
    const { s, betrayal } = table(who, [['Hill Giant', 'Forest'], ['Lightning Bolt'], ['Craw Wurm', 'Counterspell']]);
    const cast = drain(act(s, who, { type: 'CAST_SPELL', cardId: betrayal.instanceId }));
    expect([yards(cast), names(cast[who + 'Exile']), names(cast[a + 'Exile']), stamped(cast).sort()])
      .toEqual([SEATS.map(seat => (seat === who ? ['Shock'] : [])), ['Mnemonic Betrayal'], ['Hill Giant', 'Forest'], ['Counterspell', 'Craw Wurm', 'Hill Giant', 'Lightning Bolt']]);
    expect(stamp(cast, b, 'Lightning Bolt')).toMatchObject({ by: who, free: false, includeLands: false, anyColor: true, anyType: true, sourceName: 'Mnemonic Betrayal' });
    expect(cast.delayedDepartures).toEqual([expect.objectContaining({ action: 'exiledWithToGraveyards', controller: who, exiledWith: betrayal.instanceId })]);
    const done = turn(cast, who);
    const giant = done[who + 'Battlefield'].find(x => x.name === 'Hill Giant');
    expect([giant?.owner, names(done[b + 'Graveyard']), names(done[a + 'Exile']), names(done[c + 'Exile']), lost(done).reduce((n, v) => n + v, 0)])
      .toEqual([a, ['Lightning Bolt'], ['Forest'], ['Craw Wurm', 'Counterspell'], 3]);
    const end = phase(done, 'end');
    expect([names(end[a + 'Graveyard']), names(end[c + 'Graveyard']), SEATS.flatMap(seat => names(end[seat + 'Exile'])), end.delayedDepartures,
      SEATS.flatMap(seat => end[seat + 'Graveyard']).some(x => x.castPermission || x.exiledWith), fallback(end)])
      .toEqual([['Forest'], ['Craw Wurm', 'Counterspell'], ['Mnemonic Betrayal'], [], false, false]);
    expect(lines(end)).toMatch(/\[Delayed\] "Mnemonic Betrayal": 3 card\(s\) still exiled return to their owners' graveyards\./);
  });

  it.each(ENGINE)('%s holds it while no opponent’s graveyard holds a spell, and casts it once one does', who => {
    expect(plan(table(who, [['Forest'], [], []]).s, who)).toEqual([]);
    const { s, betrayal } = table(who, [['Forest'], ['Lightning Bolt'], []]);
    expect(plan(s, who)).toEqual([{ type: 'CAST_SPELL', cardId: betrayal.instanceId }]);
  });

  it('the human sees the spells, never the land, in their hand fan, each payable with any mana; with nothing left exiled no trigger is put on the stack', () => {
    const { s, betrayal } = table('player', [['Thought-Knot Seer', 'Forest'], ['Lightning Bolt'], []], { seats: humanSeats });
    const cast = drain({ ...s, playerHand: [], stack: [spellItem(betrayal, 'player')] });
    expect(ghostHandEntries(cast, 'player').map(e => [e.card.name, e.zone])).toEqual([['Thought-Knot Seer', 'exile'], ['Lightning Bolt', 'exile']]);
    expect(castCostUnderPermission(cast.aiExile[0], cast, 'player', parseManaCost('{3}{C}'))).toMatchObject({ generic: 4, pips: { C: 0 } });
    // The cleanup closes the window on anything a countered trigger left behind.
    expect(stamped(clearCleanupEffects({ ...cast, currentPhase: 'cleanup' }))).toEqual([]);
    const end = phase(cast, 'end');
    expect([yards(end), ghostHandEntries(end, 'player')]).toEqual([[['Shock'], ['Thought-Knot Seer', 'Forest'], ['Lightning Bolt'], []], []]);
    const spent = { ...cast, aiExile: [], ai2Exile: [] };
    const none = beginPhaseTriggers({ ...spent, currentPhase: 'end', phaseTriggersFiredFor: null }, ctx);
    expect([none.stack, none.delayedDepartures]).toEqual([[], []]);
  });

  it('resolving during an end step, the return waits for the next one', () => {
    const { s, betrayal } = table('ai', [['Hill Giant'], [], []], { currentPhase: 'end' });
    const cast = drain({ ...s, aiHand: [], stack: [spellItem(betrayal, 'ai')] });
    expect(cast.delayedDepartures[0].after).toBeTruthy();
    const same = beginPhaseTriggers({ ...cast, phaseTriggersFiredFor: null }, ctx);
    expect([same.stack, same.delayedDepartures.length]).toEqual([[], 1]);
  });
});

describe('Tinybones, the Pickpocket (EDHREC cluster 532)', () => {
  const tinybones = who => card('Tinybones, the Pickpocket', who);
  // Tinybones connects with `foe`, whose graveyard holds a Hill Giant, a Lightning Bolt, an Island and a Sol Ring.
  const struck = (who, foe, n, over = {}) => strike(who, foe, [tinybones(who)], { [who + 'Battlefield']: lands(who, 'Forest', n),
    [foe + 'Graveyard']: library(foe, ['Hill Giant', 'Lightning Bolt', 'Island', 'Sol Ring']), [who + 'Graveyard']: [card('Colossal Dreadmaw', who)],
    [foesOf(who).find(seat => seat !== foe) + 'Graveyard']: [card('Craw Wurm', foesOf(who).find(seat => seat !== foe))], ...over });
  const trigger = s => s.stack.find(i => /Tinybones/.test(i.card.name));

  it('reads a cast, as the trigger resolves, of a target nonland permanent card in the damaged player’s graveyard, for its own cost in mana of any type', () => {
    const ab = compileAbilities(tinybones('ai')).find(a => a.kind === 'triggered');
    expect([ab.trigger, ab.confidence, ab.effects]).toEqual(['Whenever Tinybones deals combat damage to a player', 'parsed',
      [expect.objectContaining({ kind: 'graveyardSpell', action: 'cast', audience: 'damaged', nonlandPermanent: true, ownCost: true, anyType: true, targetSeatFromEvent: true })]]);
  });

  it.each(ENGINE)('%s aims at the card it can pay for — the Giant with four Forests, the Sol Ring with one — and casts it from that player’s graveyard under its own control', who => {
    const [foe] = foesOf(who);
    const four = strike(who, foe, [tinybones(who)], {});
    expect(four.stack).toEqual([]);
    const aimed = struck(who, foe, 4);
    expect(zoneTargetCandidates(aimed, announcedTriggerSpec(trigger(aimed)), who).map(c => c.name)).toEqual(['Hill Giant', 'Sol Ring']);
    expect(names(aimed[foe + 'Graveyard'].filter(c => c.instanceId === trigger(aimed).targetCardId))).toEqual(['Hill Giant']);
    const giant = drain(aimed);
    const stolen = giant[who + 'Battlefield'].find(c => c.name === 'Hill Giant');
    expect([stolen?.owner, names(giant[foe + 'Graveyard']), giant[who + 'Battlefield'].filter(c => c.name === 'Forest' && c.tapped).length, !!giant.pendingResolutionCast, fallback(giant)])
      .toEqual([foe, ['Lightning Bolt', 'Island', 'Sol Ring'], 4, false, false]);
    const ring = drain(struck(who, foe, 1));
    expect([names(ring[who + 'Battlefield']).includes('Sol Ring'), names(ring[foe + 'Graveyard'])]).toEqual([true, ['Hill Giant', 'Lightning Bolt', 'Island']]);
    // With no mana it targets all the same, and casts nothing: the card stays where it was.
    const broke = drain(struck(who, foe, 0));
    expect([names(broke[foe + 'Graveyard']), names(broke[who + 'Battlefield']), !!broke.pendingResolutionCast, broke.stack]).toEqual([['Hill Giant', 'Lightning Bolt', 'Island', 'Sol Ring'], ['Tinybones, the Pickpocket'], false, []]);
  });

  it('the human targets only that player’s nonland permanent cards, then is offered the cast for its mana cost, {R} payable with a Forest, or to decline', () => {
    const asked = struck('player', 'ai2', 4, { seats: humanSeats });
    expect(asked.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Tinybones, the Pickpocket' });
    expect(zoneTargetCandidates(asked, announcedTriggerSpec(trigger(asked)), 'player').map(c => c.name)).toEqual(['Hill Giant', 'Sol Ring']);
    const giant = asked.ai2Graveyard[0];
    // A land, an instant, or a card in another graveyard is no target.
    for (const id of [asked.ai2Graveyard[1].instanceId, asked.ai2Graveyard[2].instanceId, asked.aiGraveyard[0].instanceId, asked.playerGraveyard[0].instanceId])
      expect(chooseZoneTriggerTarget(asked, id).pendingZoneTarget).toBeTruthy();
    const open = drain(chooseZoneTriggerTarget(asked, giant.instanceId));
    expect(open.pendingResolutionCast).toMatchObject({ controller: 'player', sourceZone: 'Graveyard', cardIds: [giant.instanceId], ownCost: true, anyType: true });
    expect([names(resolutionCastCandidates(open)), resolutionCastAllowed(open, giant, 'player'), canCastFree(giant, open, 'player')]).toEqual([['Hill Giant'], true, false]);
    expect(castCostUnderPermission(giant, open, 'player', parseManaCost('{3}{R}'))).toMatchObject({ generic: 4, pips: { R: 0 } });
    // Outside the window the same card is priced as printed.
    expect(castCostUnderPermission(giant, { ...open, pendingResolutionCast: null }, 'player', parseManaCost('{3}{R}'))).toMatchObject({ generic: 3, pips: { R: 1 } });
    const declined = finishResolutionCast(open, null, {});
    expect([!!declined.pendingResolutionCast, names(declined.ai2Graveyard), declined.stack]).toEqual([false, ['Hill Giant', 'Lightning Bolt', 'Island', 'Sol Ring'], []]);
  });

  it('the target gone from that graveyard before the trigger resolves, nothing is cast', () => {
    const aimed = struck('ai', 'ai2', 4);
    const gone = drain({ ...aimed, ai2Graveyard: aimed.ai2Graveyard.filter(c => c.name !== 'Hill Giant') });
    expect([!!gone.pendingResolutionCast, names(gone.aiBattlefield).includes('Hill Giant'), names(gone.ai2Graveyard), gone.stack]).toEqual([false, false, ['Lightning Bolt', 'Island', 'Sol Ring'], []]);
  });
});

describe('Tinybones, Bauble Burglar (EDHREC cluster 532)', () => {
  const STASH_LINE = "During your turn, you may play cards you don't own with stash counters on them from exile, and mana of any type can be spent to cast those spells.";
  // `who` controls Tinybones over six Swamps, in its own main phase; each opponent holds `hands[i]`.
  const table = (who, hands, over = {}) => {
    const burglar = card('Tinybones, Bauble Burglar', who);
    return { burglar, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [burglar, ...lands(who, 'Swamp', 6)],
      ...Object.fromEntries(foesOf(who).map((seat, i) => [seat + 'Hand', library(seat, hands[i])])), ...over } };
  };
  const turn = (s, who) => { let n = s; for (let i = 0; i < 6 && plan(n, who).length; i++) n = play(n, who); return n; };
  const stashed = s => SEATS.flatMap(seat => s[seat + 'Exile']).map(c => [c.name, c.counters?.stash || 0]);
  const discards = (s, seat) => drain(applyMutations(s, [{ type: 'DISCARD', controller: seat, amount: 1 }], seat, ctx));

  it('reads the discard trigger that exiles the card with a stash counter, and the standing permission to play stashed cards', () => {
    const burglar = card('Tinybones, Bauble Burglar', 'ai');
    const ab = compileAbilities(burglar).find(a => a.kind === 'triggered');
    expect([ab.trigger, ab.effects, ab.confidence]).toEqual(['Whenever an opponent discards a card', [expect.objectContaining({ kind: 'exileSubjectFromGraveyard', counter: 'stash', stashPlay: true })], 'parsed']);
    expect([stashPlayLine(STASH_LINE), staticClauseServed(burglar, STASH_LINE), staticClauseServed(card('Grizzly Bears', 'ai'), 'During your turn, you may play cards you don’t own from exile.')]).toEqual([true, true, false]);
  });

  it.each(ENGINE)('%s makes each opponent discard, stashes all three cards, plays the stolen Island and casts the Bolt with a Swamp; the Giant waits, stashed', who => {
    const [a, b, c] = foesOf(who);
    const { s, burglar } = table(who, [['Hill Giant'], ['Lightning Bolt'], ['Island']]);
    const activation = plan(s, who);
    expect(activation).toEqual([expect.objectContaining({ type: 'ACTIVATE_ABILITY', cardId: burglar.instanceId })]);
    const discarded = play(s, who);
    expect([stashed(discarded).sort(), SEATS.flatMap(seat => names(discarded[seat + 'Graveyard'])), SEATS.flatMap(seat => names(discarded[seat + 'Hand']))])
      .toEqual([[['Hill Giant', 1], ['Island', 1], ['Lightning Bolt', 1]], [], []]);
    expect(stamp(discarded, a, 'Hill Giant')).toEqual({ by: who, free: false, includeLands: true, anyColor: true, anyType: true, sourceName: 'Tinybones, Bauble Burglar', stash: true, duringTurnOf: who });
    const done = turn(discarded, who);
    const island = done[who + 'Battlefield'].find(x => x.name === 'Island');
    expect([island?.owner, island?.counters?.stash, names(done[b + 'Graveyard']), stashed(done), lost(done).reduce((n, v) => n + v, 0), fallback(done)])
      .toEqual([c, undefined, ['Lightning Bolt'], [['Hill Giant', 1]], 3, false]);
    // No opponent holds a card: the ability is not worth its mana.
    expect(plan(table(who, [[], [], []]).s, who)).toEqual([]);
  });

  it.each(ENGINE)('%s may play a stashed card only in its own turn, only while it controls Tinybones, and only while the counter is on it', who => {
    const [a] = foesOf(who);
    const { s, burglar } = table(who, [['Hill Giant'], [], []]);
    const done = discards(s, a);
    const [giant] = done[a + 'Exile'];
    expect([castableFromExile(giant, done, who), castableFromExile(giant, done, a), castableFromExile(giant, { ...done, activePlayer: a }, who)]).toEqual([true, false, false]);
    const gone = { ...done, [who + 'Battlefield']: done[who + 'Battlefield'].filter(x => x.instanceId !== burglar.instanceId), [who + 'Graveyard']: [burglar] };
    expect([castableFromExile(giant, gone, who), stashPlaySources(gone, who), castableFromExile(giant, { ...gone, [who + 'Battlefield']: [...gone[who + 'Battlefield'], burglar] }, who)]).toEqual([false, [], true]);
    expect(castableFromExile({ ...giant, counters: {} }, { ...done, [a + 'Exile']: [{ ...giant, counters: {} }] }, who)).toBe(false);
    // Its own discard stashes nothing, and a card gone from the graveyard is not followed.
    const own = discards({ ...s, [who + 'Hand']: [card('Craw Wurm', who)] }, who);
    expect([names(own[who + 'Graveyard']), names(own[who + 'Exile'])]).toEqual([['Craw Wurm'], []]);
    const queued = applyMutations(s, [{ type: 'DISCARD', controller: a, amount: 1 }], a, ctx);
    const moved = drain({ ...queued, [a + 'Graveyard']: [], [a + 'Hand']: queued[a + 'Graveyard'] });
    expect([names(moved[a + 'Exile']), names(moved[a + 'Hand'])]).toEqual([[], ['Hill Giant']]);
  });

  it('the human’s stashed cards join their hand fan in their own turn, each payable with any mana; never in another player’s', () => {
    const { s } = table('player', [['Thought-Knot Seer'], ['Island'], []], { seats: humanSeats });
    const done = discards(discards(s, 'ai'), 'ai2');
    expect([ghostHandEntries(done, 'player').map(e => [e.card.name, e.zone]), ghostHandEntries({ ...done, activePlayer: 'ai' }, 'player')])
      .toEqual([[['Thought-Knot Seer', 'exile'], ['Island', 'exile']], []]);
    expect(castCostUnderPermission(done.aiExile[0], done, 'player', parseManaCost('{3}{C}'))).toMatchObject({ generic: 4, pips: { C: 0 } });
    expect(lines(done)).toMatch(/PLAYER may play it during their turn while they control "Tinybones, Bauble Burglar"\./);
  });
});

describe('Cunning Rhetoric (EDHREC cluster 532)', () => {
  // `who` controls Cunning Rhetoric, a Jace Beleren and four Swamps; `foe` declares its Grizzly Bears as `aim` says.
  const attacked = (who, foe, aim, over = {}) => {
    const jace = card('Jace Beleren', who, { counters: { loyalty: 3 } }), bears = [card('Grizzly Bears', foe), card('Grizzly Bears', foe)];
    const s = { ...fourSeatState({ activePlayer: foe, priorityPlayer: foe, currentPhase: 'declareAttackers' }), [who + 'Battlefield']: [card('Cunning Rhetoric', who), jace, ...lands(who, 'Swamp', 4)],
      [foe + 'Battlefield']: bears, [foe + 'Library']: library(foe, ['Hill Giant', 'Island']), ...over };
    const declared = declareAttackers(s, foe, aim(bears, jace), {});
    expect(declared.refused).toEqual([]);
    return declared.state;
  };
  const atSeat = seat => bears => bears.map(b => ({ cardId: b.instanceId, defender: seat }));

  it('reads the attacking player’s top card, exiled for the attacked player to play while it stays exiled with mana of any color', () => {
    const ab = compileAbilities(card('Cunning Rhetoric', 'ai')).find(a => a.kind === 'triggered');
    expect([ab.trigger, ab.confidence]).toEqual(['Whenever an opponent attacks you and/or one or more planeswalkers you control', 'parsed']);
    expect([soleAttackerImpulse(ab), soleDamagedPlayerImpulse(ab)]).toEqual([{ tokens: [], amount: 1, verb: 'play', duration: 'unbounded', free: false, anyColor: true }, null]);
    // Grenzo's damage trigger is not an attack trigger.
    expect(compileAbilities(card('Ragavan, Nimble Pilferer', 'ai')).some(a => soleAttackerImpulse(a))).toBe(false);
  });

  it.each(ENGINE)('%s is attacked by two creatures: one trigger exiles the attacker’s Giant, which it casts in its own turn with four Swamps', who => {
    const [foe] = foesOf(who);
    const struck = attacked(who, foe, atSeat(who));
    expect(struck.stack.filter(i => /Cunning Rhetoric/.test(i.card.name)).length).toBe(1);
    const done = drain(struck);
    expect([names(done[foe + 'Exile']), names(done[foe + 'Library'])]).toEqual([['Hill Giant'], ['Island']]);
    expect(stamp(done, foe, 'Hill Giant')).toEqual({ by: who, maxMv: null, free: false, includeLands: true, sourceName: 'Cunning Rhetoric', anyColor: true });
    const mine = { ...clearCleanupEffects({ ...done, currentPhase: 'cleanup' }), activePlayer: who, priorityPlayer: who, currentPhase: 'main1', stack: [],
      [foe + 'Battlefield']: done[foe + 'Battlefield'].map(c => ({ ...c, attacking: false, attackingPlayer: undefined })) };
    const cast = play(mine, who);
    expect([cast[who + 'Battlefield'].find(c => c.name === 'Hill Giant')?.owner, names(cast[foe + 'Exile']), fallback(cast)]).toEqual([foe, [], false]);
  });

  it.each(ENGINE)('%s: an attack on its planeswalker alone triggers it; an attack on another player does not', who => {
    const [foe, other] = foesOf(who);
    const walker = drain(attacked(who, foe, (bears, jace) => [{ cardId: bears[0].instanceId, defender: who, walkerId: jace.instanceId }]));
    expect(names(walker[foe + 'Exile'])).toEqual(['Hill Giant']);
    const elsewhere = attacked(who, foe, atSeat(other));
    expect([elsewhere.stack, names(elsewhere[foe + 'Exile'])]).toEqual([[], []]);
  });

  it('the human attacked by an engine seat sees its card in their hand fan; any color pays {R}, but a {C} still needs colorless mana', () => {
    const done = drain(attacked('player', 'ai2', atSeat('player'), { seats: humanSeats, ai2Library: library('ai2', ['Thought-Knot Seer']) }));
    const [seer] = done.ai2Exile;
    expect(ghostHandEntries(done, 'player').map(e => e.card.name)).toEqual(['Thought-Knot Seer']);
    expect(castCostUnderPermission(seer, done, 'player', parseManaCost('{3}{C}'))).toMatchObject({ generic: 3, pips: { C: 1 } });
    expect(castCostUnderPermission({ ...seer, manaCost: '{3}{R}' }, done, 'player', parseManaCost('{3}{R}'))).toMatchObject({ generic: 4, pips: { R: 0 } });
  });

  it('the attacking player gone from the game, nothing is exiled', () => {
    const gone = drain(eliminated(attacked('ai', 'ai2', atSeat('ai')), 'ai2'));
    expect([names(gone.ai2Exile), names(gone.ai2Library)]).toEqual([[], ['Hill Giant', 'Island']]);
    expect(lines(gone)).toMatch(/"Cunning Rhetoric": the attacking player has left the game — nothing is exiled\./);
  });
});

describe('Bloodsoaked Insight (EDHREC cluster 532)', () => {
  const NAME = 'Bloodsoaked Insight // Sanguine Morass';
  // `who` holds the Insight over eight Swamps; every other seat's library is a Hill Giant, a Mountain, a Thought-Knot Seer and an Island.
  const table = (who, over = {}) => {
    const insight = card(NAME, who);
    return { insight, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: lands(who, 'Swamp', 8), [who + 'Hand']: [insight],
      ...Object.fromEntries(foesOf(who).map(seat => [seat + 'Library', library(seat, ['Hill Giant', 'Mountain', 'Thought-Knot Seer', 'Island'])])), ...over } };
  };
  const turn = (s, who) => { let n = s; for (let i = 0; i < 6 && plan(n, who).length; i++) n = play(n, who); return n; };
  // The turn after: the same seat's next turn, its permanents untapped.
  const nextTurn = (s, who) => ({ ...clearCleanupEffects({ ...s, currentPhase: 'cleanup' }), turnNumber: s.turnNumber + 1, currentPhase: 'main1', landsPlayedThisTurn: 0,
    [who + 'Battlefield']: s[who + 'Battlefield'].map(c => ({ ...c, tapped: false, summoningSickness: false })) });

  it('reads the target opponent’s top three cards exiled for its caster to play until the end of their next turn, with mana of any type', () => {
    const insight = card(NAME, 'ai');
    const [spell] = compileAbilities(insight).filter(a => a.kind === 'spell');
    expect([spell.effects, spell.confidence]).toEqual([[expect.objectContaining({ kind: 'exileTopPlayersPlay', who: 'targetOpponent', amount: 3, verb: 'play', free: false, anyColor: true, anyType: true, duration: 'endOfNextTurn' })], 'parsed']);
    expect(compiledSpellTargetSpec(insight)).toMatchObject({ zone: 'players', opponentOnly: true, hint: 'opponent' });
  });

  it.each(ENGINE)('%s casts it at an opponent, and in its next turn plays their Mountain and casts their Giant and their Thought-Knot Seer with Swamps; the window then closes', who => {
    const { s, insight } = table(who, { landsPlayedThisTurn: 1 });
    const [action] = plan(s, who);
    expect(action).toMatchObject({ type: 'CAST_SPELL', cardId: insight.instanceId });
    const foe = action.targetCardId;
    expect(foesOf(who)).toContain(foe);
    const cast = turn(s, who);
    expect([names(cast[foe + 'Library']), names(cast[foe + 'Exile']), names(cast[who + 'Graveyard'])]).toEqual([['Island'], ['Hill Giant', 'Mountain', 'Thought-Knot Seer'], [NAME]]);
    expect(stamp(cast, foe, 'Hill Giant')).toMatchObject({ by: who, free: false, includeLands: true, anyColor: true, anyType: true, sourceName: NAME });
    // Another opponent's library is untouched.
    expect(foesOf(who).filter(seat => seat !== foe).map(seat => cast[seat + 'Library'].length)).toEqual([4, 4]);
    const later = turn(nextTurn(cast, who), who);
    expect([names(later[who + 'Battlefield']).filter(n => ['Hill Giant', 'Mountain', 'Thought-Knot Seer'].includes(n)).sort(), later[who + 'Battlefield'].find(c => c.name === 'Mountain')?.owner,
      names(later[foe + 'Exile']), fallback(later)]).toEqual([['Hill Giant', 'Mountain', 'Thought-Knot Seer'], foe, [], false]);
    // What it did not play stays exiled, the stamp gone with its next turn.
    const unplayed = nextTurn({ ...cast, [who + 'Battlefield']: [] }, who);
    expect(stamp(unplayed, foe, 'Hill Giant')).toBeTruthy();
    const closed = clearCleanupEffects({ ...unplayed, currentPhase: 'cleanup' });
    expect([names(closed[foe + 'Exile']), stamp(closed, foe, 'Hill Giant'), ghostHandEntries(closed, who)]).toEqual([['Hill Giant', 'Mountain', 'Thought-Knot Seer'], undefined, []]);
  });

  it('the human aims it at an opponent only; that player’s three cards join the hand fan, the {C} of the Seer payable with any mana', () => {
    const { s, insight } = table('player', { seats: humanSeats });
    expect(zoneTargetCandidates(s, compiledSpellTargetSpec(insight), 'player').map(c => c.instanceId)).toEqual(['ai', 'ai2', 'ai3']);
    const done = drain({ ...s, playerHand: [], stack: [spellItem(insight, 'player', { targetCardId: 'ai2' })] });
    expect([ghostHandEntries(done, 'player').map(e => e.card.name), names(done.ai2Library), done.aiLibrary.length]).toEqual([['Hill Giant', 'Mountain', 'Thought-Knot Seer'], ['Island'], 4]);
    expect(castCostUnderPermission(done.ai2Exile[2], done, 'player', parseManaCost('{3}{C}'))).toMatchObject({ generic: 4, pips: { C: 0 } });
    // Open through another player's turn too.
    expect(ghostHandEntries({ ...clearCleanupEffects({ ...done, currentPhase: 'cleanup' }), activePlayer: 'ai', currentPhase: 'main1' }, 'player').length).toBe(3);
  });

  it('a library of two gives two; with no opponent named nothing is exiled', () => {
    const { s, insight } = table('ai', { ai2Library: library('ai2', ['Hill Giant', 'Island']) });
    const short = drain({ ...s, aiHand: [], stack: [spellItem(insight, 'ai', { targetCardId: 'ai2' })] });
    expect([names(short.ai2Exile), names(short.ai2Library)]).toEqual([['Hill Giant', 'Island'], []]);
    expect(toMutations(compileAbilities(insight).find(a => a.kind === 'spell'), { controller: 'ai', sourceCard: insight, state: s, targetId: null }))
      .toEqual([expect.objectContaining({ type: 'LOG_MESSAGE' })]);
    expect(toMutations(compileAbilities(insight).find(a => a.kind === 'spell'), { controller: 'ai', sourceCard: insight, state: s, targetId: 'ai' }))
      .toEqual([expect.objectContaining({ type: 'LOG_MESSAGE' })]);
  });
});

describe('Thief of Sanity (EDHREC cluster 532)', () => {
  const thief = who => card('Thief of Sanity', who);
  // The Thief connects with `foe`, whose library holds `lib`; `who` has four Islands.
  const struck = (who, foe, lib, over = {}) => strike(who, foe, [thief(who)], { [who + 'Battlefield']: lands(who, 'Island', 4), [foe + 'Library']: library(foe, lib), ...over });

  it('reads the look at the damaged player’s top three, one exiled face down to cast with mana of any type, the rest into their graveyard', () => {
    const ab = compileAbilities(thief('ai')).find(a => a.kind === 'triggered');
    expect([ab.trigger, ab.effects.map(e => e.kind), ab.confidence]).toEqual(['Whenever this creature deals combat damage to a player', ['lookTopN', 'takeLooked', 'restToGraveyard', 'grantExiledCast'], 'parsed']);
    expect(soleDamagedLookSteal(ab)).toEqual({ amount: 3, filter: { any: true }, free: false, anyColor: true, anyType: true, faceDown: true, restTo: 'graveyard' });
    // Neither Gonti, Lord of Luxury's shape (a chosen opponent, the rest to the bottom) nor the plain look-pick.
    expect([soleOpponentLookSteal(ab), soleLookPick(ab), soleDamagedLookSteal(compileAbilities(card('Gonti, Lord of Luxury', 'ai')).find(a => a.kind === 'triggered'))]).toEqual([null, null, null]);
  });

  it.each(ENGINE)('%s looks at three, exiles the Giant face down and unnamed, puts the Bolt and the Island into that player’s graveyard, and casts the Giant with four Islands', who => {
    const [foe] = foesOf(who);
    const done = drain(struck(who, foe, ['Lightning Bolt', 'Hill Giant', 'Island', 'Craw Wurm']));
    const [giant] = done[foe + 'Exile'];
    expect([names(done[foe + 'Exile']), giant.faceDown, names(done[foe + 'Graveyard']), names(done[foe + 'Library'])]).toEqual([['Hill Giant'], true, ['Lightning Bolt', 'Island'], ['Craw Wurm']]);
    expect(giant.castPermission).toEqual({ by: who, maxMv: null, free: false, includeLands: false, sourceName: 'Thief of Sanity', anyColor: true, anyType: true, faceDown: true });
    expect(SEATS.map(seat => publicExileCard(giant, seat).name)).toEqual(SEATS.map(seat => (seat === who ? 'Hill Giant' : 'Face-down card')));
    expect(lines(done)).not.toMatch(/Hill Giant/);
    expect(lines(done)).toMatch(/exiles one of them face down and may cast it for as long as it remains exiled; the rest go into \S+'s graveyard\./);
    const cast = play(main2(done), who);
    const stolen = cast[who + 'Battlefield'].find(c => c.name === 'Hill Giant');
    expect([stolen?.owner, stolen?.faceDown, names(cast[foe + 'Exile']), fallback(cast)]).toEqual([foe, undefined, [], false]);
  });

  it.each(ENGINE)('%s: a library of one gives that card and buries nothing; an empty one gives nothing', who => {
    const [foe] = foesOf(who);
    const one = drain(struck(who, foe, ['Hill Giant']));
    expect([names(one[foe + 'Exile']), names(one[foe + 'Graveyard']), names(one[foe + 'Library'])]).toEqual([['Hill Giant'], [], []]);
    const none = drain(struck(who, foe, []));
    expect([names(none[foe + 'Exile']), names(none[foe + 'Graveyard']), none.stack]).toEqual([[], [], []]);
  });

  it('the human is shown that player’s top three and exiles one face down: it joins their hand fan, the other two go to that graveyard, and no log line names it', () => {
    const asked = struck('player', 'ai2', ['Lightning Bolt', 'Hill Giant', 'Island', 'Craw Wurm'], { seats: humanSeats });
    const r = resolveScriptedItem(asked, asked.stack.at(-1), ctx);
    const [req] = r.requests;
    expect(req).toEqual({ type: 'lookPick', who: 'player', sourceCardName: 'Thief of Sanity', amount: 3, cardFilter: { any: true }, destination: 'exile', tapped: false, optional: false, hideawayOf: null,
      libraryOwner: 'ai2', restTo: 'graveyard', grantPermission: { by: 'player', maxMv: null, free: false, includeLands: false, sourceName: 'Thief of Sanity', anyColor: true, anyType: true, faceDown: true } });
    // The table's window completes through the shared entry path: the Bolt is taken.
    const looked = asked.ai2Library.slice(0, 3);
    const done = completeLibraryEntry({ ...asked, stack: [] }, { controller: 'player', assignments: { exile: [looked[0]] }, newLibrary: [looked[2], looked[1]],
      request: { mode: 'lookPick', lookedIds: looked.map(c => c.instanceId), libraryOwner: req.libraryOwner, grantPermission: req.grantPermission, restTo: req.restTo, sourceCardName: req.sourceCardName } }, {});
    const [bolt] = done.ai2Exile;
    expect([names(done.ai2Exile), bolt.faceDown, names(done.ai2Graveyard).sort(), names(done.ai2Library)]).toEqual([['Lightning Bolt'], true, ['Hill Giant', 'Island'], ['Craw Wurm']]);
    expect([ghostHandEntries(done, 'player').map(e => e.card.name), publicExileCard(bolt, 'player').stolenPeek, publicExileCard(bolt, 'ai').name]).toEqual([['Lightning Bolt'], true, 'Face-down card']);
    expect(castCostUnderPermission(bolt, done, 'player', parseManaCost('{R}'))).toMatchObject({ generic: 1, pips: { R: 0 } });
    expect(lines(done)).not.toMatch(/Lightning Bolt/);
    expect(lines(done)).toMatch(/PLAYER exiles one of them face down; the rest go into AI2's graveyard\./);
  });

  it('the damaged player gone from the game, nothing is looked at', () => {
    const gone = drain(eliminated(struck('ai', 'ai2', ['Hill Giant', 'Island']), 'ai2'));
    expect([names(gone.ai2Exile), names(gone.ai2Library), names(gone.ai2Graveyard)]).toEqual([[], ['Hill Giant', 'Island'], []]);
    expect(lines(gone)).toMatch(/"Thief of Sanity": the damaged player has left the game — nothing to look at\./);
  });
});
