import { canRestorePendingRequests } from '../../services/captureEligibility';
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-draw-return-201.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { drawCards } from '../../services/gameEngine';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { resumeRequest } from '../requests';
import { sylvanLibraryShape } from '../sylvanLibraryShape';
import { validDrawReturnRequest } from '../sylvanLibrary';
import { compileAbilities, decisionServedTrigger } from '../abilities';
import { viewFor, fromView } from '../mirror';
import { toScenario, loadScenario } from '../../services/scenario';
let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sylvan_${++seq}`, owner, ...extra });
const setup = who => {
  const s = fourSeatState(); s.activePlayer = who; s.priorityPlayer = who; s.currentPhase = 'draw';
  s[who + 'Battlefield'] = [card('Sylvan Library', who)];
  s[who + 'Library'] = Array.from({ length: 12 }, () => card('Forest', who));
  s[who + 'Hand'] = [card('Sol Ring', who)];
  return s;
};
const trigger = s => emitEvent(drawCards(s, s.activePlayer, 1), { type: 'drawStep', controller: s.activePlayer }, { forceStackTriggers: true }).state;
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };
const answer = (s, a) => { const r = resumeRequest(s, s.pendingResolutionChoice, a); return r.request ? { ...r.state, pendingResolutionChoice: r.request } : r.state; };
describe('Sylvan Library draws and returns', () => {
  it('compiles the full instruction as one stacked decision', () => {
    const a = compileAbilities(card('Sylvan Library', 'ai2'))[0];
    expect(sylvanLibraryShape(a)).toBeTruthy(); expect(decisionServedTrigger(a)).toBe(true);
  });
  it.each(SEATS)('%s draws two more and may pay life for each chosen card', who => {
    const s = resolve(trigger(setup(who)));
    expect(s[who + 'Hand']).toHaveLength(4); expect(s[who + 'Life']).toBe(32);
    expect(s[who + 'Library']).toHaveLength(9); expect(s.stack).toHaveLength(0);
  });
  it('declining does not draw or pay, while accepting chooses from any cards actually drawn this turn', () => {
    const s = human(setup('player'), 'player'); let done = resolve(trigger(s));
    expect(done.pendingResolutionChoice.payload.stage).toBe('offer');
    expect(answer(done, 1).playerHand).toHaveLength(2);
    done = answer(done, 0); expect(done.pendingResolutionChoice.cards).toHaveLength(3);
    expect(done.pendingResolutionChoice.cards.map(c => c.name)).not.toContain('Sol Ring');
    const picks = done.pendingResolutionChoice.cards.slice(0, 2).map(c => c.instanceId);
    done = answer(done, picks); done = answer(done, 0); done = answer(done, 1);
    expect(done.playerLife).toBe(36); expect(done.playerLibrary[0].instanceId).toBe(picks[1]);
    expect(done.playerHand).toHaveLength(3); expect(done.stack).toHaveLength(0);
  });
  it('returns chosen cards in the chosen order, and preserves every decision through capture and seat views', async () => {
    let s = answer(resolve(trigger(human(setup('player'), 'player'))), 0);
    const ids = s.pendingResolutionChoice.cards.slice(0, 2).map(c => c.instanceId);
    s = answer(s, ids);
    for (let i = 0; i < 2; i++) {
      expect(validDrawReturnRequest(s, s.pendingResolutionChoice)).toBe(true); expect(canRestorePendingRequests(s)).toBe(true);
      for (const who of SEATS) expect(fromView(viewFor(s, who), who)).toEqual(s);
      const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
      expect(restored.warnings).toEqual([]); s = answer(restored.state, 1);
    }
    expect(s.playerLibrary.slice(0, 2).map(c => c.instanceId)).toEqual(ids.toReversed()); expect(s.playerLife).toBe(40);
  });
  it('draw replacement expansion still chooses only two and a stolen draw adds no candidate', () => {
    let s = setup('ai2'); s.ai2Battlefield.push(card("Alhammarret's Archive", 'ai2'));
    s = resolve(trigger(s)); expect(s.ai2Hand).toHaveLength(6); expect(s.ai2Life).toBe(32);
    s = setup('ai2'); s.aiBattlefield = [card('Notion Thief', 'ai')]; s.aiLibrary = Array.from({ length: 6 }, () => card('Forest', 'ai'));
    s = resolve(trigger(s)); expect(s.ai2Hand).toHaveLength(2); expect(s.ai2Life).toBe(36); expect(s.aiHand).toHaveLength(2);
  });
  it('a draw limit prevents choosing the optional two-card draw and its return instruction', () => {
    let s = setup('ai2'); s.aiBattlefield = [card('Narset, Parter of Veils', 'ai', { counters: { loyalty: 5 } })];
    s = resolve(trigger(s)); expect(s.ai2Hand).toHaveLength(2); expect(s.ai2Life).toBe(40);
  });
  it('does not offer life that cannot be paid and allows paying to zero before finishing', () => {
    let s = human(setup('player'), 'player'); s.playerLife = 4;
    s = answer(resolve(trigger(s)), 0); s = answer(s, s.pendingResolutionChoice.cards.slice(0, 2).map(c => c.instanceId));
    s = answer(s, 0); expect(s.playerLife).toBe(0); expect(s.pendingResolutionChoice.labels).toHaveLength(1);
    expect(s.seats.player.eliminated).toBeUndefined(); s = answer(s, 0); expect(s.seats.player.eliminated).toBeTruthy();
  });
  it('waits for dredge choices, includes an earlier upkeep draw, and excludes a card that left and returned to hand', async () => {
    let s = human(setup('player'), 'player'); s.currentPhase = 'upkeep'; s = drawCards(s, 'player', 1);
    const drawn = s.playerHand.at(-1), old = s.playerHand[0];
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: drawn.instanceId, to: 'exile' }, { type: 'MOVE_CARD', cardId: drawn.instanceId, to: 'hand' }], 'player');
    s.currentPhase = 'draw'; s = trigger(s); s.playerGraveyard = [card('Life from the Loam', 'player')];
    s = answer(resolve(s), 0); expect(s.pendingResolutionChoice.resumeKey).toBe('dredgeDraw');
    expect(canRestorePendingRequests(s)).toBe(true);
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(restored.warnings).toEqual([]);
    s = answer(restored.state, 0); // Replace first Library draw with dredge.
    expect(s.pendingResolutionChoice.resumeKey).toBe('drawAndReturn');
    expect(s.pendingResolutionChoice.cards.map(c => c.instanceId)).not.toContain(drawn.instanceId);
    expect(s.pendingResolutionChoice.cards.map(c => c.instanceId)).not.toContain(old.instanceId);
    expect(s.pendingResolutionChoice.cards.map(c => c.name)).not.toContain('Life from the Loam');
  });
});
