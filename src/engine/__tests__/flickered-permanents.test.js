// 0.102 — a permanent that is exiled and returned (CR 400.7: a new object with
// no relation to its previous existence). Played through the engine's own
// actions with the printed cards: whom the card may exile, when and how it
// comes back, and that nothing which held on to the old object still does.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/flickered-permanents.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellTargetSpec, triggerTargetSpec } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { resolveCombatDamageStep } from '../combatDamage';
import { emitEvent } from '../events';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { runStateBasedActions } from '../sba';

let seq = 0;
const card = (name, owner = 'ai', extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_fp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const table = (over = {}) => ({ ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', entryOrdinal: 9000 }),
  ...Object.fromEntries(SEATS.map(seat => [`${seat}Library`, Array.from({ length: 8 }, () => card('Forest', seat))])), ...over });
const human = s => ({ ...s, seats: { ...s.seats, player: { kind: 'human' } } });
const pool = () => ({ W: 9, U: 9, B: 9, R: 9, G: 9, C: 9 });
const act = (s, who, action) => fromView(applyAiAction(viewFor({ ...s, priorityPlayer: who, [`${who}ManaPool`]: pool() }, who), swapAction(action, who, 'ai'), ctx).state, who);
const cast = (s, who, c, extra = {}) => act({ ...s, [`${who}Hand`]: [...s[`${who}Hand`], c] }, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra });
const activate = (s, who, c, index, extra = {}) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: compileAbilities(c).filter(a => a.kind === 'activated' || a.kind === 'loyalty')[index].id, ...extra });
const resolveTop = (s, extra = {}) => { const r = resolveScriptedItem(s, s.stack.at(-1), { ...ctx, ...extra }); return r.state ? runStateBasedActions(r.state, ctx) : s; };
const drain = s => { let n = s; for (let i = 0; i < 20 && n.stack.length; i++) { const next = resolveTop(n); if (next === n) break; n = next; } return n; };
const where = (s, c) => SEATS.flatMap(seat => ['Battlefield', 'Exile', 'Graveyard', 'Hand'].map(z => [`${seat}${z}`, (s[`${seat}${z}`] || []).some(x => x.instanceId === c.instanceId)])).filter(([, hit]) => hit).map(([z]) => z);
const live = (s, c) => SEATS.flatMap(seat => s[`${seat}Battlefield`]).find(x => x.instanceId === c.instanceId);
const endStep = (s, who = 'ai') => emitEvent({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'end' }, { type: 'endStep', controller: who }, ctx).state;
const enter = (s, c, who = 'ai') => applyMutations({ ...s, [`${who}Hand`]: [...s[`${who}Hand`], c] }, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who, ctx);

describe('what held on to the permanent lets go of it (CR 400.7)', () => {
  it('its Equipment stays behind unattached, its Auras are put into the graveyard', () => {
    const wall = card('Wall of Omens');
    const axe = card('Bonesplitter', 'ai', { attachedTo: wall.instanceId, attachedToName: wall.name });
    const aura = card('Pacifism', 'ai2', { attachedTo: wall.instanceId, attachedToName: wall.name });
    const s = drain(cast(table({ aiBattlefield: [wall, axe], ai2Battlefield: [aura] }), 'ai', card('Ephemerate'), { targetCardId: wall.instanceId }));
    expect(where(s, wall)).toEqual(['aiBattlefield']);
    expect(live(s, axe).attachedTo).toBeUndefined();
    expect(where(s, aura)).toEqual(['ai2Graveyard']);
    expect(s.aiHand).toHaveLength(1); // …and it entered: a card for the Wall.
  });
  it('a permanent nobody blinked keeps its attachments', () => {
    const wall = card('Wall of Omens'), bear = card('Grizzly Bears');
    const axe = card('Bonesplitter', 'ai', { attachedTo: bear.instanceId, attachedToName: bear.name });
    const s = drain(cast(table({ aiBattlefield: [wall, bear, axe] }), 'ai', card('Cloudshift'), { targetCardId: wall.instanceId }));
    expect(live(s, axe).attachedTo).toBe(bear.instanceId);
  });
  it('a spell and an ability aimed at the old object find nothing (CR 608.2b)', () => {
    const wall = card('Wall of Omens', 'ai', { toughness: '1' }), pinger = card('Prodigal Sorcerer', 'ai2'), bolt = card('Lightning Bolt', 'ai3');
    let s = table({ aiBattlefield: [wall], ai2Battlefield: [pinger] });
    s = cast(s, 'ai3', bolt, { targetCardId: wall.instanceId });
    s = activate(s, 'ai2', pinger, 0, { targetCardId: wall.instanceId });
    expect(s.stack).toHaveLength(2);
    s = cast(s, 'ai', card('Ephemerate'), { targetCardId: wall.instanceId });
    expect(s.stack).toHaveLength(3);
    s = drain(s);
    expect(s.stack).toHaveLength(0);
    expect(live(s, wall)?.damageMarked || 0).toBe(0);
    expect(where(s, wall)).toEqual(['aiBattlefield']);
  });
  it('a blocker that comes back is out of combat, and what it blocked stays blocked (CR 506.4)', () => {
    const bear = card('Grizzly Bears', 'ai2', { attacking: true, attackingPlayer: 'ai' }), wall = card('Wall of Omens', 'ai', { power: '3', blocking: bear.instanceId });
    bear.blockedBy = [wall.instanceId];
    const s = { ...drain(cast(table({ activePlayer: 'ai2', currentPhase: 'declareBlockers', blocksDeclared: true, aiBattlefield: [wall], ai2Battlefield: [bear] }), 'ai', card('Cloudshift'), { targetCardId: wall.instanceId })), currentPhase: 'combatDamage' };
    const done = resolveCombatDamageStep(s, {}, ctx), after = done.state || done;
    expect(where(after, bear)).toEqual(['ai2Battlefield']);
    expect(live(after, wall).damageMarked || 0).toBe(0);
    expect(after.aiLife).toBe(s.aiLife);
  });
});

