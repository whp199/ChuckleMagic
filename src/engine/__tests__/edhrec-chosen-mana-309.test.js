import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-chosen-mana-309.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { chooseZoneTriggerTarget } from '../zoneTargets';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ch_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const phase = (s, currentPhase) => drain(beginPhaseTriggers({ ...s, currentPhase, phaseTriggersFiredFor: null }));
const total = p => ['W', 'U', 'B', 'R', 'G', 'C'].reduce((n, c) => n + (Number(p?.[c]) || 0), 0);
const many = (name, who, n) => Array.from({ length: n }, () => card(name, who));

describe('the reads (EDHREC cluster 309)', () => {
  it('reads the chosen mana', () => {
    const of = (name, kind) => compileAbilities(card(name, 'ai')).filter(a => a.kind === kind);
    expect(of('Manamorphose', 'spell')[0].effects).toMatchObject([{ kind: 'mana', anyCombination: 2 }]);
    expect(of('Burnt Offering', 'spell')[0].effects).toMatchObject([{ kind: 'mana', anyCombination: 'X', palette: ['B', 'R'], xFrom: { kind: 'costPaid.sacrificedMv' } }]);
    expect(of('Coalition Relic', 'triggered')[0].effects).toMatchObject([{ kind: 'removeCountersForMana', counterType: 'charge' }]);
    const carpet = of('Carpet of Flowers', 'triggered')[0];
    expect(carpet.interveningIf).toMatchObject({ kind: 'boardTrigger', condition: 'sourceManaNotAddedThisTurn' });
    expect(carpet.effects).toMatchObject([{ kind: 'mana', anyColor: 'X', chosenColor: true, optional: true, targetPlayer: 'opponent', xFrom: { filter: 'island' } }]);
    expect(of('Orcish Lumberjack', 'mana')[0].effects).toMatchObject([{ kind: 'mana', anyCombination: 3, palette: ['R', 'G'] }]);
    expect(of("Chandra, Hope's Beacon", 'loyalty')[0].effects).toMatchObject([{ kind: 'mana', anyCombination: 2 }]);
    expect(of('Dark Petition', 'spell')[1].effects).toMatchObject([{ kind: 'conditional', condition: { kind: 'graveyardCount', min: 2, types: ['instant', 'sorcery'] } }]);
  });
});

