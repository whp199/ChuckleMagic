// EDHREC cluster 558 — poison, measured over every Commander-legal card:
// poison counters given and counted in the sentences the readers did not take
// ("Each opponent gets a poison counter. Then each creature your opponents
// control gets -1/-1 … for each poison counter its controller has", "that
// opponent gets a poison counter", "+1/+1 for each poison counter your
// opponents have"), toxic granted by an Aura, an Equipment or until end of
// turn, corrupted on new shapes, proliferate after another effect or X times,
// and the infect leftovers. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-poison-558.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { resumeRequest } from '../requests';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveCombatDamageStep } from '../combatDamage';
import { effectiveStats, computeStatics } from '../statics';
import { toxicTotal } from '../toxic';
import { canTarget } from '../targeting';
import { blockPairError } from '../../services/combat';
import { hasKeywordWithStatics } from '../../services/rules';
import { playerCountersOf } from '../playerCounters';
import { isUnreadItem } from '../unreadEffects';
import { chooseZoneTriggerTarget, announcedTriggerSpec, zoneTargetCandidates } from '../zoneTargets';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_px_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const lines = s => (s.logHistory || []).join('\n');
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const humanSeats = human(fourSeatState(), 'player').seats;
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const foesOf = who => SEATS.filter(s => s !== who);
const foeOf = who => foesOf(who)[0];
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const poison = (s, seat) => playerCountersOf(s, seat).poison || 0;
const stats = (s, c) => { const k = Object.keys(s).find(z => z.endsWith('Battlefield') && s[z].some(x => x.instanceId === c.instanceId)); const live = s[k].find(x => x.instanceId === c.instanceId); const st = effectiveStats(s, live); return [st.power, st.toughness]; };
const combatHit = (s, who, foe, attackers) => resolveCombatDamageStep({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'combatDamage', attackersDeclared: true, blocksDeclared: true, blockTriggersFired: true,
  blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])),
  [who + 'Battlefield']: s[who + 'Battlefield'].map(c => attackers.some(a => a.instanceId === c.instanceId) ? { ...c, attacking: true, attackingPlayer: foe, tapped: true, blockedBy: [] } : c) }, {}, ctx);

