// EDHREC cluster 152 — control changes: Kellogg's control bound to the source
// by NAME; Zealous Conscripts' "Untap that permanent" (and the riders on a
// permanent its controller already controls); Captivating Vampire's type;
// Humble Defector's donation; Homeward Path; Insurrection; Gilded Drake's
// exchange (no fizzle); Bronze Bombshell's state trigger (CR 603.8); Alexios'
// upkeep pass with its "can't be sacrificed" and "can't attack its owner";
// Coveted Jewel's once-a-combat unblocked trigger. Every oracle string is real
// Scryfall text (fixtures/edhrec-control-152.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-control-152.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, triggerTargetSpec, sacrificePool } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { emitEvent } from '../events';
import { finishBlockDeclarations } from '../combatDeclarations';
import { candidatesFor } from '../abilityCosts';
import { canAttackSeat, attackOptionsFor } from '../attackers';
import { cantBeSacrificed, cantAttackItsOwner } from '../selfRestrictions';
import { mustAttackServed } from '../../services/triggers';
import { hasKeyword } from '../../services/rules';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

const ctx = { forceStackTriggers: true, tokensData: [] };
let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const names = cards => (cards || []).map(c => c.name).sort();
const ability = (c, kind) => compileAbilities(c).find(a => a.kind === kind);
const emit = (ab, s, controller, source, extra = {}) => toMutations(ab, { state: s, controller, sourceCard: source, ...extra });
const on = (s, side, name) => (s[`${side}Battlefield`] || []).find(c => c.name === name);
const resolveTop = (s, c = ctx) => { const r = resolveScriptedItem(s, s.stack.at(-1), c); expect(r.handled).toBe(true); return r.state; };
const act = (state, side, action) => fromView(applyAiAction(viewFor(state, side), swapAction(action, side, 'ai'), ctx).state, side);

describe('Kellogg: control for as long as you control Kellogg', () => {
  it('binds the stolen creature to Kellogg by name, and it goes home when Kellogg leaves', () => {
    const kellogg = card('Kellogg, Dangerous Mind', 'ai');
    const bears = card('Grizzly Bears', 'player');
    const steal = compileAbilities(kellogg).find(a => a.kind === 'activated' && a.effects.some(e => e.kind === 'gainControl'));
    expect(steal.effects[0]).toMatchObject({ kind: 'gainControl', boundToSource: true, boundName: 'Kellogg' });
    const s = fourSeatState({ aiBattlefield: [kellogg], playerBattlefield: [bears] });
    const muts = emit(steal, s, 'ai', kellogg, { targetId: bears.instanceId });
    expect(muts).toEqual([expect.objectContaining({ type: 'GAIN_CONTROL', cardId: bears.instanceId, controller: 'ai', sourceId: kellogg.instanceId })]);
    const taken = applyMutations(s, muts, 'ai', ctx);
    expect(names(taken.aiBattlefield)).toEqual(['Grizzly Bears', 'Kellogg, Dangerous Mind']);
    const gone = runStateBasedActions({ ...taken, aiBattlefield: taken.aiBattlefield.filter(c => c.name !== 'Kellogg, Dangerous Mind') });
    expect(names(gone.playerBattlefield)).toEqual(['Grizzly Bears']);
    // A name that is not the source's binds nothing.
    expect(emit(steal, s, 'ai', card('Grizzly Bears', 'ai'), { targetId: bears.instanceId })).toEqual([]);
  });
});

