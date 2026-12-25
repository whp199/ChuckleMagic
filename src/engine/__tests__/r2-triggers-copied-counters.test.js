// Dominion Saboteur: "If you do, it enters with additional counters on it
// equal to the same number and kinds of counters the copied permanent has on it."
import { describe, it, expect } from 'vitest';
import { card, table, settle, cast, named, change, human } from './r2-triggers.fixture';
import { resolveSpell } from './play-table.fixture';
import { applyMutations } from '../mutations';

const golem = counters => card('Stone Golem', 'ai2', { counters });
const copy = (name, counters, more = []) => settle(cast(table({ ai: { hand: [name], bf: more }, ai2: { bf: [golem(counters)] } }), name));
const onIt = s => Object.fromEntries(Object.entries(named(s, 'ai', 'Stone Golem')[0].counters || {}).filter(([, n]) => n > 0));

describe('a copy that takes the counters along', () => {
  it('enters with the same number and kinds', () => {
    expect(onIt(copy('Dominion Saboteur', { '+1/+1': 2, charge: 1 }))).toEqual({ '+1/+1': 2, charge: 1 });
    expect(onIt(copy('Dominion Saboteur', {}))).toEqual({});
  });
  it('another copy enters without them, as counters are not copied (CR 707.2)', () => {
    expect(onIt(copy('Clone', { '+1/+1': 2 }))).toEqual({});
  });
  it('they are put on it, so Doubling Season doubles them (CR 614.1c)', () => {
    expect(onIt(copy('Dominion Saboteur', { '+1/+1': 2 }, ['Doubling Season']))).toEqual({ '+1/+1': 4 });
  });
  it('entering again as nothing it has none', () => {
    const s = copy('Dominion Saboteur', { charge: 3 }), id = named(s, 'ai', 'Stone Golem')[0].instanceId;
    const back = settle(change(change({ ...s, ai2Battlefield: [] }, [{ type: 'MOVE_CARD', cardId: id, to: 'hand' }]), [{ type: 'MOVE_CARD', cardId: id, to: 'battlefield' }]));
    expect([...back.aiBattlefield, ...back.aiGraveyard].map(c => [c.name, c.counters?.charge || 0])).toEqual([['Dominion Saboteur', 0]]);
  });
  it('a person who picks what it copies gets them too', () => {
    const s = human(table({ player: { hand: ['Dominion Saboteur'] }, ai2: { bf: [golem({ charge: 3 })] } }), 'player');
    const asked = resolveSpell(s, 'Dominion Saboteur', {}, 'player');
    const { rider, candidateIds } = asked.pendingCardPick;
    const done = applyMutations({ ...asked, pendingCardPick: null }, [{ type: 'ENTER_AS_COPY', ...rider, copyOfId: candidateIds[0] }], 'player', {});
    expect(named(done, 'player', 'Stone Golem')[0].counters.charge).toBe(3);
  });
});