describe('Poison counters given and counted (EDHREC cluster 558)', () => {
  it('reads the poison in each new sentence: after a destroy, on an unblocked attack, at upkeep, beside a loss and a mill, on the enchanted artifact, to the attacking opponent, counted per controller and summed over opponents', () => {
    const effects = (n, i = 0) => compileAbilities(card(n, 'ai'))[i].effects.map(e => [e.kind, e.who, e.scope ?? null]);
    expect(effects('Pistus Strike')).toEqual([['destroy', undefined, null], ['poison', 'targetController', null]]);
    expect(effects('Swamp Mosquito', 1)).toEqual([['poison', 'opponent', 'defending']]);
    expect(effects('Crypt Cobra')).toEqual([['poison', 'opponent', 'defending']]);
    expect(effects('Phyrexian Vatmother', 1)).toEqual([['poison', 'you', null]]);
    expect(effects('Decimator Web')).toEqual([['life', 'opponent', 'target'], ['poison', 'opponent', 'target'], ['millPlayers', 'opponent', 'target']]);
    expect(effects('Relic Putrescence', 1)).toEqual([['poison', 'subjectController', null]]);
    expect(compileAbilities(card("Norn's Decree", 'ai'))[0]).toMatchObject({ trigger: 'Whenever one or more creatures an opponent controls deal combat damage to you', effects: [{ kind: 'poison', who: 'subjectController', amount: 1 }] });
    expect(compileAbilities(card('Phyresis Outbreak', 'ai'))[0].effects).toEqual([expect.objectContaining({ kind: 'poison', scope: 'each' }),
      expect.objectContaining({ kind: 'massPump', audience: 'opponents', power: -1, toughness: -1, perControllerCounter: 'poison' })]);
    expect(compiledSpellEffects(card('Phyresis Outbreak', 'ai'))).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Phyresis Outbreak gives each opponent a poison counter, then shrinks each one’s creatures by the poison that player now has (the Wurm’s five kill it)', who => {
    const [a, b, c] = foesOf(who), spell = card('Phyresis Outbreak', who);
    const bears = card('Grizzly Bears', a), wurm = card('Craw Wurm', b), giant = card('Hill Giant', c), mine = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Hand']: [spell], [who + 'Battlefield']: [mine, ...lands(who, 'Swamp', 3)], [a + 'Battlefield']: [bears], [b + 'Battlefield']: [wurm], [c + 'Battlefield']: [giant],
      playerCounters: { [b]: { poison: 4 }, [c]: { poison: 1 } } });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId }));
    expect(foesOf(who).map(seat => poison(done, seat))).toEqual([1, 5, 2]);
    expect([stats(done, bears), names(done[b + 'Graveyard']), stats(done, giant), stats(done, mine), poison(done, who), fallback(done)])
      .toEqual([[1, 1], ['Craw Wurm'], [1, 1], [2, 2], 0, false]);
  });

  it.each(ENGINE)('%s: Swamp Mosquito and Crypt Cobra give the defending player a poison counter when unblocked; Phyrexian Vatmother gives its controller one each upkeep', who => {
    const foe = foeOf(who), mosquito = card('Swamp Mosquito', who, { attacking: true, attackingPlayer: foe, tapped: true }), cobra = card('Crypt Cobra', who, { attacking: true, attackingPlayer: foe, tapped: true });
    let s = board(who, { currentPhase: 'declareBlockers', [who + 'Battlefield']: [mosquito, cobra] });
    for (const c of [mosquito, cobra]) s = drain(emitEvent(s, { type: 'attackUnblocked', controller: who, subject: c, defender: foe, payload: { defender: foe } }, ctx).state);
    expect(SEATS.map(seat => poison(s, seat))).toEqual(SEATS.map(seat => seat === foe ? 2 : 0));
    expect(fallback(s)).toBe(false);
    const vat = board(who, { currentPhase: 'upkeep', [who + 'Battlefield']: [card('Phyrexian Vatmother', who)] });
    const up = drain(emitEvent(vat, { type: 'upkeep', controller: who }, ctx).state);
    expect(SEATS.map(seat => poison(up, seat))).toEqual(SEATS.map(seat => seat === who ? 1 : 0));
  });

  it.each(ENGINE)('%s: Pistus Strike destroys the flyer and gives ITS controller the poison counter, not the caster', who => {
    const foe = foeOf(who), angel = card('Serra Angel', foe), strike = card('Pistus Strike', who);
    const s = board(who, { [who + 'Hand']: [strike], [who + 'Battlefield']: lands(who, 'Forest', 3), [foe + 'Battlefield']: [angel] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: strike.instanceId, targetCardId: angel.instanceId }));
    expect([names(done[foe + 'Graveyard']), poison(done, foe), poison(done, who), fallback(done)]).toEqual([['Serra Angel'], 1, 0, false]);
  });

  it.each(ENGINE)('%s: Decimator Web — the target opponent loses 2 life, gets a poison counter and mills six', who => {
    const foe = foeOf(who), web = card('Decimator Web', who);
    const s = board(who, { [who + 'Battlefield']: [web, ...lands(who, 'Island', 4)] });
    const ability = compileAbilities(web)[0];
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: web.instanceId, abilityId: ability.id, targetCardId: foe }));
    const hit = SEATS.filter(seat => poison(done, seat) === 1);
    expect(hit).toHaveLength(1);
    expect([hit[0] === who, done[hit[0] + 'Life'], done[hit[0] + 'Graveyard'].length, done[hit[0] + 'Library'].length, fallback(done)]).toEqual([false, 38, 6, 4, false]);
  });

  it('the human aims Decimator Web: the opponent they name loses the life, gets the poison and mills', () => {
    const web = card('Decimator Web', 'player');
    const s = board('player', { seats: humanSeats, playerBattlefield: [web, ...lands('player', 'Island', 4)] });
    const asked = drain(act(s, 'player', { type: 'ACTIVATE_ABILITY', cardId: web.instanceId, abilityId: compileAbilities(web)[0].id }));
    expect(asked.pendingPlayerChoice).toMatchObject({ type: 'choosePlayer', who: 'player', among: ['ai', 'ai2', 'ai3'] });
    const done = drain(resumeRequest(asked, asked.pendingPlayerChoice, 'ai2', {}).state);
    expect([SEATS.map(seat => poison(done, seat)), SEATS.map(seat => done[seat + 'Life']), done.ai2Graveyard.length, done.pendingPlayerChoice ?? null, fallback(done)])
      .toEqual([[0, 0, 1, 0], [40, 40, 38, 40], 6, null, false]);
  });

  it.each(ENGINE)('%s: Relic Putrescence gives the controller of the artifact it enchants a poison counter as that artifact becomes tapped', who => {
    const foe = foeOf(who), ring = card('Sol Ring', foe), relic = card('Relic Putrescence', who, { attachedTo: ring.instanceId });
    const s = board(who, { [who + 'Battlefield']: [relic], [foe + 'Battlefield']: [ring] });
    const tapped = drain(applyMutations(s, [{ type: 'TAP_UNTAP_CARD', cardId: ring.instanceId, tapped: true }], who, ctx));
    expect([poison(tapped, foe), poison(tapped, who), fallback(tapped)]).toEqual([1, 0, false]);
  });

  it.each(ENGINE)('%s: the other Auras watching what they enchant: Chronic Flooding mills the enchanted land’s controller, Contaminated Ground takes that player’s life; Seizures’ unread “unless that player pays {3}” takes no life and is not passed over', who => {
    const foe = foeOf(who), forest = card('Forest', foe), swamp = card('Swamp', foe), bears = card('Grizzly Bears', foe);
    const flooding = card('Chronic Flooding', who, { attachedTo: forest.instanceId }), ground = card('Contaminated Ground', who, { attachedTo: swamp.instanceId }), seizures = card('Seizures', who, { attachedTo: bears.instanceId });
    expect(compileAbilities(flooding)[1].effects).toEqual([expect.objectContaining({ kind: 'mill', amount: 3, who: 'subjectController' })]);
    const s = board(foe, { [who + 'Battlefield']: [flooding, ground, seizures], [foe + 'Battlefield']: [forest, swamp, bears] });
    const tap = (...cards) => drain(applyMutations(s, cards.map(c => ({ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: true })), foe, ctx));
    const tapped = tap(forest, swamp), pinched = tap(bears);
    expect([tapped[foe + 'Library'].length, tapped[who + 'Library'].length, tapped[foe + 'Life'], tapped[who + 'Life'], tapped.stack, fallback(tapped)]).toEqual([7, 10, 38, 40, [], false]);
    // It triggers, nobody reads what it does, and the table is told so.
    expect([pinched[foe + 'Life'], pinched.stack.length, isUnreadItem(pinched, pinched.stack[0])]).toEqual([40, 1, true]);
  });

  it.each(ENGINE)('%s: Norn’s Decree gives the attacking opponent a poison counter when its creatures hit Norn’s Decree’s controller, once however many connected', who => {
    const foe = foeOf(who), decree = card("Norn's Decree", who), bears = card('Grizzly Bears', foe), elves = card('Llanowar Elves', foe);
    const s = board(foe, { [who + 'Battlefield']: [decree], [foe + 'Battlefield']: [bears, elves] });
    const hit = drain(combatHit(s, foe, who, [bears, elves]));
    expect([poison(hit, foe), poison(hit, who), hit[who + 'Life'], fallback(hit)]).toEqual([1, 0, 37, false]);
    // Its controller's own creatures hitting someone else are no trigger.
    const own = drain(combatHit(board(who, { [who + 'Battlefield']: [decree, card('Grizzly Bears', who)] }), who, foe, []));
    expect(SEATS.map(seat => poison(own, seat))).toEqual([0, 0, 0, 0]);
  });

  it.each(ENGINE)('%s: Norn’s Decree draws a card for any player whose attack aims at a poisoned player — the attacker, not its controller — and nothing when nobody attacked is poisoned', who => {
    const [a, b] = foesOf(who), decree = card("Norn's Decree", who);
    const declare = (s, attacker, defender, walker = false) => drain(emitEvent(s, { type: 'attackDeclared', controller: attacker,
      payload: { attackers: ['x'], defenders: [defender], attacks: [{ cardId: 'x', defender, walker }] } }, ctx).state);
    const s = board(a, { [who + 'Battlefield']: [decree], playerCounters: { [b]: { poison: 1 } } });
    const drew = declare(s, a, b);
    expect([drew[a + 'Hand'].length, drew[who + 'Hand'].length, fallback(drew)]).toEqual([1, 0, false]);
    expect([declare(s, a, who)[a + 'Hand'].length, declare(s, a, b, true)[a + 'Hand'].length]).toEqual([0, 0]);
    // Its controller's own attack on a poisoned player draws its controller the card.
    expect(declare({ ...s, activePlayer: who }, who, b)[who + 'Hand'].length).toBe(1);
  });

  it.each(ENGINE)('%s: Vishgraz and Mycosynth Fiend get +1/+1 for each poison counter among their controller’s opponents', who => {
    const [a, b] = foesOf(who), vish = card('Vishgraz, the Doomhive', who), fiend = card('Mycosynth Fiend', who);
    const s = board(who, { [who + 'Battlefield']: [vish, fiend], playerCounters: { [a]: { poison: 2 }, [b]: { poison: 3 }, [who]: { poison: 4 } } });
    expect([stats(s, vish), stats(s, fiend)]).toEqual([[8, 8], [7, 7]]);
    expect(stats(board(who, { [who + 'Battlefield']: [fiend] }), fiend)).toEqual([2, 2]);
  });
});

