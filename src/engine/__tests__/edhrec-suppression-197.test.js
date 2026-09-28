import { describe, it, expect, vi } from 'vitest';
import fixture from './fixtures/edhrec-suppression-197.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { applyMutations, enterBattlefield, enterBattlefieldBatch, completeAsEntersChoice } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { triggerSuppressionOf } from '../triggerSuppressionShape';
import { compileAbilities } from '../abilities';
import { hasReplacementEffect } from '../replacements';
import { toScenario, loadScenario } from '../../services/scenario';
import { viewFor, fromView } from '../mirror';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { emitEvent } from '../events';

vi.mock('../../services/scryfall', () => ({ fetchCardDetails: async name => fixture.cards.find(c => c.name === name) }));
let seq = 0;
const card = (name, owner = 'ai2', extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, owner, instanceId: `${owner}_suppression_${++seq}`, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const setup = (extra = {}) => fourSeatState({ ...Object.fromEntries(SEATS.map(side => [side + 'Library', Array.from({ length: 8 }, () => card('Forest', side))])), ...extra });
const enter = (s, name, side = 'ai2', context = ctx) => enterBattlefield(s, card(name, side), side, context);
const triggers = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
const kill = (s, c, extra = {}) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', ...extra }], c.owner, ctx);
const settle = s => { for (let n = 0; s.stack.length && n < 30; n++) { const r = resolveScriptedItem(s, s.stack.at(-1), ctx); expect(r.handled, s.stack.at(-1).card.name).toBe(true); s = r.state; } expect(s.stack).toHaveLength(0); return s; };
const restore = async s => { expect(canRestorePendingRequests(s)).toBe(true); const r = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' })))); expect(r.warnings).toEqual([]); return r.state; };

describe('entry and death trigger suppression', () => {
  it.each(SEATS)('Torpor Orb stops %s own entry trigger and every seat\'s observers, including registry paths', side => {
    for (const context of [ctx, {}]) {
      let s = setup(); for (const seat of SEATS) s[seat + 'Battlefield'] = [card('Soul Warden', seat)];
      s.aiBattlefield.push(card('Torpor Orb', 'ai'));
      s = enter(s, 'Elvish Visionary', side, context);
      expect(s.stack).toHaveLength(0); for (const seat of SEATS) { expect(s[seat + 'Life']).toBe(40); expect(s[seat + 'Hand']).toHaveLength(0); }
    }
  });
  it.each(['Torpor Orb', 'Hushwing Gryff', 'Tocatli Honor Guard', 'Hushbringer'])('%s prevents Hunted Horror\'s drawback despite a trigger doubler', name => {
    const s = enter(setup({ ai2Battlefield: [card(name), card('Panharmonicon')] }), 'Hunted Horror');
    expect(s.stack).toHaveLength(0); expect(SEATS.flatMap(side => s[side + 'Battlefield']).filter(c => c.isToken)).toHaveLength(0);
    expect(hasReplacementEffect(card(name))).toBe(true);
    expect(compileAbilities(card(name)).some(a => a.kind === 'static')).toBe(true);
  });
  it('creature-only suppression allows artifact entry triggers; Doorkeeper Thrull suppresses both classes', () => {
    expect(settle(enter(setup({ ai2Battlefield: [card('Torpor Orb')] }), 'Ichor Wellspring')).ai2Hand).toHaveLength(1);
    for (const name of ['Ichor Wellspring', 'Elvish Visionary']) expect(enter(setup({ ai2Battlefield: [card('Doorkeeper Thrull')] }), name).stack).toHaveLength(0);
    expect(settle(enter(setup({ ai2Battlefield: [card('Doorkeeper Thrull')] }), 'Spelunking')).ai2Battlefield.some(c => c.name === 'Forest')).toBe(true);
  });
  it('uses the entering permanent\'s derived creature type', () => {
    const forest = card('Forest', 'ai2', { permanentAddedTypes: ['Creature'], power: '1', toughness: '1' });
    const base = setup({ ai2Battlefield: [card('Soul Warden'), forest] });
    const arrival = s => emitEvent(s, { type: 'etb', controller: 'ai2', subject: forest }, ctx).state;
    expect(triggers(arrival(base), 'Soul Warden')).toHaveLength(1);
    base.aiBattlefield.push(card('Torpor Orb', 'ai'));
    expect(arrival(base).stack).toHaveLength(0);
  });
  it('Elesh Norn scopes the listener, not who controls the entering permanent', () => {
    let s = setup(); for (const side of SEATS) s[side + 'Battlefield'] = [card('Soul Warden', side)];
    s.ai2Battlefield.push(card('Elesh Norn, Mother of Machines'));
    s = enter(s, 'Elvish Visionary', 'ai');
    expect(s.stack).toHaveLength(2); expect(s.stack.every(i => i.controller === 'ai2' && i.card.originalCard.name === 'Soul Warden')).toBe(true);
    s = settle(s); expect(s.ai2Life).toBe(42); expect(s.aiHand).toHaveLength(0);
  });
  it('two opposing Elesh Norns suppress each other\'s entry triggers, and Torpor overrides their doublers', () => {
    const s = setup({ ai2Battlefield: [card('Elesh Norn, Mother of Machines')], aiBattlefield: [card('Elesh Norn, Mother of Machines', 'ai')] });
    expect(enter(s, 'Elvish Visionary').stack).toHaveLength(0);
    expect(enter(setup({ ai2Battlefield: [card('Elesh Norn, Mother of Machines'), card('Torpor Orb')] }), 'Elvish Visionary').stack).toHaveLength(0);
  });
  it('suppression applies to landfall only when its cause fits, and Norn also suppresses opposing land entry triggers', () => {
    const base = setup({ ai2Battlefield: [card('Scute Swarm')], aiBattlefield: [card('Torpor Orb', 'ai')] });
    expect(triggers(enter(base, 'Forest'), 'Scute Swarm')).toHaveLength(1);
    expect(enter(base, 'Dryad Arbor').stack).toHaveLength(0);
    base.aiBattlefield = [card('Elesh Norn, Mother of Machines', 'ai')];
    expect(enter(base, 'Forest').stack).toHaveLength(0);
    expect(enter(base, 'Bojuka Bog').stack).toHaveLength(0);
  });
  it('a suppressor entering in the same batch applies immediately', () => {
    for (const name of ['Hushwing Gryff', 'Elesh Norn, Mother of Machines']) {
      const base = setup({ aiBattlefield: [card('Soul Warden', 'ai')] });
      const s = enterBattlefieldBatch(base, [card('Elvish Visionary'), card(name)], 'ai2', ctx);
      expect(triggers(s, 'Soul Warden')).toHaveLength(0);
      expect(triggers(s, 'Elvish Visionary')).toHaveLength(name === 'Hushwing Gryff' ? 0 : 2);
    }
  });
  it('phasing, ability loss and departure turn suppression off for later entries', () => {
    const orb = card('Torpor Orb');
    for (const field of [[{ ...orb, phasedOut: true }], [orb, card('Song of the Dryads', 'ai2', { attachedTo: orb.instanceId })], []])
      expect(settle(enter(setup({ ai2Battlefield: field }), 'Elvish Visionary')).ai2Hand).toHaveLength(1);
  });
  it('does not remove a trigger that is already on the stack, and capture preserves the active suppression', async () => {
    let s = enter(setup(), 'Elvish Visionary'); expect(s.stack).toHaveLength(1);
    s = enter(s, 'Torpor Orb'); s = await restore(s);
    for (const side of SEATS) expect(fromView(viewFor(s, side), side)).toEqual(s);
    s = settle(s); expect(s.ai2Hand).toHaveLength(1);
    s = enter(s, 'Elvish Visionary'); expect(s.stack).toHaveLength(0); expect(s.ai2Hand).toHaveLength(1);
  });
  it('preserves entry replacement counters and an as-enters name choice', async () => {
    const base = setup({ ai2Battlefield: [card('Torpor Orb')] });
    const worker = enter(base, 'Arcbound Worker'); expect(worker.ai2Battlefield.find(c => c.name === 'Arcbound Worker').counters['+1/+1']).toBe(1);
    let s = enter(human(base, 'player'), 'Phyrexian Revoker', 'player'); expect(s.pendingAsEntersChoice).toBeTruthy();
    s = completeAsEntersChoice(await restore(s), 'Sol Ring');
    expect(s.playerBattlefield[0].chosenCardName).toBe('Sol Ring'); expect(s.stack).toHaveLength(0);
  });
  it('Hushbringer stops death, leaves-by-dying and undying triggers, including its own simultaneous death', () => {
    const hush = card('Hushbringer'), wolf = card('Young Wolf'), shaper = card('World Shaper'), artist = card('Blood Artist');
    for (const c of [wolf, shaper]) expect(kill(setup({ ai2Battlefield: [hush, wolf, shaper, artist] }), c).stack).toHaveLength(0);
    const s = applyMutations(setup({ ai2Battlefield: [hush, wolf, artist] }), [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'all' } }], 'ai2', ctx);
    expect(s.ai2Battlefield).toHaveLength(0); expect(s.stack).toHaveLength(0);
  });
  it('does not suppress a sacrifice trigger or a noncreature artifact death trigger', () => {
    const elder = card('Sakura-Tribe Elder'), well = card('Ichor Wellspring');
    const s = setup({ ai2Battlefield: [card('Hushbringer'), card('Mayhem Devil'), card('Blood Artist'), elder, well] });
    const sacrifice = kill(s, elder, { sacrifice: true });
    expect(triggers(sacrifice, 'Mayhem Devil')).toHaveLength(1); expect(triggers(sacrifice, 'Blood Artist')).toHaveLength(0);
    expect(triggers(kill(s, well), 'Ichor Wellspring')).toHaveLength(1);
  });
  it('suppresses a leaves-battlefield trigger caused by dying, but allows exile and bounce', () => {
    const c = card('Anticausal Vestige'), s = setup({ ai2Battlefield: [card('Hushbringer'), c] });
    expect(kill(s, c).stack).toHaveLength(0);
    for (const to of ['exile', 'hand']) {
      const moved = applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to }], 'ai2', ctx);
      expect(triggers(moved, c.name)).toHaveLength(1);
    }
  });
  it('a mixed graveyard batch can still trigger from the non-death cause', () => {
    const arbor = card('Dryad Arbor'), forest = card('Forest');
    const s = setup({ ai2Battlefield: [card('Hushbringer'), card('The Gitrog Monster'), arbor], ai2Hand: [forest] });
    expect(triggers(kill(s, arbor), 'The Gitrog Monster')).toHaveLength(0);
    const mixed = applyMutations(s, [{ type: 'MOVE_CARD', cardId: arbor.instanceId, to: 'graveyard' }, { type: 'MOVE_CARD', cardId: forest.instanceId, to: 'graveyard' }], 'ai2', ctx);
    expect(triggers(mixed, 'The Gitrog Monster')).toHaveLength(1); expect(settle(mixed).ai2Hand).toHaveLength(1);
  });
  it('does not claim qualifiers it cannot enforce', () => {
    for (const text of ["Creatures entering don't cause abilities to trigger unless you pay {2}.", "Creatures entering from graveyards don't cause abilities to trigger."])
      expect(triggerSuppressionOf(text)).toBeNull();
  });
});
