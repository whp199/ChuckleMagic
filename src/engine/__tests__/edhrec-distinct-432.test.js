// EDHREC cluster 432 — Eerie Ultimatum: "Return any number of permanent cards
// with different names from your graveyard to the battlefield." Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-distinct-432.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_eu_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const names = (s, seat, zone) => (s[seat + zone] || []).map(c => c.name).sort();

describe('Eerie Ultimatum (EDHREC cluster 432)', () => {
  it.each(ENGINE)('%s: an engine seat returns one of each permanent card by name, never a spell', who => {
    const eerie = card('Eerie Ultimatum', who);
    const s = table(who, { [who + 'Hand']: [eerie], [who + 'ManaPool']: pool({ W: 2, B: 3, G: 2 }),
      [who + 'Graveyard']: [card('Grizzly Bears', who), card('Grizzly Bears', who), card('Sol Ring', who), card('Forest', who), card('Lightning Bolt', who)] });
    const done = act(s, who, { type: 'CAST_SPELL', cardId: eerie.instanceId });
    expect(names(done, who, 'Battlefield')).toEqual(['Forest', 'Grizzly Bears', 'Sol Ring']);
    expect(names(done, who, 'Graveyard')).toEqual(['Eerie Ultimatum', 'Grizzly Bears', 'Lightning Bolt']);
  });

  it('the human picks two cards; a repeated name is refused and asked again', () => {
    const eerie = card('Eerie Ultimatum', 'player'), bears = card('Grizzly Bears', 'player'), bears2 = card('Grizzly Bears', 'player'), giant = card('Hill Giant', 'player');
    const s = { ...table('player', { playerGraveyard: [bears, bears2, giant, card('Lightning Bolt', 'player')], stack: [{ instanceId: 'stack_eerie', controller: 'player', card: eerie }] }),
      seats: { ...fourSeatState().seats, player: { kind: 'human' } } };
    const asked = drain(s);
    expect(asked.pendingResolutionChoice?.cards.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Grizzly Bears', 'Hill Giant']);
    const again = drain(answerResolutionChoice(asked, [bears.instanceId, bears2.instanceId]));
    expect(again.pendingResolutionChoice?.kind).toBe('cards');
    const done = drain(answerResolutionChoice(again, [bears.instanceId, giant.instanceId]));
    expect([names(done, 'player', 'Battlefield'), done.stack.length]).toEqual([['Grizzly Bears', 'Hill Giant'], 0]);
  });
});
