// EDHREC cluster 457 — Command Bridge: "This land enters tapped. When this
// land enters, sacrifice it unless you tap an untapped permanent you
// control." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bridge-457.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const play = (s, who, land) => drain(fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'PLAY_LAND', cardId: land.instanceId }, who, 'ai')).state, who));
const named = (s, seat, name) => (s[seat + 'Battlefield'] || []).find(c => c.name === name);

describe('Command Bridge (EDHREC cluster 457)', () => {
  it.each(ENGINE)('%s: an engine seat taps its least valuable untapped permanent to keep it; with none it is sacrificed', who => {
    const bridge = card('Command Bridge', who);
    const kept = play(board(who, { [who + 'Hand']: [bridge], [who + 'Battlefield']: [card('Grizzly Bears', who), card('Forest', who), card('Sol Ring', who)] }), who, bridge);
    expect([named(kept, who, 'Command Bridge')?.tapped, named(kept, who, 'Sol Ring').tapped, named(kept, who, 'Forest').tapped, named(kept, who, 'Grizzly Bears').tapped]).toEqual([true, true, false, false]);
    const bridge2 = card('Command Bridge', who);
    const lost = play(board(who, { [who + 'Hand']: [bridge2], [who + 'Battlefield']: [card('Forest', who, { tapped: true })] }), who, bridge2);
    expect([named(lost, who, 'Command Bridge'), lost[who + 'Graveyard'].map(c => c.name)]).toEqual([undefined, ['Command Bridge']]);
  });

  it('the human picks the Forest to tap, or nothing and sacrifices it', () => {
    const run = pick => {
      const bridge = card('Command Bridge', 'player'), forest = card('Forest', 'player');
      const asked = play(human(board('player', { playerHand: [bridge], playerBattlefield: [forest, card('Sol Ring', 'player')] }), 'player'), 'player', bridge);
      expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', min: 0, max: 1, resumeKey: 'tapOrSacrifice' });
      return drain(answerResolutionChoice(asked, pick ? [forest.instanceId] : []));
    };
    const tapped = run(true);
    expect([named(tapped, 'player', 'Forest').tapped, !!named(tapped, 'player', 'Command Bridge')]).toEqual([true, true]);
    const sacrificed = run(false);
    expect(sacrificed.playerGraveyard.map(c => c.name)).toEqual(['Command Bridge']);
  });
});
