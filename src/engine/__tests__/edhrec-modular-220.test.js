import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-modular-220.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_md_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) n = resolveTop(n); return n; };
const plus = c => c?.counters?.['+1/+1'] || 0;

describe('modular', () => {
  it('compiles the death trigger aimed at an artifact creature; the entry counters come from the reminder', () => {
    const worker = card('Arcbound Worker', 'ai');
    expect(compileAbilities(worker).find(a => a.keyword === 'modular')).toMatchObject({ kind: 'triggered', trigger: 'When this creature dies',
      effects: [{ kind: 'modularMove', target: 'artifact creature', optional: true }] });
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const lancer = card('Arcbound Lancer', 'ai');
    s.aiHand = [lancer]; s.aiManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 7 };
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: lancer.instanceId }));
    expect(plus(done.aiBattlefield[0])).toBe(4);
  });

  it.each(SEATS)('%s: a dying modular creature moves all its counters to its own artifact creature', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const worker = card('Arcbound Worker', who, { counters: { '+1/+1': 3 } });
    const thopter = card('Ornithopter', who);
    const theirs = card('Ornithopter', who === 'ai' ? 'ai2' : 'ai');
    s[who + 'Battlefield'] = [worker, thopter];
    s[(who === 'ai' ? 'ai2' : 'ai') + 'Battlefield'] = [theirs];
    const died = applyMutations(s, [{ type: 'MOVE_CARD', cardId: worker.instanceId, to: 'graveyard', destroy: true }], who);
    expect(died.stack.at(-1)?.card?.ability?.keyword).toBe('modular');
    const done = drain(died);
    expect(plus(done[who + 'Battlefield'].find(c => c.instanceId === thopter.instanceId))).toBe(3);
    expect(plus(done[(who === 'ai' ? 'ai2' : 'ai') + 'Battlefield'][0])).toBe(0);
  });

  it('Arcbound Ravager eats an artifact; the counters are the dead creature\'s as it last existed; nothing to give, nothing happens', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const ravager = card('Arcbound Ravager', 'ai3', { counters: { '+1/+1': 1 } });
    const worker = card('Arcbound Worker', 'ai3', { counters: { '+1/+1': 1 } });
    s.ai3Battlefield = [ravager, worker];
    const sac = compileAbilities(ravager).find(a => a.kind === 'activated');
    const done = drain(act(s, 'ai3', { type: 'ACTIVATE_ABILITY', cardId: ravager.instanceId, abilityId: sac.id, costChoices: { 0: [worker.instanceId] } }));
    expect(done.ai3Graveyard.map(c => c.name)).toEqual(['Arcbound Worker']);
    expect(plus(done.ai3Battlefield[0])).toBe(3);
    const lonely = { ...s, ai3Battlefield: [card('Arcbound Worker', 'ai3', { counters: { '+1/+1': 2 } })] };
    const gone = drain(applyMutations(lonely, [{ type: 'MOVE_CARD', cardId: lonely.ai3Battlefield[0].instanceId, to: 'graveyard', destroy: true }], 'ai3'));
    expect(gone.stack).toHaveLength(0);
  });

  it('a human seat chooses the artifact creature, or declines', () => {
    const s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), 'player');
    const worker = card('Arcbound Worker', 'player', { counters: { '+1/+1': 2 } });
    const thopter = card('Ornithopter', 'player');
    s.playerBattlefield = [worker, thopter];
    const died = applyMutations(s, [{ type: 'MOVE_CARD', cardId: worker.instanceId, to: 'graveyard', destroy: true }], 'player');
    const item = died.stack.at(-1);
    expect(resolveScriptedItem(died, item).handled).toBe(false);
    const chosen = { ...item, targetCardId: thopter.instanceId };
    const done = resolveScriptedItem({ ...died, stack: [chosen] }, chosen).state;
    expect(plus(done.playerBattlefield[0])).toBe(2);
    const declined = resolveScriptedItem(died, item, { skipTargeting: true }).state;
    expect(plus(declined.playerBattlefield[0])).toBe(0);
  });
});
