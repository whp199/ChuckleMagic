import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-exert-mana-202.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, orphanedManaAbilities, manaAbilityChoices } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { progressPhase } from '../../services/gameEngine';
import { hasKeyword, getManaProduction, solveManaPayment, parseManaCost } from '../../services/rules';
import { toScenario, loadScenario } from '../../services/scenario';
import { spentHasteMana } from '../manaPool';
let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_arena_${++seq}`, owner,
  tapped: false, summoningSickness: false, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const setup = who => {
  const s = fourSeatState(); s.activePlayer = who; s.priorityPlayer = who;
  s[who + 'Battlefield'] = [card('Arena of Glory', who), card('Mountain', who)];
  s[who + 'Hand'] = [card('Grizzly Bears', who), card('Sol Ring', who)];
  s[who + 'ManaPool'] = { G: 1 };
  return s;
};
const activate = (s, who) => { const c = s[who + 'Battlefield'][0], a = orphanedManaAbilities(c)[0]; expect(a).toBeTruthy();
  return act(s, who, { type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: a.id }); };
const castBear = (s, who) => act(s, who, { type: 'CAST_SPELL', cardId: s[who + 'Hand'].find(c => c.name === 'Grizzly Bears').instanceId });
describe('exerted mana and its haste rider', () => {
  it.each(SEATS)('%s pays red, taps and exerts without using the stack, then spends the marked mana on a creature', who => {
    let s = activate(setup(who), who);
    expect(s[who + 'ManaPool'].R).toBe(2); expect(s.stack).toHaveLength(0);
    expect(s[who + 'Battlefield'][0]).toMatchObject({ tapped: true, skipNextUntap: true });
    expect(s[who + 'Battlefield'][1].tapped).toBe(true);
    s = castBear(s, who); expect(s.stack).toHaveLength(1);
    s = resolveScriptedItem(s, s.stack[0]).state;
    expect(hasKeyword(s[who + 'Battlefield'].find(c => c.name === 'Grizzly Bears'), 'haste')).toBe(true);
    expect(s[who + 'ManaPool'].R).toBe(1);
  });
  it('requires the colored cost, excludes exert from auto-payment, and keeps the plain red tap', () => {
    const s = setup('ai2'); s.ai2Battlefield = s.ai2Battlefield.slice(0, 1); s.ai2ManaPool = {};
    const c = s.ai2Battlefield[0], a = orphanedManaAbilities(c)[0];
    expect(compileAbilities(c).filter(a => a.kind === 'mana')).toHaveLength(2);
    expect(manaAbilityChoices(a, { source: c, state: s, side: 'ai2' })).toMatchObject([{ mana: { R: 2 } }]);
    expect(getManaProduction(c).options).toHaveLength(1);
    expect(act(s, 'ai2', { type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: a.id }).ai2ManaPool.R || 0).toBe(0);
  });
  it('retains provenance after the source leaves and across capture', async () => {
    let s = activate(setup('ai2'), 'ai2');
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: s.ai2Battlefield[0].instanceId, to: 'graveyard' }], 'ai2');
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(restored.warnings).toEqual([]); s = castBear(restored.state, 'ai2');
    expect(resolveScriptedItem(s, s.stack[0]).state.ai2Battlefield.find(c => c.name === 'Grizzly Bears').haste).toBe(true);
  });
  it('mana spent on a noncreature gives no haste and cannot also grant it to a later spell', () => {
    let s = activate(setup('ai2'), 'ai2');
    s = act(s, 'ai2', { type: 'CAST_SPELL', cardId: s.ai2Hand.find(c => c.name === 'Sol Ring').instanceId });
    expect(s.stack[0].card.castManaHasteTurn).toBeUndefined();
    s = resolveScriptedItem(s, s.stack[0]).state;
    expect(s.ai2ManaPool.lots[0]).toBeTruthy();
    expect(spentHasteMana({ spellHastePaid: true }, card('Sol Ring', 'ai2'))).toBe(false);
    expect(spentHasteMana({}, card('Grizzly Bears', 'ai2'))).toBe(false);
  });
  it('does not grant haste when marked mana paid only for a mana filter activation', () => {
    const s = activate(setup('ai2'), 'ai2');
    s.ai2ManaPool.R = 1; s.ai2ManaPool.lots[0].mana.R = 1;
    const filter = { instanceId: 'filter', name: 'Filter', typeLine: 'Artifact', rulesText: '{1}, {T}: Add {G}{G}.', tapped: false };
    const spell = card('Grizzly Bears', 'ai2');
    const payment = solveManaPayment(parseManaCost('{G}{G}'), s.ai2ManaPool, [filter], 0, { spell });
    expect(payment.ok).toBe(true); expect(spentHasteMana(payment, spell)).toBe(false);
  });
  it('skips exactly the next controller untap, and external untapping does not erase exert', () => {
    let s = activate(setup('ai2'), 'ai2'), id = s.ai2Battlefield[0].instanceId;
    s = applyMutations(s, [{ type: 'TAP_UNTAP_CARD', cardId: id, tapped: false }], 'ai2');
    expect(s.ai2Battlefield[0].skipNextUntap).toBe(true);
    s = applyMutations(s, [{ type: 'TAP_UNTAP_CARD', cardId: id, tapped: true }], 'ai2');
    s = progressPhase({ ...s, currentPhase: 'end', activePlayer: 'ai' });
    expect(s.activePlayer).toBe('ai2'); expect(s.ai2Battlefield[0]).toMatchObject({ tapped: true, skipNextUntap: false });
    s = progressPhase({ ...s, currentPhase: 'end', activePlayer: 'ai' }); expect(s.ai2Battlefield[0].tapped).toBe(false);
  });
  it('haste ends on cleanup or blink and does not reappear when the spell resolves a later turn', () => {
    let s = castBear(activate(setup('ai2'), 'ai2'), 'ai2');
    const delayed = resolveScriptedItem({ ...s, turnNumber: s.turnNumber + 1 }, s.stack[0]).state;
    expect(delayed.ai2Battlefield.find(c => c.name === 'Grizzly Bears').haste).toBeUndefined();
    s = resolveScriptedItem(s, s.stack[0]).state; const bear = s.ai2Battlefield.find(c => c.name === 'Grizzly Bears');
    const blink = applyMutations(s, [{ type: 'MOVE_CARD', cardId: bear.instanceId, to: 'exile' }, { type: 'MOVE_CARD', cardId: bear.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(blink.ai2Battlefield.find(c => c.name === 'Grizzly Bears').haste).toBeUndefined();
    const next = progressPhase({ ...s, currentPhase: 'end' }); expect(next.ai2Battlefield.find(c => c.name === 'Grizzly Bears').haste).toBeUndefined();
  });
});
