import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-reconfigure-219.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { hasKeywordWithStatics, canDeclareAttacker } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { toScenario, loadScenario } from '../../services/scenario';
import { canCastFromTop } from '../libraryCasting';
import { canPlayLandsFromTop } from '../../services/triggers';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_rc_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) n = resolveTop(n); return n; };
const attach = c => compileAbilities(c).find(a => a.keyword === 'reconfigure' && a.effects[0].kind === 'reconfigure');
const unattach = c => compileAbilities(c).find(a => a.keyword === 'reconfigure' && a.effects[0].kind === 'unattachSelf');
const pool = (n, color = 'C') => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, [color]: n });

describe('reconfigure', () => {
  it('compiles two sorcery-speed abilities: attach to another creature you control, and unattach while attached', () => {
    const blades = card('Lizard Blades', 'ai');
    expect(attach(blades)).toMatchObject({ kind: 'activated', timing: 'sorcery', effects: [{ target: 'another target creature you control' }] });
    expect(unattach(blades)).toMatchObject({ kind: 'activated', timing: 'sorcery', activationCondition: { kind: 'sourceAttached' } });
  });

  it.each(SEATS)('%s attaches Lizard Blades: an Equipment that is not a creature, granting double strike; unattached, a creature again', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const blades = card('Lizard Blades', who);
    const bears = card('Grizzly Bears', who);
    s[who + 'Battlefield'] = [blades, bears]; s[who + 'ManaPool'] = pool(4);
    let n = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: blades.instanceId, abilityId: attach(blades).id, targetCardId: bears.instanceId }));
    let eq = n[who + 'Battlefield'].find(c => c.instanceId === blades.instanceId);
    const statics = computeStatics(n);
    expect(eq.attachedTo).toBe(bears.instanceId);
    // CR 205.1a — the creature subtype goes with the creature type.
    expect(effectiveTypeLine(eq, statics)).toBe('Artifact — Equipment');
    expect(canDeclareAttacker(eq, statics).ok).toBe(false);
    expect(hasKeywordWithStatics(n[who + 'Battlefield'].find(c => c.instanceId === bears.instanceId), 'double strike', statics)).toBe(true);
    n = drain(act(n, who, { type: 'ACTIVATE_ABILITY', cardId: blades.instanceId, abilityId: unattach(blades).id }));
    eq = n[who + 'Battlefield'].find(c => c.instanceId === blades.instanceId);
    expect(eq.attachedTo).toBeUndefined();
    expect(eq.typeLine).toBe('Artifact Creature — Equipment Lizard');
    expect(n[who + 'ManaPool'].C).toBe(0);
  });

  it('the host leaving makes it a creature again; the unattach is not offered while unattached; it never attaches to itself', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const sash = card('Lion Sash', 'ai2');
    const bears = card('Grizzly Bears', 'ai2');
    s.ai2Battlefield = [sash, bears]; s.ai2ManaPool = pool(4);
    const view = viewFor(s, 'ai2');
    expect(validateAiAction(view, swapAction({ type: 'ACTIVATE_ABILITY', cardId: sash.instanceId, abilityId: unattach(sash).id }, 'ai2', 'ai')).ok).toBe(false);
    expect(validateAiAction(view, swapAction({ type: 'ACTIVATE_ABILITY', cardId: sash.instanceId, abilityId: attach(sash).id, targetCardId: sash.instanceId }, 'ai2', 'ai')).ok).toBe(false);
    let n = drain(act(s, 'ai2', { type: 'ACTIVATE_ABILITY', cardId: sash.instanceId, abilityId: attach(sash).id, targetCardId: bears.instanceId }));
    expect(validateAiAction(viewFor(n, 'ai2'), swapAction({ type: 'ACTIVATE_ABILITY', cardId: sash.instanceId, abilityId: unattach(sash).id }, 'ai2', 'ai')).ok).toBe(true);
    n = applyMutations(n, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], 'ai3');
    const eq = n.ai2Battlefield.find(c => c.instanceId === sash.instanceId);
    expect(eq.attachedTo).toBeUndefined();
    expect(eq.typeLine).toBe('Artifact Creature — Equipment Cat');
  });

  it('an attached Equipment that leaves is its creature card; capture keeps the attachment and the stamp', async () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const battery = card('Rabbit Battery', 'ai3');
    const bears = card('Grizzly Bears', 'ai3', { summoningSickness: true });
    s.ai3Battlefield = [battery, bears]; s.ai3ManaPool = pool(1, 'R');
    const n = drain(act(s, 'ai3', { type: 'ACTIVATE_ABILITY', cardId: battery.instanceId, abilityId: attach(battery).id, targetCardId: bears.instanceId }));
    const hosted = n.ai3Battlefield.find(c => c.instanceId === bears.instanceId);
    expect(canDeclareAttacker(hosted, computeStatics(n)).ok).toBe(true);
    expect(effectiveStats(n, hosted)).toMatchObject({ power: 3, toughness: 3 });
    const captured = await loadScenario(JSON.parse(JSON.stringify(toScenario(n, { mode: 'capture' }))));
    expect(captured.state.ai3Battlefield.find(c => c.name === 'Rabbit Battery')).toMatchObject({ attachedTo: bears.instanceId, reconfiguredOf: expect.any(Object) });
    const bounced = applyMutations(n, [{ type: 'MOVE_CARD', cardId: battery.instanceId, to: 'hand' }], 'ai3');
    expect(bounced.ai3Hand[0].typeLine).toBe('Artifact Creature — Equipment Rabbit');
    expect(bounced.ai3Hand[0].reconfiguredOf).toBeUndefined();
  });

  it('the practice AI reconfigures onto its creature before combat', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const blades = card('Lizard Blades', 'ai');
    const bears = card('Grizzly Bears', 'ai');
    s.aiBattlefield = [blades, bears, card('Mountain', 'ai'), card('Mountain', 'ai')];
    const plan = generateDummyActions(s).actions.find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === blades.instanceId);
    expect(plan).toMatchObject({ targetCardId: bears.instanceId });
    const late = generateDummyActions({ ...s, currentPhase: 'main2' }).actions.find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === blades.instanceId);
    expect(late).toBeUndefined();
  });
});

describe('The Reality Chip', () => {
  it('lets its controller play lands and cast spells from the top of the library only while attached', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const chip = card('The Reality Chip', 'ai');
    const bears = card('Grizzly Bears', 'ai');
    const bolt = card('Lightning Bolt', 'ai');
    s.aiBattlefield = [chip, bears, card('Island', 'ai'), card('Island', 'ai'), card('Island', 'ai')];
    s.aiLibrary = [bolt, card('Mountain', 'ai')];
    expect(canCastFromTop(s, bolt, 'ai')).toBe(false);
    expect(canPlayLandsFromTop(s.aiBattlefield)).toBe(false);
    const n = drain(act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: chip.instanceId, abilityId: attach(chip).id, targetCardId: bears.instanceId }));
    expect(canCastFromTop(n, bolt, 'ai')).toBe(true);
    expect(canPlayLandsFromTop(n.aiBattlefield)).toBe(true);
  });
});
