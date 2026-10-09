// EDHREC cluster 484 — Champions from Beyond's Full Party: "Whenever you
// attack with eight or more creatures, those creatures get +4/+4 until end of
// turn." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-party-484.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resumeRequest } from '../requests';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
// Each trigger resolved; a human's scry 2 (Light Party) answered with both kept on top.
const drain = s => { let n = s; for (let i = 0; i < 40; i++) {
  const q = n.pendingResolutionChoice;
  if (q?.resumeKey === 'lookOrder') { n = resumeRequest(n, q, q.min === 0 ? [] : q.cards.map(c => c.instanceId)).state; continue; }
  if (!n.stack.length || q) break;
  const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const board = (who, n) => {
  const bears = Array.from({ length: n }, () => card('Grizzly Bears', who));
  return { bears, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }),
    ...Object.fromEntries(SEATS.map(x => [x + 'Library', Array.from({ length: 8 }, () => card('Island', x))])),
    [who + 'Battlefield']: [card('Champions from Beyond', who), ...bears] } };
};
const attack = (s, who, bears) => drain(act(s, who, { type: 'DECLARE_ATTACKERS', attackers: bears.map(b => ({ cardId: b.instanceId, defender: SEATS.find(x => x !== who) })) }));
const powers = (s, who, bears) => bears.map(b => effectiveStats(s, s[who + 'Battlefield'].find(c => c.instanceId === b.instanceId)).power);

describe("Champions from Beyond's Full Party (EDHREC cluster 484)", () => {
  it('reads "those creatures" as the declaration\'s attackers', () => {
    const full = compileAbilities(card('Champions from Beyond', 'ai')).find(a => /eight/.test(a.trigger || ''));
    expect(full.effects).toMatchObject([{ kind: 'attackersGrant', power: 4, toughness: 4, defenders: 'any' }]);
  });

  it.each([...ENGINE, 'player'])('%s: eight attackers each get +4/+4; seven do not', who => {
    const seat = s => who === 'player' ? human(s, 'player') : s;
    const eight = board(who, 8), done = attack(seat(eight.s), who, eight.bears);
    expect(powers(done, who, eight.bears)).toEqual(Array(8).fill(6));
    // Light Party still draws a card at four or more.
    expect(done[who + 'Hand']).toHaveLength(1);
    const seven = board(who, 7), quiet = attack(seat(seven.s), who, seven.bears);
    expect(powers(quiet, who, seven.bears)).toEqual(Array(7).fill(2));
  });

  it.each(ENGINE)('%s: a bear left home is not pumped', who => {
    const nine = board(who, 9), done = attack(nine.s, who, nine.bears.slice(0, 8));
    expect(powers(done, who, nine.bears)).toEqual([...Array(8).fill(6), 2]);
  });
});
