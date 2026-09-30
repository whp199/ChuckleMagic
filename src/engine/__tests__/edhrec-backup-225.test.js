import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-backup-225.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { stripUntilEndOfTurn } from '../temporary';
import { hasKeywordWithStatics } from '../../services/rules';
import { backupGrantLines } from '../backup';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bk_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };

describe('backup', () => {
  it('compiles the entry trigger and reads the lines below it', () => {
    const valk = card('Boon-Bringer Valkyrie', 'ai');
    expect(compileAbilities(valk).find(a => a.keyword === 'backup')).toMatchObject({ kind: 'triggered', trigger: 'When this creature enters',
      effects: [{ kind: 'backup', amount: 1, target: 'creature' }] });
    expect(backupGrantLines(valk)).toEqual(['Flying, first strike, lifelink']);
  });

  it.each(SEATS)('%s: Boon-Bringer Valkyrie backs up the seat\'s Grizzly Bears — a counter, flying, first strike and lifelink until end of turn', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const valk = card('Boon-Bringer Valkyrie', who);
    const bears = card('Grizzly Bears', who);
    const theirs = card('Grizzly Bears', who === 'ai' ? 'ai2' : 'ai');
    s[who + 'Hand'] = [valk]; s[who + 'Battlefield'] = [bears]; s[(who === 'ai' ? 'ai2' : 'ai') + 'Battlefield'] = [theirs];
    s[who + 'ManaPool'] = { W: 2, U: 0, B: 0, R: 0, G: 0, C: 3 };
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: valk.instanceId }));
    const b = done[who + 'Battlefield'].find(c => c.instanceId === bears.instanceId);
    const st = computeStatics(done);
    expect(b.counters['+1/+1']).toBe(1);
    expect(['flying', 'first strike', 'lifelink'].every(k => hasKeywordWithStatics(b, k, st))).toBe(true);
    const cleaned = stripUntilEndOfTurn(b);
    expect(['flying', 'first strike', 'lifelink'].some(k => hasKeywordWithStatics(cleaned, k, null))).toBe(false);
  });

  it('a granted triggered ability joins the target\'s text until end of turn; backing up itself grants nothing', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const priest = card('Archpriest of Shadows', 'ai2');
    const bears = card('Grizzly Bears', 'ai2');
    s.ai2Hand = [priest]; s.ai2Battlefield = [bears]; s.ai2ManaPool = { W: 0, U: 0, B: 2, R: 0, G: 0, C: 3 };
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: priest.instanceId }));
    const b = done.ai2Battlefield.find(c => c.instanceId === bears.instanceId);
    expect(b.rulesText).toMatch(/Whenever this creature deals combat damage to a player or battle, return target creature card/);
    expect(compileAbilities(b).some(a => a.kind === 'triggered' && /combat damage/.test(a.trigger || ''))).toBe(true);
    expect(hasKeywordWithStatics(b, 'deathtouch', computeStatics(done))).toBe(true);
    expect(stripUntilEndOfTurn(b).rulesText).toBe(bears.rulesText);
    const alone = { ...s, ai2Battlefield: [] };
    const self = drain(act(alone, 'ai2', { type: 'CAST_SPELL', cardId: priest.instanceId }));
    const p = self.ai2Battlefield.find(c => c.instanceId === priest.instanceId);
    expect(p.counters['+1/+1']).toBe(1);
    expect(p.originalRulesText).toBeUndefined();
  });

  it('a human seat chooses the creature', () => {
    const s = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), 'player');
    const valk = card('Boon-Bringer Valkyrie', 'player');
    const bears = card('Grizzly Bears', 'player');
    s.playerBattlefield = [valk, bears];
    const ability = compileAbilities(valk).find(a => a.keyword === 'backup');
    const item = { instanceId: 'bk_t', controller: 'player', isTrigger: true, card: { instanceId: 'bk_tc', isTrigger: true, name: 'Valkyrie', originalCard: valk, ability },
      triggerContext: { eventType: 'etb', subject: valk, subjectController: 'player' } };
    expect(resolveScriptedItem({ ...s, stack: [item] }, item).handled).toBe(false);
    const chosen = { ...item, targetCardId: bears.instanceId };
    const done = resolveScriptedItem({ ...s, stack: [chosen] }, chosen).state;
    expect(done.playerBattlefield.find(c => c.instanceId === bears.instanceId).counters['+1/+1']).toBe(1);
  });
});
