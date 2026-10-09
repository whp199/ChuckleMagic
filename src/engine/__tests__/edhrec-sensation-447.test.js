// EDHREC cluster 447 — Crawling Sensation: "Whenever one or more land cards
// are put into your graveyard from anywhere for the first time each turn,
// create a 1/1 green Insect creature token." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-sensation-447.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_cs_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const insects = (s, who) => s[who + 'Battlefield'].filter(c => c.isToken && /\bInsect\b/.test(c.typeLine || c.name || '')).length;
const toGraveyard = (s, who, id) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard' }], who, { forceStackTriggers: true }));

describe('Crawling Sensation (EDHREC cluster 447)', () => {
  it.each(ENGINE)('%s: the first land card put into its controller\'s graveyard each turn makes an Insect, on any player\'s turn; a creature card makes none', who => {
    const foe = foeOf(who), hand = [card('Grizzly Bears', who), card('Forest', who), card('Forest', who), card('Forest', who)];
    const s = { ...fourSeatState({ activePlayer: foe, priorityPlayer: foe, currentPhase: 'main1' }), [who + 'Battlefield']: [card('Crawling Sensation', who)], [who + 'Hand']: hand };
    const creature = toGraveyard(s, who, hand[0].instanceId);
    expect(insects(creature, who)).toBe(0);
    const first = toGraveyard(creature, who, hand[1].instanceId);
    expect(insects(first, who)).toBe(1);
    const second = toGraveyard(first, who, hand[2].instanceId);
    expect(insects(second, who)).toBe(1);
    const nextTurn = toGraveyard({ ...second, turnNumber: (second.turnNumber || 1) + 1, activePlayer: who, priorityPlayer: who }, who, hand[3].instanceId);
    expect(insects(nextTurn, who)).toBe(2);
  });
});