describe('Toxic granted, read and added to (EDHREC cluster 558)', () => {
  it.each(ENGINE)('%s: Necrogen Communion’s "has toxic 2" and Prosthetic Injector’s "+0/+2 and has toxic 1" add to the host’s toxic, and an unblocked host gives that much poison', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), rat = card('Blightbelly Rat', who);
    const communion = card('Necrogen Communion', who, { attachedTo: bears.instanceId }), injector = card('Prosthetic Injector', who, { attachedTo: rat.instanceId });
    const s = board(who, { [who + 'Battlefield']: [bears, rat, communion, injector] });
    const map = computeStatics(s);
    expect([toxicTotal(bears, map), toxicTotal(rat, map), stats(s, rat)]).toEqual([2, 2, [2, 4]]);
    const hit = combatHit(s, who, foe, [bears, rat]);
    expect([poison(hit, foe), hit[foe + 'Life'], fallback(hit)]).toEqual([4, 36, false]);
    // A host that has lost the Aura has lost the toxic.
    const bare = board(who, { [who + 'Battlefield']: [bears] });
    expect(toxicTotal(bears, computeStatics(bare))).toBe(0);
  });

  it.each(ENGINE)('%s: Skrelv gives another creature its controller controls toxic 1 and hexproof from the colour the opponents’ creatures share; that colour’s creatures can’t block it this turn', who => {
    const foe = foeOf(who), skrelv = card('Skrelv, Defector Mite', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [skrelv, bears, card('Plains', who)], [foe + 'Battlefield']: [card('Serra Angel', foe), card('Grizzly Bears', foe), card('Llanowar Elves', foe)] });
    const ability = compileAbilities(skrelv).find(a => a.kind === 'activated');
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: skrelv.instanceId, abilityId: ability.id, targetCardId: bears.instanceId }));
    const live = done[who + 'Battlefield'].find(c => c.instanceId === bears.instanceId);
    expect([toxicTotal(live, computeStatics(done)), live.tempHexproofColors.map(g => g.color), live.unblockableByColors, fallback(done)]).toEqual([1, ['green'], ['green'], false]);
    const map = computeStatics(done);
    expect([blockPairError({ ...live, attacking: true, attackingPlayer: foe }, done[foe + 'Battlefield'][1], map), blockPairError({ ...live, attacking: true, attackingPlayer: foe }, done[foe + 'Battlefield'][0], map)])
      .toEqual(['"Grizzly Bears" can\'t be blocked by green creatures this turn.', null]);
    // A green spell an opponent aims at it is refused; Skrelv can't aim at itself.
    expect(canTarget(card('Llanowar Elves', foe), foe, live, who, map)).toBe(false);
    expect(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: skrelv.instanceId, abilityId: ability.id, targetCardId: skrelv.instanceId }).stack).toEqual([]);
  });

  it('the human activates Skrelv and chooses the colour: the five are offered, and the one they name is the hexproof and the block restriction', () => {
    const skrelv = card('Skrelv, Defector Mite', 'player'), bears = card('Grizzly Bears', 'player');
    const s = board('player', { seats: humanSeats, playerBattlefield: [skrelv, bears, card('Plains', 'player')], aiBattlefield: [card('Serra Angel', 'ai')] });
    const ability = compileAbilities(skrelv).find(a => a.kind === 'activated');
    const onStack = act(s, 'player', { type: 'ACTIVATE_ABILITY', cardId: skrelv.instanceId, abilityId: ability.id, targetCardId: bears.instanceId });
    const ask = resolveScriptedItem(onStack, onStack.stack.at(-1), ctx).requests?.[0];
    expect([ask?.type, ask?.who, ask?.choiceKind, ask?.labels]).toEqual(['chooseOne', 'player', 'color', ['White', 'Blue', 'Black', 'Red', 'Green']]);
    expect(ask.optionMutations[2]).toEqual([{ type: 'GRANT_TEMP', cardIds: [bears.instanceId], flags: [], hexproofColors: ['black'], toxic: 1, unblockableByColors: ['black'] }]);
    const done = applyMutations({ ...onStack, stack: onStack.stack.slice(0, -1) }, ask.optionMutations[2], 'player', ctx);
    const live = done.playerBattlefield.find(c => c.instanceId === bears.instanceId);
    expect([toxicTotal(live, computeStatics(done)), live.tempHexproofColors.map(g => g.color), live.unblockableByColors]).toEqual([1, ['black'], ['black']]);
  });

  it.each(ENGINE)('%s: Aspirant’s Ascent gives toxic 1 until end of turn beside its pump and flying; Plague Nurse adds one to each other creature with toxic, once a turn', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), ascent = card("Aspirant's Ascent", who);
    const s = board(who, { [who + 'Hand']: [ascent], [who + 'Battlefield']: [bears, ...lands(who, 'Island', 2)] });
    const cast = drain(act(s, who, { type: 'CAST_SPELL', cardId: ascent.instanceId, targetCardId: bears.instanceId }));
    const live = cast[who + 'Battlefield'].find(c => c.instanceId === bears.instanceId);
    expect([stats(cast, bears), toxicTotal(live, computeStatics(cast)), fallback(cast)]).toEqual([[3, 5], 1, false]);
    const hit = combatHit(cast, who, foe, [live]);
    expect([poison(hit, foe), hit[foe + 'Life']]).toEqual([1, 37]);
    const nurse = card('Plague Nurse', who), rat = card('Blightbelly Rat', who), elves = card('Llanowar Elves', who);
    const t = board(who, { [who + 'Battlefield']: [nurse, rat, elves, ...lands(who, 'Forest', 6)] });
    const pump = compileAbilities(nurse).find(a => a.kind === 'activated');
    const once = drain(act(t, who, { type: 'ACTIVATE_ABILITY', cardId: nurse.instanceId, abilityId: pump.id }));
    const map = computeStatics(once), at = id => once[who + 'Battlefield'].find(c => c.instanceId === id);
    expect([toxicTotal(at(rat.instanceId), map), toxicTotal(at(nurse.instanceId), map), toxicTotal(at(elves.instanceId), map), fallback(once)]).toEqual([2, 2, 0, false]);
    const twice = drain(act(once, who, { type: 'ACTIVATE_ABILITY', cardId: nurse.instanceId, abilityId: pump.id }));
    expect(toxicTotal(twice[who + 'Battlefield'].find(c => c.instanceId === rat.instanceId), computeStatics(twice))).toBe(2);
  });

  it.each(ENGINE)('%s: Necrogen Rotpriest gives one more poison counter for each toxic creature that connects, aims its deathtouch only at a creature with toxic; Flensing Raptor pumps only another toxic creature', who => {
    const foe = foeOf(who), priest = card('Necrogen Rotpriest', who), rat = card('Blightbelly Rat', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [priest, rat, bears, ...lands(who, 'Swamp', 2), card('Forest', who)] });
    const hit = drain(combatHit(s, who, foe, [priest, rat, bears]));
    // Rotpriest's toxic 2 and the Rat's 1, and one more for each of the two.
    expect([poison(hit, foe), fallback(hit)]).toEqual([5, false]);
    const deathtouch = compileAbilities(priest).find(a => a.kind === 'activated');
    const refused = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: priest.instanceId, abilityId: deathtouch.id, targetCardId: bears.instanceId });
    expect(refused.stack.length).toBe(0);
    const granted = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: priest.instanceId, abilityId: deathtouch.id, targetCardId: rat.instanceId }));
    expect([granted[who + 'Battlefield'].find(c => c.instanceId === rat.instanceId).tempGrants, fallback(granted)]).toEqual([['deathtouch'], false]);
    const raptor = card('Flensing Raptor', who);
    const entered = drain(applyMutations({ ...board(who, { [who + 'Battlefield']: [rat, bears] }), [who + 'Hand']: [raptor] }, [{ type: 'MOVE_CARD', cardId: raptor.instanceId, to: 'battlefield' }], who, ctx));
    expect([stats(entered, rat), stats(entered, bears), fallback(entered)]).toEqual([[3, 3], [2, 2], false]);
  });
});

