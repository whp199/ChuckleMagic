// EDHREC cluster 405 — imprint: a nonland card exiled from the hand and {2}
// off each spell that shares a card type with it (Semblance Anvil); a
// colorless card of mana value 7 or greater exiled, {C}{C} while it is, and
// the card returned to its owner's hand (Ugin's Labyrinth). Real Scryfall
// text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-imprint-405.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities, compileAbilities, toMutations } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, costAdjustmentFor } from '../statics';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { getManaProduction } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_im_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const enter = (s, who, c) => drain(emitEvent(s, { type: 'etb', controller: who, subject: c }, { forceStackTriggers: true }).state);
const live = (s, seat, c) => (s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const has = (s, seat, zone, c) => (s[seat + zone] || []).some(x => x.instanceId === c.instanceId);

describe('imprint (EDHREC cluster 405)', () => {
  it.each(ENGINE)("%s: Semblance Anvil exiles the creature its hand shares most and takes {2} off creature spells", who => {
    const anvil = card('Semblance Anvil', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who), bolt = card('Lightning Bolt', who), island = card('Island', who);
    const done = enter(table(who, { [who + 'Battlefield']: [anvil], [who + 'Hand']: [bears, giant, bolt, island] }), who, anvil);
    expect(has(done, who, 'Exile', bears)).toBe(true);
    expect(live(done, who, anvil).imprintedTypes).toEqual(['creature']);
    expect(costAdjustmentFor(giant, done, who)).toBe(-2);
    expect(costAdjustmentFor(bolt, done, who)).toBe(0);
    // Nothing imprinted: no discount.
    expect(costAdjustmentFor(giant, table(who, { [who + 'Battlefield']: [anvil] }), who)).toBe(0);
  });

  it('player: Semblance Anvil asks the human for a nonland card, or none', () => {
    const anvil = card('Semblance Anvil', 'player'), bolt = card('Lightning Bolt', 'player'), island = card('Island', 'player');
    const asked = enter(table('player', { seats: { ...fourSeatState().seats, player: { kind: 'human' } }, playerBattlefield: [anvil], playerHand: [bolt, island] }), 'player', anvil);
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', min: 0, max: 1, resumeKey: 'imprintHand' });
    expect(asked.pendingResolutionChoice.cards.map(c => c.instanceId)).toEqual([bolt.instanceId]);
  });

  it.each(ENGINE)("%s: Ugin's Labyrinth exiles a colorless 7-drop, adds {C}{C} while it holds one, and returns it", who => {
    const labyrinth = card("Ugin's Labyrinth", who), crusher = card("Ulamog's Crusher", who), angel = card('Serra Angel', who);
    const done = enter(table(who, { [who + 'Battlefield']: [labyrinth], [who + 'Hand']: [crusher, angel] }), who, labyrinth);
    expect(has(done, who, 'Exile', crusher)).toBe(true);
    expect(has(done, who, 'Hand', angel)).toBe(true);
    const land = live(done, who, labyrinth);
    const manaAbility = compileAbilities(land).find(a => a.kind === 'mana');
    expect(toMutations(manaAbility, { controller: who, sourceCard: land, state: done })).toEqual([expect.objectContaining({ type: 'ADD_MANA', mana: expect.objectContaining({ C: 2 }) })]);
    expect(getManaProduction(land).options.some(o => o.bundle.C === 2)).toBe(true);
    // The return: the Crusher back in hand, and the land adds {C} again.
    const ret = activatableAbilities(land, computeStatics(done)).find(a => a.effects?.[0]?.kind === 'returnImprinted');
    const back = act(done, who, { type: 'ACTIVATE_ABILITY', cardId: land.instanceId, abilityId: ret.id });
    expect(has(back, who, 'Hand', crusher)).toBe(true);
    const bare = live(back, who, labyrinth);
    expect(bare.imprintedName).toBeUndefined();
    expect(toMutations(manaAbility, { controller: who, sourceCard: bare, state: back })).toEqual([expect.objectContaining({ type: 'ADD_MANA', mana: expect.objectContaining({ C: 1 }) })]);
  });
});
