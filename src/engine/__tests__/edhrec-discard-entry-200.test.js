import { canRestorePendingRequests } from '../../services/captureEligibility';
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-discard-entry-200.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { applyMutations, enterBattlefield, completeAsEntersChoice, enterBattlefieldBatch } from '../mutations';
import { discardEntryShape } from '../discardEntry';
import { resolveScriptedItem } from '../resolution';
import { toScenario, loadScenario } from '../../services/scenario';
import { viewFor, fromView } from '../mirror';
let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_diamond_${++seq}`, owner, ...extra });
const setup = who => { const s = fourSeatState(); s[who + 'Hand'] = [card('Forest', who), card('Sol Ring', who)]; return s; };
const cast = (s, c, who) => { const item = { instanceId: 'cast_mox', card: c, controller: who }; const r = resolveScriptedItem({ ...s, stack: [item] }, item); expect(r.handled).toBe(true); return r.state; };
describe('discard-to-enter replacement', () => {
  it.each(SEATS)('%s discards a land on resolution rather than while casting', who => {
    const s = setup(who), c = card('Mox Diamond', who), done = cast(s, c, who);
    expect(done[who + 'Battlefield'].map(c => c.name)).toEqual(['Mox Diamond']);
    expect(done[who + 'Hand'].map(c => c.name)).toEqual(['Sol Ring']);
    expect(done[who + 'Graveyard'].map(c => c.name)).toEqual(['Forest']); expect(done.stack).toHaveLength(0);
  });
  it.each(SEATS)('%s never enters without a land and goes to its owner rather than controller', who => {
    const s = fourSeatState(), owner = SEATS.find(x => x !== who), c = card('Mox Diamond', owner);
    const done = cast(s, c, who);
    expect(done[who + 'Battlefield']).toHaveLength(0); expect(done[owner + 'Graveyard'].map(c => c.name)).toEqual(['Mox Diamond']);
    expect(done.stack).toHaveLength(0);
  });
  it('parks before entry and preserves a discard choice plus the rest of the instruction through capture', async () => {
    const s = human(setup('player'), 'player'), c = card('Mox Diamond', 'player'); s.playerGraveyard = [c];
    let pending = applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: 'player' },
      { type: 'CHANGE_LIFE', target: 'player', amount: 3 }], 'player');
    expect(pending.playerBattlefield).toHaveLength(0); expect(pending.playerGraveyard[0].instanceId).toBe(c.instanceId);
    expect(canRestorePendingRequests(pending)).toBe(true); expect(pending.playerLife).toBe(40); expect(pending.pendingAsEntersChoice.kind).toBe('discardEntry');
    expect(completeAsEntersChoice(pending, s.playerHand[1].instanceId)).toBe(pending);
    for (const side of SEATS) expect(fromView(viewFor(pending, side), side)).toEqual(pending);
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(pending, { mode: 'capture' }))));
    expect(restored.warnings).toEqual([]); pending = completeAsEntersChoice(restored.state, s.playerHand[0].instanceId);
    expect(pending.playerLife).toBe(43); expect(pending.playerBattlefield[0].name).toBe('Mox Diamond');
    expect(pending.playerGraveyard.map(c => c.name)).toEqual(['Forest']);
  });
  it('the human can decline a resolving spell even while holding a land', () => {
    const s = human(setup('player'), 'player'), c = card('Mox Diamond', 'player');
    let done = cast(s, c, 'player'); expect(done.playerBattlefield).toHaveLength(0); expect(done.playerHand).toHaveLength(2);
    done = completeAsEntersChoice(done, 'decline');
    expect(done.playerBattlefield).toHaveLength(0); expect(done.playerGraveyard.map(c => c.name)).toEqual(['Mox Diamond']);
    expect(done.playerHand).toHaveLength(2);
  });
  it('discard events and graveyard replacement apply, without treating the rejected Mox as a death', () => {
    const s = setup('ai2'); s.aiBattlefield = [card('Waste Not', 'ai'), card('Rest in Peace', 'ai')];
    let done = cast(s, card('Mox Diamond', 'ai2'), 'ai2');
    expect(done.ai2Exile.map(c => c.name)).toEqual(['Forest']); expect(done.ai2Battlefield).toHaveLength(1);
    expect(done.stack.map(i => i.card.originalCard?.name)).toContain('Waste Not');
    done = cast(done, card('Mox Diamond', 'ai2'), 'ai2');
    expect(done.ai2Exile.map(c => c.name)).toEqual(['Forest', 'Mox Diamond']); expect(done.ai2Battlefield).toHaveLength(1);
  });
  it('pays anew on a blink and cannot spend the same land on two simultaneous entries', () => {
    let s = setup('ai2'), c = card('Mox Diamond', 'ai2'); s = enterBattlefield(s, c, 'ai2');
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'exile' }, { type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(s.ai2Battlefield).toHaveLength(0); expect(s.ai2Graveyard.map(c => c.name)).toEqual(['Forest', 'Mox Diamond']);
    const done = enterBattlefieldBatch(setup('ai2'), [card('Mox Diamond', 'ai2'), card('Mox Diamond', 'ai2')], 'ai2');
    expect(done.ai2Battlefield).toHaveLength(1); expect(done.ai2Graveyard.map(c => c.name)).toEqual(['Forest', 'Mox Diamond']);
  });
  it('two human batch choices reserve different lands and keep all entries deferred', () => {
    const s = human(setup('player'), 'player'); s.playerHand.push(card('Forest', 'player'));
    const cards = [card('Mox Diamond', 'player'), card('Mox Diamond', 'player')];
    let done = enterBattlefieldBatch(s, cards, 'player');
    done = completeAsEntersChoice(done, s.playerHand[0].instanceId);
    expect(done.playerBattlefield).toHaveLength(0); expect(done.pendingAsEntersChoice.options).not.toContain(s.playerHand[0].instanceId);
    done = completeAsEntersChoice(done, s.playerHand[2].instanceId);
    expect(done.playerBattlefield).toHaveLength(2); expect(done.playerGraveyard.map(c => c.name)).toEqual(['Forest', 'Forest']);
  });
  it('entry as a copy of Diamond also needs the replacement', () => {
    const s = setup('ai2'); s.aiBattlefield = [card('Mox Diamond', 'ai')];
    const c = card('Phyrexian Metamorph', 'ai2'), done = enterBattlefield(s, c, 'ai2');
    expect(done.ai2Battlefield[0].name).toBe('Mox Diamond'); expect(done.ai2Graveyard.map(c => c.name)).toEqual(['Forest']);
  });
  it('does not borrow a land from another seat or credit incomplete text', () => {
    const s = setup('ai'), c = card('Mox Diamond', 'ai2'), done = enterBattlefield(s, c, 'ai2');
    expect(done.aiHand).toHaveLength(2); expect(done.ai2Battlefield).toHaveLength(0);
    const text = c.rulesText.split('\n')[0];
    expect(discardEntryShape({ ...c, rulesText: text })).toBe(true);
    expect(discardEntryShape({ ...c, rulesText: text.replaceAll('this artifact', c.name).replace('would enter,', 'would enter the battlefield,') })).toBe(true);
    expect(discardEntryShape({ ...c, rulesText: text.split(' If you do')[0] })).toBe(false);
    const name = 'Diamond (copy)';
    expect(discardEntryShape({ name, rulesText: text.replaceAll('this artifact', name) })).toBe(true);
  });
});
