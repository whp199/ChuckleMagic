import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-energy-310.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { triggerEventsOf } from '../abilityTriggers';
import { compileAbilities, castableFromExile } from '../abilities';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_en_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const energy = (s, who) => s.playerCounters?.[who]?.energy || 0;
const charged = (who, n, over = {}) => ({ playerCounters: { [who]: { energy: n } }, ...over });

describe('the reads (EDHREC cluster 310)', () => {
  it('reads the energy', () => {
    const of = (name, kind) => compileAbilities(card(name, 'ai')).filter(a => a.kind === kind);
    expect(of('Aether Hub', 'mana')[1]).toMatchObject({ costs: [{ kind: 'tap' }, { kind: 'energy', amount: 1 }], effects: [{ kind: 'mana', anyColor: 1 }] });
    expect(of('Izzet Generatorium', 'activated')[0]).toMatchObject({ activationCondition: { kind: 'energySpentAtLeast', min: 4 } });
    expect(of('Lightning Runner', 'triggered')[0].effects).toMatchObject([{ kind: 'playerCounter', counterType: 'energy', amount: 2 }, { kind: 'payGate', energy: 8 },
      { kind: 'ifYouDo', then: [{ kind: 'untapAll', filter: 'creatures' }, { kind: 'extraCombat', after: 'phase' }] }]);
    expect(of('Unstable Amulet', 'activated')[0].effects).toMatchObject([{ kind: 'exileTopSelf', amount: 1 }, { kind: 'playExiledWindow', duration: 'untilSourceExilesAnother' }]);
    const marvel = compileAbilities(card('Aetherworks Marvel', 'ai'));
    expect(marvel.find(a => a.kind === 'activated')).toMatchObject({ effects: [{ kind: 'lookCastFree', amount: 6 }] });
    expect(marvel.find(a => a.kind === 'activated').costs.filter(c => c.kind === 'energy')).toHaveLength(6);
    expect(triggerEventsOf(marvel.find(a => a.kind === 'triggered').trigger)).toContain('dies');
  });
});

