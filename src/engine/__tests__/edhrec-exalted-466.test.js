// EDHREC cluster 466 — exalted granted. Sublime Archangel: "Exalted. Other
// creatures you control have exalted." Rammas Echor, Ancient Shield: "At the
// beginning of combat on your turn, creatures you control with defender gain
// exalted until end of turn." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-exalted-466.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { declareAttackers } from '../attackers';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { effectiveStats } from '../statics';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ex_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const board = (who, field) => fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers', [who + 'Battlefield']: field });
const attack = (s, who, cards) => { const res = declareAttackers(s, who, cards.map(c => ({ cardId: c.instanceId, defender: SEATS.find(x => x !== who) }))); expect(res.refused).toEqual([]); return res.state; };
const power = (s, c) => effectiveStats(s, SEATS.flatMap(x => s[x + 'Battlefield']).find(x => x.instanceId === c.instanceId)).power;
const combat = (s, seat) => drain(emitEvent({ ...s, activePlayer: seat, currentPhase: 'beginCombat' }, { type: 'beginCombat', controller: seat }, { forceStackTriggers: true }).state);

describe('Exalted granted (EDHREC cluster 466)', () => {
  it.each(ENGINE)("%s: with Sublime Archangel, a lone attacker gets +1/+1 for the Angel's exalted and each other creature's", who => {
    const angel = card('Sublime Archangel', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const declared = attack(board(who, [angel, bears, giant]), who, [bears]);
    expect(declared.stack).toHaveLength(3);
    expect(power(drain(declared), bears)).toBe(5);
    expect(attack(board(who, [angel, bears, giant]), who, [bears, giant]).stack).toEqual([]);
  });

  it.each(ENGINE)("%s: an opponent's Sublime Archangel gives its seat's lone attacker nothing", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', bears = card('Grizzly Bears', who);
    const s = { ...board(who, [bears, card('Hill Giant', who)]), [foe + 'Battlefield']: [card('Sublime Archangel', foe)] };
    expect(attack(s, who, [bears]).stack).toEqual([]);
  });

  it.each(ENGINE)("%s: Rammas Echor gives its controller's Wall of Omens exalted for the turn, on its controller's turn only", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', echor = card('Rammas Echor, Ancient Shield', who), wall = card('Wall of Omens', who), bears = card('Grizzly Bears', who);
    const s = board(who, [echor, wall, bears]);
    expect(emitEvent({ ...s, activePlayer: foe, currentPhase: 'beginCombat' }, { type: 'beginCombat', controller: foe }, { forceStackTriggers: true }).state.stack).toEqual([]);
    const armed = combat(s, who);
    const declared = attack({ ...armed, currentPhase: 'declareAttackers' }, who, [bears]);
    expect(declared.stack).toHaveLength(1);
    const done = drain(declared);
    expect(power(done, bears)).toBe(3);
    const nextTurn = progressPhase({ ...done, currentPhase: 'end' });
    expect(attack(board(who, nextTurn[who + 'Battlefield'].map(c => ({ ...c, tapped: false, attacking: false }))), who, [bears]).stack).toEqual([]);
  });
});