describe('mana of a chosen colour (EDHREC cluster 309)', () => {
  it.each(ENGINE)("%s: Manamorphose adds the two its hand asks for, then draws", who => {
    const morph = card('Manamorphose', who);
    const s0 = board(who, { [who + 'Hand']: [morph, card('Counterspell', who)], [who + 'ManaPool']: pool({ R: 1, C: 1 }) });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: morph.instanceId }));
    expect(s[who + 'ManaPool']).toMatchObject({ U: 2 });
    expect(s[who + 'Hand']).toHaveLength(2);
  });

  it.each(ENGINE)("%s: Burnt Offering adds the sacrificed creature's mana value in black and red", who => {
    const offering = card('Burnt Offering', who), dragon = card('Shivan Dragon', who);
    const s0 = board(who, { [who + 'Hand']: [offering, card('Lightning Bolt', who)], [who + 'Battlefield']: [dragon], [who + 'ManaPool']: pool({ B: 1 }) });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: offering.instanceId, sacrificeIds: [dragon.instanceId] }));
    expect(s[who + 'Graveyard'].some(c => c.instanceId === dragon.instanceId)).toBe(true);
    expect(s[who + 'ManaPool'].B + s[who + 'ManaPool'].R).toBe(6);
    expect(s[who + 'ManaPool'].R).toBeGreaterThan(0);
  });

  it.each(ENGINE)("%s: Coalition Relic's charge counters become mana in its first main phase", who => {
    const relic = card('Coalition Relic', who, { counters: { charge: 2 } });
    const s = phase(board(who, { [who + 'Battlefield']: [relic] }), 'main1');
    expect(total(s[who + 'ManaPool'])).toBe(2);
    expect(s[who + 'Battlefield'].find(c => c.instanceId === relic.instanceId).counters?.charge || 0).toBe(0);
  });

  it.each(ENGINE)("%s: Carpet of Flowers adds a colour for each Island of the opponent with the most, once a turn", who => {
    const [a, b] = othersOf(who), carpet = card('Carpet of Flowers', who);
    const s0 = board(who, { [who + 'Battlefield']: [carpet], [a + 'Battlefield']: many('Island', a, 1), [b + 'Battlefield']: many('Island', b, 3) });
    const s1 = phase(s0, 'main1');
    expect(total(s1[who + 'ManaPool'])).toBe(3);
    expect(Object.values(s1[who + 'ManaPool']).some(v => v === 3)).toBe(true);
    const s2 = phase({ ...s1, [who + 'ManaPool']: pool() }, 'main2');
    expect(total(s2[who + 'ManaPool'])).toBe(0);
  });

  it.each(ENGINE)("%s: Orcish Lumberjack sacrifices a Forest for three in red and green", who => {
    const jack = card('Orcish Lumberjack', who), forest = card('Forest', who);
    const ability = compileAbilities(jack).find(a => a.kind === 'mana');
    const s = act(board(who, { [who + 'Battlefield']: [jack, forest] }), who, { type: 'ACTIVATE_ABILITY', cardId: jack.instanceId, abilityId: ability.id, manaColors: 'RRG' });
    expect(s[who + 'ManaPool']).toMatchObject({ R: 2, G: 1 });
    expect(s[who + 'Battlefield'].some(c => c.instanceId === forest.instanceId)).toBe(false);
  });

  it.each(ENGINE)("%s: Chandra, Hope's Beacon's +2 adds two mana of the colours chosen", who => {
    const chandra = card("Chandra, Hope's Beacon", who, { counters: { loyalty: 5 } });
    const plus = compileAbilities(chandra).find(a => a.kind === 'loyalty');
    const s = drain(act(board(who, { [who + 'Battlefield']: [chandra] }), who, { type: 'ACTIVATE_ABILITY', cardId: chandra.instanceId, abilityId: plus.id }));
    expect(total(s[who + 'ManaPool'])).toBe(2);
    expect(s[who + 'Battlefield'].find(c => c.instanceId === chandra.instanceId).counters.loyalty).toBe(7);
  });

  it.each(ENGINE)("%s: Dark Petition adds {B}{B}{B} after its search only with spell mastery", who => {
    const run = graveyard => {
      const petition = card('Dark Petition', who);
      const s0 = board(who, { [who + 'Hand']: [petition], [who + 'Graveyard']: graveyard, [who + 'ManaPool']: pool({ B: 2, C: 3 }),
        [who + 'Library']: [card('Shivan Dragon', who), ...many('Island', who, 5)] });
      return drain(act(s0, who, { type: 'CAST_SPELL', cardId: petition.instanceId }));
    };
    const mastered = run([card('Opt', who), card('Divination', who)]);
    expect(mastered[who + 'ManaPool'].B).toBe(3);
    expect(mastered[who + 'Hand']).toHaveLength(1);
    expect(run([card('Opt', who), card('Grizzly Bears', who)])[who + 'ManaPool'].B).toBe(0);
  });
});

describe('the human chooses (EDHREC cluster 309)', () => {
  it('Manamorphose asks for the split, and draws after the answer', () => {
    const morph = card('Manamorphose', 'player');
    const s0 = human(board('player', { playerHand: [morph], playerManaPool: pool({ R: 1, C: 1 }) }), 'player');
    const asked = drain(act(s0, 'player', { type: 'CAST_SPELL', cardId: morph.instanceId }));
    const req = asked.pendingResolutionChoice;
    expect(req).toMatchObject({ resumeKey: 'chosenMana', kind: 'options' });
    expect(req.labels).toHaveLength(15);
    expect(asked.playerHand).toHaveLength(0);
    const answered = answerResolutionChoice(asked, req.labels.indexOf('{U}{R}'));
    expect(answered.pendingResolutionChoice).toBeFalsy();
    expect(answered.playerManaPool).toMatchObject({ U: 1, R: 1 });
    expect(answered.playerHand).toHaveLength(1);
  });

  it("Carpet of Flowers' may: adding nothing leaves the second main phase its chance", () => {
    const carpet = card('Carpet of Flowers', 'player');
    const s0 = human(board('player', { playerBattlefield: [carpet], aiBattlefield: many('Island', 'ai', 2) }), 'player');
    const s1 = phase(s0, 'main1');
    expect(s1.pendingZoneTarget).toBeTruthy();
    const announced = drain(chooseZoneTriggerTarget(s1, 'ai'));
    const req = announced.pendingResolutionChoice;
    expect(req?.labels?.at(-1)).toBe('Add nothing');
    const declined = answerResolutionChoice(announced, req.labels.length - 1);
    expect(total(declined.playerManaPool)).toBe(0);
    expect(declined.playerBattlefield.find(c => c.instanceId === carpet.instanceId).manaAddedTurn).toBeUndefined();
  });
});
