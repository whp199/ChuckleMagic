import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-clash-256.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { resumeRequest } from '../requests';
import { clashOpponentOf, clashKeepsOnTop } from '../clash';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const plus = c => normalizeCounters(c || {})['+1/+1'] || 0;
const ENGINE = SEATS.filter(s => s !== 'player');
// The clash opponent is the next live opponent in turn order.
const nextOf = who => SEATS[(SEATS.indexOf(who) + 1) % SEATS.length];
const stacked = (who, top, rest = 'Island') => [card(top, who), ...Array.from({ length: 5 }, () => card(rest, who))];

describe('clash (EDHREC cluster 256)', () => {
  it('reads clash, "If you win" and the named self-return; refuses a graveyard "bounce"', () => {
    const effects = name => compileAbilities(card(name, 'ai')).flatMap(a => a.effects || []);
    expect(effects('Research the Deep').map(e => e.kind)).toEqual(['draw', 'clash', 'conditional']);
    expect(effects('Research the Deep')[2]).toMatchObject({ condition: { kind: 'wonClash' }, then: [{ kind: 'returnNamedSelf' }] });
    expect(compileAbilities(card('Marvo, Deep Operative', 'ai'))[0].effects[0]).toMatchObject({ kind: 'clash', defending: true });
    expect(effects('Revive the Fallen')[0]).toMatchObject({ kind: 'unparsed' });
    expect(clashOpponentOf(board('ai2'), 'ai2')).toBe('ai3');
  });

  it.each(ENGINE)('%s: Paperfin Rascal gets its counter only when its card has the higher mana value', who => {
    const foe = nextOf(who), rascal = card('Paperfin Rascal', who);
    const win = board(who, { [who + 'Hand']: [rascal], [who + 'ManaPool']: pool({ U: 1, C: 2 }), [who + 'Library']: stacked(who, 'Shivan Dragon'), [foe + 'Library']: stacked(foe, 'Memnite') });
    const won = drain(act(win, who, { type: 'CAST_SPELL', cardId: rascal.instanceId }));
    expect(plus(live(won, rascal.instanceId))).toBe(1);
    expect(won.lastClash).toMatchObject({ controller: who, opponent: foe, won: true });
    expect(won.logHistory.some(l => /\[Clash\].*reveals "Shivan Dragon" \(mana value 6\).*reveals "Memnite" \(mana value 0\)/.test(l))).toBe(true);
    const lose = { ...win, [who + 'Library']: stacked(who, 'Memnite'), [foe + 'Library']: stacked(foe, 'Shivan Dragon') };
    const lost = drain(act(lose, who, { type: 'CAST_SPELL', cardId: rascal.instanceId }));
    expect(plus(live(lost, rascal.instanceId))).toBe(0);
    const tie = { ...win, [who + 'Library']: stacked(who, 'Grizzly Bears'), [foe + 'Library']: stacked(foe, 'Grizzly Bears') };
    expect(plus(live(drain(act(tie, who, { type: 'CAST_SPELL', cardId: rascal.instanceId })), rascal.instanceId))).toBe(0);
  });

  it('Research the Deep returns to its owner\'s hand on a win and goes to the graveyard otherwise; an engine seat bottoms a card it cannot use soon', () => {
    const research = card('Research the Deep', 'ai2');
    // Its draw comes first: the clash reveals the second card.
    const s = board('ai2', { ai2Hand: [research], ai2ManaPool: pool({ U: 1, C: 1 }), ai2Library: [card('Island', 'ai2'), ...stacked('ai2', 'Shivan Dragon', 'Forest')], ai3Library: stacked('ai3', 'Memnite') });
    const won = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: research.instanceId }));
    expect(won.ai2Hand.map(c => c.instanceId)).toContain(research.instanceId);
    expect(won.ai2Graveyard.map(c => c.instanceId)).not.toContain(research.instanceId);
    const lost = drain(act({ ...s, ai2Library: [card('Island', 'ai2'), ...stacked('ai2', 'Memnite')], ai3Library: stacked('ai3', 'Shivan Dragon') }, 'ai2', { type: 'CAST_SPELL', cardId: research.instanceId }));
    expect(lost.ai2Graveyard.map(c => c.instanceId)).toContain(research.instanceId);
    expect(clashKeepsOnTop(board('ai'), 'ai', card('Shivan Dragon', 'ai'))).toBe(false);
    expect(clashKeepsOnTop(board('ai'), 'ai', card('Forest', 'ai'))).toBe(true);
  });

  it('a human chooses top or bottom for their revealed card, and "If you win" waits for the answer', () => {
    const dragon = card('Shivan Dragon', 'player'), memnite = card('Memnite', 'ai');
    let s = human(board('player', { playerLibrary: [dragon, ...stacked('player', 'Island').slice(1)], aiLibrary: [memnite, ...stacked('ai', 'Island').slice(1)] }), 'player');
    const handBefore = s.playerHand.length;
    s = applyMutations(s, [{ type: 'CLASH', controller: 'player', sourceName: 'Test' },
      { type: 'CONDITIONAL', condition: { kind: 'wonClash' }, then: [{ type: 'DRAW_CARDS', controller: 'player', amount: 1 }], sourceName: 'Test' }], 'player');
    const req = s.pendingResolutionChoice;
    expect(req).toMatchObject({ resumeKey: 'clash', labels: ['Keep it on top', 'Put it on the bottom'] });
    expect(s.playerHand.length).toBe(handBefore);
    const done = resumeRequest(s, req, 1).state;
    expect(done.playerLibrary.at(-1).instanceId).toBe(dragon.instanceId);
    expect(done.playerHand.length).toBe(handBefore + 1);
  });

  it('Marvo clashes with the defending player, and its "Whenever you win a clash" triggers on a win only', () => {
    const marvo = card('Marvo, Deep Operative', 'ai');
    const s = board('ai', { aiBattlefield: [marvo], aiLibrary: stacked('ai', 'Shivan Dragon'), ai3Library: stacked('ai3', 'Memnite') });
    const fired = applyMutations(s, [{ type: 'CLASH', controller: 'ai', opponent: 'ai3', sourceName: 'Marvo, Deep Operative' }], 'ai', { forceStackTriggers: true });
    expect(fired.lastClash).toMatchObject({ opponent: 'ai3', won: true });
    expect(fired.stack.some(i => /Marvo/.test(i.card?.name || ''))).toBe(true);
    const lost = applyMutations({ ...s, aiLibrary: stacked('ai', 'Memnite'), ai3Library: stacked('ai3', 'Shivan Dragon') },
      [{ type: 'CLASH', controller: 'ai', opponent: 'ai3', sourceName: 'Marvo, Deep Operative' }], 'ai', { forceStackTriggers: true });
    expect(lost.stack.some(i => /Marvo/.test(i.card?.name || ''))).toBe(false);
  });
});