describe('Zealous Conscripts', () => {
  const conscripts = () => card('Zealous Conscripts', 'ai');
  const trigger = c => ability(c, 'triggered');
  it('takes the permanent until end of turn, untapped and hasty', () => {
    const c = conscripts(), ring = card('Sol Ring', 'player', { tapped: true });
    const s = fourSeatState({ aiBattlefield: [c], playerBattlefield: [ring] });
    const muts = emit(trigger(c), s, 'ai', c, { targetId: ring.instanceId });
    expect(muts).toEqual([expect.objectContaining({ type: 'GAIN_CONTROL', cardId: ring.instanceId, duration: 'endOfTurn', untap: true, haste: true })]);
    const done = applyMutations(s, muts, 'ai', ctx);
    expect(on(done, 'ai', 'Sol Ring')).toMatchObject({ tapped: false, controlUntilEndOfTurn: true });
  });
  it('on a permanent its controller already controls: untapped and hasty all the same', () => {
    const c = conscripts(), bears = card('Grizzly Bears', 'ai', { tapped: true, summoningSickness: true });
    const s = fourSeatState({ aiBattlefield: [c, bears] });
    const done = applyMutations(s, emit(trigger(c), s, 'ai', c, { targetId: bears.instanceId }), 'ai', ctx);
    const after = on(done, 'ai', 'Grizzly Bears');
    expect(after.tapped).toBe(false);
    expect(hasKeyword(after, 'haste')).toBe(true);
    expect(after.controlUntilEndOfTurn).toBeUndefined();
  });
});

describe('Captivating Vampire', () => {
  it('the creature it takes becomes a Vampire in addition to its other types', () => {
    const vamp = card('Captivating Vampire', 'ai'), bears = card('Grizzly Bears', 'player');
    const steal = ability(vamp, 'activated');
    expect(steal.effects.map(e => e.kind)).toEqual(['gainControl', 'addTypeIt']);
    const s = fourSeatState({ aiBattlefield: [vamp], playerBattlefield: [bears] });
    const done = applyMutations(s, emit(steal, s, 'ai', vamp, { targetId: bears.instanceId }), 'ai', ctx);
    const taken = on(done, 'ai', 'Grizzly Bears');
    expect(taken).toBeTruthy();
    expect(taken.permanentAddedTypes).toEqual(expect.arrayContaining(['Vampire']));
  });
});

describe('Humble Defector', () => {
  it('draws two, then the target opponent gains control of it', () => {
    const defector = card('Humble Defector', 'ai');
    const tap = ability(defector, 'activated');
    expect(tap.effects.map(e => e.kind)).toEqual(['draw', 'donateSelf']);
    expect(triggerTargetSpec(tap)).toMatchObject({ zone: 'players', opponentOnly: true });
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [defector], aiLibrary: [card('Forest', 'ai'), card('Forest', 'ai'), card('Forest', 'ai')] });
    const done = applyMutations(s, emit(tap, s, 'ai', defector, { targetId: 'ai2' }), 'ai', ctx);
    expect(done.aiHand).toHaveLength(2);
    expect(names(done.ai2Battlefield)).toEqual(['Humble Defector']);
    // Never to its own controller.
    expect(emit(tap, s, 'ai', defector, { targetId: 'ai' }).some(m => m.type === 'GAIN_CONTROL')).toBe(false);
  });
});

describe('Homeward Path', () => {
  it('every creature returns to its owner; noncreatures stay', () => {
    const path = card('Homeward Path', 'player');
    const s = fourSeatState({ playerBattlefield: [path, card('Grizzly Bears', 'ai'), card('Sol Ring', 'ai')], ai2Battlefield: [card('Colossal Dreadmaw', 'player')] });
    const home = compileAbilities(path).find(a => a.kind === 'activated' && a.effects.some(e => e.kind === 'homeward'));
    const done = applyMutations(s, emit(home, s, 'player', path), 'player', ctx);
    expect(names(done.aiBattlefield)).toEqual(['Grizzly Bears']);
    expect(names(done.playerBattlefield)).toEqual(['Colossal Dreadmaw', 'Homeward Path', 'Sol Ring']);
    expect(done.ai2Battlefield).toEqual([]);
  });
});

