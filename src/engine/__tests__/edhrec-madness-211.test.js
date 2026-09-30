import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-madness-211.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { finishResolutionCast } from '../resolutionCast';
import { castableFromExile } from '../abilities';
import { resolutionCastCost } from '../resolutionCastPermission';
import { madnessCostOf } from '../madness';
import { toScenario, loadScenario } from '../../services/scenario';
import { viewFor, fromView } from '../mirror';
import { canRestorePendingRequests } from '../../services/captureEligibility';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_md_${++seq}`, owner, summoningSickness: false, ...extra });
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length && !n.pendingResolutionCast && !n.pendingResolutionChoice; i++) n = resolveTop(n); return n; };
const discard = (s, who, c) => applyMutations(s, [{ type: 'DISCARD', controller: who, amount: 1, cardIds: [c.instanceId] }], who);

describe('madness', () => {
  it('reads the madness cost and files the line as a property', () => {
    expect(madnessCostOf(card('Fiery Temper', 'ai'))).toBe('{R}');
    expect(madnessCostOf(card('Basking Rootwalla', 'ai'))).toBe('{0}');
    expect(compileAbilities(card('Fiery Temper', 'ai')).find(a => a.keyword === 'madness')).toMatchObject({ kind: 'property' });
  });

  it.each(SEATS)('%s discards Fiery Temper into exile and casts it for {R}', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who });
    const temper = card('Fiery Temper', who);
    s[who + 'Hand'] = [temper]; s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 };
    const other = SEATS.find(x => x !== who);
    s[other + 'Battlefield'] = [card('Craterhoof Behemoth', other)];
    const discarded = discard(s, who, temper);
    expect(discarded[who + 'Graveyard']).toHaveLength(0);
    expect(discarded[who + 'Exile'][0]).toMatchObject({ name: 'Fiery Temper' });
    expect(discarded.stack.at(-1).card.madness).toMatchObject({ cost: '{R}' });
    const cast = resolveTop(discarded);
    expect(cast.pendingResolutionCast).toBeFalsy();
    expect(cast.stack.map(i => i.card.name)).toEqual(['Fiery Temper']);
    expect(cast[who + 'ManaPool'].R).toBe(0);
    const done = resolveTop(cast);
    expect(done[who + 'Graveyard'].map(c => c.name)).toEqual(['Fiery Temper']);
    expect(done.logHistory.join('\n')).toMatch(/Fiery Temper/);
  });

  it('an engine seat that cannot pay puts the card into its graveyard', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const temper = card('Fiery Temper', 'ai2');
    s.ai2Hand = [temper];
    const done = resolveTop(discard(s, 'ai2', temper));
    expect(done.stack).toHaveLength(0);
    expect(done.ai2Graveyard.map(c => c.name)).toEqual(['Fiery Temper']);
    expect(done.ai2Exile).toHaveLength(0);
    expect(done.ai2Graveyard[0].madnessId).toBeUndefined();
  });

  it('a creature with madness {0} enters for free off a cost discard (Wild Mongrel)', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3' });
    const walla = card('Basking Rootwalla', 'ai3');
    s.ai3Hand = [walla];
    let done = applyMutations(s, [{ type: 'MOVE_CARD', cardId: walla.instanceId, to: 'graveyard', discarded: true }], 'ai3');
    expect(done.ai3Exile).toHaveLength(1);
    done = drain(done);
    expect(done.ai3Battlefield.map(c => c.name)).toEqual(['Basking Rootwalla']);
  });

  it('a human gets the cast window at the madness cost; declining puts it into the graveyard; the window survives capture', async () => {
    const s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player' }), 'player');
    const temper = card('Fiery Temper', 'player');
    s.playerHand = [temper];
    const open = resolveTop(discard(s, 'player', temper));
    expect(open.pendingResolutionCast).toMatchObject({ controller: 'player', alternativeCost: '{R}', cleanup: 'madness' });
    const exiled = open.playerExile[0];
    expect(castableFromExile(exiled, open, 'player')).toBe(true);
    expect(resolutionCastCost(open, exiled, 'player')).toBe('{R}');
    expect(canRestorePendingRequests(open)).toBe(true);
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(open, { mode: 'capture' }))));
    expect(restored.warnings).toEqual([]);
    const declined = finishResolutionCast(restored.state, null);
    expect(declined.pendingResolutionCast).toBeNull();
    expect(declined.stack).toHaveLength(0);
    expect(declined.playerGraveyard.map(c => c.name)).toEqual(['Fiery Temper']);
    for (const who of SEATS) expect(fromView(viewFor(open, who), who)).toEqual(open);
  });

  it('Big Game Hunter cast for madness destroys a big creature on entry', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' });
    const hunter = card('Big Game Hunter', 'ai');
    s.aiHand = [hunter]; s.aiManaPool = { W: 0, U: 0, B: 1, R: 0, G: 0, C: 0 };
    s.ai2Battlefield = [card('Craterhoof Behemoth', 'ai2')];
    const done = drain(discard(s, 'ai', hunter));
    expect(done.aiBattlefield.map(c => c.name)).toEqual(['Big Game Hunter']);
    expect(done.ai2Graveyard.map(c => c.name)).toEqual(['Craterhoof Behemoth']);
  });

  it('a discard of a card without madness is unchanged, and a madness card cast normally is not exiled', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' });
    const bears = card('Grizzly Bears', 'ai');
    s.aiHand = [bears];
    const done = discard(s, 'ai', bears);
    expect(done.aiGraveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(done.stack).toHaveLength(0);
  });

  it('Anje Falkenrath untaps only for a discarded madness card', () => {
    const base = held => {
      const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' });
      s.aiBattlefield = [card('Anje Falkenrath', 'ai', { tapped: true })];
      s.aiHand = [card(held, 'ai')];
      return s;
    };
    let s = base('Grizzly Bears');
    s = drain(discard(s, 'ai', s.aiHand[0]));
    expect(s.aiBattlefield[0].tapped).toBe(true);
    s = base('Basking Rootwalla');
    s = drain(discard(s, 'ai', s.aiHand[0]));
    expect(s.aiBattlefield.find(c => c.name === 'Anje Falkenrath').tapped).toBe(false);
  });
});
