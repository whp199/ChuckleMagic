import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-equip-timing-189.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { computeStatics, staticClauseServed } from '../statics';
import { equipActivationError } from '../equipment';
import { validateAiAction } from '../../services/aiValidation';
import { applyAiAction } from '../aiExecutor';
import { resolveScriptedItem } from '../resolution';
import { viewFor, fromView, swapAction } from '../mirror';
import { respondableOptions } from '../priority';
import { cardMenuModel } from '../../components/cardMenuModel';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name),
  instanceId: `${side}_equip_${++seq}`, owner: side, enteredAt: seq, counters: {}, tapped: false,
  summoningSickness: false, ...extra });
const setup = (side = 'ai', name = 'Forge Anew') => fourSeatState({
  activePlayer: side, priorityPlayer: side, currentPhase: 'beginCombat',
  [side + 'Battlefield']: [card(name, side), card('Bonesplitter', side), card('Grizzly Bears', side)],
  [side + 'ManaPool']: { C: 2 }
});
const equip = (s, side) => compileAbilities(s[side + 'Battlefield'][1], computeStatics(s)).find(a => a.keyword === 'equip');
const activate = (s, side) => {
  const [, source, host] = s[side + 'Battlefield'];
  const action = { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: equip(s, side).id, targetCardId: host.instanceId };
  const v = viewFor(s, side), a = swapAction(action, side, 'ai');
  expect(validateAiAction(v, a).ok).toBe(true);
  return fromView(applyAiAction(v, a).state, side);
};

describe('instant-speed equip permissions', () => {
  it.each(SEATS)('%s equips in combat and responds to an equip already on the stack', side => {
    const s = setup(side), first = activate(s, side);
    expect(first.stack).toHaveLength(1);
    expect(first[side + 'ManaPool'].C).toBe(2); // Forge's first equip remains free.
    expect(first[side + 'Battlefield'][1].attachedTo).toBeUndefined();
    const second = activate({ ...first, priorityPlayer: side }, side);
    expect(second.stack).toHaveLength(2);
    expect(second[side + 'ManaPool'].C).toBe(1);
    const result = resolveScriptedItem(second, second.stack.at(-1));
    expect(result.handled).toBe(true);
    expect(result.state[side + 'Battlefield'][1].attachedTo).toBe(s[side + 'Battlefield'][2].instanceId);
  });
  it('Forge Anew is own-turn only; Leonin Shikari works on opponents’ turns', () => {
    for (const [name, allowed] of [['Forge Anew', false], ['Leonin Shikari', true]]) {
      const s = { ...setup('ai', name), activePlayer: 'ai3' };
      expect(equip(s, 'ai').timing).toBe(allowed ? 'instant' : 'sorcery');
      expect(!equipActivationError(s, s.aiBattlefield[1], 'ai', s.aiBattlefield[2].instanceId)).toBe(allowed);
    }
  });
  it('the human menu and response detector agree with the activation boundary', () => {
    const s = human(setup('player'), 'player'), source = s.playerBattlefield[1];
    const item = cardMenuModel(s, { card: source }).sections.flatMap(sec => sec.items).find(i => i.action.type === 'activate');
    expect(item.reason).toBeNull();
    expect(respondableOptions(s, 'player').abilities.some(a => a.card.instanceId === source.instanceId)).toBe(true);
    const ordinary = { ...s, playerBattlefield: s.playerBattlefield.slice(1) };
    expect(respondableOptions(ordinary, 'player').abilities).toHaveLength(0);
  });
  it('losing the permission, control, or priority removes the activation window', () => {
    const s = setup(), [forge, splitter, host] = s.aiBattlefield;
    const suppressed = card('Leonin Shikari', 'ai', { name: 'Suppression', typeLine: 'Enchantment — Aura',
      attachedTo: forge.instanceId, rulesText: 'Enchanted permanent loses all abilities.' });
    for (const next of [
      { ...s, aiBattlefield: [splitter, host] },
      { ...s, aiBattlefield: [{ ...forge, phasedOut: true }, splitter, host] },
      { ...s, aiBattlefield: [splitter, host], ai2Battlefield: [forge] },
      { ...s, aiBattlefield: [...s.aiBattlefield, suppressed] },
      { ...s, priorityPlayer: 'ai3' }
    ]) expect(equipActivationError(next, splitter, 'ai', host.instanceId)).toBeTruthy();
  });
  it('an activation prohibition still wins and reconfigure keeps sorcery timing', () => {
    const s = setup();
    s.ai2Battlefield = [card('Forge Anew', 'ai2', { name: 'Stony Silence', rulesText: "Activated abilities of artifacts can't be activated." })];
    expect(equipActivationError(s, s.aiBattlefield[1], 'ai', s.aiBattlefield[2].instanceId)).toMatch(/Stony Silence/);
    const reconfigure = { ...s.aiBattlefield[1], rulesText: 'Reconfigure {2}', keywords: ['Reconfigure'] };
    expect(compileAbilities(reconfigure, computeStatics(s)).find(a => a.keyword === 'reconfigure').timing).toBe('sorcery');
  });
  it('the pending equip survives capture and permission removal after announcement', async () => {
    const s = activate(setup(), 'ai');
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(restored.warnings).toEqual([]);
    const pending = { ...restored.state, aiBattlefield: restored.state.aiBattlefield.slice(1) };
    const result = resolveScriptedItem(pending, pending.stack.at(-1));
    expect(result.handled).toBe(true);
    expect(result.state.aiBattlefield[0].attachedTo).toBe(s.aiBattlefield[2].instanceId);
  });
  it('credits only the complete timing sentence', () => {
    const forge = card('Forge Anew', 'player'), clause = forge.rulesText.split('\n')[1];
    expect(staticClauseServed(forge, clause)).toBe(true);
    expect(staticClauseServed(forge, clause + ' Draw a card.')).toBe(false);
  });
});