describe('Corrupted — an opponent with three or more poison counters (EDHREC cluster 558)', () => {
  it('reads corrupted on its new shapes: the poisoned opponents as an audience, the payer’s poison, a self static, a cost, a gate with a once a turn', () => {
    const effects = (n, i = 0) => compileAbilities(card(n, 'ai'))[i];
    expect(effects('Feed the Infection', 1).effects).toEqual([expect.objectContaining({ kind: 'life', amount: -3, who: 'opponent', scope: 'each', minPoison: 3 })]);
    expect(effects('Phyrexian Atlas', 1)).toMatchObject({ trigger: 'Whenever this artifact becomes tapped', effects: [{ kind: 'life', amount: -1, minPoison: 3 }] });
    expect(compiledSpellEffects(card('Bring the Ending', 'ai'))[0].effects).toEqual([expect.objectContaining({ kind: 'counterUnlessPay', manaCost: '{2}', insteadIf: { kind: 'payerPoisonAtLeast', min: 3 } })]);
    expect(effects('Ixhel, Scion of Atraxa', 1).effects).toEqual([expect.objectContaining({ kind: 'exileTopPlayersPlay', minPoison: 3, faceDown: true, duration: 'unbounded', verb: 'play', anyColor: true })]);
    expect(effects('Chittering Skitterling')).toMatchObject({ activationLimit: 1, activationCondition: { kind: 'opponentPoisonAtLeast', min: 3 }, effects: [{ kind: 'draw', amount: 1 }] });
  });

  it.each(ENGINE)('%s: Feed the Infection and Phyrexian Atlas take life from the poisoned opponents only; with none poisoned enough, from nobody', who => {
    const [a, b, c] = foesOf(who), feed = card('Feed the Infection', who);
    const s = board(who, { [who + 'Hand']: [feed], [who + 'Battlefield']: lands(who, 'Swamp', 4), playerCounters: { [a]: { poison: 3 }, [b]: { poison: 2 }, [c]: { poison: 9 } } });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: feed.instanceId }));
    expect([done[who + 'Life'], done[a + 'Life'], done[b + 'Life'], done[c + 'Life'], done[who + 'Hand'].length, fallback(done)]).toEqual([37, 37, 40, 37, 3, false]);
    const atlas = card('Phyrexian Atlas', who);
    const t = board(who, { [who + 'Battlefield']: [atlas], playerCounters: { [b]: { poison: 4 } } });
    const tapped = drain(applyMutations(t, [{ type: 'TAP_UNTAP_CARD', cardId: atlas.instanceId, tapped: true }], who, ctx));
    expect([tapped[a + 'Life'], tapped[b + 'Life'], tapped[c + 'Life'], fallback(tapped)]).toEqual([40, 39, 40, false]);
    const none = drain(applyMutations(board(who, { [who + 'Battlefield']: [atlas] }), [{ type: 'TAP_UNTAP_CARD', cardId: atlas.instanceId, tapped: true }], who, ctx));
    expect([SEATS.map(seat => none[seat + 'Life']), lines(none)]).toEqual([[40, 40, 40, 40], expect.stringMatching(/no opponent has 3 or more poison counters/)]);
  });

  it.each(ENGINE)('%s: Bring the Ending counters a poisoned controller’s spell outright; anyone else may pay {2}', who => {
    const foe = foeOf(who), divination = card('Divination', foe), item = { instanceId: 'stack_div', controller: foe, card: divination };
    const cast = poisonCount => {
      const ending = card('Bring the Ending', who);
      const s = board(who, { stack: [item], [who + 'Hand']: [ending], [who + 'Battlefield']: lands(who, 'Island', 2), [foe + 'Battlefield']: lands(foe, 'Island', 2),
        playerCounters: poisonCount ? { [foe]: { poison: poisonCount } } : {} });
      return drain(act(s, who, { type: 'CAST_SPELL', cardId: ending.instanceId, targetCardId: 'stack_div' }));
    };
    const paid = cast(0), outright = cast(3);
    expect([names(paid[foe + 'Graveyard']), paid[foe + 'Hand'].length, paid[foe + 'Battlefield'].filter(c => c.tapped).length]).toEqual([['Divination'], 2, 2]);
    expect([names(outright[foe + 'Graveyard']), outright[foe + 'Hand'].length, outright[foe + 'Battlefield'].filter(c => c.tapped).length, fallback(outright)]).toEqual([['Divination'], 0, 0, false]);
    expect(lines(outright)).toMatch(/has 3 or more poison counters — "Divination" is countered outright/);
  });

  it('a human whose spell Bring the Ending targets is asked to pay {2} — unless they have three or more poison counters, when nothing is asked', () => {
    const divination = card('Divination', 'player'), item = { instanceId: 'stack_div', controller: 'player', card: divination };
    const cast = poisonCount => {
      const ending = card('Bring the Ending', 'ai');
      const s = board('ai', { seats: humanSeats, stack: [item], aiHand: [ending], aiBattlefield: lands('ai', 'Island', 2), playerBattlefield: lands('player', 'Island', 2),
        playerCounters: poisonCount ? { player: { poison: poisonCount } } : {} });
      const onStack = act(s, 'ai', { type: 'CAST_SPELL', cardId: ending.instanceId, targetCardId: 'stack_div' });
      return resolveScriptedItem(onStack, onStack.stack.at(-1), ctx);
    };
    const asked = cast(2);
    expect(JSON.stringify(asked.requests || asked.state?.pendingResolutionChoice || null)).toMatch(/\{2\}/);
    const outright = cast(3);
    expect([outright.requests ?? null, names(outright.state.playerGraveyard), outright.state.stack.length]).toEqual([null, ['Divination'], 0]);
  });

  it.each(ENGINE)('%s: Ixhel exiles face down the top card of each opponent with three or more poison counters, for its controller to play for as long as it stays exiled; nothing is named', who => {
    const [a, b] = foesOf(who), ixhel = card('Ixhel, Scion of Atraxa', who);
    const s = board(who, { currentPhase: 'end', [who + 'Battlefield']: [ixhel], [a + 'Library']: [card('Llanowar Elves', a), ...lands(a, 'Forest', 3)], playerCounters: { [a]: { poison: 3 }, [b]: { poison: 2 } } });
    const done = drain(emitEvent(s, { type: 'endStep', controller: who }, ctx).state);
    const exiled = done[a + 'Exile'];
    expect([names(exiled), exiled[0].faceDown, exiled[0].castPermission, done[b + 'Exile'].length, fallback(done)])
      .toEqual([['Llanowar Elves'], true, expect.objectContaining({ by: who, faceDown: true, anyColor: true, includeLands: true }), 0, false]);
    expect(exiled[0].castPermission.expiresAfterTurn).toBeUndefined();
    expect(lines(done)).not.toMatch(/Llanowar Elves/);
  });

  it.each(ENGINE)('%s: Bonepicker Skirge, Apostle of Invasion and Viridian Betrayers have their keywords only while an opponent is poisoned enough; Distorted Curiosity costs {2} less then; Chittering Skitterling draws once a turn then', who => {
    const [a] = foesOf(who), skirge = card('Bonepicker Skirge', who), apostle = card('Apostle of Invasion', who), betrayers = card('Viridian Betrayers', who);
    const kw = (s, c, k) => hasKeywordWithStatics(s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId), k, computeStatics(s));
    const at = n => board(who, { [who + 'Battlefield']: [skirge, apostle, betrayers], playerCounters: n ? { [a]: { poison: n } } : {} });
    expect([0, 1, 3].map(n => [kw(at(n), skirge, 'lifelink'), kw(at(n), skirge, 'deathtouch'), kw(at(n), apostle, 'double strike'), kw(at(n), betrayers, 'infect')]))
      .toEqual([[false, false, false, false], [false, false, false, true], [true, true, true, true]]);
    const curiosity = card('Distorted Curiosity', who);
    const cheap = board(who, { [who + 'Hand']: [curiosity], [who + 'Battlefield']: [card('Island', who)], playerCounters: { [a]: { poison: 3 } } });
    const drew = drain(act(cheap, who, { type: 'CAST_SPELL', cardId: curiosity.instanceId }));
    expect([drew[who + 'Hand'].length, names(drew[who + 'Graveyard'])]).toEqual([2, ['Distorted Curiosity']]);
    const dear = drain(act({ ...cheap, playerCounters: {} }, who, { type: 'CAST_SPELL', cardId: curiosity.instanceId }));
    expect(names(dear[who + 'Hand'])).toEqual(['Distorted Curiosity']);
    const rat = card('Chittering Skitterling', who), ornithopter = card('Ornithopter', who), elves = card('Llanowar Elves', who);
    const sk = board(who, { [who + 'Battlefield']: [rat, ornithopter, elves], playerCounters: { [a]: { poison: 3 } } });
    const ability = compileAbilities(rat)[0];
    const once = drain(act(sk, who, { type: 'ACTIVATE_ABILITY', cardId: rat.instanceId, abilityId: ability.id }));
    expect([once[who + 'Hand'].length, once[who + 'Graveyard'].length]).toEqual([1, 1]);
    const twice = drain(act(once, who, { type: 'ACTIVATE_ABILITY', cardId: rat.instanceId, abilityId: ability.id }));
    expect([twice[who + 'Hand'].length, twice[who + 'Graveyard'].length]).toEqual([1, 1]);
    const refused = drain(act({ ...sk, playerCounters: { [a]: { poison: 2 } } }, who, { type: 'ACTIVATE_ABILITY', cardId: rat.instanceId, abilityId: ability.id }));
    expect([refused[who + 'Hand'].length, refused[who + 'Graveyard'].length]).toEqual([0, 0]);
  });
});

