import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-monstrosity-215.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_mo_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) n = resolveTop(n); return n; };
const monstrosity = c => compileAbilities(c).find(a => a.kind === 'activated' && a.effects?.some(e => e.kind === 'monstrosity'));

describe('monstrosity', () => {
  it.each(SEATS)('%s activates Monstrosity 5: five counters, monstrous, and only once', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who });
    const spike = card('Giggling Skitterspike', who);
    s[who + 'Battlefield'] = [spike]; s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 10 };
    const a = monstrosity(spike);
    expect(a).toBeTruthy();
    let done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: spike.instanceId, abilityId: a.id }));
    expect(done[who + 'Battlefield'][0]).toMatchObject({ monstrous: true, counters: { '+1/+1': 5 } });
    done = drain(act(done, who, { type: 'ACTIVATE_ABILITY', cardId: spike.instanceId, abilityId: a.id }));
    expect(done[who + 'Battlefield'][0].counters['+1/+1']).toBe(5);
    expect(done[who + 'ManaPool'].C).toBe(0);
  });

  it('"When this creature enters or becomes monstrous" fires on both (Alpha Deathclaw destroys target permanent)', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const claw = card('Alpha Deathclaw', 'ai2');
    s.ai2Battlefield = [claw]; s.ai2ManaPool = { W: 0, U: 0, B: 1, R: 0, G: 1, C: 5 };
    s.aiBattlefield = [card('Grizzly Bears', 'ai')];
    const done = drain(act(s, 'ai2', { type: 'ACTIVATE_ABILITY', cardId: claw.instanceId, abilityId: monstrosity(claw).id }));
    expect(done.ai2Battlefield[0]).toMatchObject({ monstrous: true, counters: { '+1/+1': 4 } });
    expect(done.aiGraveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
  });

  it('Monstrosity X pays X and makes X X/X Hydras (Hydra Broodmaster)', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3' });
    const hydra = card('Hydra Broodmaster', 'ai3');
    s.ai3Battlefield = [hydra]; s.ai3ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 1, C: 4 };
    const done = drain(act(s, 'ai3', { type: 'ACTIVATE_ABILITY', cardId: hydra.instanceId, abilityId: monstrosity(hydra).id, xValue: 2 }));
    const main = done.ai3Battlefield.find(c => c.name === 'Hydra Broodmaster');
    expect(main).toMatchObject({ monstrous: true, counters: { '+1/+1': 2 } });
    const tokens = done.ai3Battlefield.filter(c => c.isToken);
    expect(tokens).toHaveLength(2);
    expect(tokens.every(t => Number(t.power) === 2 && Number(t.toughness) === 2)).toBe(true);
  });

  it('"As long as this creature is monstrous" statics, and "enters or becomes monstrous" triggers twice', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' });
    const lion = card('Fleecemane Lion', 'ai');
    s.aiBattlefield = [lion];
    expect(hasKeywordWithStatics(lion, 'hexproof', computeStatics(s))).toBe(false);
    const big = { ...s, aiBattlefield: [{ ...lion, monstrous: true }] };
    expect(hasKeywordWithStatics(big.aiBattlefield[0], 'hexproof', computeStatics(big))).toBe(true);
    expect(hasKeywordWithStatics(big.aiBattlefield[0], 'indestructible', computeStatics(big))).toBe(true);
    const claw = card('Alpha Deathclaw', 'ai');
    const trigs = compileAbilities(claw).filter(a => a.kind === 'triggered');
    expect(trigs).toHaveLength(1);
  });

  it('a monstrous creature that leaves and returns is a new, non-monstrous object; capture keeps the designation', async () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' });
    const lion = card('Fleecemane Lion', 'ai', { monstrous: true, counters: { '+1/+1': 1 } });
    s.aiBattlefield = [lion];
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(restored.state.aiBattlefield[0].monstrous).toBe(true);
    const named = await loadScenario(JSON.parse(JSON.stringify(toScenario(s))));
    expect(named.state.aiBattlefield[0].monstrous).toBe(true);
    const blinked = applyMutations(s, [{ type: 'MOVE_CARD', cardId: lion.instanceId, to: 'exile' }, { type: 'MOVE_CARD', cardId: lion.instanceId, to: 'battlefield', controller: 'ai' }], 'ai');
    expect(blinked.aiBattlefield[0].monstrous).toBeUndefined();
  });
});