describe('whom it may exile', () => {
  const spec = (name, index = 0) => { const c = card(name), abilities = compileAbilities(c).filter(a => ['triggered', 'activated'].includes(a.kind));
    return /instant|sorcery/i.test(c.typeLine) ? compiledSpellTargetSpec(c) : triggerTargetSpec(abilities[index], c); };
  it('"you control" holds: an opponent’s creature is no target', () => {
    expect(spec('Ephemerate').ownSideOnly).toBe(true);
    const mine = card('Wall of Omens'), theirs = card('Grizzly Bears', 'ai2'), s = table({ aiBattlefield: [mine], ai2Battlefield: [theirs] });
    expect(cast(s, 'ai', card('Ephemerate'), { targetCardId: theirs.instanceId }).stack).toHaveLength(0);
    expect(cast(s, 'ai', card('Ephemerate'), { targetCardId: mine.instanceId }).stack).toHaveLength(1);
    // Flicker says no such thing, but nontoken.
    expect(where(drain(cast(s, 'ai', card('Flicker'), { targetCardId: theirs.instanceId })), theirs)).toEqual(['ai2Battlefield']);
    expect(spec('Flicker').legal(card('Grizzly Bears', 'ai2', { isToken: true }))).toBe(false);
  });
  it('the type words are the card’s: non-Angel, a fate counter, without flying', () => {
    expect([card('Serra Angel'), card('Wall of Omens'), card('Sol Ring')].map(c => spec('Restoration Angel').legal(c))).toEqual([false, true, false]);
    const fated = card('Grizzly Bears', 'ai', { counters: { fate: 1 } });
    expect([card('Grizzly Bears'), fated].map(c => spec('Triad of Fates', 1).legal(c))).toEqual([false, true]);
    expect([card('Serra Angel'), card('Grizzly Bears')].map(c => spec('Salvation Swan').legal(c))).toEqual([false, true]);
    expect([card('Sol Ring'), card('Grizzly Bears'), card('Pacifism')].map(c => spec('Teleportation Circle').legal(c))).toEqual([true, true, false]);
  });
  it('"you own" is not "you control": a borrowed creature cannot be kept', () => {
    const borrowed = card('Serra Angel', 'ai2'), own = card('Grizzly Bears'), s = table({ aiBattlefield: [borrowed, own] });
    expect(cast(s, 'ai', card('Slip On the Ring'), { targetCardId: borrowed.instanceId }).stack).toHaveLength(0);
    expect(cast(s, 'ai', card('Slip On the Ring'), { targetCardId: own.instanceId }).stack).toHaveLength(1);
  });
  it('a word nobody can check leaves the ability unread rather than open to everything', () => {
    const c = card('Vizier of Deferment'), ability = compileAbilities(c).find(a => a.kind === 'triggered');
    expect(ability.effects.some(e => e.kind === 'unparsed')).toBe(true);
    expect(triggerTargetSpec(ability, c)).toBe(null);
  });
});

