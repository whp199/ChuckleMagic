import { describe, it, expect, vi } from 'vitest';
import fixture from './fixtures/edhrec-stun-196.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { progressPhase } from '../../services/gameEngine';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities } from '../abilities';
import { payNonManaCosts, validateCosts } from '../abilityCosts';
import { viewFor, fromView } from '../mirror';
import { computeStatics, hasLostAllAbilities } from '../statics';
import { toScenario, loadScenario } from '../../services/scenario';

vi.mock('../../services/scryfall', () => ({ fetchCardDetails: async name => fixture.cards.find(c => c.name === name) }));
let seq = 0;
const card = (name, owner = 'ai2', extra = {}) => ({ ...fixture.cards.find(c => c.name === name), owner,
  instanceId: `${owner}_stun_${++seq}`, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const setup = (extra = {}) => fourSeatState({ ai3Battlefield: [card('Mesmeric Orb', 'ai3')],
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Forest', s))])), ...extra });
const stunned = (side = 'ai2', n = 2, extra = {}) => card('Grizzly Bears', side, { tapped: true, counters: { stun: n }, ...extra });
const untap = (s, c) => applyMutations(s, [{ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: false }], c.owner);
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };
const stepInto = (s, side) => progressPhase({ ...s, currentPhase: 'end', activePlayer: SEATS[(SEATS.indexOf(side) + 3) % 4] });

describe('stun replaces an attempted untap', () => {
  it.each(SEATS)('%s removes only one counter per attempt and Orb triggers only after the last stun is gone', side => {
    const c = stunned(side); let s = setup({ [side + 'Battlefield']: [c, ...(side === 'ai3' ? [card('Mesmeric Orb', 'ai3')] : [])] });
    s = untap(s, c); expect(s[side + 'Battlefield'][0]).toMatchObject({ tapped: true, counters: { stun: 1 } }); expect(s.stack).toHaveLength(0);
    s = untap(s, c); expect(s[side + 'Battlefield'][0]).toMatchObject({ tapped: true, counters: {} }); expect(s.stack).toHaveLength(0);
    s = untap(s, c); expect(s[side + 'Battlefield'][0].tapped).toBe(false); expect(s.stack).toHaveLength(1);
    expect(resolve(s)[side + 'Graveyard']).toHaveLength(1);
    expect(s.logHistory.filter(l => l.startsWith('[Stun]'))).toHaveLength(2);
  });
  it('does not consume stun on an untapped or phased-out permanent, or on tapping it', () => {
    for (const extra of [{ tapped: false }, { phasedOut: true }]) {
      const c = stunned('ai2', 2, extra), s = untap(setup({ ai2Battlefield: [c] }), c);
      expect(s.ai2Battlefield[0].counters.stun).toBe(2); expect(s.stack).toHaveLength(0);
    }
    const c = stunned(), s = applyMutations(setup({ ai2Battlefield: [c] }), [{ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: true }], 'ai2');
    expect(s.ai2Battlefield[0].counters.stun).toBe(2);
  });
  it('uses the replacement at untap steps and preserves remaining counters through capture and every seat view', async () => {
    const c = stunned(); let s = stepInto(setup({ ai2Battlefield: [c] }), 'ai2');
    expect(s.currentPhase).toBe('untap'); expect(s.ai2Battlefield[0]).toMatchObject({ tapped: true, counters: { stun: 1 } });
    expect(s.pendingUntapTriggers || []).toHaveLength(0);
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' })))); expect(restored.warnings).toEqual([]); s = restored.state;
    for (const side of SEATS) expect(fromView(viewFor(s, side), side)).toEqual(s);
    s = stepInto(s, 'ai2'); expect(s.ai2Battlefield[0]).toMatchObject({ tapped: true, counters: {} });
    s = stepInto(s, 'ai2'); expect(s.ai2Battlefield[0].tapped).toBe(false); expect(s.pendingUntapTriggers).toHaveLength(1);
    expect(beginPhaseTriggers(progressPhase(s)).stack).toHaveLength(1);
  });
  it('keeps counters when another rule skips untapping, including a skipped extra-turn step', () => {
    for (const extra of [{ skipNextUntap: true }, {}]) {
      const c = stunned('ai2', 2, extra), s = stepInto(setup({ ai2Battlefield: [c, ...(!extra.skipNextUntap ? [card('Intruder Alarm')] : [])] }), 'ai2');
      expect(s.ai2Battlefield[0].counters.stun).toBe(2);
    }
    let s = setup({ ai2Battlefield: [stunned()] });
    s = applyMutations(s, [{ type: 'ADD_EXTRA_TURN', seat: 'ai2', skipUntap: true }], 'ai2');
    s = progressPhase({ ...s, currentPhase: 'end' });
    expect(s.activePlayer).toBe('ai2'); expect(s.currentExtraTurn.skipUntap).toBe(true);
    expect(s.ai2Battlefield[0].counters.stun).toBe(2);
  });
  it('Seedborn Muse replaces one untap per other player step even with multiple Muses', () => {
    const c = stunned(); const s = stepInto(setup({ ai2Battlefield: [c, card('Seedborn Muse'), card('Seedborn Muse')] }), 'ai');
    expect(s.ai2Battlefield[0]).toMatchObject({ tapped: true, counters: { stun: 1 } }); expect(s.pendingUntapTriggers || []).toHaveLength(0);
  });
  it('stun still works after the permanent loses all abilities', () => {
    const c = stunned('ai2', 1), base = setup({ ai2Battlefield: [c, card('Song of the Dryads', 'ai2', { attachedTo: c.instanceId })] });
    expect(hasLostAllAbilities(computeStatics(base), c)).toBe(true);
    const s = untap(base, c); expect(s.ai2Battlefield[0]).toMatchObject({ tapped: true, counters: {} });
  });
  it('an untap cost is paid while the source stays tapped; a later genuine untap triggers above the ability', () => {
    const c = card('Silkbind Faerie', 'ai2', { tapped: true, counters: { stun: 1 } });
    const a = compileAbilities(c).find(a => a.kind === 'activated');
    let s = setup({ ai2Battlefield: [c], ai2ManaPool: { W: 2 } });
    expect(validateCosts(a, c, s, 'ai2').ok).toBe(true);
    let paid = payNonManaCosts(s, a, c, 'ai2'); expect(paid.state.ai2Battlefield[0]).toMatchObject({ tapped: true, counters: {} });
    expect(paid.mutations).toEqual([]); s = paid.state;
    paid = payNonManaCosts(s, a, s.ai2Battlefield[0], 'ai2');
    expect(paid.state.ai2Battlefield[0].tapped).toBe(false);
    const ability = { instanceId: 'activated', controller: 'ai2', card: { ...c, isAbility: true, ability: a } };
    s = applyMutations({ ...paid.state, stack: [ability] }, paid.mutations, 'ai2');
    expect(s.stack.map(i => i.instanceId === 'activated' ? 'ability' : i.card.originalCard.name)).toEqual(['ability', 'Mesmeric Orb']);
  });
  it('gain-control untaps apply once, including same-controller and layered control effects', () => {
    for (const mode of ['theft', 'same', 'layered']) {
      const c = stunned('ai2', 2), s = setup({ ai2Battlefield: [c] });
      const done = applyMutations(s, [{ type: 'GAIN_CONTROL', cardId: c.instanceId, controller: mode === 'same' ? 'ai2' : 'ai', untap: true,
        haste: true, ...(mode === 'layered' ? { whileSourcePresent: true, sourceId: s.ai3Battlefield[0].instanceId } : {}) }], 'ai');
      const placed = SEATS.flatMap(side => done[side + 'Battlefield']).find(x => x.instanceId === c.instanceId);
      expect(placed).toMatchObject({ tapped: true, counters: { stun: 1 } }); expect(done.stack).toHaveLength(0);
    }
  });
  it('the beginning of an additional combat replaces stunned untaps and announces only actual untaps', () => {
    const c = stunned(), ring = card('Grizzly Bears', 'ai2', { tapped: true });
    let s = setup({ ai2Battlefield: [c, ring] });
    s = applyMutations(s, [{ type: 'ADD_COMBAT_PHASE', after: 'mainPhase', untapAtCombat: 'creatures', controller: 'ai2' }], 'ai2');
    s = beginPhaseTriggers(progressPhase(s));
    expect(s.ai2Battlefield[0]).toMatchObject({ tapped: true, counters: { stun: 1 } });
    expect(s.ai2Battlefield[1].tapped).toBe(false); expect(s.stack).toHaveLength(1);
  });
  it('Unstoppable Slasher really remains tapped through its next two untap steps', () => {
    const c = card('Unstoppable Slasher');
    let s = applyMutations(setup({ ai2Battlefield: [c] }), [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' }], 'ai2');
    s = resolve(s); expect(s.ai2Battlefield[0]).toMatchObject({ tapped: true, counters: { stun: 2 } });
    s = stepInto(stepInto(s, 'ai2'), 'ai2'); expect(s.ai2Battlefield[0]).toMatchObject({ tapped: true, counters: {} });
    expect(stepInto(s, 'ai2').ai2Battlefield[0].tapped).toBe(false);
  });
  it('Impede Momentum taps its one target and adds three stun counters before scrying', () => {
    const c = card('Grizzly Bears'), spell = card('Impede Momentum', 'ai');
    const item = { card: spell, instanceId: 'impede', controller: 'ai', targetCardId: c.instanceId };
    const s = resolve(setup({ ai2Battlefield: [c], stack: [item] }));
    expect(s.ai2Battlefield[0]).toMatchObject({ tapped: true, counters: { stun: 3 } });
    expect(s.aiGraveyard.some(c => c.name === 'Impede Momentum')).toBe(true);
  });
});
