import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-devour-221.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, completeAsEntersChoice } from '../mutations';
import { devourOf } from '../devour';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_dv_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const token = (owner, extra = {}) => ({ name: 'Saproling Token', typeLine: 'Token Creature — Saproling', power: 1, toughness: 1, isToken: true, rulesText: '', instanceId: `${owner}_tok_${++seq}`, owner, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const plus = c => c?.counters?.['+1/+1'] || 0;

describe('devour', () => {
  it('reads Devour N and the typed forms', () => {
    expect(devourOf(card('Mycoloth', 'ai'))).toEqual({ amount: 2, filter: 'creature' });
    expect(devourOf(card('Famished Worldsire', 'ai'))).toEqual({ amount: 3, filter: 'land' });
    expect(devourOf(card('Feasting Hobbit', 'ai'))).toEqual({ amount: 3, filter: 'food' });
    expect(devourOf(card('Caprichrome', 'ai'))).toEqual({ amount: 1, filter: 'artifact' });
  });

  it.each(SEATS)('%s: an engine seat devours its small tokens as Mycoloth enters, two counters each', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const myco = card('Mycoloth', who);
    const bears = card('Grizzly Bears', who);
    s[who + 'Hand'] = [myco]; s[who + 'Battlefield'] = [token(who), token(who), token(who), bears];
    s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 0, G: 2, C: 3 };
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: myco.instanceId }));
    const m = done[who + 'Battlefield'].find(c => c.name === 'Mycoloth');
    expect(plus(m)).toBe(6);
    expect(m.devoured).toBe(3);
    expect(done[who + 'Battlefield'].map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Mycoloth']);
  });

  it('a human seat chooses any subset — including none — and Doubling Season doubles the counters', () => {
    const s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), 'player');
    const myco = card('Mycoloth', 'player');
    const bears = card('Grizzly Bears', 'player');
    const elves = card('Llanowar Elves', 'player');
    s.playerHand = [myco]; s.playerBattlefield = [bears, elves, card('Doubling Season', 'player')];
    s.playerManaPool = { W: 0, U: 0, B: 0, R: 0, G: 2, C: 2 };
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: myco.instanceId }));
    const req = asked.pendingAsEntersChoice;
    expect(req).toMatchObject({ kind: 'devour', options: [bears.instanceId, elves.instanceId], devourAmount: 2 });
    expect(completeAsEntersChoice(asked, [bears.instanceId, 'nope'])).toBe(asked);
    const chose = completeAsEntersChoice(asked, [bears.instanceId, elves.instanceId]);
    const m = chose.playerBattlefield.find(c => c.name === 'Mycoloth');
    expect(plus(m)).toBe(8);
    expect(chose.playerGraveyard.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Llanowar Elves']);
    const none = completeAsEntersChoice(asked, []);
    expect(plus(none.playerBattlefield.find(c => c.name === 'Mycoloth'))).toBe(0);
    expect(none.playerBattlefield).toHaveLength(4);
  });

  it('the open choice survives capture; a typed devour offers only its kind and the engine never devours a land', async () => {
    const s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), 'player');
    const myco = card('Mycoloth', 'player');
    s.playerHand = [myco]; s.playerBattlefield = [token('player')];
    s.playerManaPool = { W: 0, U: 0, B: 0, R: 0, G: 2, C: 3 };
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: myco.instanceId }));
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(asked, { mode: 'capture' }))));
    expect(restored.state.pendingAsEntersChoice?.kind).toBe('devour');
    const { canRestorePendingRequests } = await import('../../services/captureEligibility');
    expect(canRestorePendingRequests(asked)).toBe(true);
    const t = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const sire = card('Famished Worldsire', 'ai');
    t.aiHand = [sire]; t.aiBattlefield = [card('Forest', 'ai'), card('Forest', 'ai'), token('ai')];
    t.aiManaPool = { W: 0, U: 0, B: 0, R: 0, G: 3, C: 5 };
    const done = drain(act(t, 'ai', { type: 'CAST_SPELL', cardId: sire.instanceId }));
    expect(plus(done.aiBattlefield.find(c => c.name === 'Famished Worldsire'))).toBe(0);
    expect(done.aiBattlefield.filter(c => c.name === 'Forest')).toHaveLength(2);
  });

  it('devour counts what actually left: a reanimated devourer devours too', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const pred = card('Predator Dragon', 'ai2');
    s.ai2Graveyard = [pred]; s.ai2Battlefield = [token('ai2'), token('ai2')];
    const done = applyMutations(s, [{ type: 'MOVE_CARD', cardId: pred.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(plus(done.ai2Battlefield.find(c => c.name === 'Predator Dragon'))).toBe(4);
  });
});