describe('when and how it comes back', () => {
  it('Flickerwisp: at the beginning of the next end step, under its owner’s control', () => {
    const angel = card('Serra Angel', 'ai2', { counters: { '+1/+1': 2 }, tapped: true });
    let s = enter(table({ ai3Battlefield: [angel] }), card('Flickerwisp')); // ai3 had borrowed it from ai2.
    expect(s.stack).toHaveLength(1);
    s = resolveTop({ ...s, stack: [{ ...s.stack[0], targetCardId: angel.instanceId }] });
    expect(where(s, angel)).toEqual(['ai2Exile']);
    s = drain(endStep(s));
    expect(where(s, angel)).toEqual(['ai2Battlefield']);
    expect(live(s, angel)).toMatchObject({ tapped: false, summoningSickness: true });
    expect(live(s, angel).counters['+1/+1'] || 0).toBe(0);
  });
  it('exiled during an end step, it waits for the next one', () => {
    const bear = card('Grizzly Bears', 'ai2');
    let s = drain(cast({ ...table({ ai2Battlefield: [bear] }), currentPhase: 'end' }, 'ai', card('Turn to Mist'), { targetCardId: bear.instanceId }));
    expect(where(s, bear)).toEqual(['ai2Exile']);
    s = endStep(s); expect(s.stack).toHaveLength(0);
    s = drain(endStep({ ...s, turnNumber: 6 }, 'ai2'));
    expect(where(s, bear)).toEqual(['ai2Battlefield']);
  });
  it('a token does not come back (CR 111.7)', () => {
    const token = card('Grizzly Bears', 'ai2', { isToken: true });
    const s = drain(endStep(drain(cast(table({ ai2Battlefield: [token] }), 'ai', card('Turn to Mist'), { targetCardId: token.instanceId }))));
    expect(where(s, token)).toEqual([]);
  });
  it('The Eternal Wanderer: at the beginning of its owner’s next end step, not of anyone’s', () => {
    const walker = card('The Eternal Wanderer', 'ai', { counters: { loyalty: 5 } }), bear = card('Grizzly Bears', 'ai2');
    let s = drain(activate(table({ aiBattlefield: [walker], ai2Battlefield: [bear] }), 'ai', walker, 0, { targetCardId: bear.instanceId }));
    expect(where(s, bear)).toEqual(['ai2Exile']);
    s = drain(endStep(s, 'ai')); expect(where(s, bear)).toEqual(['ai2Exile']);
    s = drain(endStep({ ...s, turnNumber: 6 }, 'ai2')); expect(where(s, bear)).toEqual(['ai2Battlefield']);
  });
  it('Eldrazi Displacer: tapped; Planar Incision: with a +1/+1 counter', () => {
    const bear = card('Grizzly Bears', 'ai2'), displacer = card('Eldrazi Displacer');
    const s = table({ aiBattlefield: [displacer], ai2Battlefield: [bear] });
    expect(live(drain(activate(s, 'ai', displacer, 0, { targetCardId: bear.instanceId })), bear)).toMatchObject({ tapped: true });
    expect(live(drain(cast(s, 'ai', card('Planar Incision'), { targetCardId: bear.instanceId })), bear)).toMatchObject({ tapped: false, counters: { '+1/+1': 1 } });
  });
  it('Teferi’s Time Twist: the counter is for a card that enters as a creature', () => {
    const bear = card('Grizzly Bears'), ring = card('Sol Ring'), s = table({ aiBattlefield: [bear, ring] });
    const counters = c => { const away = drain(cast(s, 'ai', card("Teferi's Time Twist"), { targetCardId: c.instanceId })); expect(where(away, c)).toEqual(['aiExile']); return live(drain(endStep(away)), c).counters['+1/+1'] || 0; };
    expect([counters(bear), counters(ring)]).toEqual([1, 0]);
  });
});

