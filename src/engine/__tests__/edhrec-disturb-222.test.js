import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-disturb-222.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, graveyardCastOptions } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name.startsWith(name)), instanceId: `${owner}_ds_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };

describe('disturb', () => {
  it('reads the disturb cost as a graveyard cast of the back face; the keyword line is a casting property', () => {
    const vet = card('Lunarch Veteran', 'ai');
    expect(compileAbilities(vet).find(a => a.property === 'disturb')).toMatchObject({ kind: 'property' });
    expect(graveyardCastOptions(vet)).toEqual([expect.objectContaining({ id: 'printed-disturb', keyword: 'disturb', alternative: true, face: 1 })]);
    expect(graveyardCastOptions(card('Grizzly Bears', 'ai'))).toEqual([]);
  });

  it.each(SEATS)('%s casts Lunarch Veteran disturbed: Luminous Phantom enters transformed, and dying it is exiled', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const vet = card('Lunarch Veteran', who);
    s[who + 'Graveyard'] = [vet]; s[who + 'ManaPool'] = { W: 1, U: 0, B: 0, R: 0, G: 0, C: 1 };
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: vet.instanceId });
    expect(cast.stack).toHaveLength(1);
    expect(cast.stack[0].card).toMatchObject({ name: 'Luminous Phantom', castDisturbed: true, cmc: 1 });
    expect(cast[who + 'ManaPool'].C + cast[who + 'ManaPool'].W).toBe(0);
    let n = drain(cast);
    const phantom = n[who + 'Battlefield'].find(c => c.instanceId === vet.instanceId);
    expect(phantom).toMatchObject({ name: 'Luminous Phantom', transformFaceIndex: 1 });
    expect(phantom.castDisturbed).toBeUndefined();
    n = applyMutations(n, [{ type: 'MOVE_CARD', cardId: vet.instanceId, to: 'graveyard', destroy: true }], who);
    expect(n[who + 'Graveyard']).toHaveLength(0);
    expect(n[who + 'Exile'].map(c => c.name)).toEqual(['Lunarch Veteran // Luminous Phantom']);
  });

  it('a countered disturbed spell is exiled; a disturb Aura is cast at a creature and exiled when its host dies', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const hermit = card('Malevolent Hermit', 'ai2');
    s.ai2Graveyard = [hermit]; s.ai2ManaPool = { W: 0, U: 1, B: 0, R: 0, G: 0, C: 2 };
    const cast = act(s, 'ai2', { type: 'CAST_SPELL', cardId: hermit.instanceId });
    const countered = applyMutations(cast, [{ type: 'MOVE_CARD', cardId: hermit.instanceId, to: 'graveyard' }], 'ai3');
    expect(countered.ai2Graveyard).toHaveLength(0);
    expect(countered.ai2Exile.map(c => c.name)).toEqual(['Malevolent Hermit // Benevolent Geist']);
    expect(countered.ai2Exile[0].castDisturbed).toBeUndefined();
    const t = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const bearer = card('Lantern Bearer', 'ai3');
    const bears = card('Grizzly Bears', 'ai3');
    t.ai3Graveyard = [bearer]; t.ai3Battlefield = [bears]; t.ai3ManaPool = { W: 0, U: 1, B: 0, R: 0, G: 0, C: 2 };
    let n = drain(act(t, 'ai3', { type: 'CAST_SPELL', cardId: bearer.instanceId, targetCardId: bears.instanceId }));
    const aura = n.ai3Battlefield.find(c => c.instanceId === bearer.instanceId);
    expect(aura).toMatchObject({ name: "Lanterns' Lift", attachedTo: bears.instanceId });
    n = applyMutations(n, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], 'ai3');
    expect(n.ai3Exile.map(c => c.name)).toEqual(["Lantern Bearer // Lanterns' Lift"]);
    expect(n.ai3Graveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
  });

  it('the front face cast from hand is not exiled; the validator refuses a disturb cast without the mana; the practice AI disturbs', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const vet = card('Lunarch Veteran', 'ai');
    s.aiHand = [vet]; s.aiManaPool = { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 };
    let n = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: vet.instanceId }));
    n = applyMutations(n, [{ type: 'MOVE_CARD', cardId: vet.instanceId, to: 'graveyard', destroy: true }], 'ai');
    expect(n.aiGraveyard.map(c => c.name)).toEqual(['Lunarch Veteran // Luminous Phantom']);
    const poor = { ...s, aiHand: [], aiGraveyard: [vet], aiManaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 } };
    expect(validateAiAction(poor, { type: 'CAST_SPELL', cardId: vet.instanceId }).ok).toBe(true);
    expect(act(poor, 'ai', { type: 'CAST_SPELL', cardId: vet.instanceId }).stack).toHaveLength(0);
    const rich = { ...poor, aiManaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 1 } };
    const plan = generateDummyActions(rich).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === vet.instanceId);
    expect(plan).toBeTruthy();
  });
});
