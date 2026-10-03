import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-summons-273.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { attackTaxFor, computeStatics } from '../statics';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { progressPhase } from '../../services/gameEngine';
import { isEliminated } from '../seats';
import { hasKeywordWithStatics, normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_su_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 24 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
// The chapter N trigger: N−1 lore counters, then one more.
const chapter = (s, who, saga, n) => drain(applyMutations({ ...s, [who + 'Battlefield']: s[who + 'Battlefield'].map(c => c.instanceId === saga.instanceId ? { ...c, counters: { lore: n - 1 } } : c) },
  [{ type: 'ADD_COUNTER', cardId: saga.instanceId, counterType: 'lore', amount: 1 }], who, { forceStackTriggers: true }));
const chapterEffects = (name, n) => compileAbilities(card(name, 'ai')).filter(a => a.kind === 'triggered')[n - 1]?.effects;

describe('the reads (EDHREC cluster 273)', () => {
  it('reads the summons', () => {
    expect(chapterEffects('Summon: Bahamut', 4)).toMatchObject([{ kind: 'damage', target: 'each opponent', xFrom: { metric: 'totalMv', excludeSelf: true } }]);
    expect(chapterEffects('Summon: Knights of Round', 5)).toMatchObject([{ kind: 'massPump' }, { kind: 'counter', counterType: 'indestructible', target: 'each other creature you control' }]);
    expect(chapterEffects('Summon: Yojimbo', 2)).toMatchObject([{ kind: 'attackTaxUntilNextTurn', amount: 2 }]);
    expect(chapterEffects('Summon: Yojimbo', 4)).toMatchObject([{ kind: 'token', amount: 'X', xFrom: { metric: 'opponentsControlling', minPower: 4 } }]);
    expect(chapterEffects('Summon: Primal Odin', 2)).toMatchObject([{ kind: 'gainSelfAbility' }]);
    expect(chapterEffects('Summon: Brynhildr', 2)).toMatchObject([{ kind: 'nextCastDelayed', filter: 'creature', effect: 'haste' }]);
    expect(chapterEffects('Summon: G.F. Cerberus', 3)).toMatchObject([{ kind: 'nextCastDelayed', effect: 'copy', times: 2, mayRetarget: true }]);
    expect(chapterEffects('Summon: Esper Ramuh', 1)).toMatchObject([{ kind: 'damage', target: 'target creature an opponent controls' }]);
    expect(chapterEffects('Summon: Valefor', 2)).toMatchObject([{ kind: 'tapTarget', targetMin: 0 }, { kind: 'counter', counterType: 'stun' }]);
    expect(chapterEffects('Summon: Anima', 4)).toMatchObject([{ kind: 'opponentSequence', sacrificeType: 'creature', discard: 0, lifeLoss: 3 }]);
  });
});

describe('Summon: Bahamut and Summon: Knights of Round (EDHREC cluster 273)', () => {
  it.each(ENGINE)('%s: Mega Flare deals the other permanents\' total mana value to each opponent; Ultimate End pumps and shields the others', who => {
    const bahamut = card('Summon: Bahamut', who), angel = card('Serra Angel', who), ring = card('Sol Ring', who), forest = card('Forest', who);
    const s = board(who, { [who + 'Battlefield']: [bahamut, angel, ring, forest] });
    const flared = chapter(s, who, bahamut, 4);
    // Serra Angel 5 + Sol Ring 1 + Forest 0: 6 to each opponent, none to its controller.
    SEATS.filter(x => x !== who).forEach(x => expect(flared[x + 'Life']).toBe(34));
    expect(flared[who + 'Life']).toBe(40);
    const knights = card('Summon: Knights of Round', who), bears = card('Grizzly Bears', who);
    const k = board(who, { [who + 'Battlefield']: [knights, bears] });
    const ended = chapter(k, who, knights, 5);
    const pumped = live(ended, bears.instanceId);
    expect(normalizeCounters(pumped).indestructible).toBe(1);
    expect(hasKeywordWithStatics(pumped, 'indestructible', computeStatics(ended))).toBe(true);
  });
});

describe('Summon: Yojimbo (EDHREC cluster 273)', () => {
  it.each(ENGINE)('%s: until its next turn creatures pay {2} to attack it; then Treasures for each opponent with a 4-power creature', who => {
    const foe = foeOf(who), yojimbo = card('Summon: Yojimbo', who);
    const s = board(who, { [who + 'Battlefield']: [yojimbo], [foe + 'Battlefield']: [card('Serra Angel', foe)] });
    const taxed = chapter(s, who, yojimbo, 2);
    expect(attackTaxFor(taxed, who)).toBe(2);
    expect(attackTaxFor(taxed, foe)).toBe(0);
    // The tax lapses as its controller's next turn begins.
    let t = { ...taxed, activePlayer: SEATS[(SEATS.indexOf(who) + SEATS.length - 1) % SEATS.length], currentPhase: 'cleanup' };
    for (let i = 0; i < 3 && t.activePlayer !== who; i++) t = progressPhase(t);
    expect(t.activePlayer).toBe(who);
    expect(attackTaxFor(t, who)).toBe(0);
    const treasures = chapter(s, who, yojimbo, 4);
    expect(treasures[who + 'Battlefield'].filter(c => c.isToken && /Treasure/.test(c.name))).toHaveLength(1);
  });
});

describe('Summon: Primal Odin (EDHREC cluster 273)', () => {
  it.each(ENGINE)('%s: Zantetsuken — its combat damage to a player makes that player lose the game', who => {
    const foe = foeOf(who), odin = card('Summon: Primal Odin', who);
    const s = board(who, { [who + 'Battlefield']: [odin] });
    const gained = chapter(s, who, odin, 2);
    expect(live(gained, odin.instanceId).rulesText.split('\n').at(-1)).toBe('Whenever this creature deals combat damage to a player, that player loses the game.');
    const attacked = { ...gained, currentPhase: 'declareBlockers', blocksDeclared: true,
      [who + 'Battlefield']: gained[who + 'Battlefield'].map(c => c.instanceId === odin.instanceId ? { ...c, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: [] } : c) };
    const hit = drain(resolveCombatDamageStep(finishBlockDeclarations(attacked)));
    expect(isEliminated(hit, foe)).toBe(true);
    expect(SEATS.filter(x => x !== foe).every(x => !isEliminated(hit, x))).toBe(true);
  });

  it('the gained ability is the object\'s: a returned Odin has its printed text again', () => {
    const odin = card('Summon: Primal Odin', 'ai2');
    const gained = chapter(board('ai2', { ai2Battlefield: [odin] }), 'ai2', odin, 2);
    const bounced = applyMutations(gained, [{ type: 'MOVE_CARD', cardId: odin.instanceId, to: 'hand' }], 'ai2');
    expect(bounced.ai2Hand.find(c => c.instanceId === odin.instanceId).rulesText).toBe(odin.rulesText);
  });
});

describe('the smaller summons (EDHREC cluster 273)', () => {
  it.each(ENGINE)("%s: Brynhildr's haste, Cerberus's two copies, Esper Ramuh's bolt, Valefor's stun and Anima's edict", who => {
    const foe = foeOf(who);
    // Brynhildr II: the next creature spell has haste.
    const bryn = card('Summon: Brynhildr', who), bears = card('Grizzly Bears', who);
    const b = chapter(board(who, { [who + 'Battlefield']: [bryn], [who + 'Hand']: [bears], [who + 'ManaPool']: pool({ G: 1, C: 1 }) }), who, bryn, 2);
    const hasty = drain(act(b, who, { type: 'CAST_SPELL', cardId: bears.instanceId }));
    expect(hasKeywordWithStatics(live(hasty, bears.instanceId), 'haste', computeStatics(hasty)) || live(hasty, bears.instanceId)?.haste).toBeTruthy();
    // Cerberus III: the next Lightning Bolt is copied twice.
    const cerb = card('Summon: G.F. Cerberus', who), bolt = card('Lightning Bolt', who);
    const c = chapter(board(who, { [who + 'Battlefield']: [cerb], [who + 'Hand']: [bolt], [who + 'ManaPool']: pool({ R: 1 }) }), who, cerb, 3);
    const tripled = drain(act(c, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: foe }));
    expect(SEATS.filter(x => x !== who).reduce((n, x) => n + (40 - tripled[x + 'Life']), 0)).toBe(9);
    // Esper Ramuh I: damage equal to its controller's noncreature, nonland graveyard cards.
    const ramuh = card('Summon: Esper Ramuh', who), angel = card('Serra Angel', foe);
    const r = board(who, { [who + 'Battlefield']: [ramuh], [foe + 'Battlefield']: [angel], [who + 'Graveyard']: [card('Lightning Bolt', who), card('Divination', who), card('Opt', who), card('Sol Ring', who), card('Grizzly Bears', who), card('Forest', who)] });
    const judged = chapter(r, who, ramuh, 1);
    expect(live(judged, angel.instanceId)).toBeFalsy();
    // Valefor II: up to one target — the engine seat taps and stuns an opposing creature.
    const valefor = card('Summon: Valefor', who), giant = card('Hill Giant', foe);
    const v = chapter(board(who, { [who + 'Battlefield']: [valefor], [foe + 'Battlefield']: [giant] }), who, valefor, 2);
    expect(live(v, giant.instanceId)).toMatchObject({ tapped: true });
    expect(normalizeCounters(live(v, giant.instanceId)).stun).toBe(1);
    // Anima IV: each opponent sacrifices a creature and loses 3 life.
    const anima = card('Summon: Anima', who), elves = card('Llanowar Elves', foe);
    const a = chapter(board(who, { [who + 'Battlefield']: [anima], [foe + 'Battlefield']: [elves] }), who, anima, 4);
    expect(live(a, elves.instanceId)).toBeFalsy();
    SEATS.filter(x => x !== who).forEach(x => expect(a[x + 'Life']).toBe(37));
  });
});
