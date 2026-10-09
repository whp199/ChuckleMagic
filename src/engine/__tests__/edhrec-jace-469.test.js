// EDHREC cluster 469 — Jace, the Mind Sculptor: "+2: Look at the top card of
// target player's library. You may put that card on the bottom of that
// player's library." and "−12: Exile all cards from target player's library,
// then that player shuffles their hand into their library." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-jace-469.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_jm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const jace = (who, loyalty = 3) => card('Jace, the Mind Sculptor', who, { counters: { loyalty } });
const loyaltyAbility = (j, cost) => compileAbilities(j).find(a => a.costs?.[0]?.kind === 'loyalty' && a.costs[0].amount === cost);
const board = (who, over) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const names = cards => cards.map(c => c.name);

describe('Jace, the Mind Sculptor (EDHREC cluster 469)', () => {
  it.each(ENGINE)("%s: +2 puts an opponent's Shivan Dragon from the top to the bottom, and never names it", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', j = jace(who);
    const s = board(who, { [who + 'Battlefield']: [j], [foe + 'Library']: [card('Shivan Dragon', foe), card('Island', foe), card('Island', foe)] });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: j.instanceId, abilityId: loyaltyAbility(j, 2).id, targetCardId: foe });
    expect(names(done[foe + 'Library'])).toEqual(['Island', 'Island', 'Shivan Dragon']);
    expect(done[who + 'Battlefield'][0].counters.loyalty).toBe(5);
    expect(done.logHistory.some(l => /puts it on the bottom/.test(l))).toBe(true);
    expect(done.logHistory.some(l => /Shivan/.test(l))).toBe(false);
  });

  it.each(ENGINE)('%s: +2 on its own library leaves a land it needs on top', who => {
    const j = jace(who);
    const s = board(who, { [who + 'Battlefield']: [j], [who + 'Library']: [card('Island', who), card('Shivan Dragon', who)] });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: j.instanceId, abilityId: loyaltyAbility(j, 2).id, targetCardId: who });
    expect(names(done[who + 'Library'])).toEqual(['Island', 'Shivan Dragon']);
    expect(done.logHistory.some(l => /leaves it on top/.test(l))).toBe(true);
  });

  it('the human sees the top card and chooses: to the bottom, or left on top', () => {
    for (const pick of [true, false]) {
      const j = jace('player'), dragon = card('Shivan Dragon', 'ai');
      const s = human(board('player', { playerBattlefield: [j], aiLibrary: [dragon, card('Island', 'ai')] }), 'player');
      const asked = act(s, 'player', { type: 'ACTIVATE_ABILITY', cardId: j.instanceId, abilityId: loyaltyAbility(j, 2).id, targetCardId: 'ai' });
      expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', min: 0, max: 1, resumeKey: 'peekTop', who: 'player' });
      expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Shivan Dragon']);
      const done = drain(answerResolutionChoice(asked, pick ? [dragon.instanceId] : []));
      expect(names(done.aiLibrary)).toEqual(pick ? ['Island', 'Shivan Dragon'] : ['Shivan Dragon', 'Island']);
    }
  });

  it.each(ENGINE)("%s: −12 exiles an opponent's library and shuffles their hand in as their library", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', j = jace(who, 12);
    const library = [card('Island', foe), card('Shivan Dragon', foe), card('Island', foe)], hand = [card('Grizzly Bears', foe), card('Island', foe)];
    const s = board(who, { [who + 'Battlefield']: [j], [foe + 'Library']: library, [foe + 'Hand']: hand });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: j.instanceId, abilityId: loyaltyAbility(j, -12).id, targetCardId: foe });
    expect(names(done[foe + 'Exile']).sort()).toEqual(['Island', 'Island', 'Shivan Dragon']);
    expect(done[foe + 'Hand']).toEqual([]);
    expect(names(done[foe + 'Library']).sort()).toEqual(['Grizzly Bears', 'Island']);
    expect(done.logHistory.some(l => /Grizzly Bears/.test(l))).toBe(false);
  });
});
