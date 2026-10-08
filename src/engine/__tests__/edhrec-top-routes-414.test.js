// EDHREC cluster 414 — the top card, revealed and routed: Thrasios, Triton
// Hero's scry 1, then a land onto the battlefield tapped or else that card
// drawn; Nylea, Keen-Eyed's creature card into the hand, else the card may
// go to the graveyard; and Fecund Greenshell's dig for a creature with
// toughness greater than its power. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-top-routes-414.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_tr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const of = (name, who, n) => Array.from({ length: n }, () => card(name, who));
const activate = (s, who, source) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId,
  abilityId: activatableAbilities(source, computeStatics(s)).find(a => /reveal the top card/i.test(a.raw || '')).id });

describe('the top card, revealed and routed (EDHREC cluster 414)', () => {
  it.each(ENGINE)('%s: Thrasios puts a revealed land onto the battlefield tapped, and draws a revealed nonland card', who => {
    const thrasios = card('Thrasios, Triton Hero', who);
    const lands = activate(table(who, { [who + 'Battlefield']: [thrasios], [who + 'Library']: of('Island', who, 5), [who + 'ManaPool']: pool({ C: 4 }) }), who, thrasios);
    const entered = lands[who + 'Battlefield'].filter(c => c.name === 'Island');
    expect(entered).toHaveLength(1);
    expect(entered[0].tapped).toBe(true);
    expect(lands[who + 'Hand']).toHaveLength(0);
    const bears = activate(table(who, { [who + 'Battlefield']: [thrasios], [who + 'Library']: of('Grizzly Bears', who, 5), [who + 'ManaPool']: pool({ C: 4 }) }), who, thrasios);
    expect(bears[who + 'Hand'].map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(bears[who + 'Library']).toHaveLength(4);
  });

  it.each(ENGINE)('%s: Nylea puts a revealed creature card into the hand, and an engine seat bins anything else', who => {
    const nylea = card('Nylea, Keen-Eyed', who);
    const s = table(who, { [who + 'Battlefield']: [nylea], [who + 'ManaPool']: pool({ G: 1, C: 2 }) });
    const creature = activate({ ...s, [who + 'Library']: of('Grizzly Bears', who, 3) }, who, nylea);
    expect(creature[who + 'Hand'].map(c => c.name)).toEqual(['Grizzly Bears']);
    const land = activate({ ...s, [who + 'Library']: of('Island', who, 3) }, who, nylea);
    expect(land[who + 'Hand']).toHaveLength(0);
    expect(land[who + 'Graveyard'].map(c => c.name)).toEqual(['Island']);
  });

  it.each(ENGINE)('%s: Fecund Greenshell digs for a creature with toughness greater than its power, never a 2/2', who => {
    const turtle = card('Fecund Greenshell', who), thopter = card('Ornithopter', who), bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [turtle], [who + 'Hand']: [thopter, bears], [who + 'Library']: of('Forest', who, 3) });
    const dug = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: thopter.instanceId, to: 'battlefield' }], who, { forceStackTriggers: true }));
    expect(dug[who + 'Battlefield'].filter(c => c.name === 'Forest')).toHaveLength(1);
    const none = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield' }], who, { forceStackTriggers: true }));
    expect(none[who + 'Battlefield'].filter(c => c.name === 'Forest')).toHaveLength(0);
    expect(none[who + 'Library']).toHaveLength(3);
  });
});
