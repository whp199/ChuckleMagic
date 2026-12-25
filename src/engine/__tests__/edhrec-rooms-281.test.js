import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-rooms-281.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, graveyardCastOptions } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { findPermanent } from '../seats';
import { isRoom, lockedDoors, unlockedDoors } from '../rooms';
import { unlockDoor, unlockOptions } from '../roomAction';
import { scopedTriggerDoublers } from '../triggerDoublerShape';
import { grantsConvoke } from '../convoke';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_rm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 30 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
// A Room put onto the battlefield (not cast): both doors locked.
const putRoom = (s, who, room) => applyMutations({ ...s, [who + 'Graveyard']: [...(s[who + 'Graveyard'] || []), room] },
  [{ type: 'MOVE_CARD', cardId: room.instanceId, to: 'battlefield' }], who, {});
const tokens = (s, who, re) => s[who + 'Battlefield'].filter(c => c.isToken && re.test(`${c.name} ${c.typeLine}`));

describe('the reads (EDHREC cluster 281)', () => {
  it('reads the doors, the unlock triggers and the Room payoffs', () => {
    const annex = card('Unholy Annex // Ritual Chamber', 'ai');
    expect(isRoom(annex)).toBe(true);
    expect(isRoom(card('Grizzly Bears', 'ai'))).toBe(false);
    const annexEnd = compileAbilities({ ...annex, ...fixture.cards.find(c => c.name === annex.name).cardFaces[0], cardFaces: undefined }).find(a => a.kind === 'triggered');
    expect(annexEnd.effects.find(e => e.kind === 'conditional')).toMatchObject({ otherwise: [{ kind: 'life', amount: -2, who: 'you' }] });
    expect(annexEnd.effects.some(e => e.kind === 'unparsed')).toBe(false);
    const face = (name, i) => ({ name: 'face', instanceId: 'f', typeLine: 'Enchantment — Room', rulesText: fixture.cards.find(c => c.name === name).cardFaces[i].rulesText });
    expect(compileAbilities(face('Unholy Annex // Ritual Chamber', 1))[0]).toMatchObject({ kind: 'triggered', trigger: 'When you unlock this door', effects: [{ kind: 'token', subtype: 'Demon', power: 6 }] });
    expect(compileAbilities(face('Funeral Room // Awakening Hall', 1))[0].effects[0]).toMatchObject({ kind: 'returnAllGraveyard', cardType: 'creature' });
    expect(compileAbilities(face('Walk-In Closet // Forgotten Cellar', 1))[0].effects.map(e => e.kind)).toEqual(['graveyardTurnPermission', 'turnGraveyardExile']);
    expect(scopedTriggerDoublers(face('Mirror Room // Fractured Realm', 1))).toEqual(['anyPermanent']);
    expect(grantsConvoke(fixture.cards.find(c => c.name === 'Dazzling Theater // Prop Room').cardFaces[0].rulesText.split('\n')[0])).toBe(true);
  });
});