describe('what the card does besides', () => {
  const drawn = (name, c) => { const s = drain(cast(table({ aiBattlefield: [c] }), 'ai', card(name), { targetCardId: c.instanceId })); expect(where(s, c)).toEqual(['aiBattlefield']); return s.aiHand.length; };
  it('draws for the creature types it names, and for no other', () => {
    expect([drawn('Splash Portal', card('Birds of Paradise')), drawn('Splash Portal', card('Grizzly Bears'))]).toEqual([1, 0]);
    expect([drawn("Siren's Ruse", card('Kitesail Freebooter')), drawn("Siren's Ruse", card('Grizzly Bears'))]).toEqual([1, 0]);
    expect(drawn('Blur', card('Grizzly Bears'))).toBe(1);
  });
  it('Essence Flux: a +1/+1 counter for a Spirit', () => {
    const counters = c => live(drain(cast(table({ aiBattlefield: [c] }), 'ai', card('Essence Flux'), { targetCardId: c.instanceId })), c).counters['+1/+1'] || 0;
    expect([counters(card('Spectral Sailor')), counters(card('Grizzly Bears'))]).toEqual([1, 0]);
  });
  it('Personify makes its token, Justiciar’s Portal gives first strike', () => {
    const bear = card('Grizzly Bears'), s = table({ aiBattlefield: [bear] });
    expect(drain(cast(s, 'ai', card('Personify'), { targetCardId: bear.instanceId })).aiBattlefield.filter(c => c.isToken)).toHaveLength(1);
    expect(JSON.stringify(live(drain(cast(s, 'ai', card("Justiciar's Portal"), { targetCardId: bear.instanceId })), bear))).toMatch(/first ?strike/i);
  });
  it('Y’shtola Rhul: one additional end step, only after the first', () => {
    const y = card("Y'shtola Rhul"), bear = card('Wall of Omens');
    const extra = ordinal => { const s = endStep(table({ aiBattlefield: [y, bear], endStepOrdinal: ordinal })); return drain({ ...s, stack: s.stack.map(i => ({ ...i, targetCardId: bear.instanceId })) }).extraEndSteps || 0; };
    expect([extra(1), extra(2)]).toEqual([1, 0]);
  });
  it('Airbender Ascension: nothing with fewer than four quest counters', () => {
    const wall = card('Wall of Omens'), waits = n => endStep(table({ aiBattlefield: [card('Airbender Ascension', 'ai', { counters: { quest: n } }), wall] })).stack.length;
    expect([waits(3), waits(4)]).toEqual([0, 1]);
  });
});

describe('who decides', () => {
  const closet = who => { const c = card("Conjurer's Closet", who), wall = card('Wall of Omens', who); return [endStep(table({ [`${who}Battlefield`]: [c, wall] }), who), wall]; };
  it('"you may": a person is asked for the target and may take none', () => {
    const [start, wall] = closet('player'), s = human(start);
    expect(triggerTargetSpec(s.stack[0].card.ability, s.stack[0].card.originalCard)).toMatchObject({ optional: true, ownSideOnly: true });
    expect(resolveScriptedItem(s, s.stack[0], ctx).handled).toBe(false);
    const declined = resolveTop(s, { skipTargeting: true });
    expect([declined.stack.length, live(declined, wall).enteredAt, declined.playerHand.length]).toEqual([0, wall.enteredAt, 0]);
    expect(resolveTop({ ...s, stack: [{ ...s.stack[0], targetCardId: wall.instanceId }] }).playerBattlefield.find(c => c.name === wall.name).enteredAt).not.toBe(wall.enteredAt);
  });
  it('a computer seat blinks what enters with an effect, never for nothing', () => {
    const [s, wall] = closet('ai2'), done = drain(s);
    expect(done.ai2Hand).toHaveLength(1);
    expect(live(done, wall).enteredAt).not.toBe(wall.enteredAt);
    const plain = card('Grizzly Bears', 'ai2'), idle = drain(endStep(table({ ai2Battlefield: [card("Conjurer's Closet", 'ai2'), plain] }), 'ai2'));
    expect([idle.stack.length, live(idle, plain).enteredAt]).toEqual([0, plain.enteredAt]);
  });
  it('a computer seat that must choose spares its own Flickerwisp target for an opponent’s token', () => {
    const token = card('Serra Angel', 'ai2', { isToken: true }), bear = card('Grizzly Bears');
    const s = resolveTop(enter(table({ aiBattlefield: [bear], ai2Battlefield: [token, card('Forest', 'ai2')] }), card('Flickerwisp')));
    expect([where(s, token), where(s, bear)]).toEqual([[], ['aiBattlefield']]);
  });
  it('Charming Prince: the third mode exiles another creature you own until the next end step', () => {
    const prince = card('Charming Prince'), wall = card('Wall of Omens');
    const ability = compileAbilities(prince).find(a => a.kind === 'triggered' && a.modes);
    expect(ability.modes.at(-1).effects).toMatchObject([{ kind: 'blinkTarget', target: 'another creature you control', ownedOnly: true, returnTo: 'you', at: 'nextEndStep' }]);
    void wall;
  });
});
