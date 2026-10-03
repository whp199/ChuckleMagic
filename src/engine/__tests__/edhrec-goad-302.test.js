import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-goad-302.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { goadersOf } from '../goad';
import { computeStatics } from '../statics';
import { replaceDamageAmount } from '../replacements';
import { turnOrdinal } from '../phases';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_gd_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield']).find(x => x.instanceId === c.instanceId);

describe('the reads (EDHREC cluster 302)', () => {
  const effectsOf = (name, re) => compileAbilities(card(name, 'ai')).find(a => re.test(a.kind) || re.test(a.raw || '') || re.test(a.trigger || '')).effects;
  it('reads the goads', () => {
    expect(effectsOf('Geode Rager', /land you control enters/)).toMatchObject([{ kind: 'goad', targetPlayer: true }]);
    expect(effectsOf('Alela, Cunning Conqueror', /Faeries/)).toMatchObject([{ kind: 'goad', target: 'creature', targetSeatFromEvent: true }]);
    expect(effectsOf('Spectacular Showdown', /double strike counter/)).toMatchObject([{ kind: 'counter', counterType: 'double strike' }, { kind: 'goad', sameTarget: true }]);
  });
});

describe('goad (EDHREC cluster 302)', () => {
  it.each(ENGINE)("%s: Geode Rager's landfall goads each creature of the opponent with the most", who => {
    const [a, b] = othersOf(who), rager = card('Geode Rager', who), forest = card('Forest', who);
    const one = card('Grizzly Bears', a), two = [card('Hill Giant', b), card('Llanowar Elves', b)];
    const s = drain(applyMutations(board(who, { [who + 'Battlefield']: [rager], [who + 'Hand']: [forest], [a + 'Battlefield']: [one], [b + 'Battlefield']: two }),
      [{ type: 'MOVE_CARD', cardId: forest.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true }));
    expect(two.map(c => goadersOf(s, live(s, c)))).toEqual([[who], [who]]);
    expect(goadersOf(s, live(s, one))).toEqual([]);
  });

  it.each(ENGINE)("%s: Alela goads a creature of the player her Faeries hit, and nothing for another creature type", who => {
    const foe = othersOf(who)[0], alela = card('Alela, Cunning Conqueror', who), seer = card('Faerie Seer', who, { attacking: true, attackingPlayer: foe });
    const giant = card('Hill Giant', foe), other = card('Grizzly Bears', othersOf(who)[1]);
    const hit = attackers => drain(emitEvent(board(who, { currentPhase: 'combatDamage', [who + 'Battlefield']: [alela, seer], [foe + 'Battlefield']: [giant], [othersOf(who)[1] + 'Battlefield']: [other] }),
      { type: 'combatDamageBatch', controller: who, defender: foe, payload: { defender: foe, attackers } }, { forceStackTriggers: true }).state);
    const s = hit([seer]);
    expect(goadersOf(s, live(s, giant))).toEqual([who]);
    expect(goadersOf(s, live(s, other))).toEqual([]);
    const bears = card('Grizzly Bears', who);
    expect(goadersOf(hit([bears]), giant)).toEqual([]);
  });

  it.each(ENGINE)("%s: Bothersome Quasit stops goaded opposing creatures from blocking; Baeloth goads the smaller ones", who => {
    const foe = othersOf(who)[0], quasit = card('Bothersome Quasit', who);
    const stamp = { controller: othersOf(who)[1], expiresAt: 999 };
    const giant = card('Hill Giant', foe, { goads: [stamp] }), bears = card('Grizzly Bears', foe), own = card('Llanowar Elves', who, { goads: [stamp] });
    const s = board(who, { [who + 'Battlefield']: [quasit, own], [foe + 'Battlefield']: [giant, bears] });
    const statics = computeStatics(s);
    expect(statics.get(giant.instanceId)?.cantBlock).toBe(true);
    expect(statics.get(bears.instanceId)?.cantBlock).toBeFalsy();
    expect(statics.get(own.instanceId)?.cantBlock).toBeFalsy();
    const baeloth = card('Baeloth Barrityl, Entertainer', who), elves = card('Llanowar Elves', foe), big = card('Hill Giant', foe);
    const b = board(who, { [who + 'Battlefield']: [baeloth], [foe + 'Battlefield']: [elves, big] });
    expect(goadersOf(b, elves)).toEqual([who]);
    expect(goadersOf(b, big)).toEqual([]);
    expect(goadersOf(b, baeloth)).toEqual([]);
  });

  it.each(ENGINE)("%s: The Sound of Drums goads its host and doubles its combat damage; Spectacular Showdown counters and goads", who => {
    const foe = othersOf(who)[0], giant = card('Hill Giant', foe), drums = card('The Sound of Drums', who, { attachedTo: giant.instanceId });
    const s = board(who, { [who + 'Battlefield']: [drums], [foe + 'Battlefield']: [giant] });
    expect(goadersOf(s, giant)).toEqual([who]);
    const hit = isCombat => replaceDamageAmount(s, { amount: 3, isCombat, sourceCard: giant, sourceSide: foe, targetKind: 'player', targetSide: who }).amount;
    expect(hit(true)).toBe(6);
    expect(hit(false)).toBe(3);
    const showdown = card('Spectacular Showdown', who), target = card('Hill Giant', foe);
    const d = drain(act(board(who, { [who + 'Hand']: [showdown], [foe + 'Battlefield']: [target], [who + 'ManaPool']: pool({ R: 1, C: 1 }) }), who,
      { type: 'CAST_SPELL', cardId: showdown.instanceId, targetCardId: target.instanceId }));
    const after = live(d, target);
    expect(after.counters).toMatchObject({ 'double strike': 1 });
    expect(goadersOf(d, after)).toEqual([who]);
    expect(turnOrdinal(d)).toBeGreaterThan(0);
  });
});
