import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-control-auras-241.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { sweepControlAuras, controlAuraOf } from '../controlAuras';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ca_${++seq}`, owner, summoningSickness: false, enteredAt: seq, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const other = who => (who === 'ai2' ? 'ai3' : 'ai2');
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 5 }, () => card('Island', s))])), ...over });
const seatOf = (s, id) => SEATS.find(seat => (s[seat + 'Battlefield'] || []).some(c => c.instanceId === id));
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const enchant = (s, who, auraName, host, over = {}) => {
  const aura = card(auraName, who);
  return { aura, state: drain(act({ ...s, [who + 'Hand']: [aura], [who + 'ManaPool']: pool({ U: 4, C: 4 }), ...over }, who,
    { type: 'CAST_SPELL', cardId: aura.instanceId, targetCardId: host.instanceId })) };
};

describe('control Auras (EDHREC cluster 241)', () => {
  it('compiles "You control enchanted …" as a control static', () => {
    for (const name of ['Control Magic', 'Mind Control', 'Confiscate', 'Steal Artifact', 'Annex', 'Treachery', 'Spirit Away'])
      expect(compileAbilities(card(name, 'ai')).some(a => a.kind === 'static' && a.property === 'controlAura'), name).toBe(true);
    expect(controlAuraOf(card('Hypnotic Siren', 'ai'))).toBe(true);
    expect(controlAuraOf(card('Grizzly Bears', 'ai'))).toBe(false);
  });

  it.each(SEATS)('%s: Control Magic takes the creature it enchants; it comes home when the Aura is destroyed', who => {
    const angel = card('Serra Angel', other(who));
    const { aura, state } = enchant(board(who, { [other(who) + 'Battlefield']: [angel] }), who, 'Control Magic', angel);
    expect(seatOf(state, angel.instanceId)).toBe(who);
    expect(live(state, angel.instanceId)).toMatchObject({ controlSourceId: aura.instanceId, summoningSickness: true });
    expect(live(state, aura.instanceId).attachedTo).toBe(angel.instanceId);
    expect(state.logHistory.join('\n')).toMatch(/gains control of "Serra Angel" \("Control Magic"\)/);
    const gone = runStateBasedActions(applyMutations(state, [{ type: 'MOVE_CARD', cardId: aura.instanceId, to: 'graveyard' }], who));
    expect(seatOf(gone, angel.instanceId)).toBe(other(who));
  });

  it('Confiscate takes an artifact, Annex a land, Steal Artifact an artifact', () => {
    const ring = card('Sol Ring', 'ai3'), forest = card('Forest', 'ai3');
    const s = board('ai', { ai3Battlefield: [ring, forest] });
    expect(seatOf(enchant(s, 'ai', 'Confiscate', ring).state, ring.instanceId)).toBe('ai');
    expect(seatOf(enchant(s, 'ai', 'Annex', forest).state, forest.instanceId)).toBe('ai');
    expect(seatOf(enchant(s, 'ai', 'Steal Artifact', ring).state, ring.instanceId)).toBe('ai');
  });

  it('the later of two control Auras wins; stealing the Aura moves the creature with it', () => {
    const angel = card('Serra Angel', 'ai3');
    const first = enchant(board('ai', { ai3Battlefield: [angel] }), 'ai', 'Control Magic', angel);
    const second = enchant({ ...first.state, activePlayer: 'ai2', priorityPlayer: 'ai2' }, 'ai2', 'Mind Control', angel);
    expect(seatOf(second.state, angel.instanceId)).toBe('ai2');
    // ai2's Mind Control leaves: the older Control Magic still enchants it, so ai takes it back.
    const back = runStateBasedActions(applyMutations(second.state, [{ type: 'MOVE_CARD', cardId: second.aura.instanceId, to: 'graveyard' }], 'ai2'));
    expect(seatOf(back, angel.instanceId)).toBe('ai');
    // ai3 gains control of the Control Magic itself: the Angel follows it to ai3.
    const stolen = runStateBasedActions(applyMutations(back, [{ type: 'GAIN_CONTROL', cardId: first.aura.instanceId, controller: 'ai3' }], 'ai3'));
    expect(seatOf(stolen, first.aura.instanceId)).toBe('ai3');
    expect(seatOf(stolen, angel.instanceId)).toBe('ai3');
  });

  it('Illusory Gains moves to a new creature: the old one goes home, the new one is taken', () => {
    const bears = card('Grizzly Bears', 'ai2'), giant = card('Hill Giant', 'ai2');
    const { aura, state } = enchant(board('ai', { ai2Battlefield: [bears] }), 'ai', 'Illusory Gains', bears);
    expect(seatOf(state, bears.instanceId)).toBe('ai');
    const moved = { ...state, ai2Battlefield: [...state.ai2Battlefield, giant],
      aiBattlefield: state.aiBattlefield.map(c => c.instanceId === aura.instanceId ? { ...c, attachedTo: giant.instanceId } : c) };
    const settled = runStateBasedActions(moved);
    expect(seatOf(settled, bears.instanceId)).toBe('ai2');
    expect(seatOf(settled, giant.instanceId)).toBe('ai');
  });

  it('a running theft is left alone, and the sweep takes over once it ends', () => {
    const angel = card('Serra Angel', 'ai3', { controlUntilEndOfTurn: true });
    const aura = card('Control Magic', 'ai', { attachedTo: angel.instanceId });
    const s = board('ai', { aiBattlefield: [aura], ai2Battlefield: [angel] });
    expect(sweepControlAuras(s)).toBe(s);
    const ended = { ...s, ai2Battlefield: [], ai3Battlefield: [{ ...angel, controlUntilEndOfTurn: undefined }] };
    expect(seatOf(sweepControlAuras(ended), angel.instanceId)).toBe('ai');
  });

  it('Treachery untaps lands as it takes the creature; a bestowed Hypnotic Siren steals, a cast one does not', () => {
    const angel = card('Serra Angel', 'ai2');
    const lands = Array.from({ length: 5 }, () => card('Island', 'ai', { tapped: true }));
    const { state } = enchant(board('ai', { ai2Battlefield: [angel], aiBattlefield: lands }), 'ai', 'Treachery', angel, { aiManaPool: pool({ U: 2, C: 3 }) });
    expect(seatOf(state, angel.instanceId)).toBe('ai');
    expect(state.aiBattlefield.filter(c => c.name === 'Island' && !c.tapped)).toHaveLength(5);
    const siren = card('Hypnotic Siren', 'ai', { attachedTo: angel.instanceId, bestowed: true, typeLine: 'Enchantment — Aura' });
    expect(seatOf(sweepControlAuras(board('ai', { aiBattlefield: [siren], ai2Battlefield: [angel] })), angel.instanceId)).toBe('ai');
    const creature = card('Hypnotic Siren', 'ai');
    const plain = board('ai', { aiBattlefield: [creature], ai2Battlefield: [angel] });
    expect(sweepControlAuras(plain)).toBe(plain);
  });

  it('the practice AI puts Control Magic on an opponent\'s best creature', () => {
    const angel = card('Serra Angel', 'ai2'), bears = card('Grizzly Bears', 'ai3'), mine = card('Llanowar Elves', 'ai');
    const magic = card('Control Magic', 'ai');
    const s = board('ai', { aiHand: [magic], aiBattlefield: [mine, ...Array.from({ length: 4 }, () => card('Island', 'ai'))], ai2Battlefield: [angel], ai3Battlefield: [bears] });
    expect(generateDummyActions(s).actions).toContainEqual(expect.objectContaining({ type: 'CAST_SPELL', cardId: magic.instanceId, targetCardId: angel.instanceId }));
  });
});
