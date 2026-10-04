import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-counters-331.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { turnOrdinal } from '../phases';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ct_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const legal = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok;
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const enter = (s, who, c) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true });
const abilities = c => compileAbilities(c).filter(a => a.kind === 'activated' || a.kind === 'triggered');

describe('the reads (EDHREC cluster 331)', () => {
  it('reads each counter payoff', () => {
    expect(abilities(card('Forge of Heroes', 'ai')).at(-1).effects).toMatchObject([{ kind: 'counterByType', enteredThisTurn: true }]);
    expect(abilities(card('Emiel the Blessed', 'ai')).at(-1).effects).toMatchObject([{ kind: 'payGate', manaCost: '{G/W}' },
      { kind: 'ifYouDo', then: [{ kind: 'counter', target: 'it', insteadIfSubtype: { subtype: 'Unicorn', amount: 2 } }] }]);
    expect(abilities(card('Deepglow Skate', 'ai'))[0].effects).toMatchObject([{ kind: 'fixedTargets', action: 'doubleCounters', min: 0 }]);
    expect(abilities(card('Oakhollow Village', 'ai')).at(-1).effects).toMatchObject([{ kind: 'counter', target: 'each Frog, Rabbit, Raccoon, or Squirrel you control that entered the battlefield this turn' }]);
  });
});

describe('counter payoffs (EDHREC cluster 331)', () => {
  it.each(ENGINE)('%s: Nadir Kraken pays {1} on a draw for a counter and a Tentacle', who => {
    const kraken = card('Nadir Kraken', who), s0 = board(who, { [who + 'Battlefield']: [kraken], [who + 'ManaPool']: pool({ C: 1 }) });
    const s = drain(applyMutations(s0, [{ type: 'DRAW_CARDS', controller: who, amount: 1 }], who, { forceStackTriggers: true }));
    expect(on(s, who, kraken).counters['+1/+1']).toBe(1);
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Tentacle/.test(c.name))).toHaveLength(1);
    const broke = drain(applyMutations(board(who, { [who + 'Battlefield']: [card('Nadir Kraken', who)] }), [{ type: 'DRAW_CARDS', controller: who, amount: 1 }], who, { forceStackTriggers: true }));
    expect(broke[who + 'Battlefield'].filter(c => c.isToken)).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Oakhollow Village counts only the listed types that entered this turn", who => {
    const village = card('Oakhollow Village', who), s0b = board(who), now = turnOrdinal(s0b);
    const toski = card('Toski, Bearer of Secrets', who, { enteredTurn: now }), frog = card('Spore Frog', who, { enteredTurn: now - 4 }), bears = card('Grizzly Bears', who, { enteredTurn: now });
    const s0 = { ...s0b, [who + 'Battlefield']: [village, toski, frog, bears], [who + 'ManaPool']: pool({ G: 1 }) };
    const s = drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: village.instanceId, abilityId: abilities(village).at(-1).id }));
    expect(on(s, who, toski).counters['+1/+1']).toBe(1);
    expect(on(s, who, frog).counters['+1/+1'] || 0).toBe(0);
    expect(on(s, who, bears).counters['+1/+1'] || 0).toBe(0);
  });

  it.each(ENGINE)("%s: Forge of Heroes counts a commander that entered this turn by its type", who => {
    const forge = card('Forge of Heroes', who), s0b = board(who), now = turnOrdinal(s0b);
    const bears = card('Grizzly Bears', who, { isCommander: true, enteredTurn: now }), jace = card('Jace Beleren', who, { isCommander: true, enteredTurn: now, counters: { loyalty: 3 } });
    const old = card('Hill Giant', who, { isCommander: true, enteredTurn: now - 4 }), plain = card('Llanowar Elves', who, { enteredTurn: now });
    const s0 = { ...s0b, [who + 'Battlefield']: [forge, bears, jace, old, plain] };
    const tap = abilities(forge).at(-1);
    expect(legal(s0, who, { type: 'ACTIVATE_ABILITY', cardId: forge.instanceId, abilityId: tap.id, targetCardId: old.instanceId })).toBe(false);
    expect(legal(s0, who, { type: 'ACTIVATE_ABILITY', cardId: forge.instanceId, abilityId: tap.id, targetCardId: plain.instanceId })).toBe(false);
    expect(on(drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: forge.instanceId, abilityId: tap.id, targetCardId: bears.instanceId })), who, bears).counters['+1/+1']).toBe(1);
    expect(on(drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: forge.instanceId, abilityId: tap.id, targetCardId: jace.instanceId })), who, jace).counters.loyalty).toBe(4);
  });

  it.each(ENGINE)("%s: Emiel the Blessed pays for a counter on an entering creature, two on a Unicorn", who => {
    const emiel = card('Emiel the Blessed', who), bears = card('Grizzly Bears', who), unicorn = card('Good-Fortune Unicorn', who);
    const s = drain(enter(board(who, { [who + 'Battlefield']: [emiel], [who + 'Hand']: [bears], [who + 'ManaPool']: pool({ G: 1 }) }), who, bears));
    expect(on(s, who, bears).counters['+1/+1']).toBe(1);
    const t = drain(enter(board(who, { [who + 'Battlefield']: [card('Emiel the Blessed', who)], [who + 'Hand']: [unicorn], [who + 'ManaPool']: pool({ W: 1 }) }), who, unicorn));
    expect(on(t, who, unicorn).counters['+1/+1']).toBe(2);
  });

  it.each(ENGINE)("%s: Deepglow Skate doubles each kind of counter on its controller's permanents", who => {
    const skate = card('Deepglow Skate', who), giant = card('Hill Giant', who, { counters: { '+1/+1': 2 } }), jace = card('Jace Beleren', who, { counters: { loyalty: 3 } });
    const s = drain(enter(board(who, { [who + 'Hand']: [skate], [who + 'Battlefield']: [giant, jace] }), who, skate));
    expect(on(s, who, giant).counters['+1/+1']).toBe(4);
    expect(on(s, who, jace).counters.loyalty).toBe(6);
  });
});

describe('the human decides (EDHREC cluster 331)', () => {
  it("is asked to pay for Emiel the Blessed's counter", () => {
    const emiel = card('Emiel the Blessed', 'player'), bears = card('Grizzly Bears', 'player');
    const entered = enter(human(board('player', { playerBattlefield: [emiel], playerHand: [bears] }), 'player'), 'player', bears);
    const r = resolveScriptedItem(entered, entered.stack.at(-1));
    expect(r.requests?.[0]).toMatchObject({ type: 'payGate', manaCost: '{G/W}' });
  });
});
