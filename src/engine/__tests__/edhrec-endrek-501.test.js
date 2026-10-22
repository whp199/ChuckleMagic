// EDHREC cluster 501 — Endrek Sahr, Master Breeder: "When you control seven
// or more Thrulls, sacrifice Endrek Sahr." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-endrek-501.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { runStateBasedActions } from '../sba';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_es_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const thrull = owner => ({ instanceId: `${owner}_thrull_${++seq}`, owner, name: 'Thrull Token', typeLine: 'Token Creature — Thrull', power: 1, toughness: 1, isToken: true, counters: {}, tapped: false, enteredAt: seq });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const table = (who, field) => fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1', [who + 'Battlefield']: [card('Endrek Sahr, Master Breeder', who), ...field] });
const thrulls = (who, n) => Array.from({ length: n }, () => thrull(who));

describe('Endrek Sahr, Master Breeder (EDHREC cluster 501)', () => {
  it('reads the state trigger and the sacrifice by its name', () => {
    const state = compileAbilities(card('Endrek Sahr, Master Breeder', 'ai')).find(a => /seven or more Thrulls/.test(a.trigger || ''));
    expect(state.effects).toMatchObject([{ kind: 'sacrificeSelf', subjectName: 'Endrek Sahr' }]);
  });

  it.each(SEATS)('%s: seven Thrulls, and Endrek Sahr is sacrificed; six, and it stays', who => {
    const seven = drain(runStateBasedActions(table(who, thrulls(who, 7))));
    expect(seven[who + 'Graveyard'].map(c => c.name)).toEqual(['Endrek Sahr, Master Breeder']);
    const six = drain(runStateBasedActions(table(who, [...thrulls(who, 6), card('Grizzly Bears', who)])));
    expect([six.stack.length, six[who + 'Battlefield'].some(c => /^Endrek/.test(c.name))]).toEqual([0, true]);
  });

  it.each(SEATS)('%s: a Changeling counts as a Thrull; another seat\'s Thrulls do not', who => {
    const foe = SEATS.find(s => s !== who);
    const mixed = drain(runStateBasedActions(table(who, [...thrulls(who, 6), card('Changeling Outcast', who)])));
    expect(mixed[who + 'Graveyard'].map(c => c.name)).toEqual(['Endrek Sahr, Master Breeder']);
    const theirs = drain(runStateBasedActions({ ...table(who, thrulls(who, 3)), [foe + 'Battlefield']: thrulls(foe, 7) }));
    expect(theirs[who + 'Battlefield'].some(c => /^Endrek/.test(c.name))).toBe(true);
  });
});
