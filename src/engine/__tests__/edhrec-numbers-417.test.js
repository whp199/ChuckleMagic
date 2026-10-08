// EDHREC cluster 417 — numbers chosen: Talion, the Kindly Lord's number as
// it enters, read by its trigger on an opponent's spell of that mana value,
// power or toughness; and Expel the Interlopers' number as it resolves, every
// creature of that power or more destroyed. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-numbers-417.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_nm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const engineFoe = who => SEATS.filter(s => s !== who).find(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const library = (who, n = 4) => Array.from({ length: n }, () => card('Island', who));
const alive = (s, seat, c) => (s[seat + 'Battlefield'] || []).some(x => x.instanceId === c.instanceId);

describe('numbers chosen (EDHREC cluster 417)', () => {
  it.each(ENGINE)('%s: Talion chooses a number as it enters, and an opponent\'s spell of that power costs them 2 life and draws its controller a card', who => {
    const foe = engineFoe(who), talion = card('Talion, the Kindly Lord', who);
    const entered = drain(applyMutations(table(who, { [who + 'Hand']: [talion] }), [{ type: 'MOVE_CARD', cardId: talion.instanceId, to: 'battlefield' }], who));
    const n = entered[who + 'Battlefield'].find(c => c.instanceId === talion.instanceId)?.chosenNumber;
    expect(n >= 1 && n <= 10).toBe(true);
    const chosen = { ...talion, chosenNumber: 3 };
    const s = table(foe, { [who + 'Battlefield']: [chosen], [who + 'Library']: library(who) });
    const giant = card('Hill Giant', foe), bears = card('Grizzly Bears', foe);
    const hit = drain(emitEvent(s, { type: 'cast', controller: foe, subject: giant }, { forceStackTriggers: true }).state);
    expect([hit[foe + 'Life'], hit[who + 'Hand'].length]).toEqual([38, 1]);
    const miss = drain(emitEvent(s, { type: 'cast', controller: foe, subject: bears }, { forceStackTriggers: true }).state);
    expect([miss[foe + 'Life'], miss[who + 'Hand'].length]).toEqual([40, 0]);
  });

  it.each(ENGINE)('%s: an engine seat\'s Expel the Interlopers takes the opposition\'s big creatures and spares its own Grizzly Bears', who => {
    const foe = engineFoe(who), expel = card('Expel the Interlopers', who);
    const angel = card('Serra Angel', foe), giant = card('Hill Giant', foe), bears = card('Grizzly Bears', who);
    const done = act(table(who, { [who + 'Hand']: [expel], [who + 'ManaPool']: pool({ W: 2, C: 3 }), [foe + 'Battlefield']: [angel, giant], [who + 'Battlefield']: [bears] }), who,
      { type: 'CAST_SPELL', cardId: expel.instanceId });
    expect([alive(done, foe, angel), alive(done, foe, giant), alive(done, who, bears)]).toEqual([false, false, true]);
  });

  it.each(ENGINE)('%s: the human chooses 4 for Expel the Interlopers, and only the Serra Angel is destroyed', who => {
    const expel = card('Expel the Interlopers', 'player'), angel = card('Serra Angel', who), giant = card('Hill Giant', who);
    const s = table('player', { seats: { ...fourSeatState().seats, player: { kind: 'human' } }, [who + 'Battlefield']: [angel, giant],
      stack: [{ instanceId: 'stack_expel', controller: 'player', card: expel }] });
    const asked = drain(s);
    expect(asked.pendingResolutionChoice?.labels?.[4]).toBe('4 (1 creature)');
    const done = drain(answerResolutionChoice(asked, 4));
    expect([alive(done, who, angel), alive(done, who, giant)]).toEqual([false, true]);
    expect(done.stack).toHaveLength(0);
  });
});