describe('casting a door, and unlocking the other (EDHREC cluster 281)', () => {
  it.each(ENGINE)('%s: the cast door is unlocked; unlocking Ritual Chamber makes the Demon, and so does casting it; the end step reads it', who => {
    const annex = card('Unholy Annex // Ritual Chamber', who);
    const s = board(who, { [who + 'Hand']: [annex], [who + 'ManaPool']: pool({ B: 3, C: 3 }) });
    const cast = drain(act(s, who, { type: 'CAST_SPELL', cardId: annex.instanceId, castFace: 0 }));
    const room = on(cast, annex.instanceId);
    expect(room).toMatchObject({ name: 'Unholy Annex', roomUnlocked: [0] });
    expect(lockedDoors(room)).toEqual([1]);
    expect(room.rulesText).not.toMatch(/Demon creature token/);
    // The locked door's mana cost, as a sorcery: only Ritual Chamber is offered.
    expect(unlockOptions(cast, who).map(o => [o.door, o.payable])).toEqual([[1, false]]);
    const paid = { ...cast, [who + 'ManaPool']: pool({ B: 2, C: 3 }) };
    expect(unlockOptions(paid, who)).toMatchObject([{ door: 1, name: 'Ritual Chamber', payable: true }]);
    const unlocked = drain(act(paid, who, { type: 'UNLOCK_DOOR', cardId: annex.instanceId, door: 1 }));
    expect(on(unlocked, annex.instanceId)).toMatchObject({ name: 'Unholy Annex // Ritual Chamber', roomUnlocked: [0, 1], cmc: 8 });
    expect(unlocked[who + 'ManaPool']).toEqual(pool({}));
    expect(tokens(unlocked, who, /Demon/)).toHaveLength(1);
    expect(unlocked.logHistory.some(l => /\[Unlock\].*Ritual Chamber/.test(l))).toBe(true);
    // At the end step: a card, and with a Demon each opponent loses 2 and the seat gains 2.
    const hand = unlocked[who + 'Hand'].length;
    const endStep = st => drain(beginPhaseTriggers({ ...st, currentPhase: 'end', stack: [] }, { forceStackTriggers: true }));
    const ended = endStep(unlocked);
    expect(ended[who + 'Hand']).toHaveLength(hand + 1);
    expect(ended[who + 'Life']).toBe(42);
    expect(ended[foeOf(who) + 'Life']).toBe(38);
    // Without a Demon: "Otherwise, you lose 2 life."
    const alone = endStep(cast);
    expect(alone[who + 'Life']).toBe(38);
    expect(alone[foeOf(who) + 'Life']).toBe(40);
    // Cast as Ritual Chamber, the door is unlocked as the Room enters, and that is unlocking it (CR 709.5h).
    const chamber = card('Unholy Annex // Ritual Chamber', who);
    const entered = drain(act(board(who, { [who + 'Hand']: [chamber], [who + 'ManaPool']: pool({ B: 2, C: 3 }) }), who, { type: 'CAST_SPELL', cardId: chamber.instanceId, castFace: 1 }));
    expect(on(entered, chamber.instanceId)).toMatchObject({ name: 'Ritual Chamber', roomUnlocked: [1] });
    expect(tokens(entered, who, /Demon/)).toHaveLength(1);
  });

  it.each(ENGINE)('%s: a Room put onto the battlefield enters with both doors locked and no abilities; Awakening Hall returns the creatures', who => {
    const hall = card('Funeral Room // Awakening Hall', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s = putRoom(board(who, { [who + 'Graveyard']: [bears, giant] }), who, hall);
    const room = on(s, hall.instanceId);
    expect(lockedDoors(room)).toEqual([0, 1]);
    expect(unlockedDoors(room)).toEqual([]);
    expect(room.rulesText).toBe('');
    expect(compileAbilities(room)).toHaveLength(0);
    expect(s[who + 'Battlefield'].some(c => c.instanceId === bears.instanceId)).toBe(false);
    const unlocked = drain(act({ ...s, [who + 'ManaPool']: pool({ B: 2, C: 6 }) }, who, { type: 'UNLOCK_DOOR', cardId: hall.instanceId, door: 1 }));
    expect(on(unlocked, hall.instanceId)).toMatchObject({ name: 'Awakening Hall', roomUnlocked: [1] });
    expect(on(unlocked, bears.instanceId)).toBeTruthy();
    expect(on(unlocked, giant.instanceId)).toBeTruthy();
    // Funeral Room is still locked: a creature dying drains no one.
    const died = drain(applyMutations(unlocked, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], who, { forceStackTriggers: true }));
    expect(died[foeOf(who) + 'Life']).toBe(40);
  });
});

