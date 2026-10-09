// EDHREC cluster 464 — draw, then put cards back, on an ability. Brainstone:
// "{2}, {T}, Sacrifice this artifact: Draw three cards, then put two cards
// from your hand on top of your library in any order." Aminatou, the
// Fateshifter: "+1: Draw a card, then put a card from your hand on top of
// your library." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-brainstone-464.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bs_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const abilityOf = (c, kind) => compileAbilities(c).find(a => a.effects?.[0]?.kind === 'drawAfter' && a.kind === kind);
// The top of the library first: a Shivan Dragon its seat can't cast soon, then Islands.
const library = seat => [card('Shivan Dragon', seat), ...Array.from({ length: 5 }, () => card('Island', seat))];
const board = (who, over) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });

describe('Draw, then put cards back, on an ability (EDHREC cluster 464)', () => {
  it.each(ENGINE)('%s: Brainstone draws three and puts two back, the Shivan Dragon among them', who => {
    const stone = card('Brainstone', who), bears = card('Grizzly Bears', who), lib = library(who);
    const s = board(who, { [who + 'Battlefield']: [stone], [who + 'Hand']: [bears], [who + 'Library']: lib, [who + 'ManaPool']: pool({ C: 2 }) });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: stone.instanceId, abilityId: abilityOf(stone, 'activated').id });
    expect(done[who + 'Hand']).toHaveLength(2);
    expect(done[who + 'Library']).toHaveLength(5);
    expect(done[who + 'Library'].slice(0, 2).map(c => c.name)).toContain('Shivan Dragon');
    expect(done[who + 'Graveyard'].map(c => c.name)).toEqual(['Brainstone']);
    expect(done.logHistory.some(l => /puts 2 cards from their hand on top of their library\./.test(l))).toBe(true);
    expect(done.logHistory.some(l => /Shivan|Island|Bears/.test(l))).toBe(false);
  });

  it.each(ENGINE)("%s: Aminatou's +1 draws a card and puts one back", who => {
    const aminatou = card('Aminatou, the Fateshifter', who, { counters: { loyalty: 3 } }), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [aminatou], [who + 'Hand']: [bears], [who + 'Library']: library(who) });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: aminatou.instanceId, abilityId: abilityOf(aminatou, 'loyalty').id });
    expect(done[who + 'Hand']).toHaveLength(1);
    expect(done[who + 'Library']).toHaveLength(6);
    expect(done[who + 'Battlefield'].find(c => c.name === 'Aminatou, the Fateshifter').counters.loyalty).toBe(4);
  });

  it('the human chooses the two cards, the last chosen on top', () => {
    const stone = card('Brainstone', 'player'), bears = card('Grizzly Bears', 'player'), lib = library('player');
    const s = human(board('player', { playerBattlefield: [stone], playerHand: [bears], playerLibrary: lib, playerManaPool: pool({ C: 2 }) }), 'player');
    const asked = act(s, 'player', { type: 'ACTIVATE_ABILITY', cardId: stone.instanceId, abilityId: abilityOf(stone, 'activated').id });
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', min: 2, max: 2, resumeKey: 'drawAfterPutBack', sourceCardName: 'Brainstone' });
    expect(asked.pendingResolutionChoice.cards).toHaveLength(4);
    const done = drain(answerResolutionChoice(asked, [bears.instanceId, lib[0].instanceId]));
    expect(done.playerLibrary.slice(0, 2).map(c => c.name)).toEqual(['Shivan Dragon', 'Grizzly Bears']);
    expect(done.playerHand.map(c => c.name)).toEqual(['Island', 'Island']);
    expect(done.logHistory.some(l => /Shivan|Bears/.test(l))).toBe(false);
  });
});
