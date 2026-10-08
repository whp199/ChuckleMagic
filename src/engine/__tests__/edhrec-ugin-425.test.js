// EDHREC cluster 425 — Ugin, the Ineffable's +1: the top card of the library
// exiled face down, a 2/2 Spirit made, and when that token leaves the
// battlefield the exiled card goes to its owner's hand. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-ugin-425.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ug_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const spiritOf = (s, who) => (s[who + 'Battlefield'] || []).find(c => c.isToken && /Spirit/.test(c.typeLine || ''));

describe("Ugin, the Ineffable's +1 (EDHREC cluster 425)", () => {
  const plusOne = who => {
    const ugin = card('Ugin, the Ineffable', who, { counters: { loyalty: 4 } }), giant = card('Hill Giant', who);
    const ability = compileAbilities(ugin).filter(a => a.kind === 'loyalty')[0];
    const done = act(table(who, { [who + 'Battlefield']: [ugin], [who + 'Library']: [giant, card('Island', who), card('Island', who)] }), who,
      { type: 'ACTIVATE_ABILITY', cardId: ugin.instanceId, abilityId: ability.id });
    return { done, ugin, giant };
  };

  it.each(ENGINE)('%s: the top card is exiled face down and a 2/2 Spirit carries it; Ugin goes to 5 loyalty', who => {
    const { done, ugin, giant } = plusOne(who);
    const exiled = done[who + 'Exile'].find(c => c.instanceId === giant.instanceId);
    expect(exiled?.faceDown).toBe(true);
    const spirit = spiritOf(done, who);
    expect([spirit?.power, spirit?.toughness, spirit?.exileToHandOnLeave?.cardId]).toEqual([2, 2, giant.instanceId]);
    expect(done[who + 'Battlefield'].find(c => c.instanceId === ugin.instanceId)?.counters?.loyalty).toBe(5);
    expect(done[who + 'Library']).toHaveLength(2);
  });

  it.each(ENGINE)('%s: when the Spirit dies, Hill Giant goes from exile to its owner\'s hand', who => {
    const { done, giant } = plusOne(who);
    const spirit = spiritOf(done, who);
    const gone = drain(applyMutations(done, [{ type: 'MOVE_CARD', cardId: spirit.instanceId, to: 'graveyard' }], who, { forceStackTriggers: true }));
    expect(gone[who + 'Hand'].map(c => c.name)).toEqual(['Hill Giant']);
    expect(gone[who + 'Exile'].some(c => c.instanceId === giant.instanceId)).toBe(false);
    // The card already gone from exile: nothing comes back.
    const moved = applyMutations(done, [{ type: 'MOVE_CARD', cardId: giant.instanceId, to: 'graveyard' }], who);
    const later = drain(applyMutations(moved, [{ type: 'MOVE_CARD', cardId: spirit.instanceId, to: 'graveyard' }], who, { forceStackTriggers: true }));
    expect(later[who + 'Hand']).toHaveLength(0);
  });
});
