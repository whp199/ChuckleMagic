import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-harmonize-mayhem-242.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, graveyardCastOptions, ghostHandEntries } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { restoreCastFace } from '../castFaces';
import { solveManaPayment, parseManaCost } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_hm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 5 }, () => card('Island', s))])), ...over });
const discard = (s, who, c) => applyMutations({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), c] }, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', discarded: true }], who);
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);

describe('harmonize and mayhem (EDHREC cluster 242)', () => {
  it('compiles the two graveyard routes', () => {
    expect(compileAbilities(card("Nature's Rhythm", 'ai')).find(a => a.keyword === 'harmonize')).toMatchObject({ confidence: 'exact', activationZone: 'graveyard' });
    expect(compileAbilities(card("Electro's Bolt", 'ai')).find(a => a.keyword === 'mayhem')).toMatchObject({ confidence: 'exact', activationZone: 'graveyard' });
    expect(graveyardCastOptions(card('Wild Ride', 'ai'))).toEqual([expect.objectContaining({ id: 'printed-harmonize', exileOnResolve: true, cost: expect.objectContaining({ harmonize: true, generic: 4 }) })]);
    expect(graveyardCastOptions(card("Electro's Bolt", 'ai'), board('ai'), 'ai')).toEqual([]);
  });

  it.each(SEATS.filter(s => s !== 'player'))("%s: Electro's Bolt discarded this turn is cast from the graveyard for {1}{R}; next turn it is not", who => {
    const bolt = card("Electro's Bolt", who), angel = card('Serra Angel', 'ai3' === who ? 'ai2' : 'ai3');
    const victim = angel.owner;
    const s = discard(board(who, { [victim + 'Battlefield']: [angel] }), who, bolt);
    const inGrave = s[who + 'Graveyard'].find(c => c.instanceId === bolt.instanceId);
    expect(inGrave.discardedTurn).toBeDefined();
    expect(graveyardCastOptions(inGrave, s, who).map(o => o.id)).toEqual(['printed-mayhem']);
    const cast = drain(act({ ...s, [who + 'ManaPool']: pool({ R: 1, C: 1 }) }, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: angel.instanceId }));
    expect(live(cast, angel.instanceId)).toBeUndefined();
    expect(cast[who + 'Graveyard'].find(c => c.instanceId === bolt.instanceId)).not.toHaveProperty('discardedTurn');
    expect(graveyardCastOptions(inGrave, { ...s, turnNumber: (s.turnNumber || 1) + 1 }, who)).toEqual([]);
  });

  it('a milled card has no mayhem route; a cast spell sent back is not "discarded" again', () => {
    const bolt = card("Electro's Bolt", 'ai');
    const milled = applyMutations({ ...board('ai'), aiLibrary: [bolt] }, [{ type: 'MILL', controller: 'ai', amount: 1 }], 'ai');
    const grave = milled.aiGraveyard.find(c => c.instanceId === bolt.instanceId);
    expect(grave).toBeTruthy();
    expect(graveyardCastOptions(grave, milled, 'ai')).toEqual([]);
    expect(restoreCastFace({ ...bolt, discardedTurn: 3 })).not.toHaveProperty('discardedTurn');
  });

  it('Oscorp Industries discarded this turn is played from the graveyard by its mayhem', () => {
    const oscorp = card('Oscorp Industries', 'ai2');
    const s = discard(board('ai2'), 'ai2', oscorp);
    expect(ghostHandEntries(s, 'ai2').some(e => e.card.instanceId === oscorp.instanceId && e.landPlay)).toBe(true);
    expect(validateAiAction(viewFor(s, 'ai2'), { type: 'PLAY_LAND', cardId: oscorp.instanceId.replace(/^ai2_/, 'ai_') }).ok).toBe(true);
    const played = drain(act(s, 'ai2', { type: 'PLAY_LAND', cardId: oscorp.instanceId }));
    expect(played.ai2Battlefield.find(c => c.instanceId === oscorp.instanceId)).toMatchObject({ tapped: true });
    expect(played.ai2Life).toBe(38);
    const late = { ...s, turnNumber: (s.turnNumber || 1) + 1 };
    expect(ghostHandEntries(late, 'ai2').some(e => e.card.instanceId === oscorp.instanceId)).toBe(false);
  });

  it('harmonize pays with mana alone when it can, or taps one creature for its power', () => {
    const giant = card('Hill Giant', 'ai'), bears = card('Grizzly Bears', 'ai');
    const cost = { ...parseManaCost('{4}{R}'), harmonize: true };
    const lands = Array.from({ length: 5 }, () => card('Mountain', 'ai'));
    const rich = solveManaPayment(cost, pool(), lands, 0, { battlefield: [...lands, giant] });
    expect(rich.ok).toBe(true);
    expect(rich.harmonize).toBeUndefined();
    const poor = solveManaPayment(cost, pool(), lands.slice(0, 2), 0, { battlefield: [...lands.slice(0, 2), bears, giant] });
    // Two Mountains pay {R} and one generic: the Bears' 2 is not enough, the Giant's 3 is.
    expect(poor).toMatchObject({ ok: true, harmonize: { instanceId: giant.instanceId, power: 3 } });
    expect(poor.tapPlan.some(t => t.instanceId === giant.instanceId && t.harmonize)).toBe(true);
    expect(solveManaPayment(cost, pool(), lands.slice(0, 3), 0, { battlefield: [...lands.slice(0, 3), bears, giant] }).harmonize).toMatchObject({ instanceId: bears.instanceId });
    expect(solveManaPayment(cost, pool(), lands.slice(0, 1), 0, { battlefield: [lands[0], bears] }).ok).toBe(false);
  });

  it("Wild Ride is cast from the graveyard tapping a creature, and exiled; Nature's Rhythm with X", () => {
    const ride = card('Wild Ride', 'ai'), giant = card('Hill Giant', 'ai'), bears = card('Grizzly Bears', 'ai');
    const s = board('ai', { aiGraveyard: [ride], aiBattlefield: [giant, bears, card('Mountain', 'ai'), card('Mountain', 'ai')] });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: ride.instanceId, targetCardId: bears.instanceId }));
    expect(done.aiExile.map(c => c.instanceId)).toContain(ride.instanceId);
    expect(done.aiGraveyard.some(c => c.instanceId === ride.instanceId)).toBe(false);
    expect(live(done, giant.instanceId).tapped).toBe(true);
    const rhythm = card("Nature's Rhythm", 'ai2'), elves = card('Llanowar Elves', 'ai2');
    const r = board('ai2', { ai2Graveyard: [rhythm], ai2Library: [elves, card('Forest', 'ai2')],
      ai2Battlefield: [card('Grizzly Bears', 'ai2'), ...Array.from({ length: 4 }, () => card('Forest', 'ai2'))] });
    const fetched = drain(act(r, 'ai2', { type: 'CAST_SPELL', cardId: rhythm.instanceId, xValue: 2 }));
    expect(fetched.ai2Battlefield.some(c => c.instanceId === elves.instanceId)).toBe(true);
    expect(fetched.ai2Exile.map(c => c.instanceId)).toContain(rhythm.instanceId);
  });
});