describe('the unlock action refuses (EDHREC cluster 281)', () => {
  it.each(ENGINE)("%s: not as a sorcery, not an unlocked door, not another seat's Room, not without the mana", who => {
    const annex = card('Unholy Annex // Ritual Chamber', who), foeRoom = card('Funeral Room // Awakening Hall', foeOf(who));
    let s = putRoom(board(who, { [who + 'ManaPool']: pool({ B: 5, C: 3 }) }), who, annex);
    s = putRoom(s, foeOf(who), foeRoom);
    s = { ...s, [who + 'ManaPool']: pool({ B: 5, C: 3 }) };
    const view = viewFor(s, who);
    const swapped = id => swapAction({ type: 'UNLOCK_DOOR', cardId: id, door: 1 }, who, 'ai');
    expect(validateAiAction(view, swapped(annex.instanceId)).ok).toBe(true);
    expect(validateAiAction(view, swapped(foeRoom.instanceId)).ok).toBe(false);
    expect(validateAiAction(viewFor({ ...s, currentPhase: 'beginCombat' }, who), swapped(annex.instanceId)).ok).toBe(false);
    expect(validateAiAction(viewFor({ ...s, stack: [{ ...card('Lightning Bolt', who), controller: who }] }, who), swapped(annex.instanceId)).ok).toBe(false);
    expect(validateAiAction(view, { type: 'UNLOCK_DOOR', cardId: annex.instanceId, door: 'Ritual Chamber' }).ok).toBe(false);
    const once = drain(act(s, who, { type: 'UNLOCK_DOOR', cardId: annex.instanceId, door: 1 }));
    expect(validateAiAction(viewFor(once, who), swapped(annex.instanceId)).ok).toBe(false);
    const broke = { ...s, [who + 'ManaPool']: pool({ B: 1 }) };
    expect(unlockDoor(broke, annex.instanceId, who, { door: 1 })).toMatchObject({ ok: false, reason: 'Not enough mana to unlock that door.' });
  });
});

describe('Mirror Room and Fractured Realm (EDHREC cluster 281)', () => {
  it.each(ENGINE)('%s: Mirror Room copies a creature as a Reflection; Fractured Realm doubles a permanent\'s trigger', who => {
    const mirror = card('Mirror Room // Fractured Realm', who), angel = card('Serra Angel', who);
    const s = putRoom(board(who, { [who + 'Battlefield']: [angel], [who + 'ManaPool']: pool({ U: 1, C: 2 }) }), who, mirror);
    const copied = drain(act({ ...s, [who + 'ManaPool']: pool({ U: 1, C: 2 }) }, who, { type: 'UNLOCK_DOOR', cardId: mirror.instanceId, door: 0 }));
    const reflection = copied[who + 'Battlefield'].find(c => c.isToken && c.name === 'Serra Angel');
    expect(reflection?.typeLine).toMatch(/Reflection/);
    // Fractured Realm unlocked: Elvish Visionary's entry draws twice.
    const realm = drain(act({ ...copied, [who + 'ManaPool']: pool({ U: 2, C: 5 }) }, who, { type: 'UNLOCK_DOOR', cardId: mirror.instanceId, door: 1 }));
    // Mirror Room's trigger does not fire again for the other door.
    expect(realm[who + 'Battlefield'].filter(c => c.isToken && c.name === 'Serra Angel')).toHaveLength(1);
    const visionary = card('Elvish Visionary', who);
    const t = { ...realm, [who + 'Hand']: [visionary], [who + 'ManaPool']: pool({ G: 1, C: 1 }) };
    const hand = t[who + 'Hand'].length - 1;
    const drew = drain(act(t, who, { type: 'CAST_SPELL', cardId: visionary.instanceId }));
    expect(drew[who + 'Hand']).toHaveLength(hand + 2);
  });
});

