import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-stones-and-bestow-269.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, enterBattlefield } from '../mutations';
import { emitEvent } from '../events';
import { validateCosts } from '../abilityCosts';
import { bestowCard } from '../bestow';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const upkeepOf = (s, who) => drain(emitEvent({ ...s, activePlayer: who, currentPhase: 'upkeep' }, { type: 'upkeep', controller: who }, {}).state);

describe('harness and ∞ (EDHREC cluster 269)', () => {
  it('reads the harness ability with its exile cost, and the ∞ trigger flagged', () => {
    const abilities = compileAbilities(card('The Soul Stone', 'ai'));
    expect(abilities.find(a => a.effects?.[0]?.kind === 'harnessSelf')).toMatchObject({ kind: 'activated',
      costs: [{ kind: 'mana' }, { kind: 'tap' }, { kind: 'exile', zone: 'battlefield', filter: 'creature', count: 1 }] });
    expect(abilities.find(a => a.kind === 'triggered')).toMatchObject({ infinity: true, effects: [{ kind: 'reanimate' }] });
  });

  it.each(ENGINE)('%s: the ∞ upkeep return waits for the harness; harnessed, Serra Angel comes back', who => {
    const stone = card('The Soul Stone', who), bears = card('Grizzly Bears', who), angel = card('Serra Angel', who);
    const s = board(who, { [who + 'Battlefield']: [stone, bears], [who + 'Graveyard']: [angel], [who + 'ManaPool']: pool({ B: 1, C: 6 }) });
    const quiet = upkeepOf(s, who);
    expect(live(quiet, angel.instanceId)).toBeFalsy();
    const harness = compileAbilities(stone).find(a => a.effects?.[0]?.kind === 'harnessSelf');
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: stone.instanceId, abilityId: harness.id }));
    expect(live(done, stone.instanceId)).toMatchObject({ harnessed: true, tapped: true });
    expect(done[who + 'Exile'].map(c => c.instanceId)).toEqual([bears.instanceId]);
    const back = upkeepOf({ ...done, [who + 'Battlefield']: done[who + 'Battlefield'].map(c => ({ ...c, tapped: false })) }, who);
    expect(live(back, angel.instanceId)).toBeTruthy();
  });

  it('the harness needs a creature to exile, and a Stone that leaves and returns is unharnessed', () => {
    const stone = card('The Soul Stone', 'ai3');
    const harness = compileAbilities(stone).find(a => a.effects?.[0]?.kind === 'harnessSelf');
    const s = board('ai3', { ai3Battlefield: [stone], ai3ManaPool: pool({ B: 1, C: 6 }) });
    expect(validateCosts(harness, stone, s, 'ai3').ok).toBe(false);
    expect(validateCosts(harness, stone, { ...s, ai3Battlefield: [stone, card('Grizzly Bears', 'ai3')] }, 'ai3').ok).toBe(true);
    const harnessed = { ...s, ai3Battlefield: [{ ...stone, harnessed: true }] };
    const bounced = applyMutations(harnessed, [{ type: 'MOVE_CARD', cardId: stone.instanceId, to: 'hand' }], 'ai3');
    const back = enterBattlefield(bounced, bounced.ai3Hand.find(c => c.instanceId === stone.instanceId), 'ai3');
    expect(live(back, stone.instanceId)).toBeTruthy();
    expect(live(back, stone.instanceId).harnessed).toBeFalsy();
  });
});

describe('Springheart Nantuko (EDHREC cluster 269)', () => {
  // Bestowed as the cast path leaves it (engine/bestow.js), attached to its host.
  const bestowedOn = (who, host) => ({ ...bestowCard(card('Springheart Nantuko', who)), attachedTo: host.instanceId, attachedToName: host.name });
  const landfall = (s, who, forest) => drain(emitEvent({ ...s, [who + 'Battlefield']: [...s[who + 'Battlefield'], forest] },
    { type: 'landfall', controller: who, subject: forest }, { forceStackTriggers: true }).state);
  const tokens = (s, who, name) => s[who + 'Battlefield'].filter(c => c.isToken && c.name === name);

  it.each(ENGINE)('%s: bestowed, a land pays {1}{G} for a copy of the creature; unable to pay, an Insect', who => {
    const angel = card('Serra Angel', who), nantuko = bestowedOn(who, angel);
    const s = board(who, { [who + 'Battlefield']: [angel, nantuko], [who + 'ManaPool']: pool({ G: 1, C: 1 }) });
    const paid = landfall(s, who, card('Forest', who));
    expect(tokens(paid, who, 'Serra Angel')).toHaveLength(1);
    expect(live(paid, nantuko.instanceId)?.attachedTo).toBe(angel.instanceId);
    const broke = landfall({ ...s, [who + 'ManaPool']: pool() }, who, card('Forest', who));
    expect(tokens(broke, who, 'Insect Token')).toHaveLength(1);
    expect(tokens(broke, who, 'Serra Angel')).toHaveLength(0);
  });

  it('as a creature it makes the Insect; a human is offered the pay with the Insect as its decline', () => {
    const solo = card('Springheart Nantuko', 'ai');
    const s = board('ai', { aiBattlefield: [solo], aiManaPool: pool({ G: 1, C: 1 }) });
    expect(tokens(landfall(s, 'ai', card('Forest', 'ai')), 'ai', 'Insect Token')).toHaveLength(1);
    const bears = card('Grizzly Bears', 'player'), nantuko = bestowedOn('player', bears), forest = card('Forest', 'player');
    const h = human(board('player', { playerBattlefield: [bears, nantuko, forest] }), 'player');
    const fired = emitEvent(h, { type: 'landfall', controller: 'player', subject: forest }, { forceStackTriggers: true }).state;
    const item = fired.stack.find(i => i.card?.originalCard?.instanceId === nantuko.instanceId);
    const r = resolveScriptedItem(fired, item);
    expect(r.requests?.[0]).toMatchObject({ type: 'payGate', manaCost: '{1}{G}', thenEffects: [{ kind: 'tokenCopyOfHost' }] });
    expect(r.requests[0].declineMutations[0]).toMatchObject({ type: 'CREATE_TOKEN' });
  });
});
