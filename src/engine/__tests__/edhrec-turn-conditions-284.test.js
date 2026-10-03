import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-turn-conditions-284.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers, fireUpkeepEndTriggers } from '../mutations';
import { findPermanent } from '../seats';
import { recordLoyaltyActivation } from '../planeswalkers';
import { computeStatics } from '../statics';
import { blockPairError } from '../../services/combat';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
// The triggers that begin a step, for the seat whose turn it is.
const step = (s, phase, active) => drain(beginPhaseTriggers({ ...s, currentPhase: phase, activePlayer: active, priorityPlayer: active, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const tokens = (s, who, re) => s[who + 'Battlefield'].filter(c => c.isToken && re.test(`${c.name} ${c.typeLine}`));
const trigger = name => compileAbilities(card(name, 'ai')).filter(a => a.kind === 'triggered');

describe('the reads (EDHREC cluster 284)', () => {
  it('reads the intervening conditions and the turn counts', () => {
    const cond = name => trigger(name).map(a => a.interveningIf?.condition).filter(Boolean);
    expect(cond('Jadar, Ghoulcaller of Nephalia')).toEqual(['noKeywordCreatures']);
    expect(cond('Lunar Convocation')).toContain('lifeGainedAndLost');
    expect(cond('The Chain Veil')).toEqual(['noLoyaltyActivated']);
    expect(cond('Éowyn, Shieldmaiden')).toEqual(['typeEnteredThisTurn']);
    expect(cond('High Score')).toEqual(['greatestPower']);
    expect(cond('Luminarch Ascension')).toEqual(['noLifeLost']);
    expect(cond('Scytheclaw Raptor')).toEqual(['notSubjectTurn']);
    expect(cond('Glimmervoid')).toEqual(['noneControlled']);
    expect(cond('Helix Pinnacle')).toEqual(['sourceCounters']);
    expect(cond('The Raven Man')).toEqual(['anyDiscard']);
    expect(cond("Liliana's Contract")).toEqual(['distinctNamedType']);
    expect(trigger('Gadrak, the Crown-Scourge')[0].effects[0]).toMatchObject({ kind: 'token', subtype: 'Treasure', xFrom: { kind: 'nontokenCreaturesDiedThisTurn' } });
    expect(trigger('Gyome, Master Chef')[0].effects[0]).toMatchObject({ kind: 'token', subtype: 'Food', xFrom: { kind: 'nontokenCreaturesEnteredThisTurn' } });
    expect(compileAbilities(card('Gyome, Master Chef', 'ai')).find(a => a.kind === 'activated').effects.map(e => e.kind)).toEqual(['targetGrant', 'tapIt']);
    expect(compileAbilities(card('Luminarch Ascension', 'ai')).find(a => a.kind === 'activated').activationCondition).toEqual({ kind: 'sourceCountersAtLeast', counterType: 'quest', min: 4 });
    expect(trigger('The Raven Man')[0].effects[0]).toMatchObject({ kind: 'token', subtype: 'Bird', rulesText: "Flying\nThis token can't block." });
  });
});

describe('decayed (EDHREC cluster 284)', () => {
  it.each(ENGINE)("%s: Jadar's Zombie can't block, and is sacrificed at end of combat after it attacks", who => {
    const foe = foeOf(who), jadar = card('Jadar, Ghoulcaller of Nephalia', who);
    const made = step(board(who, { [who + 'Battlefield']: [jadar] }), 'end', who);
    const zombie = tokens(made, who, /Zombie/)[0];
    const attacker = card('Grizzly Bears', foe, { attacking: true, tapped: true, attackingPlayer: who, blockedBy: [] });
    expect(blockPairError(attacker, zombie, computeStatics(made))).toMatch(/can't block/);
    const ready = { ...made, [who + 'Battlefield']: made[who + 'Battlefield'].map(c => c.instanceId === zombie.instanceId ? { ...c, summoningSickness: false } : c) };
    const swung = drain(act({ ...ready, currentPhase: 'declareAttackers', activePlayer: who, priorityPlayer: who }, who,
      { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: zombie.instanceId, target: foe }] }));
    expect(on(swung, zombie.instanceId)?.attacking).toBe(true);
    const after = step(swung, 'endCombat', who);
    expect(on(after, zombie.instanceId)).toBeFalsy();
  });
});

describe('end steps (EDHREC cluster 284)', () => {
  it.each(ENGINE)('%s: Jadar, Lunar Convocation, Gadrak, Glimmervoid and The Raven Man', who => {
    const foe = foeOf(who), jadar = card('Jadar, Ghoulcaller of Nephalia', who);
    // Jadar: a decayed Zombie when there is none, not when there is one.
    const first = step(board(who, { [who + 'Battlefield']: [jadar] }), 'end', who);
    expect(tokens(first, who, /Zombie/)).toHaveLength(1);
    expect(tokens(step(first, 'end', who), who, /Zombie/)).toHaveLength(1);
    // Lunar Convocation: a Bat when the seat both gained and lost life this turn.
    const lunar = card('Lunar Convocation', who);
    const gained = applyMutations(board(who, { [who + 'Battlefield']: [lunar] }), [{ type: 'CHANGE_LIFE', target: who, amount: 2 }], who, {});
    expect(tokens(step(gained, 'end', who), who, /Bat/)).toHaveLength(0);
    const both = applyMutations(gained, [{ type: 'CHANGE_LIFE', target: who, amount: -1 }], who, {});
    expect(tokens(step(both, 'end', who), who, /Bat/)).toHaveLength(1);
    // Gadrak: a Treasure for each nontoken creature that died this turn.
    const gadrak = card('Gadrak, the Crown-Scourge', who), bears = card('Grizzly Bears', foe), giant = card('Hill Giant', who);
    let g = board(who, { [who + 'Battlefield']: [gadrak, giant], [foe + 'Battlefield']: [bears] });
    g = applyMutations(g, [{ type: 'CREATE_TOKEN', controller: foe, token: { name: 'Goblin', typeLine: 'Token Creature — Goblin', power: 1, toughness: 1, color: 'red' } }], foe, {});
    const goblin = g[foe + 'Battlefield'].find(c => c.isToken);
    g = drain(applyMutations(g, [bears, giant, goblin].filter(Boolean).map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', destroy: true })), who, { forceStackTriggers: true }));
    expect(tokens(step(g, 'end', who), who, /Treasure/)).toHaveLength(2);
    // Glimmervoid: sacrificed at the end step with no artifacts, kept with one.
    const glimmer = card('Glimmervoid', who), ring = card('Sol Ring', who);
    expect(on(step(board(who, { [who + 'Battlefield']: [glimmer] }), 'end', who), glimmer.instanceId)).toBeFalsy();
    expect(on(step(board(who, { [who + 'Battlefield']: [glimmer, ring] }), 'end', who), glimmer.instanceId)).toBeTruthy();
    // The Raven Man: a Bird that can't block, once a player discarded this turn.
    const raven = card('The Raven Man', who), discarded = card('Island', foe);
    const r0 = board(who, { [who + 'Battlefield']: [raven], [foe + 'Hand']: [discarded] });
    expect(tokens(step(r0, 'end', who), who, /Bird/)).toHaveLength(0);
    const r1 = applyMutations(r0, [{ type: 'DISCARD', controller: foe, amount: 1 }], foe, {});
    const birds = tokens(step(r1, 'end', who), who, /Bird/);
    expect(birds).toHaveLength(1);
    expect(birds[0].rulesText).toMatch(/can't block/);
  });

  it.each(ENGINE)('%s: Gyome, High Score, The Chain Veil and Luminarch Ascension', who => {
    const foe = foeOf(who), gyome = card('Gyome, Master Chef', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    // Gyome: a Food for each nontoken creature that entered under the seat's control this turn.
    let s = board(who, { [who + 'Battlefield']: [gyome], [who + 'Hand']: [bears, giant], [who + 'ManaPool']: pool({ G: 2, R: 2, C: 4 }) });
    s = drain(act(s, who, { type: 'CAST_SPELL', cardId: bears.instanceId }));
    s = drain(act(s, who, { type: 'CAST_SPELL', cardId: giant.instanceId }));
    s = applyMutations(s, [{ type: 'CREATE_TOKEN', controller: who, token: { name: 'Goblin', typeLine: 'Token Creature — Goblin', power: 1, toughness: 1, color: 'red' } }], who, {});
    expect(tokens(step(s, 'end', who), who, /Food/)).toHaveLength(2);
    // Gyome's "Target creature gains indestructible until end of turn. Tap it."
    const withFood = step(s, 'end', who);
    const food = tokens(withFood, who, /Food/)[0];
    const ability = compileAbilities(gyome).find(a => a.kind === 'activated');
    const tapped = drain(act({ ...withFood, currentPhase: 'main2', [who + 'ManaPool']: pool({ C: 1 }) }, who,
      { type: 'ACTIVATE_ABILITY', cardId: gyome.instanceId, abilityId: ability.id, targetCardId: bears.instanceId, sacrificeIds: [food.instanceId] }));
    expect(on(tapped, bears.instanceId)).toMatchObject({ tapped: true });
    expect(on(tapped, bears.instanceId).tempGrants).toContain('indestructible');
    // High Score: a card when the seat controls the greatest power.
    const score = card('High Score', who), wurm = card('Craw Wurm', who), angel = card('Serra Angel', foe);
    const h0 = board(who, { [who + 'Battlefield']: [score, wurm], [foe + 'Battlefield']: [angel] });
    expect(step(h0, 'end', who)[who + 'Hand']).toHaveLength(1);
    const h1 = board(who, { [who + 'Battlefield']: [score, card('Grizzly Bears', who)], [foe + 'Battlefield']: [angel] });
    expect(step(h1, 'end', who)[who + 'Hand']).toHaveLength(0);
    // The Chain Veil: 2 life lost without a loyalty activation this turn.
    const veil = card('The Chain Veil', who);
    const v0 = board(who, { [who + 'Battlefield']: [veil] });
    expect(step(v0, 'end', who)[who + 'Life']).toBe(38);
    expect(step(recordLoyaltyActivation(v0, who), 'end', who)[who + 'Life']).toBe(40);
    // Luminarch Ascension: a quest counter at each opponent's end step if the seat lost no life; its Angel at four.
    const asc = card('Luminarch Ascension', who, { counters: { quest: 3 } });
    const a0 = board(foe, { [who + 'Battlefield']: [asc] });
    const a1 = step(a0, 'end', foe);
    expect(on(a1, asc.instanceId).counters.quest).toBe(4);
    const hurt = applyMutations(a0, [{ type: 'CHANGE_LIFE', target: who, amount: -1 }], foe, {});
    expect(on(step(hurt, 'end', foe), asc.instanceId).counters.quest).toBe(3);
    const angelAbility = compileAbilities(asc).find(a => a.kind === 'activated');
    const made = drain(act({ ...a1, activePlayer: who, priorityPlayer: who, currentPhase: 'main1', [who + 'ManaPool']: pool({ W: 1, C: 1 }) }, who,
      { type: 'ACTIVATE_ABILITY', cardId: asc.instanceId, abilityId: angelAbility.id }));
    expect(tokens(made, who, /Angel/)).toHaveLength(1);
    const early = drain(act({ ...a0, activePlayer: who, priorityPlayer: who, currentPhase: 'main1', [who + 'ManaPool']: pool({ W: 1, C: 1 }) }, who,
      { type: 'ACTIVATE_ABILITY', cardId: asc.instanceId, abilityId: angelAbility.id }));
    expect(tokens(early, who, /Angel/)).toHaveLength(0);
  });
});

describe('combat, upkeeps and other turns (EDHREC cluster 284)', () => {
  it.each(ENGINE)("%s: Éowyn, Scytheclaw Raptor and March of the World Ooze, Tataru Taru, Bandit's Talent, Helix Pinnacle and Liliana's Contract", who => {
    const foe = foeOf(who), eowyn = card('Éowyn, Shieldmaiden', who), inspector = card('Thraben Inspector', who);
    // Éowyn: two Knights at combat once another Human entered this turn.
    const e0 = board(who, { [who + 'Battlefield']: [eowyn], [who + 'Hand']: [inspector], [who + 'ManaPool']: pool({ W: 1 }) });
    expect(tokens(step(e0, 'beginCombat', who), who, /Knight/)).toHaveLength(0);
    const e1 = drain(act(e0, who, { type: 'CAST_SPELL', cardId: inspector.instanceId }));
    expect(tokens(step(e1, 'beginCombat', who), who, /Knight/)).toHaveLength(2);
    // An opponent's spell on the seat's turn: Scytheclaw Raptor's 4 damage and an Elephant.
    const raptor = card('Scytheclaw Raptor', who), ooze = card('March of the World Ooze', who), bolt = card('Lightning Bolt', foe);
    const c0 = board(who, { [who + 'Battlefield']: [raptor, ooze], [foe + 'Hand']: [bolt], [foe + 'ManaPool']: pool({ R: 1 }), priorityPlayer: foe });
    const cast = drain(act(c0, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: who }));
    expect(cast[foe + 'Life']).toBe(36);
    expect(tokens(cast, who, /Elephant/)).toHaveLength(1);
    // On the opponent's own turn, neither.
    const own = drain(act({ ...c0, activePlayer: foe, priorityPlayer: foe }, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: who }));
    expect(own[foe + 'Life']).toBe(40);
    expect(tokens(own, who, /Elephant/)).toHaveLength(0);
    // Tataru Taru: a tapped Treasure when an opponent draws on the seat's turn — once a turn.
    const tataru = card('Tataru Taru', who);
    const d0 = board(who, { [who + 'Battlefield']: [tataru] });
    const d1 = drain(applyMutations(d0, [{ type: 'DRAW_CARDS', controller: foe, amount: 1 }], who, { forceStackTriggers: true }));
    const d2 = drain(applyMutations(d1, [{ type: 'DRAW_CARDS', controller: foe, amount: 1 }], who, { forceStackTriggers: true }));
    expect(tokens(d2, who, /Treasure/)).toHaveLength(1);
    expect(tokens(d2, who, /Treasure/)[0].tapped).toBe(true);
    // Bandit's Talent at level 3: an opponent with one card loses 2 at their upkeep, and the seat draws an extra card for them.
    const talent = card("Bandit's Talent", who, { classLevel: 3 });
    const b0 = board(who, { [who + 'Battlefield']: [talent], [foe + 'Hand']: [card('Island', foe)] });
    const others = SEATS.filter(s => s !== who && s !== foe);
    const b1 = { ...b0, ...Object.fromEntries(others.map(s => [s + 'Hand', Array.from({ length: 4 }, () => card('Island', s))])) };
    expect(step(b1, 'upkeep', foe)[foe + 'Life']).toBe(38);
    const handBefore = b1[who + 'Hand'].length;
    const drew = drain(fireUpkeepEndTriggers({ ...b1, currentPhase: 'draw', activePlayer: who, priorityPlayer: who, stack: [] }, 'drawStep', who, { forceStackTriggers: true }).state);
    expect(drew[who + 'Hand']).toHaveLength(handBefore + 1);
    // Helix Pinnacle at 100 tower counters, and Liliana's Contract with four Demons of different names: the seat wins.
    const helix = card('Helix Pinnacle', who, { counters: { tower: 100 } });
    const won = step(board(who, { [who + 'Battlefield']: [helix] }), 'upkeep', who);
    expect(won.gameOver).toMatchObject({ over: true, winner: who });
    const contract = card("Liliana's Contract", who);
    const demons = ['Desecration Demon', 'Bloodgift Demon', 'Reaper from the Abyss', 'Reiver Demon'].map(n => card(n, who));
    const three = step(board(who, { [who + 'Battlefield']: [contract, ...demons.slice(0, 3)] }), 'upkeep', who);
    expect(three.gameOver?.over).toBeFalsy();
    const four = step(board(who, { [who + 'Battlefield']: [contract, ...demons] }), 'upkeep', who);
    expect(four.gameOver).toMatchObject({ over: true, winner: who });
  });
});
