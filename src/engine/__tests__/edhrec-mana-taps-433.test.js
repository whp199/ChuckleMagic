// EDHREC cluster 433 — an opponent's mana tap, watched: Vorinclex, Voice of
// Hunger's "that land doesn't untap during its controller's next untap step"
// and Treasure Nabber's "gain control of that artifact until the end of your
// next turn". Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mana-taps-433.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { turnOrdinal } from '../phases';
import { clearCleanupEffects } from '../../services/gameEngine';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_mt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const foeOf = who => SEATS.find(s => s !== who && s !== 'player') || SEATS.find(s => s !== who);

describe("an opponent's mana tap, watched (EDHREC cluster 433)", () => {
  it.each(ENGINE)("%s: Vorinclex — the Forests an opponent taps to cast Grizzly Bears don't untap during their next untap step", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', foe), forests = [card('Forest', foe), card('Forest', foe)];
    const s = table(foe, { [who + 'Battlefield']: [card('Vorinclex, Voice of Hunger', who)], [foe + 'Battlefield']: forests, [foe + 'Hand']: [bears] });
    const done = act(s, foe, { type: 'CAST_SPELL', cardId: bears.instanceId });
    expect(done[foe + 'Battlefield'].some(c => c.name === 'Grizzly Bears')).toBe(true);
    expect(done[foe + 'Battlefield'].filter(c => c.name === 'Forest').map(c => [c.tapped, c.skipNextUntap])).toEqual([[true, true], [true, true]]);
  });

  it.each(ENGINE)("%s: Treasure Nabber takes the Sol Ring an opponent taps for mana until the end of its controller's next turn", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', foe), ring = card('Sol Ring', foe);
    const s = table(foe, { [who + 'Battlefield']: [card('Treasure Nabber', who)], [foe + 'Battlefield']: [ring, card('Forest', foe)], [foe + 'Hand']: [bears] });
    const done = act(s, foe, { type: 'CAST_SPELL', cardId: bears.instanceId });
    const taken = done[who + 'Battlefield'].find(c => c.instanceId === ring.instanceId);
    expect(taken?.controlUntilOrdinal).toBeGreaterThan(turnOrdinal(done));
    expect(done[foe + 'Battlefield'].some(c => c.instanceId === ring.instanceId)).toBe(false);
    // This turn's cleanup keeps it; the cleanup of that turn returns it.
    expect(clearCleanupEffects(done)[who + 'Battlefield'].some(c => c.instanceId === ring.instanceId)).toBe(true);
    // The end of the taker's next turn: this round's or the next, the taker active.
    const round = Number(done.turnNumber) || 1;
    const next = [round, round + 1].map(n => ({ ...done, turnNumber: n, activePlayer: who })).find(st => turnOrdinal(st) > turnOrdinal(done));
    expect(turnOrdinal(next)).toBe(taken.controlUntilOrdinal);
    expect(clearCleanupEffects(next)[foe + 'Battlefield'].some(c => c.instanceId === ring.instanceId)).toBe(true);
  });
});
