import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-plot-213.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, castableFromExile } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { plotCostOf, plotFromHand, plotActionError } from '../plot';
import { validateAiAction } from '../../services/aiValidation';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pl_${++seq}`, owner, summoningSickness: false, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const nextTurn = s => ({ ...s, turnNumber: s.turnNumber + 1 });

describe('plot', () => {
  it('reads the plot cost and files the line as a property', () => {
    expect(plotCostOf(card('Railway Brawler', 'ai'))).toBe('{3}{G}');
    expect(compileAbilities(card('Highway Robbery', 'ai')).find(a => a.keyword === 'plot')).toMatchObject({ kind: 'property' });
  });

  it.each(SEATS)('%s plots at sorcery speed, face up; a later turn casts it free in its main phase only', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const brawler = card('Railway Brawler', who);
    s[who + 'Hand'] = [brawler]; s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 0, G: 1, C: 3 };
    const r = plotFromHand(s, brawler.instanceId, who);
    expect(r.ok).toBe(true);
    const exiled = r.state[who + 'Exile'][0];
    expect(exiled.faceDown).toBeUndefined();
    expect(exiled.castPermission).toMatchObject({ by: who, free: true, plotted: true, sorceryOnly: true });
    expect(castableFromExile(exiled, r.state, who)).toBe(false);
    const later = nextTurn(r.state);
    expect(castableFromExile(exiled, later, who)).toBe(true);
    expect(castableFromExile(exiled, { ...later, currentPhase: 'combat' }, who)).toBe(false);
    expect(castableFromExile(exiled, { ...later, stack: [{ instanceId: 'x', card: card('Lightning Bolt', who), controller: who }] }, who)).toBe(false);
    const other = SEATS.find(x => x !== who);
    expect(castableFromExile(exiled, { ...later, activePlayer: other }, who)).toBe(false);
    const cast = act(later, who, { type: 'CAST_SPELL', cardId: exiled.instanceId });
    expect(cast.stack).toHaveLength(1);
    expect(cast[who + 'ManaPool'].G).toBe(0);
    const done = resolveTop(cast);
    expect(done[who + 'Battlefield'].map(c => c.name)).toEqual(['Railway Brawler']);
  });

  it('plot only as a sorcery: not with a spell on the stack, not in combat, not on another turn', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const robbery = card('Highway Robbery', 'ai2');
    s.ai2Hand = [robbery]; s.ai2ManaPool = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 1 };
    expect(plotActionError(s, robbery, 'ai2')).toBeNull();
    expect(plotActionError({ ...s, currentPhase: 'combat' }, robbery, 'ai2')).toMatch(/sorcery/);
    expect(plotActionError({ ...s, activePlayer: 'ai3' }, robbery, 'ai2')).toMatch(/sorcery/);
    expect(validateAiAction(viewFor(s, 'ai2'), swapAction({ type: 'PLOT_CARD', cardId: robbery.instanceId }, 'ai2', 'ai')).ok).toBe(true);
    const done = act(s, 'ai2', { type: 'PLOT_CARD', cardId: robbery.instanceId });
    expect(done.ai2Exile[0].castPermission.plotted).toBe(true);
    expect(done.ai2ManaPool.R).toBe(0);
  });

  it('"When this card becomes plotted" triggers from exile (Longhorn Sharpshooter)', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const sharpshooter = card('Longhorn Sharpshooter', 'ai');
    s.aiHand = [sharpshooter]; s.aiManaPool = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 3 };
    s.ai2Battlefield = [card('Grizzly Bears', 'ai2')];
    const r = plotFromHand(s, sharpshooter.instanceId, 'ai');
    // "When this card becomes plotted, it deals 2 damage to any target."
    expect(r.state.stack).toHaveLength(1);
    const done = resolveTop(r.state);
    const dealt = done.ai2Graveyard.length + [40 - done.ai2Life, 40 - done.ai3Life, 40 - done.playerLife].filter(n => n === 2).length;
    expect(dealt).toBe(1);
    expect(done.aiExile[0].castPermission.plotted).toBe(true);
  });

  it('Aven Interrupter exiles a spell and its owner may cast it free on a later turn', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai2' });
    const div = card('Divination', 'ai3');
    const aven = card('Aven Interrupter', 'ai2');
    s.stack = [{ instanceId: 'stack_div', card: div, controller: 'ai3', targetCardId: null, countered: false }];
    s.ai2Battlefield = [aven];
    let fired = emitEvent(s, { type: 'etb', controller: 'ai2', subject: aven }, { forceStackTriggers: true }).state;
    const trig = fired.stack.at(-1);
    fired = { ...fired, stack: [...fired.stack.slice(0, -1), { ...trig, targetCardId: div.instanceId }] };
    const done = resolveTop(fired);
    expect(done.stack).toHaveLength(0);
    expect(done.ai3Exile[0]).toMatchObject({ name: 'Divination', castPermission: { by: 'ai3', plotted: true, free: true } });
    const later = { ...nextTurn(done), activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' };
    expect(castableFromExile(done.ai3Exile[0], later, 'ai3')).toBe(true);
    expect(castableFromExile(done.ai3Exile[0], later, 'ai2')).toBe(false);
  });

  it('capture keeps a plotted card; a human seat uses the same action', async () => {
    const s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main2' }), 'player');
    const show = card('Slickshot Show-Off', 'player');
    s.playerHand = [show]; s.playerManaPool = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 1 };
    const plotted = plotFromHand(s, show.instanceId, 'player').state;
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(plotted, { mode: 'capture' }))));
    expect(restored.warnings).toEqual([]);
    expect(restored.state.playerExile[0].castPermission).toMatchObject({ plotted: true, sorceryOnly: true });
    for (const who of SEATS) expect(fromView(viewFor(plotted, who), who)).toEqual(plotted);
  });
});

describe('plot discounts', () => {
  it('Doc Aurlock makes plotting {2} cheaper (generic only)', async () => {
    const { plotCostFor } = await import('../plot');
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const brawler = card('Railway Brawler', 'ai');
    expect(plotCostFor(s, brawler, 'ai')).toMatchObject({ generic: 3, pips: { G: 1 } });
    s.aiBattlefield = [card('Doc Aurlock, Grizzled Genius', 'ai')];
    expect(plotCostFor(s, brawler, 'ai')).toMatchObject({ generic: 1, pips: { G: 1 } });
    s.aiHand = [brawler]; s.aiManaPool = { W: 0, U: 0, B: 0, R: 0, G: 1, C: 1 };
    expect(plotFromHand(s, brawler.instanceId, 'ai').ok).toBe(true);
  });
});
