import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-ravenous-233.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { runStateBasedActions } from '../sba';
import { declareAttackers } from '../attackers';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_rv_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 10 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const other = who => (who === 'ai' ? 'ai2' : 'ai');
const named = (s, who, name) => s[who + 'Battlefield'].find(c => c.name === name);
const plus = c => c?.counters?.['+1/+1'] || 0;

describe('ravenous', () => {
  it('compiles to its enters trigger: draw a card if X is 5 or more', () => {
    expect(compileAbilities(card('Tervigon', 'ai')).find(a => a.keyword === 'ravenous')).toMatchObject({
      kind: 'triggered', trigger: 'When this creature enters', interveningIf: { kind: 'entryXAtLeast', min: 5 },
      effects: [{ kind: 'draw', amount: 1 }] });
  });

  it.each(SEATS)('%s: Tervigon cast for X = 5 enters with five +1/+1 counters and draws a card', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const terv = card('Tervigon', who);
    s[who + 'Hand'] = [terv]; s[who + 'ManaPool'] = pool({ G: 1, C: 6 }); s[who + 'Library'] = Array.from({ length: 4 }, () => card('Forest', who));
    const done = runStateBasedActions(drain(act(s, who, { type: 'CAST_SPELL', cardId: terv.instanceId, xValue: 5 })));
    const t = named(done, who, 'Tervigon');
    expect(plus(t)).toBe(5);
    expect(effectiveStats(done, t)).toMatchObject({ power: 5, toughness: 5 });
    expect(done[who + 'Hand']).toHaveLength(1);
  });

  it('X = 3 makes a 3/3 and draws nothing; Zoanthrope\'s own X damage still reads the X', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const terv = card('Tervigon', 'ai');
    s.aiHand = [terv]; s.aiManaPool = pool({ G: 1, C: 4 }); s.aiLibrary = Array.from({ length: 4 }, () => card('Forest', 'ai'));
    const done = runStateBasedActions(drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: terv.instanceId, xValue: 3 })));
    expect(plus(named(done, 'ai', 'Tervigon'))).toBe(3);
    expect(done.aiHand).toHaveLength(0);

    const z = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const zo = card('Zoanthrope', 'ai3'), angel = card('Serra Angel', 'player');
    z.ai3Hand = [zo]; z.ai3ManaPool = pool({ U: 1, R: 1, C: 4 }); z.playerBattlefield = [angel]; z.ai3Library = Array.from({ length: 4 }, () => card('Island', 'ai3'));
    const blasted = runStateBasedActions(drain(act(z, 'ai3', { type: 'CAST_SPELL', cardId: zo.instanceId, xValue: 4 })));
    expect(plus(named(blasted, 'ai3', 'Zoanthrope'))).toBe(4);
  });
});

describe('training', () => {
  const attack = (s, who, ids) => drain(declareAttackers(s, who, ids.map(id => ({ cardId: id, defender: other(who) }))).state);
  it.each(SEATS)('%s: a training creature gets a counter when it attacks beside a creature with greater power, not alone', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' });
    const initiate = card('Hopeful Initiate', who), angel = card('Serra Angel', who);
    s[who + 'Battlefield'] = [initiate, angel];
    const together = attack(s, who, [initiate.instanceId, angel.instanceId]);
    expect(plus(named(together, who, 'Hopeful Initiate'))).toBe(1);
    const alone = attack(s, who, [initiate.instanceId]);
    expect(plus(named(alone, who, 'Hopeful Initiate'))).toBe(0);
  });

  it('Torens\'s Human Soldier token has training too', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const torens = card('Torens, Fist of the Angels', 'ai'), bears = card('Grizzly Bears', 'ai'), angel = card('Serra Angel', 'ai');
    s.aiBattlefield = [torens, angel]; s.aiHand = [bears]; s.aiManaPool = pool({ G: 2 });
    const made = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: bears.instanceId }));
    const token = made.aiBattlefield.find(c => c.isToken);
    expect(compileAbilities(token).some(a => a.keyword === 'training')).toBe(true);
    const ready = { ...made, currentPhase: 'declareAttackers', aiBattlefield: made.aiBattlefield.map(c => ({ ...c, summoningSickness: false })) };
    const attacked = attack(ready, 'ai', [token.instanceId, angel.instanceId]);
    expect(plus(attacked.aiBattlefield.find(c => c.instanceId === token.instanceId))).toBe(1);
  });

  it('an attacker of equal or smaller power trains nothing', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'declareAttackers' });
    const initiate = card('Hopeful Initiate', 'ai2'), elves = card('Llanowar Elves', 'ai2');
    s.ai2Battlefield = [initiate, elves];
    const done = attack(s, 'ai2', [initiate.instanceId, elves.instanceId]);
    expect(plus(named(done, 'ai2', 'Hopeful Initiate'))).toBe(0);
  });
});