describe('Proliferate after another effect, and X times (EDHREC cluster 558)', () => {
  const counted = (s, c) => { const k = Object.keys(s).find(z => z.endsWith('Battlefield') && s[z].some(x => x.instanceId === c.instanceId)); return k ? s[k].find(x => x.instanceId === c.instanceId).counters : null; };

  it('reads each proliferate: X times with the spell’s X or a count, after a counter, a tap or a return, behind a mana value, and twice', () => {
    const effects = (n, i = 0) => compileAbilities(card(n, 'ai'))[i].effects.map(e => [e.kind, e.times ?? null, e.xFrom?.kind ?? null]);
    expect(effects('Expansion Algorithm')).toEqual([['proliferate', 'X', 'spellX']]);
    expect(effects('Fuel for the Cause')).toEqual([['counterSpell', null, null], ['proliferate', null, null]]);
    expect(effects('Mesmerizing Dose', 1)).toEqual([['tapHost', null, null], ['proliferate', null, null]]);
    expect(effects('Roalesk, Apex Hybrid', 2)).toEqual([['proliferate', null, null], ['proliferate', null, null]]);
    expect(effects('Tam, the Possibility', 1)).toEqual([['proliferate', 'X', 'planeswalkerTypesAmong']]);
    expect(compileAbilities(card('Carnivorous Canopy', 'ai'))[0].effects[1]).toMatchObject({ kind: 'conditional', condition: { kind: 'targetManaValue', max: 3 }, then: [{ kind: 'proliferate' }] });
    expect(compiledSpellEffects(card('Vat Emergence', 'ai'))[0].effects.map(e => e.kind)).toEqual(['graveyardReturn', 'proliferate']);
  });

  it.each(ENGINE)('%s: Expansion Algorithm proliferates X times — its own creature’s counter and a poisoned opponent’s, X times over', who => {
    const foe = foeOf(who), spell = card('Expansion Algorithm', who, { xValue: 2 }), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } });
    const s = board(who, { [who + 'Hand']: [spell], [who + 'Battlefield']: [bears, ...lands(who, 'Island', 4)], playerCounters: { [foe]: { poison: 3 } } });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId, xValue: 2 }));
    expect([counted(done, bears)['+1/+1'], poison(done, foe), fallback(done)]).toEqual([3, 5, false]);
  });

  it.each(ENGINE)('%s: Fuel for the Cause counters the spell, then proliferates; Carnivorous Canopy proliferates only for a target of mana value 3 or less', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } }), fuel = card('Fuel for the Cause', who);
    const item = { instanceId: 'stack_div', controller: foe, card: card('Divination', foe) };
    const s = board(who, { stack: [item], [who + 'Hand']: [fuel], [who + 'Battlefield']: [bears, ...lands(who, 'Island', 4)] });
    const countered = drain(act(s, who, { type: 'CAST_SPELL', cardId: fuel.instanceId, targetCardId: 'stack_div' }));
    expect([names(countered[foe + 'Graveyard']), countered[foe + 'Hand'].length, counted(countered, bears)['+1/+1'], fallback(countered)]).toEqual([['Divination'], 0, 2, false]);
    const canopy = () => card('Carnivorous Canopy', who);
    const aim = target => { const c = canopy(); return drain(act(board(who, { [who + 'Hand']: [c], [who + 'Battlefield']: [bears, ...lands(who, 'Forest', 3)], [foe + 'Battlefield']: [target] }), who, { type: 'CAST_SPELL', cardId: c.instanceId, targetCardId: target.instanceId })); };
    const thopter = aim(card('Ornithopter', foe)), angel = aim(card('Serra Angel', foe));
    expect([names(thopter[foe + 'Graveyard']), counted(thopter, bears)['+1/+1'], names(angel[foe + 'Graveyard']), counted(angel, bears)['+1/+1']]).toEqual([['Ornithopter'], 2, ['Serra Angel'], 1]);
  });

  it.each(ENGINE)('%s: Spread the Sickness and Wanderer’s Strike remove their target, then proliferate — no removal entry drops the second half', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } });
    const cast = (name, lands) => { const spell = card(name, who), target = card('Hill Giant', foe);
      return drain(act(board(who, { [who + 'Hand']: [spell], [who + 'Battlefield']: [bears, ...lands], [foe + 'Battlefield']: [target], playerCounters: { [foe]: { poison: 2 } } }),
        who, { type: 'CAST_SPELL', cardId: spell.instanceId, targetCardId: target.instanceId })); };
    const sickness = cast('Spread the Sickness', lands(who, 'Swamp', 5)), strike = cast("Wanderer's Strike", lands(who, 'Plains', 5));
    expect([names(sickness[foe + 'Graveyard']), counted(sickness, bears)['+1/+1'], poison(sickness, foe), fallback(sickness)]).toEqual([['Hill Giant'], 2, 3, false]);
    expect([names(strike[foe + 'Exile']), counted(strike, bears)['+1/+1'], poison(strike, foe), fallback(strike)]).toEqual([['Hill Giant'], 2, 3, false]);
  });

  it.each(ENGINE)('%s: Vat Emergence puts a creature card from an opponent’s graveyard onto the battlefield, then proliferates; Roalesk proliferates twice as it dies', who => {
    const foe = foeOf(who), dead = card('Craw Wurm', foe), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } }), vat = card('Vat Emergence', who);
    const s = board(who, { [who + 'Hand']: [vat], [who + 'Battlefield']: [bears, ...lands(who, 'Swamp', 5)], [foe + 'Graveyard']: [dead] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: vat.instanceId, targetCardId: dead.instanceId }));
    expect([names(done[who + 'Battlefield']).includes('Craw Wurm'), done[foe + 'Graveyard'].length, counted(done, bears)['+1/+1'], fallback(done)]).toEqual([true, 0, 2, false]);
    const roalesk = card('Roalesk, Apex Hybrid', who);
    const t = board(who, { [who + 'Battlefield']: [roalesk, bears], playerCounters: { [foe]: { poison: 1 } } });
    const died = drain(applyMutations(t, [{ type: 'MOVE_CARD', cardId: roalesk.instanceId, to: 'graveyard', destroy: true }], who, ctx));
    expect([counted(died, bears)['+1/+1'], poison(died, foe), fallback(died)]).toEqual([3, 3, false]);
  });

  it.each(ENGINE)('%s: Mesmerizing Dose taps the creature it enchants, then proliferates; Tam proliferates once for each planeswalker type its controller has', who => {
    const foe = foeOf(who), target = card('Hill Giant', foe), jace = card('Jace Beleren', who, { counters: { loyalty: 3 } }), garruk = card('Garruk Wildspeaker', who, { counters: { loyalty: 3 } });
    const dose = card('Mesmerizing Dose', who);
    const s = board(who, { [who + 'Hand']: [dose], [who + 'Battlefield']: [jace, ...lands(who, 'Island', 3)], [foe + 'Battlefield']: [target] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: dose.instanceId, targetCardId: target.instanceId }));
    expect([done[foe + 'Battlefield'].find(c => c.instanceId === target.instanceId).tapped, counted(done, jace).loyalty, fallback(done)]).toEqual([true, 4, false]);
    const tam = card('Tam, the Possibility', who);
    const t = board(who, { [who + 'Battlefield']: [tam, jace, garruk, ...['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].map(n => card(n, who))] });
    const ability = compileAbilities(tam).find(a => a.kind === 'activated');
    const grown = drain(act(t, who, { type: 'ACTIVATE_ABILITY', cardId: tam.instanceId, abilityId: ability.id }));
    expect([counted(grown, jace).loyalty, counted(grown, garruk).loyalty, fallback(grown)]).toEqual([5, 5, false]);
  });

  it('the human casts Expansion Algorithm for X=2 and is asked twice what to proliferate; their own picks are the ones that grow', () => {
    const spell = card('Expansion Algorithm', 'player', { xValue: 2 }), bears = card('Grizzly Bears', 'player', { counters: { '+1/+1': 1 } }), foeBears = card('Grizzly Bears', 'ai', { counters: { '+1/+1': 1 } });
    const s = board('player', { seats: humanSeats, playerHand: [spell], playerBattlefield: [bears, ...lands('player', 'Island', 4)], aiBattlefield: [foeBears] });
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: spell.instanceId, xValue: 2 }));
    expect([asked.pendingResolutionChoice?.resumeKey, asked.pendingResolutionChoice?.who, names(asked.pendingResolutionChoice?.cards)]).toEqual(['proliferate', 'player', ['Grizzly Bears', 'Grizzly Bears']]);
    const again = drain(answerResolutionChoice(asked, [bears.instanceId], ctx));
    expect([again.pendingResolutionChoice?.resumeKey, counted(again, bears)['+1/+1']]).toEqual(['proliferate', 2]);
    const done = drain(answerResolutionChoice(again, [bears.instanceId], ctx));
    expect([counted(done, bears)['+1/+1'], counted(done, foeBears)['+1/+1'], done.pendingResolutionChoice ?? null, fallback(done)]).toEqual([3, 1, null, false]);
  });
});

