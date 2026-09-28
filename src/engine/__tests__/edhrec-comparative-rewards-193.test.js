import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-comparative-rewards-193.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { emitEvent } from '../events';
import { declareAttackers } from '../attackers';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { eliminateSeat } from '../elimination';
import { resolveCombatDamageStep } from '../combatDamage';
import { viewFor, fromView } from '../mirror';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner = 'ai2', extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, owner, instanceId: `${owner}_comparison_${++seq}`, enteredAt: seq,
    counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const cards = (name, n, owner) => Array.from({ length: n }, () => card(name, owner));
const setup = (side = 'ai2', defender = 'ai3') => fourSeatState({
  activePlayer: side, priorityPlayer: side, currentPhase: 'combatDamage',
  [side + 'Battlefield']: [card('Battle Angels of Tyr', side)], [side + 'Library']: cards('Forest', 12, side),
  [defender + 'Battlefield']: cards('Forest', 3, defender), [defender + 'Hand']: cards('Forest', 3, defender), [defender + 'Life']: 50
});
const hit = (s, defender = 'ai3', source = s[s.activePlayer + 'Battlefield'][0]) => emitEvent(s,
  { type: 'combatDamageToPlayer', controller: s.activePlayer, subject: source, payload: { damage: 4, defender } },
  { forceStackTriggers: true }).state;
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };
const rewards = (s, side = s.activePlayer) => [s[side + 'Hand'].length,
  s[side + 'Battlefield'].filter(c => c.isToken && /\bTreasure\b/.test(c.typeLine)).length, s[side + 'Life']];
const restore = async s => { const r = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
  expect(r.warnings).toEqual([]); return r.state; };

