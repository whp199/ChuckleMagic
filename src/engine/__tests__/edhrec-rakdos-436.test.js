// EDHREC cluster 436 — Rakdos, Lord of Riots: "You can't cast Rakdos unless
// an opponent lost life this turn." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-rakdos-436.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { printedCastTimingProblem } from '../castingTiming';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_rk_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));

describe('Rakdos, Lord of Riots (EDHREC cluster 436)', () => {
  it.each(ENGINE)('%s: not castable until an opponent has lost life this turn; then it is', who => {
    const [foe] = SEATS.filter(s => s !== who);
    const rakdos = card('Rakdos, Lord of Riots', who);
    const quiet = table(who, { [who + 'Hand']: [rakdos], [who + 'ManaPool']: pool({ B: 2, R: 2 }) });
    expect(printedCastTimingProblem(rakdos, quiet, who)).toMatch(/opponent lost life this turn/);
    // The seat's cast is refused by the validator every engine action passes.
    expect(validateAiAction(viewFor(quiet, who), swapAction({ type: 'CAST_SPELL', cardId: rakdos.instanceId }, who, 'ai')).ok).toBe(false);
    // Its own life lost does not count.
    expect(printedCastTimingProblem(rakdos, { ...quiet, lifeLostThisTurn: { [who]: 3 } }, who)).toMatch(/opponent lost life/);
    const bled = { ...quiet, lifeLostThisTurn: { [foe]: 2 } };
    expect(printedCastTimingProblem(rakdos, bled, who)).toBeNull();
    expect(validateAiAction(viewFor(bled, who), swapAction({ type: 'CAST_SPELL', cardId: rakdos.instanceId }, who, 'ai')).ok).toBe(true);
    const cast = act(bled, who, { type: 'CAST_SPELL', cardId: rakdos.instanceId });
    expect(cast[who + 'Battlefield'].map(c => c.name)).toEqual(['Rakdos, Lord of Riots']);
  });
});
