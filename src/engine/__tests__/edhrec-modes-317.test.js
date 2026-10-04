import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-modes-317.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, soleModalClause, modalAbilityClause, modalChoiceRange, toMutations } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_md_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const live = (s, who, c) => (s[who + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const atStep = (s, who, phase) => drain(beginPhaseTriggers({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: phase, phaseTriggersFiredFor: null }));

describe('the reads (EDHREC cluster 317)', () => {
  it('reads every mode of the six', () => {
    for (const name of ['Final Act', 'Will of the Mardu', 'Amazing Acrobatics']) expect(soleModalClause(card(name, 'ai'))).toBeTruthy();
    for (const name of ['Astarion, the Decadent', 'Retreat to Coralhelm', 'Glorious Sunrise'])
      expect(compileAbilities(card(name, 'ai')).some(a => modalAbilityClause(a))).toBe(true);
    const modes = name => (soleModalClause(card(name, 'ai')) || compileAbilities(card(name, 'ai')).find(a => a.modes)).modes;
    expect(modes('Final Act')[4].effects).toMatchObject([{ kind: 'clearPlayerCounters', who: 'opponent', scope: 'each' }]);
    expect(modes('Will of the Mardu')[0].effects).toMatchObject([{ kind: 'token', amount: 'X', xFrom: { kind: 'countOfTarget' } }]);
    expect(modes('Will of the Mardu')[1].effects).toMatchObject([{ kind: 'damage', amount: 'X', target: 'target creature' }]);
    expect(modes('Astarion, the Decadent').map(m => m.effects[0].xFrom.kind)).toEqual(['lifeLostThisTurn', 'lifeGainedThisTurn']);
    expect(modes('Retreat to Coralhelm')[0].effects).toMatchObject([{ kind: 'tapTarget', toggle: true, target: 'creature' }]);
    expect(modes('Glorious Sunrise')[1].effects).toMatchObject([{ kind: 'grantTextUntilEOT', subject: 'target', target: 'land' }]);
    expect(modes('Glorious Sunrise')[2].effects).toMatchObject([{ kind: 'conditional', condition: { kind: 'creaturePower', min: 3 } }]);
    expect(modes('Amazing Acrobatics')[1].effects).toMatchObject([{ kind: 'fixedTargets', action: 'tap', min: 1, max: 2 }]);
  });
});

describe('modes (EDHREC cluster 317)', () => {
  it.each(ENGINE)("%s: Final Act's last mode takes every opponent's counters, and none of its caster's", who => {
    const act1 = card('Final Act', who);
    const counters = Object.fromEntries(SEATS.map(s => [s, { poison: 3, energy: 2 }]));
    const s = drain(act(board(who, { [who + 'Hand']: [act1], [who + 'ManaPool']: pool({ B: 2, C: 4 }), playerCounters: counters }), who,
      { type: 'CAST_SPELL', cardId: act1.instanceId, chosenModes: [4] }));
    foesOf(who).forEach(seat => expect(s.playerCounters?.[seat] || {}).toEqual({}));
    expect(s.playerCounters[who]).toEqual({ poison: 3, energy: 2 });
  });

  it.each(ENGINE)("%s: Will of the Mardu makes Warriors for the target player's creatures, or deals damage for its caster's", who => {
    const foe = foesOf(who)[0], mardu = card('Will of the Mardu', who);
    const s0 = board(who, { [who + 'Hand']: [mardu], [who + 'ManaPool']: pool({ R: 1, B: 1, W: 1 }),
      [foe + 'Battlefield']: [card('Grizzly Bears', foe), card('Hill Giant', foe), card('Llanowar Elves', foe)] });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: mardu.instanceId, chosenModes: [0], targetCardIds: [foe] }));
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Warrior/.test(c.name || c.typeLine))).toHaveLength(3);
    const giant = card('Hill Giant', foe), again = card('Will of the Mardu', who);
    const t = drain(act(board(who, { [who + 'Hand']: [again], [who + 'ManaPool']: pool({ R: 1, B: 1, W: 1 }),
      [who + 'Battlefield']: [card('Grizzly Bears', who), card('Llanowar Elves', who), card('Hill Giant', who)], [foe + 'Battlefield']: [giant] }), who,
      { type: 'CAST_SPELL', cardId: again.instanceId, chosenModes: [1], targetCardIds: [giant.instanceId] }));
    expect(t[foe + 'Graveyard'].some(c => c.instanceId === giant.instanceId)).toBe(true);
    const withCommander = board(who, { [who + 'Battlefield']: [card('Thalia, Guardian of Thraben', who, { isCommander: true })] });
    expect(modalChoiceRange(soleModalClause(mardu), withCommander, who)).toEqual({ min: 1, max: 2 });
  });

  it.each(ENGINE)("%s: Astarion feeds on the opponent who lost the most life this turn, or else befriends its own gains", who => {
    const [a, b] = foesOf(who), astarion = card('Astarion, the Decadent', who);
    const s0 = board(who, { [who + 'Battlefield']: [astarion], lifeLostThisTurn: { [a]: 2, [b]: 5 } });
    const s = atStep(s0, who, 'end');
    expect(s[b + 'Life']).toBe(s0[b + 'Life'] - 5);
    expect(s[a + 'Life']).toBe(s0[a + 'Life']);
    const t0 = board(who, { [who + 'Battlefield']: [card('Astarion, the Decadent', who)], lifeGainedThisTurn: { [who]: 4 } });
    const t = atStep(t0, who, 'end');
    expect(t[who + 'Life']).toBe(t0[who + 'Life'] + 4);
  });

  it.each(ENGINE)("%s: Retreat to Coralhelm's landfall taps an opponent's untapped creature", who => {
    const foe = foesOf(who)[0], bears = card('Grizzly Bears', foe), forest = card('Forest', who);
    const s = drain(act(board(who, { [who + 'Battlefield']: [card('Retreat to Coralhelm', who)], [who + 'Hand']: [forest], [foe + 'Battlefield']: [bears] }), who,
      { type: 'PLAY_LAND', cardId: forest.instanceId }));
    expect(live(s, foe, bears).tapped).toBe(true);
  });

  it.each(ENGINE)("%s: Glorious Sunrise's land gains {T}: Add {G}{G}{G}; its draw needs a creature with power 3 or greater", who => {
    const sunrise = card('Glorious Sunrise', who), modes = compileAbilities(sunrise).find(a => a.modes).modes, forest = card('Forest', who);
    const s0 = board(who, { [who + 'Battlefield']: [sunrise, forest], [who + 'Hand']: [] });
    const granted = applyMutations(s0, toMutations({ effects: modes[1].effects }, { controller: who, sourceCard: sunrise, targetId: forest.instanceId, state: s0 }), who);
    expect(compileAbilities(live(granted, who, forest)).filter(a => a.kind === 'mana').map(a => a.effects[0].produces)).toContain('{G}{G}{G}');
    const drawFor = extra => { const s = board(who, { [who + 'Battlefield']: [sunrise, ...extra], [who + 'Hand']: [] });
      return applyMutations(s, toMutations({ effects: modes[2].effects }, { controller: who, sourceCard: sunrise, state: s }), who)[who + 'Hand'].length; };
    expect(drawFor([card('Hill Giant', who)])).toBe(1);
    expect(drawFor([card('Grizzly Bears', who)])).toBe(0);
    const s = atStep(board(who, { [who + 'Battlefield']: [card('Glorious Sunrise', who), card('Grizzly Bears', who)] }), who, 'beginCombat');
    expect(s[who + 'Battlefield'].find(c => c.name === 'Grizzly Bears')).toBeTruthy();
  });

  it.each(ENGINE)("%s: Amazing Acrobatics taps one or two target creatures", who => {
    const foe = foesOf(who)[0], acro = card('Amazing Acrobatics', who), a = card('Grizzly Bears', foe), b = card('Hill Giant', foe);
    const s = drain(act(board(who, { [who + 'Hand']: [acro], [who + 'ManaPool']: pool({ U: 2, C: 2 }), [foe + 'Battlefield']: [a, b] }), who,
      { type: 'CAST_SPELL', cardId: acro.instanceId, chosenModes: [1], targetCardIds: [a.instanceId, b.instanceId] }));
    expect([live(s, foe, a).tapped, live(s, foe, b).tapped]).toEqual([true, true]);
  });
});

describe('the human decides (EDHREC cluster 317)', () => {
  it("is asked Astarion's mode, and Feed asks which opponent", () => {
    const astarion = card('Astarion, the Decadent', 'player');
    const s0 = human(board('player', { playerBattlefield: [astarion], lifeLostThisTurn: { ai: 3, ai2: 1 } }), 'player');
    const fired = beginPhaseTriggers({ ...s0, currentPhase: 'end', phaseTriggersFiredFor: null });
    const r = resolveScriptedItem(fired, fired.stack.at(-1));
    expect(r.requests?.[0]).toMatchObject({ type: 'modal', forAbility: true, min: 1, max: 1 });
  });
});
