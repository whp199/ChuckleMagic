import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-tempting-offers-275.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compiledSpellEffects } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_to_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 24 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const rabbits = (s, seat) => (s[seat + 'Battlefield'] || []).filter(c => c.isToken && /Rabbit/.test(c.name)).length;
const bears = (seat, n) => Array.from({ length: n }, () => card('Grizzly Bears', seat));
// The seats after `who` in turn order: one behind the caster, the others ahead.
const others = who => SEATS.filter(s => s !== who);

describe('the reads (EDHREC cluster 275)', () => {
  it('reads the tempting offers of plain effects', () => {
    const offer = name => compiledSpellEffects(card(name, 'ai'))[0]?.effects[0];
    expect(offer('Tempt with Bunnies')).toMatchObject({ kind: 'temptingOffer', you: [{ kind: 'draw' }, { kind: 'token', subtype: 'Rabbit' }], them: [{ kind: 'draw' }, { kind: 'token' }], bonus: [{ kind: 'draw' }, { kind: 'token' }] });
    expect(offer('Tempt with Vengeance')).toMatchObject({ kind: 'temptingOffer', you: [{ kind: 'token', amount: 'X', xFrom: { kind: 'spellX' }, keywords: 'haste' }] });
    expect(offer('Tempt with Glory')).toMatchObject({ kind: 'temptingOffer', them: [{ kind: 'counter', target: 'each creature you control' }] });
  });
});

describe('Tempt with Bunnies (EDHREC cluster 275)', () => {
  it.each(ENGINE)('%s: the seat behind accepts, the seats ahead decline; the caster gets the offer once more per acceptor', who => {
    const [behind, ...ahead] = others(who), bunnies = card('Tempt with Bunnies', who);
    const s = board(who, { [who + 'Hand']: [bunnies], [who + 'Battlefield']: bears(who, 2), [who + 'ManaPool']: pool({ W: 1, C: 2 }),
      [behind + 'Battlefield']: [], ...Object.fromEntries(ahead.map(seat => [seat + 'Battlefield', bears(seat, 4)])) });
    const handBefore = Object.fromEntries(SEATS.map(seat => [seat, s[seat + 'Hand'].length]));
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: bunnies.instanceId }));
    expect(done.stack).toHaveLength(0);
    expect(rabbits(done, who)).toBe(2);
    expect(done[who + 'Hand'].length).toBe(handBefore[who] - 1 + 2);
    expect(rabbits(done, behind)).toBe(1);
    expect(done[behind + 'Hand'].length).toBe(handBefore[behind] + 1);
    ahead.forEach(seat => { expect(rabbits(done, seat)).toBe(0); expect(done[seat + 'Hand'].length).toBe(handBefore[seat]); });
  });

  it('a human opponent is asked, and the accepted offer pays out', () => {
    const bunnies = card('Tempt with Bunnies', 'ai');
    const s = human(board('ai', { aiHand: [bunnies], aiManaPool: pool({ W: 1, C: 2 }), aiBattlefield: bears('ai', 1),
      ai2Battlefield: bears('ai2', 6), ai3Battlefield: bears('ai3', 6), playerBattlefield: bears('player', 6) }), 'player');
    const asked = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: bunnies.instanceId }));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'temptingOfferEffects', audience: 'player', labels: ['Accept the offer', 'Decline the offer'] });
    const done = answerResolutionChoice(asked, 0);
    expect(done.pendingResolutionChoice).toBeFalsy();
    expect(rabbits(done, 'player')).toBe(1);
    expect(rabbits(done, 'ai')).toBe(2);
    const declined = answerResolutionChoice(asked, 1);
    expect(rabbits(declined, 'player')).toBe(0);
    expect(rabbits(declined, 'ai')).toBe(1);
  });
});

describe('Tempt with Vengeance and Tempt with Glory (EDHREC cluster 275)', () => {
  it.each(ENGINE)("%s: X hasty Elementals for each taker and the caster; Glory's counters", who => {
    const [behind, ...ahead] = others(who), vengeance = card('Tempt with Vengeance', who);
    const s = board(who, { [who + 'Hand']: [vengeance], [who + 'Battlefield']: bears(who, 2), [who + 'ManaPool']: pool({ R: 1, C: 3 }),
      [behind + 'Battlefield']: [], ...Object.fromEntries(ahead.map(seat => [seat + 'Battlefield', bears(seat, 4)])) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: vengeance.instanceId, xValue: 3 }));
    const elementals = seat => done[seat + 'Battlefield'].filter(c => c.isToken && /Elemental/.test(c.name));
    expect(elementals(who)).toHaveLength(6);
    expect(elementals(behind)).toHaveLength(3);
    ahead.forEach(seat => expect(elementals(seat)).toHaveLength(0));
    const glory = card('Tempt with Glory', who), mine = card('Grizzly Bears', who), theirs = card('Grizzly Bears', behind);
    const g = board(who, { [who + 'Hand']: [glory], [who + 'Battlefield']: [mine, ...bears(who, 1)], [who + 'ManaPool']: pool({ W: 1, C: 5 }),
      [behind + 'Battlefield']: [theirs], ...Object.fromEntries(ahead.map(seat => [seat + 'Battlefield', bears(seat, 5)])) });
    const grown = drain(act(g, who, { type: 'CAST_SPELL', cardId: glory.instanceId }));
    expect(normalizeCounters(grown[who + 'Battlefield'].find(c => c.instanceId === mine.instanceId))['+1/+1']).toBe(2);
    expect(normalizeCounters(grown[behind + 'Battlefield'].find(c => c.instanceId === theirs.instanceId))['+1/+1']).toBe(1);
  });
});

describe('the human opponent question survives a save (EDHREC cluster 275)', () => {
  it('the pending offer is a restorable request', async () => {
    const { canRestorePendingRequests } = await import('../../services/captureEligibility');
    const bunnies = card('Tempt with Bunnies', 'ai');
    const s = human(board('ai', { aiHand: [bunnies], aiManaPool: pool({ W: 1, C: 2 }), aiBattlefield: bears('ai', 1),
      ai2Battlefield: bears('ai2', 6), ai3Battlefield: bears('ai3', 6), playerBattlefield: bears('player', 6) }), 'player');
    const asked = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: bunnies.instanceId }));
    expect(asked.pendingResolutionChoice?.resumeKey).toBe('temptingOfferEffects');
    expect(canRestorePendingRequests(JSON.parse(JSON.stringify(asked)))).toBe(true);
  });
});

describe('Tempt with Reflections (EDHREC cluster 275)', () => {
  it.each(ENGINE)('%s: copies of its target creature for the caster, the taker, and the caster again', who => {
    const [behind, ...ahead] = others(who), reflections = card('Tempt with Reflections', who), angel = card('Serra Angel', who);
    const s = board(who, { [who + 'Hand']: [reflections], [who + 'Battlefield']: [angel, ...bears(who, 1)], [who + 'ManaPool']: pool({ U: 1, C: 3 }),
      [behind + 'Battlefield']: [], ...Object.fromEntries(ahead.map(seat => [seat + 'Battlefield', bears(seat, 5)])) });
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: reflections.instanceId, targetCardId: angel.instanceId });
    expect(cast.stack.find(i => i.card.instanceId === reflections.instanceId)?.targetCardId).toBe(angel.instanceId);
    const done = drain(cast);
    const angels = seat => done[seat + 'Battlefield'].filter(c => c.isToken && c.name === 'Serra Angel');
    expect(angels(who)).toHaveLength(2);
    expect(angels(behind)).toHaveLength(1);
    ahead.forEach(seat => expect(angels(seat)).toHaveLength(0));
  });
});