describe('Insurrection', () => {
  it('every creature untapped, taken until end of turn and hasty; the caster\'s own untapped and hasty', () => {
    const spell = card('Insurrection', 'ai');
    const s = fourSeatState({ aiBattlefield: [card('Grizzly Bears', 'ai', { tapped: true })],
      playerBattlefield: [card('Colossal Dreadmaw', 'player', { tapped: true }), card('Sol Ring', 'player')], ai3Battlefield: [card('Grizzly Bears', 'ai3')] });
    const done = applyMutations(s, emit(ability(spell, 'spell'), s, 'ai', spell), 'ai', ctx);
    expect(names(done.aiBattlefield)).toEqual(['Colossal Dreadmaw', 'Grizzly Bears', 'Grizzly Bears']);
    expect(names(done.playerBattlefield)).toEqual(['Sol Ring']);
    done.aiBattlefield.forEach(c => { expect(c.tapped).toBe(false); expect(hasKeyword(c, 'haste')).toBe(true); });
    expect(done.aiBattlefield.filter(c => c.controlUntilEndOfTurn)).toHaveLength(2);
  });
});

describe('Gilded Drake', () => {
  const stackDrake = (s, drake, targetCardId = null) => ({ ...s, stack: [{ instanceId: 'drake_trig', controller: drake.owner, targetCardId,
    card: { name: 'Gilded Drake Trigger', isTrigger: true, instanceId: `${drake.instanceId}_etb_trigger`, originalCard: drake, ability: ability(drake, 'triggered') },
    triggerContext: { eventType: 'etb', subjectController: drake.owner, subject: drake } }] });
  it('an engine seat exchanges with the opponent creature of the highest mana value', () => {
    const drake = card('Gilded Drake', 'ai');
    const s = stackDrake(fourSeatState({ aiBattlefield: [drake], playerBattlefield: [card('Grizzly Bears', 'player')], ai2Battlefield: [card('Colossal Dreadmaw', 'ai2')] }), drake);
    const done = resolveTop(s);
    expect(names(done.aiBattlefield)).toEqual(['Colossal Dreadmaw']);
    expect(names(done.ai2Battlefield)).toEqual(['Gilded Drake']);
  });
  it('no creature to take, or a target gone illegal: no exchange, and the Drake is sacrificed', () => {
    const drake = card('Gilded Drake', 'ai');
    const alone = resolveTop(stackDrake(fourSeatState({ aiBattlefield: [drake] }), drake));
    expect(names(alone.aiGraveyard)).toEqual(['Gilded Drake']);
    const drake2 = card('Gilded Drake', 'ai');
    const gone = resolveTop(stackDrake(fourSeatState({ aiBattlefield: [drake2], playerBattlefield: [card('Grizzly Bears', 'player')] }), drake2, 'player_missing_1'));
    expect(names(gone.aiGraveyard)).toEqual(['Gilded Drake']);
    expect(names(gone.playerBattlefield)).toEqual(['Grizzly Bears']);
  });
});

describe('Bronze Bombshell\'s state trigger', () => {
  it('under another player\'s control it triggers once; that player sacrifices it and takes 7', () => {
    const bomb = card('Bronze Bombshell', 'player');
    const s = fourSeatState({ ai2Battlefield: [bomb] });
    const raised = runStateBasedActions(s, ctx);
    expect(raised.stack).toHaveLength(1);
    expect(raised.stack[0]).toMatchObject({ controller: 'ai2' });
    // Waiting on the stack, it is not raised again.
    expect(runStateBasedActions(raised, ctx).stack).toHaveLength(1);
    const done = resolveTop(raised);
    expect(names(done.playerGraveyard)).toEqual(['Bronze Bombshell']);
    expect(done.ai2Life).toBe(s.ai2Life - 7);
    expect(done.stack).toEqual([]);
  });
  it('under its owner\'s control nothing happens', () => {
    const s = fourSeatState({ playerBattlefield: [card('Bronze Bombshell', 'player')] });
    expect(runStateBasedActions(s, ctx).stack || []).toEqual([]);
  });
  it('the player it triggered for no longer controls it: nothing is sacrificed', () => {
    const bomb = card('Bronze Bombshell', 'player');
    const raised = runStateBasedActions(fourSeatState({ ai2Battlefield: [bomb] }), ctx);
    const back = { ...raised, ai2Battlefield: [], playerBattlefield: [bomb] };
    const done = resolveTop(back);
    expect(names(done.playerBattlefield)).toEqual(['Bronze Bombshell']);
    expect(done.ai2Life).toBe(raised.ai2Life);
  });
});

