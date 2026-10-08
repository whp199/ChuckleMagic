// EDHREC cluster 394 — phasing and the Marches: the Marches' optional cost of
// cards of their colour exiled from the hand for {2} less each (March of
// Swirling Mist, March of Otherworldly Light), up to X target creatures
// phased out (March of Swirling Mist), a creature held out until its source
// leaves and returned tapped (Oubliette), and every creature held out under a
// vanishing enchantment with a time counter for each (Out of Time). Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-phasing-394.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { phaseInFor } from '../phasing';
import { additionalCastCostOptions } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { emitEvent } from '../events';
import { runStateBasedActions } from '../sba';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ph_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const view = (s, who, a) => [viewFor(s, who), swapAction(a, who, 'ai')];
const act = (s, who, a) => drain(fromView(applyAiAction(...view(s, who, a)).state, who));
const valid = (s, who, a) => validateAiAction(...view(s, who, a)).ok;
const held = (s, c) => SEATS.some(seat => (s[seat + 'PhasedOut'] || []).some(x => x.instanceId === c.instanceId));
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const total = p => ['W', 'U', 'B', 'R', 'G', 'C'].reduce((n, k) => n + (p?.[k] || 0), 0);

describe('phasing and the Marches (EDHREC cluster 394)', () => {
  it.each(ENGINE)('%s: March of Swirling Mist phases out up to X creatures, {2} cheaper for each blue card exiled', who => {
    const bears = card('Grizzly Bears', who), giant = card('Hill Giant', who), opt = card('Opt', who);
    const march = card('March of Swirling Mist', who);
    const s = board(who, { [who + 'Battlefield']: [bears, giant], [who + 'Hand']: [march, opt], [who + 'ManaPool']: pool({ U: 1 }) });
    const spell = { type: 'CAST_SPELL', cardId: march.instanceId, xValue: 2, targetCardIds: [bears.instanceId, giant.instanceId] };
    // {2}{U} with only {U}: not without the exile.
    expect(valid(s, who, { ...spell, additionalCostChoices: [0] })).toBe(false);
    const options = additionalCastCostOptions(march, s, who)[0].options;
    expect(options[1]).toMatchObject({ available: true });
    expect(options[2]).toMatchObject({ available: false });
    const done = act(s, who, { ...spell, additionalCostChoices: [1], pitchIds: [opt.instanceId] });
    expect([bears, giant].every(c => held(done, c))).toBe(true);
    expect(done[who + 'Exile'].some(c => c.instanceId === opt.instanceId)).toBe(true);
    expect(total(done[who + 'ManaPool'])).toBe(0);
  });

  it.each(ENGINE)('%s: March of Otherworldly Light exiles a creature of mana value X or less for {2} less per white card', who => {
    const [foe] = foesOf(who);
    const giant = card('Hill Giant', foe), swords = card('Swords to Plowshares', who), march = card('March of Otherworldly Light', who);
    const s = board(who, { [foe + 'Battlefield']: [giant], [who + 'Hand']: [march, swords], [who + 'ManaPool']: pool({ W: 1, C: 2 }) });
    const done = act(s, who, { type: 'CAST_SPELL', cardId: march.instanceId, xValue: 4, targetCardId: giant.instanceId, additionalCostChoices: [1], pitchIds: [swords.instanceId] });
    expect(live(done, giant)).toBeUndefined();
    expect(done[foe + 'Exile'].some(c => c.instanceId === giant.instanceId)).toBe(true);
    expect(done[who + 'Exile'].some(c => c.instanceId === swords.instanceId)).toBe(true);
  });

  it.each(ENGINE)('%s: Oubliette holds a creature out until it leaves, and the creature returns tapped', who => {
    const [foe] = foesOf(who);
    const giant = card('Hill Giant', foe);
    const withAura = card('Holy Strength', foe, { attachedTo: giant.instanceId });
    const oubliette = card('Oubliette', who);
    const s = board(who, { [foe + 'Battlefield']: [giant, withAura], [who + 'Hand']: [oubliette], [who + 'ManaPool']: pool({ B: 2, C: 1 }) });
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: oubliette.instanceId });
    expect(held(cast, giant)).toBe(true);
    expect(held(cast, withAura)).toBe(true);
    // Its controller's untap step does not bring it back while Oubliette stays.
    const untapped = phaseInFor(cast, foe);
    expect(held(untapped, giant)).toBe(true);
    // Oubliette leaves: the Giant phases in tapped, its Aura with it.
    const freed = applyMutations(untapped, [{ type: 'MOVE_CARD', cardId: oubliette.instanceId, to: 'graveyard' }], who);
    expect(held(freed, giant)).toBe(false);
    expect(live(freed, giant)).toMatchObject({ tapped: true });
    expect(live(freed, withAura)?.attachedTo).toBe(giant.instanceId);
  });

  it.each(ENGINE)('%s: Out of Time untaps and holds out every creature, counting them down with vanishing', who => {
    const [foe] = foesOf(who);
    const bears = card('Grizzly Bears', who, { tapped: true }), giant = card('Hill Giant', foe, { tapped: true });
    const time = card('Out of Time', who);
    const s = board(who, { [who + 'Battlefield']: [bears], [foe + 'Battlefield']: [giant], [who + 'Hand']: [time], [who + 'ManaPool']: pool({ W: 2, C: 1 }) });
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: time.instanceId });
    expect([bears, giant].every(c => held(cast, c))).toBe(true);
    expect(Number(normalizeCounters(live(cast, time)).time || 0)).toBe(2);
    // The foe's untap step keeps the Giant out.
    expect(held(phaseInFor(cast, foe), giant)).toBe(true);
    // Two of its controller's upkeeps: the last counter goes, it is sacrificed, and both phase in untapped.
    const upkeep = st => runStateBasedActions(emitEvent({ ...st, activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }, { type: 'upkeep', controller: who }, {}).state);
    const one = upkeep(cast);
    expect(Number(normalizeCounters(live(one, time)).time || 0)).toBe(1);
    expect(held(one, giant)).toBe(true);
    const two = upkeep(one);
    expect(live(two, time)).toBeUndefined();
    expect([bears, giant].map(c => live(two, c)?.tapped)).toEqual([false, false]);
  });
});
