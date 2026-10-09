// EDHREC cluster 463 — a keyword of the controller's choice. Orcish Medicine:
// "Target creature gains your choice of lifelink or indestructible until end
// of turn. Amass Orcs 1." Angelic Skirmisher: "At the beginning of each
// combat, choose first strike, vigilance, or lifelink. Creatures you control
// gain that ability until end of turn." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-keyword-choice-463.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_kc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const has = (s, c, keyword) => hasKeywordWithStatics(live(s, c), keyword, computeStatics(s));
const army = (s, who) => (s[who + 'Battlefield'] || []).find(c => /Army/.test(c.name || ''));
const combat = (s, seat) => emitEvent({ ...s, activePlayer: seat, currentPhase: 'beginCombat' }, { type: 'beginCombat', controller: seat }, { forceStackTriggers: true }).state;

describe('A keyword of the controller\'s choice (EDHREC cluster 463)', () => {
  it.each(ENGINE)('%s: Orcish Medicine gives its creature lifelink and amasses Orcs 1', who => {
    const bears = card('Grizzly Bears', who), medicine = card('Orcish Medicine', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [bears], [who + 'Hand']: [medicine], [who + 'ManaPool']: pool({ B: 1, C: 1 }) };
    const done = act(s, who, { type: 'CAST_SPELL', cardId: medicine.instanceId, targetCardId: bears.instanceId });
    expect(has(done, bears, 'lifelink')).toBe(true);
    expect(has(done, bears, 'indestructible')).toBe(false);
    expect(army(done, who)?.counters).toMatchObject({ '+1/+1': 1 });
  });

  it.each(ENGINE)('%s: against a Lightning Bolt aimed at its creature, Orcish Medicine chooses indestructible', who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', bears = card('Grizzly Bears', who), medicine = card('Orcish Medicine', who), bolt = card('Lightning Bolt', foe);
    const s = { ...fourSeatState({ activePlayer: foe, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [bears], [who + 'Hand']: [medicine],
      [who + 'ManaPool']: pool({ B: 1, C: 1 }), stack: [spellItem(bolt, foe, { targetCardId: bears.instanceId })] };
    const done = act(s, who, { type: 'CAST_SPELL', cardId: medicine.instanceId, targetCardId: bears.instanceId });
    expect(done.logHistory.some(l => /chooses indestructible for "Orcish Medicine"/.test(l))).toBe(true);
    expect(live(done, bears)).toBeDefined();
  });

  it("the human's Orcish Medicine asks which keyword, and grants the one chosen with the amass", () => {
    const bears = card('Grizzly Bears', 'player'), medicine = card('Orcish Medicine', 'player');
    const s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', playerBattlefield: [bears] }), 'player');
    const r = resolveScriptedItem(s, spellItem(medicine, 'player', { targetCardId: bears.instanceId }));
    expect(r.requests).toHaveLength(1);
    expect(r.requests[0]).toMatchObject({ type: 'chooseOne', who: 'player', sourceCardName: 'Orcish Medicine', choiceKind: 'keyword', labels: ['Lifelink', 'Indestructible'], min: 1, max: 1 });
    const done = applyMutations({ ...s, stack: [] }, r.requests[0].optionMutations[1], 'player', {});
    expect(has(done, bears, 'indestructible')).toBe(true);
    expect(has(done, bears, 'lifelink')).toBe(false);
    expect(army(done, 'player')).toBeDefined();
  });

  it.each(ENGINE)("%s: Angelic Skirmisher gives its controller's creatures a keyword at the beginning of each combat, an opponent's too", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', angel = card('Angelic Skirmisher', who), bears = card('Grizzly Bears', who), theirs = card('Grizzly Bears', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [angel, bears], [foe + 'Battlefield']: [theirs] };
    for (const seat of [who, foe]) {
      const pending = combat(s, seat);
      expect(pending.stack).toHaveLength(1);
      const done = drain(pending);
      expect([angel, bears].map(c => has(done, c, 'first strike'))).toEqual([true, true]);
      expect(has(done, theirs, 'first strike')).toBe(false);
    }
  });

  it("the human's Angelic Skirmisher asks for one of its three keywords", () => {
    const angel = card('Angelic Skirmisher', 'player'), bears = card('Grizzly Bears', 'player');
    const s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', playerBattlefield: [angel, bears] }), 'player');
    const pending = combat(s, 'player');
    const r = resolveScriptedItem(pending, pending.stack.at(-1));
    expect(r.requests?.[0]).toMatchObject({ type: 'chooseOne', sourceCardName: 'Angelic Skirmisher', labels: ['First strike', 'Vigilance', 'Lifelink'] });
    const done = applyMutations({ ...pending, stack: [] }, r.requests[0].optionMutations[2], 'player', {});
    expect([angel, bears].map(c => has(done, c, 'lifelink'))).toEqual([true, true]);
  });
});
