// EDHREC cluster 481 — madness costs with more than mana: Shadowgrange
// Archfiend's "Madness—{2}{B}, Pay 8 life." and Emrakul, the World Anew's
// "Madness—Pay six {C}." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-madness-life-481.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { madnessCostOf, madnessLifeOf } from '../madness';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ml_${++seq}`, owner, summoningSickness: false, ...extra });
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const drain = s => { let n = s; for (let i = 0; i < 12 && n.stack.length && !n.pendingResolutionCast && !n.pendingResolutionChoice; i++) n = resolveTop(n); return n; };
const discard = (s, who, c) => applyMutations(s, [{ type: 'DISCARD', controller: who, amount: 1, cardIds: [c.instanceId] }], who);
const ENGINE = SEATS.filter(s => s !== 'player');

describe('Madness with life, and in words (EDHREC cluster 481)', () => {
  it('reads both costs', () => {
    expect([madnessCostOf(card('Shadowgrange Archfiend', 'ai')), madnessLifeOf(card('Shadowgrange Archfiend', 'ai'))]).toEqual(['{2}{B}', 8]);
    expect([madnessCostOf(card('Emrakul, the World Anew', 'ai')), madnessLifeOf(card('Emrakul, the World Anew', 'ai'))]).toEqual(['{C}{C}{C}{C}{C}{C}', 0]);
  });

  it.each(ENGINE)('%s discards Shadowgrange Archfiend and casts it for {2}{B} and 8 life', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who });
    const fiend = card('Shadowgrange Archfiend', who);
    s[who + 'Hand'] = [fiend]; s[who + 'ManaPool'] = { W: 0, U: 0, B: 1, R: 0, G: 0, C: 2 };
    const done = drain(discard(s, who, fiend));
    expect(done[who + 'Battlefield'].map(c => c.name)).toEqual(['Shadowgrange Archfiend']);
    expect(done[who + 'Life']).toBe(32);
  });

  it.each(ENGINE)('%s at 5 life cannot pay the 8, and the Archfiend goes to its graveyard', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who });
    const fiend = card('Shadowgrange Archfiend', who);
    s[who + 'Hand'] = [fiend]; s[who + 'ManaPool'] = { W: 0, U: 0, B: 1, R: 0, G: 0, C: 2 }; s[who + 'Life'] = 5;
    const done = drain(discard(s, who, fiend));
    expect([done[who + 'Graveyard'].map(c => c.name), done[who + 'Life']]).toEqual([['Shadowgrange Archfiend'], 5]);
  });
});