describe('comparative combat rewards', () => {
  it.each(SEATS)('%s gets each reward only when the damaged player leads the whole table', side => {
    const defender = SEATS.find(s => s !== side), s = hit(setup(side, defender), defender);
    expect(s.stack).toHaveLength(1); expect(rewards(s)).toEqual([0, 0, 40]);
    const effects = s.stack[0].card.ability.effects;
    expect(effects.map(e => e.condition.metric)).toEqual(['hand', 'lands', 'life']);
    expect(s.stack[0].card.ability.interveningIf).toBeFalsy();
    expect(rewards(resolve(s))).toEqual([1, 1, 43]);
  });
  it.each(['hand', 'lands', 'life'])('a tie in %s suppresses only that reward', metric => {
    const base = setup(), tied = metric === 'hand' ? { playerHand: cards('Forest', 3, 'player') }
      : metric === 'lands' ? { playerBattlefield: cards('Forest', 3, 'player') } : { playerLife: 50 };
    const expected = { hand: [0, 1, 43], lands: [1, 0, 43], life: [1, 1, 40] }[metric];
    expect(rewards(resolve(hit({ ...base, ...tied })))).toEqual(expected);
  });
  it('checks again at resolution; failing the draw does not skip Treasure or life', () => {
    const pending = hit(setup());
    const tied = { ...pending, ai3Hand: [], ai3Battlefield: [], ai3Life: 40 };
    expect(rewards(resolve(tied))).toEqual([0, 0, 40]);
    const behind = hit({ ...setup(), ai3Hand: [], ai3Battlefield: [], ai3Life: 40 });
    expect(behind.stack).toHaveLength(1);
    const ahead = { ...behind, ai3Battlefield: cards('Forest', 3, 'ai3'), ai3Life: 50 };
    expect(rewards(resolve(ahead))).toEqual([0, 1, 43]);
  });
  it('includes the controller and ignores eliminated seats and phased lands', () => {
    const base = setup();
    const withHand = { ...base, ai2Hand: cards('Forest', 3, 'ai2') };
    expect(rewards(resolve(hit(withHand)))).toEqual([3, 1, 43]);
    const eliminated = { ...base, seats: { ...base.seats, ai: { ...base.seats.ai, eliminated: true } },
      aiHand: cards('Forest', 8, 'ai'), aiBattlefield: cards('Forest', 8, 'ai'), aiLife: 100,
      playerBattlefield: cards('Forest', 4, 'player').map(c => ({ ...c, phasedOut: true })) };
    expect(rewards(resolve(hit(eliminated)))).toEqual([1, 1, 43]);
  });
  it('counts derived land types and uses ordinary draw, token and life replacements', () => {
    const base = setup(), artifact = card('Sol Ring', 'player');
    const transformed = { ...base, playerBattlefield: [...cards('Forest', 2, 'player'), artifact,
      card('Song of the Dryads', 'player', { attachedTo: artifact.instanceId })] };
    expect(rewards(resolve(hit(transformed)))).toEqual([1, 0, 43]);
    const doubled = { ...base, ai2Battlefield: [...base.ai2Battlefield, card('Doubling Season'), card("Alhammarret's Archive")] };
    expect(rewards(resolve(hit(doubled)))).toEqual([2, 2, 46]);
  });
  it('additional trigger instances compare the updated hand and life totals separately', () => {
    const base = setup(), pending = hit({ ...base, ai2Hand: cards('Forest', 2, 'ai2'), ai3Life: 42,
      ai2Battlefield: [...base.ai2Battlefield, card('Roaming Throne', 'ai2', { chosenType: 'Angel' })] });
    expect(pending.stack).toHaveLength(2);
    expect(rewards(resolve(resolve(pending)))).toEqual([3, 2, 43]);
  });
  it('a departed source still resolves, and countering one instance gives no rewards', () => {
    const base = setup(), source = base.ai2Battlefield[0], pending = hit(base);
    const gone = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: source.instanceId, to: 'graveyard' }], 'ai2');
    expect(rewards(resolve(gone))).toEqual([1, 1, 43]);
    expect(rewards(resolve({ ...pending, stack: pending.stack.map(i => ({ ...i, countered: true })) }))).toEqual([0, 0, 40]);
  });
  it('uses the specific damaged player\'s last known metrics after they leave', async () => {
    const pending = hit(setup());
    const left = await restore(eliminateSeat(pending, 'ai3', 'concede'));
    expect(left.ai3Hand).toEqual([]); expect(left.ai3Battlefield).toEqual([]);
    expect(rewards(resolve(left))).toEqual([1, 1, 43]);
    const base = setup(), attacker = { ...base.ai2Battlefield[0], attacking: true, attackingPlayer: 'ai3', blockedBy: [] };
    const lethal = resolveCombatDamageStep({ ...base, ai2Battlefield: [attacker], ai3Life: 4 });
    expect(lethal.seats.ai3.eliminated).toBeTruthy(); expect(lethal.stack).toHaveLength(1);
    expect(rewards(resolve(lethal))).toEqual([1, 1, 40]);
  });
  it('a paused draw replacement preserves the later comparisons through capture', async () => {
    const base = human(setup('player', 'ai3'), 'player');
    let s = resolve(hit({ ...base, playerGraveyard: [card('Life from the Loam', 'player')] }));
    expect(s.pendingResolutionChoice?.resumeKey).toBe('dredgeDraw');
    expect(rewards(s)).toEqual([0, 0, 40]);
    s = await restore(s);
    s = answerResolutionChoice(s, 0);
    expect(s.playerHand.map(c => c.name)).toEqual(['Life from the Loam']);
    expect(s.playerLibrary).toHaveLength(9);
    expect(rewards(s)).toEqual([1, 1, 43]);
  });
  it('Myriad copies record their own damaged player and survive capture and every seat view', async () => {
    const base = { ...setup(), currentPhase: 'declareAttackers', playerHand: cards('Forest', 4, 'player'),
      aiLife: 60, ai3Life: 40 };
    let s = declareAttackers(base, 'ai2', [{ cardId: base.ai2Battlefield[0].instanceId, defender: 'player' }]).state;
    s = resolve(s);
    expect(s.ai2Battlefield.filter(c => c.isToken)).toHaveLength(2);
    for (const source of s.ai2Battlefield.filter(c => c.name === 'Battle Angels of Tyr')) s = hit(s, source.attackingPlayer, source);
    expect(s.stack).toHaveLength(3);
    expect(s.stack.map(i => i.triggerContext.payload.defender).sort()).toEqual(['ai', 'ai3', 'player']);
    s = await restore(s);
    for (const side of SEATS) expect(fromView(viewFor(s, side), side)).toEqual(s);
    while (s.stack.length) s = resolve(s);
    expect(rewards(s)).toEqual([1, 1, 43]);
    // A paused mutation continuation uses the existing mirrored defender field.
    const ability = compileAbilities(base.ai2Battlefield[0]).find(a => /combat damage/.test(a.trigger || ''));
    const mutations = toMutations(ability, { state: base, controller: 'ai2', sourceCard: base.ai2Battlefield[0], defender: 'ai3' });
    for (const side of SEATS) expect(fromView(viewFor({ ...base, pendingMutations: mutations }, side), side).pendingMutations).toEqual(mutations);
  });
});
