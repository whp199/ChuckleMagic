import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-host-locks-251.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { validateCosts } from '../abilityCosts';
import { hostLockOf } from '../hostLocks';
import { blockPairError } from '../../services/combat';
import { canDeclareAttacker, getManaProduction } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_hl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const live = (s, who, id) => (s[who + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const aura = (name, owner, host) => card(name, owner, { attachedTo: host.instanceId });
const previousSeat = who => SEATS[(SEATS.indexOf(who) + SEATS.length - 1) % SEATS.length];

describe('host locks (EDHREC cluster 251)', () => {
  it('reads every printed lock', () => {
    expect(hostLockOf("Enchanted creature can't attack or block.")).toEqual({ attack: true, block: true });
    expect(hostLockOf("Enchanted creature can't attack or block, and its activated abilities can't be activated.")).toEqual({ attack: true, block: true, activations: 'all' });
    expect(hostLockOf("Enchanted permanent can't attack or block, and its activated abilities can't be activated unless they're mana abilities.")).toMatchObject({ activations: 'nonmana' });
    expect(hostLockOf("Enchanted creature can't attack or block, and its activated abilities with {T} in their costs can't be activated.")).toMatchObject({ activations: 'tap' });
    expect(hostLockOf("Enchanted creature can't attack.")).toEqual({ attack: true, block: false });
    expect(hostLockOf("Enchanted creature can't block, and its activated abilities can't be activated.")).toEqual({ attack: false, block: true, activations: 'all' });
    expect(hostLockOf("Enchanted creature doesn't untap during its controller's untap step.")).toEqual({ untap: true });
    expect(hostLockOf("Enchanted creature doesn't untap during its controller's untap step if it has a sleep counter on it.")).toMatchObject({ counter: 'sleep', counterOn: 'host' });
    expect(hostLockOf("Enchanted creature doesn't untap during its controller's untap step unless that player is the monarch.")).toMatchObject({ unlessMonarch: true });
    expect(hostLockOf("Enchanted creature can't attack or block unless its controller pays {3}.")).toBeNull();
    const effects = name => compileAbilities(card(name, 'ai')).flatMap(a => a.effects || []);
    expect(effects('Cooped Up')).toContainEqual(expect.objectContaining({ kind: 'exileHost' }));
    expect(effects('Cage of Hands')).toContainEqual(expect.objectContaining({ kind: 'returnSelfToHand' }));
    expect(effects('Thirst')).toContainEqual(expect.objectContaining({ kind: 'sacrificeUnlessPay', nameRef: 'this Aura' }));
    expect(effects('Sleeping Potion')).toContainEqual(expect.objectContaining({ kind: 'sacrificeSelf' }));
  });

  it.each(ENGINE)('%s: Pacifism goes on an opponent\'s best creature, which can no longer attack or block', who => {
    const foe = foeOf(who), pacifism = card('Pacifism', who);
    const angel = card('Serra Angel', foe), bears = card('Grizzly Bears', foe), mine = card('Hill Giant', who);
    const s = board(who, { [who + 'Hand']: [pacifism], [who + 'ManaPool']: pool({ W: 1, C: 1 }), [who + 'Battlefield']: [mine], [foe + 'Battlefield']: [angel, bears] });
    const viewPlan = generateDummyActions(viewFor(s, who)).actions.find(a => a.type === 'CAST_SPELL');
    const plan = viewPlan && swapAction(viewPlan, 'ai', who);
    expect(plan).toMatchObject({ cardId: pacifism.instanceId, targetCardId: angel.instanceId });
    const done = drain(act(s, who, plan));
    expect(live(done, who, pacifism.instanceId)?.attachedTo).toBe(angel.instanceId);
    const statics = computeStatics(done);
    expect(canDeclareAttacker({ ...live(done, foe, angel.instanceId), summoningSickness: false }, statics)).toMatchObject({ ok: false, reason: expect.stringMatching(/Pacifism/) });
    expect(blockPairError(mine, live(done, foe, angel.instanceId), statics)).toBeTruthy();
    expect(blockPairError(mine, live(done, foe, bears.instanceId), statics)).toBeNull();
    const alone = board(who, { [who + 'Hand']: [pacifism], [who + 'ManaPool']: pool({ W: 1, C: 1 }), [who + 'Battlefield']: [mine] });
    expect(generateDummyActions(viewFor(alone, who)).actions.some(a => a.type === 'CAST_SPELL')).toBe(false);
  });

  it('Arrest stops every activated ability, mana included; Faith\'s Fetters spares mana abilities and stops a planeswalker\'s; Serra Bestiary only the tap abilities', () => {
    const sorcerer = card('Prodigal Sorcerer', 'ai2'), elves = card('Llanowar Elves', 'ai2'), icy = card('Icy Manipulator', 'ai2'), ajani = card('Ajani Goldmane', 'ai2', { counters: { loyalty: 4 } });
    const arrests = [aura('Arrest', 'ai', sorcerer), aura('Arrest', 'ai', elves)];
    const s = board('ai2', { ai2Battlefield: [sorcerer, elves, icy, ajani], aiBattlefield: arrests, ai2ManaPool: pool({ C: 3 }) });
    const statics = computeStatics(s);
    const ping = compileAbilities(sorcerer).find(a => a.kind === 'activated');
    expect(validateCosts(ping, sorcerer, s, 'ai2').ok).toBe(false);
    expect(validateCosts(ping, sorcerer, s, 'ai2').reason).toMatch(/Arrest/);
    expect(getManaProduction(elves, { staticsMap: statics })).toBeNull();

    const fetters = [aura('Faith\'s Fetters', 'ai', elves), aura('Faith\'s Fetters', 'ai', icy), aura('Faith\'s Fetters', 'ai', ajani)];
    const t = board('ai2', { ai2Battlefield: [sorcerer, elves, icy, ajani], aiBattlefield: fetters, ai2ManaPool: pool({ C: 3 }) });
    expect(getManaProduction(elves, { staticsMap: computeStatics(t) })).toBeTruthy();
    const tap = compileAbilities(icy).find(a => a.kind === 'activated');
    expect(validateCosts(tap, icy, t, 'ai2').ok).toBe(false);
    const plus = compileAbilities(ajani).find(a => a.kind === 'loyalty');
    expect(validateCosts(plus, ajani, t, 'ai2').ok).toBe(false);

    const bestiary = aura('Serra Bestiary', 'ai', sorcerer);
    const u = board('ai2', { ai2Battlefield: [sorcerer], aiBattlefield: [bestiary] });
    expect(validateCosts(ping, sorcerer, u, 'ai2').ok).toBe(false);
    expect(computeStatics(u).get(sorcerer.instanceId).cantAttack).toBe(true);
  });

  it.each(ENGINE)('%s: Claustrophobia taps its host, which stays tapped through its controller\'s untap step', who => {
    const foe = foeOf(who), claus = card('Claustrophobia', who), angel = card('Serra Angel', foe), forest = card('Forest', foe, { tapped: true });
    const s = board(who, { [who + 'Hand']: [claus], [who + 'ManaPool']: pool({ U: 2, C: 2 }), [foe + 'Battlefield']: [angel, forest] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: claus.instanceId, targetCardId: angel.instanceId }));
    expect(live(done, foe, angel.instanceId).tapped).toBe(true);
    const untap = progressPhase({ ...done, activePlayer: previousSeat(foe), priorityPlayer: null, currentPhase: 'end' });
    expect(untap.activePlayer).toBe(foe);
    expect(live(untap, foe, angel.instanceId).tapped).toBe(true);
    expect(live(untap, foe, forest.instanceId).tapped).toBe(false);
  });

  it('the conditional untap locks: a sleep counter on the host, a net counter on the Aura, the monarch', () => {
    const angel = card('Serra Angel', 'ai2', { tapped: true });
    const statics = s => computeStatics(s).get(angel.instanceId)?.doesntUntap || false;
    const gold = aura('Venarian Gold', 'ai', angel);
    expect(statics(board('ai', { ai2Battlefield: [angel], aiBattlefield: [gold] }))).toBe(false);
    expect(statics(board('ai', { ai2Battlefield: [{ ...angel, counters: { sleep: 2 } }], aiBattlefield: [gold] }))).toBe(true);
    const net = aura('Merseine', 'ai', angel);
    expect(statics(board('ai', { ai2Battlefield: [angel], aiBattlefield: [{ ...net, counters: { net: 1 } }] }))).toBe(true);
    expect(statics(board('ai', { ai2Battlefield: [angel], aiBattlefield: [net] }))).toBe(false);
    const favor = aura('Fall from Favor', 'ai', angel);
    expect(statics(board('ai', { ai2Battlefield: [angel], aiBattlefield: [favor] }))).toBe(true);
    expect(statics(board('ai', { ai2Battlefield: [angel], aiBattlefield: [favor], monarch: 'ai2' }))).toBe(false);
  });

  it('Cooped Up exiles its host; Choking Restraints does after it is sacrificed to pay; Cage of Hands returns to its owner\'s hand', () => {
    const angel = card('Serra Angel', 'ai2'), cooped = aura('Cooped Up', 'ai', angel);
    const s = board('ai', { aiBattlefield: [cooped], ai2Battlefield: [angel], aiManaPool: pool({ W: 1, C: 2 }) });
    const exile = compileAbilities(cooped).find(a => a.kind === 'activated');
    const gone = drain(act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: cooped.instanceId, abilityId: exile.id }));
    expect(live(gone, 'ai2', angel.instanceId)).toBeUndefined();
    expect(gone.ai2Exile.map(c => c.instanceId)).toContain(angel.instanceId);

    const giant = card('Hill Giant', 'ai3'), choke = aura('Choking Restraints', 'ai', giant);
    const t = board('ai', { aiBattlefield: [choke], ai3Battlefield: [giant], aiManaPool: pool({ W: 2, C: 3 }) });
    const sac = compileAbilities(choke).find(a => a.kind === 'activated');
    const choked = drain(act(t, 'ai', { type: 'ACTIVATE_ABILITY', cardId: choke.instanceId, abilityId: sac.id }));
    expect(choked.ai3Exile.map(c => c.instanceId)).toContain(giant.instanceId);
    expect(choked.aiGraveyard.map(c => c.instanceId)).toContain(choke.instanceId);

    const bears = card('Grizzly Bears', 'ai2'), cage = aura('Cage of Hands', 'ai', bears);
    const u = board('ai', { aiBattlefield: [cage], ai2Battlefield: [bears], aiManaPool: pool({ W: 1, C: 1 }) });
    const back = compileAbilities(cage).find(a => a.kind === 'activated');
    const returned = drain(act(u, 'ai', { type: 'ACTIVATE_ABILITY', cardId: cage.instanceId, abilityId: back.id }));
    expect(returned.aiHand.map(c => c.instanceId)).toContain(cage.instanceId);
  });
});