describe('Dazzling Theater, Forgotten Cellar and Inquisitive Glimmer (EDHREC cluster 281)', () => {
  it.each(ENGINE)('%s: creature spells convoke; the Cellar casts from the graveyard and exiles; the Glimmer discounts an unlock', who => {
    const theater = card('Dazzling Theater // Prop Room', who), elves = card('Llanowar Elves', who), giant = card('Hill Giant', who), bears = card('Grizzly Bears', who);
    const base = board(who, { [who + 'Hand']: [bears], [who + 'Battlefield']: [elves, giant] });
    // Without the Theater the Elves' {G} cannot pay {1}{G}.
    expect(on(act(base, who, { type: 'CAST_SPELL', cardId: bears.instanceId }), bears.instanceId)).toBeFalsy();
    const theaterCast = { ...base, [who + 'Hand']: [theater, bears], [who + 'ManaPool']: pool({ W: 1, C: 3 }) };
    const opened = drain(act(theaterCast, who, { type: 'CAST_SPELL', cardId: theater.instanceId, castFace: 0 }));
    expect(on(opened, theater.instanceId)).toMatchObject({ name: 'Dazzling Theater' });
    const convoked = drain(act(opened, who, { type: 'CAST_SPELL', cardId: bears.instanceId }));
    expect(on(convoked, bears.instanceId)).toBeTruthy();
    expect(on(convoked, giant.instanceId).tapped).toBe(true);
    // Forgotten Cellar: the turn's graveyard casting, and its exile.
    const cellar = card('Walk-In Closet // Forgotten Cellar', who), bolt = card('Lightning Bolt', who), foeBears = card('Grizzly Bears', foeOf(who));
    const c0 = putRoom(board(who, { [who + 'Graveyard']: [bolt], [foeOf(who) + 'Battlefield']: [foeBears] }), who, cellar);
    const c1 = drain(act({ ...c0, [who + 'ManaPool']: pool({ G: 2, C: 3 }) }, who, { type: 'UNLOCK_DOOR', cardId: cellar.instanceId, door: 1 }));
    const option = graveyardCastOptions(bolt, c1, who).find(o => o.permission);
    expect(option).toBeTruthy();
    const bolted = drain(act({ ...c1, [who + 'ManaPool']: pool({ R: 1 }) }, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, graveyardMode: option.id, targetCardId: foeBears.instanceId }));
    expect(on(bolted, foeBears.instanceId)).toBeFalsy();
    expect(bolted[who + 'Exile'].map(c => c.name)).toContain('Lightning Bolt');
    // Inquisitive Glimmer: Ritual Chamber's {3}{B}{B} for {2}{B}{B}.
    const annex = card('Unholy Annex // Ritual Chamber', who), glimmer = card('Inquisitive Glimmer', who);
    const g0 = putRoom(board(who, { [who + 'Battlefield']: [glimmer] }), who, annex);
    const g1 = { ...g0, [who + 'ManaPool']: pool({ B: 2, C: 2 }) };
    expect(unlockOptions(g1, who).find(o => o.door === 1)).toMatchObject({ cost: '{2}{B}{B}', payable: true });
    expect(unlockOptions({ ...g1, [who + 'Battlefield']: g1[who + 'Battlefield'].filter(c => c.instanceId !== glimmer.instanceId) }, who).find(o => o.door === 1).payable).toBe(false);
    expect(tokens(drain(act(g1, who, { type: 'UNLOCK_DOOR', cardId: annex.instanceId, door: 1 })), who, /Demon/)).toHaveLength(1);
  });
});

describe('the human, the practice seat, and leaving play (EDHREC cluster 281)', () => {
  it('a human unlocks Bottomless Pool and its trigger asks for a target; a bounced Room is the whole card again', () => {
    const pool0 = card('Bottomless Pool // Locker Room', 'player'), foeAngel = card('Serra Angel', 'ai');
    const s = putRoom(board('player', { aiBattlefield: [foeAngel] }), 'player', pool0);
    const r = unlockDoor({ ...s, playerManaPool: pool({ U: 1 }) }, pool0.instanceId, 'player', { door: 0 });
    expect(r.ok).toBe(true);
    expect(on(r.state, pool0.instanceId)).toMatchObject({ name: 'Bottomless Pool', roomUnlocked: [0] });
    const trigger = r.state.stack.at(-1);
    expect(trigger?.card?.name).toMatch(/Bottomless Pool/);
    const bounced = drain({ ...r.state, stack: [{ ...trigger, targetCardId: foeAngel.instanceId, targetEnteredAt: foeAngel.enteredAt }] });
    expect(bounced.aiHand.map(c => c.instanceId)).toContain(foeAngel.instanceId);
    const back = applyMutations(bounced, [{ type: 'MOVE_CARD', cardId: pool0.instanceId, to: 'hand' }], 'player', {});
    const inHand = back.playerHand.find(c => c.instanceId === pool0.instanceId);
    expect(inHand).toMatchObject({ name: 'Bottomless Pool // Locker Room' });
    expect(inHand.roomUnlocked).toBeUndefined();
    expect(inHand.splitPhysical).toBeUndefined();
  });

  it('the practice seat unlocks a payable door when it has nothing to cast', () => {
    const annex = card('Unholy Annex // Ritual Chamber', 'ai');
    const s = putRoom(board('ai', {}), 'ai', annex);
    const plan = generateDummyActions({ ...s, aiManaPool: pool({ B: 2, C: 3 }), aiHand: [] });
    expect(plan.actions.at(-1)).toMatchObject({ type: 'UNLOCK_DOOR', cardId: annex.instanceId, door: 1 });
  });
});
