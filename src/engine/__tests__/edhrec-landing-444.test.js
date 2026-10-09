// EDHREC cluster 444 — Legion's Landing: "When you attack with three or more
// creatures, transform Legion's Landing." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-landing-444.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { declareAttackers } from '../attackers';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ll_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const LANDING = "Legion's Landing // Adanto, the First Fort";
const landing = (s, seat, id) => (s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);

describe("Legion's Landing (EDHREC cluster 444)", () => {
  it.each(ENGINE)('%s: three attackers transform it into Adanto, the First Fort; two do not', who => {
    const foe = foeOf(who), field = () => [card(LANDING, who), card('Grizzly Bears', who), card('Grizzly Bears', who), card('Hill Giant', who)];
    const attack = (n) => {
      const mine = field(), s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }), [who + 'Battlefield']: mine };
      return { id: mine[0].instanceId, done: drain(declareAttackers(s, who, mine.slice(1, 1 + n).map(c => ({ cardId: c.instanceId, defender: foe }))).state) };
    };
    const two = attack(2), three = attack(3);
    expect(landing(two.done, who, two.id).name).toBe(LANDING);
    const fort = landing(three.done, who, three.id);
    expect([fort.name, /\bLand\b/.test(fort.typeLine)]).toEqual(['Adanto, the First Fort', true]);
  });
});
