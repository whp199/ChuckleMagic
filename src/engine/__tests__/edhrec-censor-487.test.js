// EDHREC cluster 487 — Phyrexian Censor: "Each player can't cast more than
// one non-Phyrexian spell each turn." and "Non-Phyrexian creatures enter
// tapped." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-censor-487.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { castCountLimitOf, isPhyrexianSpell } from '../castLimitShape';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { canCastNow } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const castBy = (s, who, spell, target) => drain(fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: spell.instanceId, ...(target ? { targetCardId: target } : {}) }, who, 'ai')).state, who));
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const CENSOR_SEAT = 'ai2';
const table = (who, hand) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  [CENSOR_SEAT + 'Battlefield']: [card('Phyrexian Censor', CENSOR_SEAT)], [who + 'Hand']: hand, [who + 'ManaPool']: pool({ R: 2, B: 3, G: 2 }) });

describe('Phyrexian Censor (EDHREC cluster 487)', () => {
  it('reads the non-Phyrexian limit, and a Phyrexian spell by its type line', () => {
    expect(castCountLimitOf("Each player can't cast more than one non-Phyrexian spell each turn.")).toEqual({ scope: 'nonPhyrexian' });
    expect([isPhyrexianSpell(card('Phyrexian Rager', 'ai')), isPhyrexianSpell(card('Grizzly Bears', 'ai'))]).toEqual([true, false]);
  });

  it.each([...ENGINE.filter(s => s !== CENSOR_SEAT), 'player'])('%s: one non-Phyrexian spell a turn, a Phyrexian one beside it', who => {
    const seat = s => who === 'player' ? human(s, 'player') : s;
    const bolt = card('Lightning Bolt', who), bolt2 = card('Lightning Bolt', who), rager = card('Phyrexian Rager', who);
    const foe = SEATS.find(s => s !== who && s !== CENSOR_SEAT);
    const one = castBy(seat(table(who, [bolt, bolt2, rager])), who, bolt, foe);
    expect(one.spellsCastThisTurn[who]).toMatchObject({ all: 1 });
    const refused = canCastNow(bolt2, one, who);
    expect([refused.ok, refused.reason]).toEqual([false, "AI2's Phyrexian Censor: you can't cast more than one non-Phyrexian spell each turn."]);
    expect(canCastNow(rager, one, who).ok).toBe(true);
    const two = castBy(one, who, rager);
    expect([two.spellsCastThisTurn[who].phyrexian, canCastNow(bolt2, two, who).ok]).toEqual([1, false]);
    // A Phyrexian spell first leaves the one non-Phyrexian spell.
    const first = castBy(seat(table(who, [rager, bolt])), who, rager);
    expect(canCastNow(bolt, first, who).ok).toBe(true);
  });

  it('a non-Phyrexian creature enters tapped at every seat, its controller\'s too; a Phyrexian one untapped', () => {
    for (const who of SEATS) {
      const bears = card('Grizzly Bears', who), rager = card('Phyrexian Rager', who);
      const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [CENSOR_SEAT + 'Battlefield']: [card('Phyrexian Censor', CENSOR_SEAT)], [who + 'Hand']: [bears, rager],
        [who + 'Library']: Array.from({ length: 4 }, () => card('Swamp', who)) };
      const entered = applyMutations(s, [bears, rager].map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who })), who, { tokensData: [] });
      const field = entered[who + 'Battlefield'];
      expect([field.find(c => c.name === 'Grizzly Bears').tapped, field.find(c => c.name === 'Phyrexian Rager').tapped]).toEqual([true, false]);
    }
  });
});
