import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-foretell-212.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, castableFromExile, ghostHandEntries } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { foretellCostOf, foretellFromHand, foretellActionError } from '../foretell';
import { publicExileCard } from '../concealedCard';
import { validateAiAction } from '../../services/aiValidation';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ft_${++seq}`, owner, summoningSickness: false, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const nextTurn = s => ({ ...s, turnNumber: s.turnNumber + 1, turnsTaken: (s.turnsTaken || 0) + 1 });

describe('foretell', () => {
  it('reads the foretell cost and files the line as a property', () => {
    expect(foretellCostOf(card('Saw It Coming', 'ai'))).toBe('{1}{U}');
    expect(foretellCostOf(card('Starnheim Unleashed', 'ai'))).toBe('{X}{X}{W}');
    expect(compileAbilities(card('Doomskar', 'ai')).find(a => a.keyword === 'foretell')).toMatchObject({ kind: 'property' });
  });

  it.each(SEATS)('%s foretells for {2}: face down in exile, hidden, castable only from a later turn for its foretell cost', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who });
    const doom = card('Doomskar', who);
    s[who + 'Hand'] = [doom]; s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 };
    const r = foretellFromHand(s, doom.instanceId, who);
    expect(r.ok).toBe(true);
    const exiled = r.state[who + 'Exile'][0];
    expect(exiled).toMatchObject({ faceDown: true, castPermission: { by: who, foretell: '{1}{W}{W}' } });
    expect(r.state.logHistory.join('\n')).not.toContain('Doomskar');
    expect(publicExileCard(exiled).name).toBe('Face-down card');
    expect(publicExileCard(exiled, who).name).toBe('Doomskar');
    const other = SEATS.find(x => x !== who);
    expect(publicExileCard(exiled, other).name).toBe('Face-down card');
    expect(castableFromExile(exiled, r.state, who)).toBe(false);
    const later = nextTurn(r.state);
    expect(castableFromExile(exiled, later, who)).toBe(true);
    expect(castableFromExile(exiled, later, other)).toBe(false);
    expect(ghostHandEntries(later, who).some(e => e.card.instanceId === exiled.instanceId)).toBe(true);
    // Cast from exile for {1}{W}{W}, face up on the stack.
    later[who + 'ManaPool'] = { W: 2, U: 0, B: 0, R: 0, G: 0, C: 1 };
    later[who + 'Battlefield'] = [card('Grizzly Bears', who)];
    const cast = act(later, who, { type: 'CAST_SPELL', cardId: exiled.instanceId });
    expect(cast.stack).toHaveLength(1);
    expect(cast.stack[0].card).toMatchObject({ name: 'Doomskar', castFromExile: true, foretold: true });
    expect(cast.stack[0].card.faceDown).toBeUndefined();
    const done = resolveTop(cast);
    expect(done[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Doomskar', 'Grizzly Bears']);
    expect(done[who + 'Graveyard'].find(c => c.name === 'Doomskar').castFromExile).toBeUndefined();
  });

  it('only during its controller’s turn, with priority, from the hand, and with {2}', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai2' });
    const saw = card('Saw It Coming', 'ai2');
    s.ai2Hand = [saw]; s.ai2ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 };
    expect(foretellActionError(s, saw, 'ai2')).toMatch(/your turn/);
    const own = { ...s, activePlayer: 'ai2' };
    expect(foretellActionError(own, saw, 'ai2')).toBeNull();
    expect(foretellFromHand({ ...own, ai2ManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 } }, saw.instanceId, 'ai2').ok).toBe(false);
    expect(foretellActionError(own, card('Grizzly Bears', 'ai2'), 'ai2')).toMatch(/hand|foretell/);
    const v = validateAiAction(viewFor(own, 'ai2'), swapAction({ type: 'FORETELL_CARD', cardId: saw.instanceId }, 'ai2', 'ai'));
    expect(v.ok).toBe(true);
    const done = act(own, 'ai2', { type: 'FORETELL_CARD', cardId: saw.instanceId });
    expect(done.ai2Exile).toHaveLength(1);
  });

  it('Saw It Coming counters from exile at instant speed on a later turn for {1}{U}', () => {
    let s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const saw = card('Saw It Coming', 'ai2');
    s.ai2Hand = [saw]; s.ai2ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 };
    s = nextTurn(foretellFromHand(s, saw.instanceId, 'ai2').state);
    const bolt = card('Lightning Bolt', 'ai3');
    s = { ...s, activePlayer: 'ai3', priorityPlayer: 'ai2', stack: [{ instanceId: 'stack_bolt', card: bolt, controller: 'ai3', targetCardId: 'ai2', countered: false }],
      ai2ManaPool: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 1 } };
    const cast = act(s, 'ai2', { type: 'CAST_SPELL', cardId: saw.instanceId, targetCardId: 'stack_bolt' });
    expect(cast.stack.map(i => i.card.name)).toEqual(['Lightning Bolt', 'Saw It Coming']);
    const done = resolveTop(cast);
    expect(done.stack).toHaveLength(0);
    expect(done.ai3Graveyard.map(c => c.name)).toEqual(['Lightning Bolt']);
    expect(done.ai2Life).toBe(40);
  });

  it('riders read how the spell was cast: Delayed Blast Fireball and Poison the Cup', () => {
    const fire = compiledSpellEffects(card('Delayed Blast Fireball', 'ai'));
    expect(fire).toHaveLength(1);
    expect(fire[0].effects[0]).toMatchObject({ kind: 'conditional', condition: { kind: 'castFromExile' } });
    const cup = compiledSpellEffects(card('Poison the Cup', 'ai'));
    expect(cup[0].effects.map(e => e.kind)).toEqual(['destroy', 'conditional']);
    const base = who => {
      const s = fourSeatState({ activePlayer: who, priorityPlayer: who });
      s.ai3Battlefield = [card('Craterhoof Behemoth', 'ai3')];
      return s;
    };
    const fireball = (s, extra) => resolveScriptedItem(s, { instanceId: 'stack_fb', controller: 'ai2', card: { ...card('Delayed Blast Fireball', 'ai2'), ...extra }, countered: false }).state;
    expect(fireball(base('ai2'), {}).ai3Life).toBe(38);
    expect(fireball(base('ai2'), { castFromExile: true, foretold: true }).ai3Life).toBe(35);
  });

  it('capture keeps a foretold card hidden and castable', async () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const saw = card('Saw It Coming', 'ai2');
    s.ai2Hand = [saw]; s.ai2ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 };
    const told = foretellFromHand(s, saw.instanceId, 'ai2').state;
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(told, { mode: 'capture' }))));
    expect(restored.warnings).toEqual([]);
    expect(restored.state.ai2Exile[0]).toMatchObject({ faceDown: true, castPermission: { foretell: '{1}{U}' } });
    for (const who of SEATS) expect(fromView(viewFor(told, who), who)).toEqual(told);
  });
});