describe('Alexios, Deimos of Kosmos', () => {
  const alexios = (side, extra) => card('Alexios, Deimos of Kosmos', 'player', { ...extra, instanceId: `player_Alexios_${++seq}` });
  it('each player\'s upkeep: that player gains control of it, untaps it, puts a +1/+1 counter on it; it gains haste', () => {
    const a = alexios('player', { tapped: true });
    const s = fourSeatState({ activePlayer: 'ai', currentPhase: 'upkeep', playerBattlefield: [a] });
    const fired = emitEvent(s, { type: 'upkeep', controller: 'ai' }, ctx).state;
    expect(fired.stack).toHaveLength(1);
    const done = resolveTop(fired);
    const taken = on(done, 'ai', 'Alexios, Deimos of Kosmos');
    expect(taken).toMatchObject({ tapped: false, counters: { '+1/+1': 1 } });
    expect(hasKeyword(taken, 'haste')).toBe(true);
    // At its current controller's own upkeep it stays, and still untaps and grows.
    const again = resolveTop(emitEvent({ ...done, activePlayer: 'ai', aiBattlefield: done.aiBattlefield.map(c => ({ ...c, tapped: true })) }, { type: 'upkeep', controller: 'ai' }, ctx).state);
    expect(on(again, 'ai', 'Alexios, Deimos of Kosmos')).toMatchObject({ tapped: false, counters: { '+1/+1': 2 } });
  });
  it('can\'t be sacrificed: no cost or edict offers it, and a sacrifice by id leaves it', () => {
    const a = alexios('player'), bears = card('Grizzly Bears', 'ai');
    expect(cantBeSacrificed(a)).toBe(true);
    expect(cantBeSacrificed(bears)).toBe(false);
    const s = fourSeatState({ aiBattlefield: [a, bears] });
    expect(names(candidatesFor(s, 'ai', { kind: 'sacrifice', filter: 'creature', count: 1 }, null))).toEqual(['Grizzly Bears']);
    expect(names(sacrificePool(s.aiBattlefield, 'creature'))).toEqual(['Grizzly Bears']);
    const kept = applyMutations(s, [{ type: 'MOVE_CARD', cardId: a.instanceId, to: 'graveyard', sacrifice: true }], 'ai', ctx);
    expect(names(kept.aiBattlefield)).toEqual(['Alexios, Deimos of Kosmos', 'Grizzly Bears']);
    // Destroyed is not sacrificed.
    const destroyed = applyMutations(s, [{ type: 'MOVE_CARD', cardId: a.instanceId, to: 'graveyard', destroy: true }], 'ai', ctx);
    expect(names(destroyed.playerGraveyard)).toEqual(['Alexios, Deimos of Kosmos']);
  });
  it('can\'t attack its owner — the player; the owner\'s planeswalkers stay attackable', () => {
    const a = alexios('player');
    expect(cantAttackItsOwner(a)).toBe(true);
    expect(canAttackSeat(a, 'player')).toBe(false);
    expect(canAttackSeat(a, 'ai2')).toBe(true);
    expect(canAttackSeat(a, 'player', null, { walker: true })).toBe(true);
    const walker = { name: 'Test Walker', instanceId: 'player_walker_1', owner: 'player', typeLine: 'Legendary Planeswalker — Test', counters: { loyalty: 3 }, loyalty: 3 };
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [a], playerBattlefield: [walker] });
    const options = attackOptionsFor(s, 'ai', a);
    expect(options.some(o => o.defender === 'player' && !o.walkerId)).toBe(false);
    expect(options.some(o => o.walkerId === 'player_walker_1')).toBe(true);
    expect(options.some(o => o.defender === 'ai2' && !o.walkerId)).toBe(true);
  });
  it('the static sentence is claimed with its siblings, and only those', () => {
    expect(mustAttackServed("Alexios attacks each combat if able, can't be sacrificed, and can't attack its owner.")).toBe(true);
    expect(mustAttackServed('Juggernaut attacks each combat if able.')).toBe(true);
    expect(mustAttackServed("Alexios attacks each combat if able, can't be blocked, and can't attack its owner.")).toBe(false);
  });
});