describe('energy (EDHREC cluster 310)', () => {
  it.each(ENGINE)("%s: Aether Hub pays {E} for a colour, and the turn's tally counts it", who => {
    const hub = card('Aether Hub', who);
    const ability = compileAbilities(hub).filter(a => a.kind === 'mana')[1];
    const s = act(board(who, { [who + 'Battlefield']: [hub], ...charged(who, 2) }), who, { type: 'ACTIVATE_ABILITY', cardId: hub.instanceId, abilityId: ability.id, manaColors: 'G' });
    expect(s[who + 'ManaPool'].G).toBe(1);
    expect(energy(s, who)).toBe(1);
    expect(s.energySpentThisTurn?.[who]).toBe(1);
  });

  it("the practice seat spends energy on Aether Hub for the colour its lands lack", () => {
    const hub = card('Aether Hub', 'ai'), elves = card('Llanowar Elves', 'ai');
    const s = board('ai', { aiHand: [elves], aiBattlefield: [hub], ...charged('ai', 1) });
    const actions = generateDummyActions(viewFor(s, 'ai')).actions || [];
    expect(actions.some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === hub.instanceId)).toBe(true);
    let next = viewFor(s, 'ai');
    for (const action of actions.slice(0, actions.findIndex(a => a.type === 'CAST_SPELL' && a.cardId === elves.instanceId) + 1)) next = applyAiAction(next, action).state;
    const done = fromView(next, 'ai');
    expect(done.stack.some(i => i.card?.instanceId === elves.instanceId) || done.aiBattlefield.some(c => c.instanceId === elves.instanceId)).toBe(true);
    expect(energy(done, 'ai')).toBe(0);
  });

  it.each(ENGINE)("%s: Izzet Generatorium adds one more {E}, and draws once four were paid this turn", who => {
    const generatorium = card('Izzet Generatorium', who);
    const s0 = board(who, { [who + 'Battlefield']: [generatorium] });
    expect(energy(applyMutations(s0, [{ type: 'ADD_PLAYER_COUNTER', target: who, counterType: 'energy', amount: 2 }], who), who)).toBe(3);
    const draw = compileAbilities(generatorium).find(a => a.kind === 'activated');
    const tried = spent => act({ ...s0, energySpentThisTurn: { [who]: spent } }, who, { type: 'ACTIVATE_ABILITY', cardId: generatorium.instanceId, abilityId: draw.id });
    expect(drain(tried(4))[who + 'Hand']).toHaveLength(1);
    expect(drain(tried(3))[who + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Lightning Runner pays eight {E} for an untap and another combat; short of it, it keeps the energy", who => {
    const foe = foeOf(who), runner = card('Lightning Runner', who, { attacking: true, attackingPlayer: foe, tapped: true }), bears = card('Grizzly Bears', who, { tapped: true });
    const attackOf = s => drain(emitEvent(s, { type: 'attack', controller: who, subject: runner, payload: { defender: foe, firstAttackThisTurn: true } }, { forceStackTriggers: true }).state);
    const paid = attackOf(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [runner, bears], ...charged(who, 6) }));
    expect(energy(paid, who)).toBe(0);
    expect(paid.extraCombats).toMatchObject([{ after: 'combat' }]);
    expect(paid[who + 'Battlefield'].every(c => !c.tapped)).toBe(true);
    const short = attackOf(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [runner, bears], ...charged(who, 5) }));
    expect(energy(short, who)).toBe(7);
    expect(short.extraCombats || []).toEqual([]);
  });

  it.each(ENGINE)("%s: Unstable Amulet's card stays playable until it exiles another", who => {
    const amulet = card('Unstable Amulet', who), first = card('Hill Giant', who), second = card('Grizzly Bears', who);
    const exile = compileAbilities(amulet).find(a => a.kind === 'activated');
    const s0 = board(who, { [who + 'Battlefield']: [amulet], [who + 'Library']: [first, second, card('Island', who)], ...charged(who, 4) });
    const s1 = drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: amulet.instanceId, abilityId: exile.id }));
    expect(!!castableFromExile(s1[who + 'Exile'].find(c => c.instanceId === first.instanceId), s1, who)).toBe(true);
    // A later turn: still playable (no clock).
    const later = { ...s1, turnNumber: (s1.turnNumber || 1) + 2, [who + 'Battlefield']: s1[who + 'Battlefield'].map(c => ({ ...c, tapped: false })) };
    expect(!!castableFromExile(later[who + 'Exile'].find(c => c.instanceId === first.instanceId), later, who)).toBe(true);
    const s2 = drain(act(later, who, { type: 'ACTIVATE_ABILITY', cardId: amulet.instanceId, abilityId: exile.id }));
    expect(!!castableFromExile(s2[who + 'Exile'].find(c => c.instanceId === first.instanceId), s2, who)).toBe(false);
    expect(!!castableFromExile(s2[who + 'Exile'].find(c => c.instanceId === second.instanceId), s2, who)).toBe(true);
  });

  it.each(ENGINE)("%s: Aetherworks Marvel gains {E} as a permanent goes to the graveyard, and casts the best of six for free", who => {
    const marvel = card('Aetherworks Marvel', who), stone = card('Mind Stone', who);
    const sacrificed = applyMutations(board(who, { [who + 'Battlefield']: [marvel, stone] }), [{ type: 'MOVE_CARD', cardId: stone.instanceId, to: 'graveyard' }], who, { forceStackTriggers: true });
    expect(energy(drain(sacrificed), who)).toBe(1);
    const dragon = card('Shivan Dragon', who), bears = card('Grizzly Bears', who);
    const look = compileAbilities(marvel).find(a => a.kind === 'activated');
    const s0 = board(who, { [who + 'Battlefield']: [marvel], [who + 'Library']: [card('Island', who), bears, card('Island', who), dragon, card('Island', who), card('Island', who), card('Forest', who)], ...charged(who, 6) });
    const s = drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: marvel.instanceId, abilityId: look.id }));
    expect(s[who + 'Battlefield'].some(c => c.instanceId === dragon.instanceId)).toBe(true);
    expect(energy(s, who)).toBe(0);
    expect(s[who + 'Library'][0].name).toBe('Forest');
    expect(s[who + 'Library']).toHaveLength(6);
    expect(s[who + 'Exile'].some(c => c.instanceId === bears.instanceId)).toBe(false);
  });
});

describe('the human pays (EDHREC cluster 310)', () => {
  it("Lightning Runner's eight {E} is the human's to pay", () => {
    const runner = card('Lightning Runner', 'player', { attacking: true, attackingPlayer: 'ai', tapped: true });
    const s = human(board('player', { currentPhase: 'declareAttackers', playerBattlefield: [runner], ...charged('player', 6) }), 'player');
    const fired = emitEvent(s, { type: 'attack', controller: 'player', subject: runner, payload: { defender: 'ai', firstAttackThisTurn: true } }, { forceStackTriggers: true }).state;
    const r = resolveScriptedItem(fired, fired.stack.at(-1));
    expect(r.requests?.[0]).toMatchObject({ type: 'payGate', energy: 8, costLabel: 'pay 8 {E}' });
  });
});
