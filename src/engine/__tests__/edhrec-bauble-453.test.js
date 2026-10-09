// EDHREC cluster 453 — Urza's Bauble: "{T}, Sacrifice this artifact: Look at a
// card at random in target player's hand. You draw a card at the beginning of
// the next turn's upkeep." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bauble-453.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ub_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));

describe("Urza's Bauble (EDHREC cluster 453)", () => {
  it('reads the look at a random hand card and "You draw" at the next upkeep', () => {
    expect(compileAbilities(card("Urza's Bauble", 'ai'))[0].effects).toMatchObject([{ kind: 'peekTopTargetPlayer', zone: 'hand' }, { kind: 'delayedUpkeepDraw', amount: 1 }]);
  });

  it.each(ENGINE)('%s: looks at a card at random in a player\'s hand without naming it, and draws at the next upkeep', who => {
    const foe = foeOf(who), bauble = card("Urza's Bauble", who);
    const s = board(who, { [who + 'Battlefield']: [bauble], [foe + 'Hand']: [card('Shivan Dragon', foe), card('Island', foe)] });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: bauble.instanceId, abilityId: compileAbilities(bauble)[0].id, targetCardId: foe });
    expect(done[who + 'Graveyard'].map(c => c.name)).toContain("Urza's Bauble");
    expect(done.logHistory.some(l => /looks at a card at random in .+ hand/.test(l))).toBe(true);
    expect(done.logHistory.some(l => /Shivan Dragon|"Island"/.test(l))).toBe(false);
    expect(done.delayedDraws).toMatchObject([{ controller: who, amount: 1, sourceName: "Urza's Bauble" }]);
  });

  it('a human sees one card of that hand in a view-only choice, then the ability finishes', () => {
    const bauble = card("Urza's Bauble", 'player'), dragon = card('Shivan Dragon', 'ai'), island = card('Island', 'ai');
    const s = human(board('player', { playerBattlefield: [bauble], aiHand: [dragon, island] }), 'player');
    const asked = act(s, 'player', { type: 'ACTIVATE_ABILITY', cardId: bauble.instanceId, abilityId: compileAbilities(bauble)[0].id, targetCardId: 'ai' });
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'peekTop', kind: 'cards', min: 0, max: 0, audience: 'player' });
    expect(asked.pendingResolutionChoice.cards).toHaveLength(1);
    expect(['Shivan Dragon', 'Island']).toContain(asked.pendingResolutionChoice.cards[0].name);
    expect(asked.pendingResolutionChoice.prompt).toMatch(/A card at random in AI's hand/);
    const done = resumeRequest(asked, asked.pendingResolutionChoice, []).state;
    expect([done.stack.length, done.aiHand.length]).toEqual([0, 2]);
  });
});