describe('Coveted Jewel', () => {
  it('creatures an opponent controls attack you unblocked: that player draws three and takes the Jewel, untapped', () => {
    const jewel = card('Coveted Jewel', 'player', { tapped: true });
    const attackers = [card('Grizzly Bears', 'ai', { attacking: true, attackingPlayer: 'player', blockedBy: [] }), card('Colossal Dreadmaw', 'ai', { attacking: true, attackingPlayer: 'player', blockedBy: [] })];
    const s = fourSeatState({ activePlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true,
      playerBattlefield: [jewel], aiBattlefield: attackers, aiLibrary: [card('Forest', 'ai'), card('Forest', 'ai'), card('Forest', 'ai'), card('Forest', 'ai')] });
    const fired = finishBlockDeclarations(s, ctx);
    const jewelTriggers = fired.stack.filter(i => i.card?.originalCard?.name === 'Coveted Jewel');
    expect(jewelTriggers).toHaveLength(1);
    const done = resolveTop({ ...fired, stack: jewelTriggers });
    expect(done.aiHand).toHaveLength(3);
    expect(on(done, 'ai', 'Coveted Jewel')).toMatchObject({ tapped: false });
    expect(done.playerBattlefield.some(c => c.name === 'Coveted Jewel')).toBe(false);
  });
  it('blocked, or attacking someone else: no trigger', () => {
    const jewel = card('Coveted Jewel', 'player');
    const blocked = fourSeatState({ activePlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true, playerBattlefield: [jewel, card('Grizzly Bears', 'player', { blocking: 'x' })],
      aiBattlefield: [card('Grizzly Bears', 'ai', { instanceId: 'x', attacking: true, attackingPlayer: 'player', blockedBy: ['player_block'] })] });
    expect((finishBlockDeclarations(blocked, ctx).stack || []).filter(i => i.card?.originalCard?.name === 'Coveted Jewel')).toEqual([]);
    const elsewhere = fourSeatState({ activePlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true, playerBattlefield: [jewel],
      aiBattlefield: [card('Grizzly Bears', 'ai', { attacking: true, attackingPlayer: 'ai2', blockedBy: [] })] });
    expect((finishBlockDeclarations(elsewhere, ctx).stack || []).filter(i => i.card?.originalCard?.name === 'Coveted Jewel')).toEqual([]);
  });
});

describe('the engine seat activates Humble Defector at an opponent', () => {
  it('the activation targets an opponent and resolves', () => {
    const defector = card('Humble Defector', 'ai');
    const tap = ability(defector, 'activated');
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiBattlefield: [defector], aiLibrary: [card('Forest', 'ai'), card('Forest', 'ai')] });
    const stacked = act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: defector.instanceId, abilityId: tap.id, targetCardId: 'ai3' });
    expect(stacked.stack).toHaveLength(1);
    const done = resolveTop(stacked);
    expect(names(done.ai3Battlefield)).toEqual(['Humble Defector']);
    expect(done.aiHand).toHaveLength(2);
  });
});
