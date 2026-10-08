// EDHREC cluster 431 — Patriarch's Bidding: each player chooses a creature
// type, and each player returns all creature cards of a type chosen this way
// from their graveyard to the battlefield. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bidding-431.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resumeRequest } from '../requests';
import { CREATURE_TYPES } from '../creatureTypeEffects';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_pb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const names = (s, seat, zone) => (s[seat + zone] || []).map(c => c.name).sort();

describe("Patriarch's Bidding (EDHREC cluster 431)", () => {
  it.each(ENGINE)('%s: each engine seat names its commonest graveyard type; its Elves and an opponent\'s Bears return, the rest stay', who => {
    const [foe] = SEATS.filter(s => s !== who);
    const bidding = card("Patriarch's Bidding", who);
    const s = table(who, { [who + 'Hand']: [bidding], [who + 'ManaPool']: pool({ B: 2, C: 3 }),
      [who + 'Graveyard']: [card('Llanowar Elves', who), card('Elvish Mystic', who), card('Goblin Guide', who)],
      [foe + 'Graveyard']: [card('Grizzly Bears', foe), card('Grizzly Bears', foe), card('Hill Giant', foe)] });
    const done = act(s, who, { type: 'CAST_SPELL', cardId: bidding.instanceId });
    expect(names(done, who, 'Battlefield')).toEqual(['Elvish Mystic', 'Llanowar Elves']);
    expect(names(done, foe, 'Battlefield')).toEqual(['Grizzly Bears', 'Grizzly Bears']);
    expect([names(done, who, 'Graveyard'), names(done, foe, 'Graveyard')]).toEqual([['Goblin Guide', "Patriarch's Bidding"], ['Hill Giant']]);
  });

  it('the human names Giant: their Hill Giant returns beside the engine seats\' choices', () => {
    const bidding = card("Patriarch's Bidding", 'ai');
    const s = { ...table('ai', { playerGraveyard: [card('Hill Giant', 'player'), card('Grizzly Bears', 'player')], aiGraveyard: [card('Goblin Guide', 'ai')],
      stack: [{ instanceId: 'stack_bidding', controller: 'ai', card: bidding }] }), seats: { ...fourSeatState().seats, player: { kind: 'human' } } };
    const asked = resolveScriptedItem(s, s.stack[0], {});
    const request = asked.requests?.[0];
    expect([request?.choiceKind, request?.labels.length]).toEqual(['creatureType', CREATURE_TYPES.length]);
    const done = resumeRequest(s, JSON.parse(JSON.stringify(request)), CREATURE_TYPES.indexOf('Giant'), {}).state;
    expect([names(done, 'player', 'Battlefield'), names(done, 'player', 'Graveyard'), names(done, 'ai', 'Battlefield')]).toEqual([['Hill Giant'], ['Grizzly Bears'], ['Goblin Guide']]);
    expect(done.stack).toHaveLength(0);
  });
});