describe('Infect leftovers (EDHREC cluster 558)', () => {
  it.each(ENGINE)('%s: Corpse Cur returns a creature card with infect from its controller’s graveyard, never one without; Viridian Betrayers has infect while an opponent is poisoned', who => {
    const foe = foeOf(who), myr = card('Plague Myr', who), bears = card('Grizzly Bears', who), cur = card('Corpse Cur', who);
    const s = board(who, { [who + 'Hand']: [cur], [who + 'Graveyard']: [bears, myr] });
    const done = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: cur.instanceId, to: 'battlefield' }], who, ctx));
    expect([names(done[who + 'Hand']), names(done[who + 'Graveyard']), fallback(done)]).toEqual([['Plague Myr'], ['Grizzly Bears'], false]);
    const none = drain(applyMutations({ ...s, [who + 'Graveyard']: [bears] }, [{ type: 'MOVE_CARD', cardId: cur.instanceId, to: 'battlefield' }], who, ctx));
    expect([none[who + 'Hand'], names(none[who + 'Graveyard'])]).toEqual([[], ['Grizzly Bears']]);
    const betrayers = card('Viridian Betrayers', who);
    const t = board(who, { [who + 'Battlefield']: [betrayers], playerCounters: { [foe]: { poison: 1 } } });
    const hit = combatHit(t, who, foe, [betrayers]);
    expect([poison(hit, foe), hit[foe + 'Life']]).toEqual([4, 40]);
    const clean = combatHit(board(who, { [who + 'Battlefield']: [betrayers] }), who, foe, [betrayers]);
    expect([poison(clean, foe), clean[foe + 'Life']]).toEqual([0, 37]);
  });

  it('the human’s Corpse Cur asks which infect card to return, and only those are offered', () => {
    const myr = card('Plague Myr', 'player'), bears = card('Grizzly Bears', 'player'), cur = card('Corpse Cur', 'player');
    const s = board('player', { seats: humanSeats, playerHand: [cur], playerGraveyard: [bears, myr] });
    const asked = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: cur.instanceId, to: 'battlefield' }], 'player', ctx));
    expect(asked.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Corpse Cur' });
    const item = asked.stack.find(i => i.instanceId === asked.pendingZoneTarget.stackItemId);
    expect(zoneTargetCandidates(asked, announcedTriggerSpec(item), 'player').map(c => c.name)).toEqual(['Plague Myr']);
    const may = drain(chooseZoneTriggerTarget(asked, myr.instanceId));
    expect([may.pendingResolutionChoice?.resumeKey, may.pendingResolutionChoice?.labels]).toEqual(['graveyardReturn', ['Return Plague Myr', 'Do not return']]);
    const done = drain(answerResolutionChoice(may, 0, ctx));
    expect([names(done.playerHand), names(done.playerGraveyard), done.pendingZoneTarget ?? null, fallback(done)]).toEqual([['Plague Myr'], ['Grizzly Bears'], null, false]);
  });
});
