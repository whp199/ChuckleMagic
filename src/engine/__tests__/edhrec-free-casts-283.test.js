import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-free-casts-283.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { findPermanent } from '../seats';
import { onceFreeCastOf, onceFreeCastSource } from '../onceFreeCast';
import { convokeGrantOf, hasConvoke } from '../convoke';
import { restoreCastFace } from '../castFaces';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_fc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 30 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const line = (name, re) => fixture.cards.find(c => c.name === name).rulesText.split('\n').find(l => re.test(l));
const cast = (s, who, c, extra = {}) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));

describe('the reads (EDHREC cluster 283)', () => {
  it('reads the once-each-turn free casts and the convoke grants from exile', () => {
    expect(onceFreeCastOf(line('As Foretold', /^Once each turn/))).toEqual({ counterType: 'time' });
    expect(onceFreeCastOf(line('Darksteel Monolith', /^Once each turn/))).toEqual({ colorless: true, from: ['hand'] });
    expect(onceFreeCastOf("Once each turn, you may pay {0} rather than pay the mana cost for a spell you cast from exile.")).toEqual({ from: ['exile'] });
    expect(onceFreeCastOf(line('One with the Multiverse', /^Once during/))).toEqual({ from: ['hand', 'library'], ownTurnOnly: true });
    expect(convokeGrantOf(line('Hoarding Broodlord', /convoke\./))).toEqual({ fromExile: true });
    expect(convokeGrantOf(line('Party Thrasher', /convoke\./))).toEqual({ type: 'noncreature', fromExile: true });
    expect(convokeGrantOf('Creature spells you cast have convoke.')).toEqual({ type: 'creature' });
    expect(restoreCastFace({ name: 'X', onceFree: 'src' }).onceFree).toBeUndefined();
  });
});

describe('As Foretold and Darksteel Monolith (EDHREC cluster 283)', () => {
  it.each(ENGINE)('%s: one free spell a turn within the time counters, the next one paid; a colorless spell from the hand', who => {
    const foretold = card('As Foretold', who, { counters: { time: 3 } }), divination = card('Divination', who), bears = card('Grizzly Bears', who), fireball = card('Fireball', who);
    const s = board(who, { [who + 'Battlefield']: [foretold], [who + 'Hand']: [divination, bears, fireball] });
    // An {X} spell is never offered it.
    expect(onceFreeCastSource(s, who, fireball)).toBeNull();
    const hand = s[who + 'Hand'].length;
    const drew = cast(s, who, divination);
    expect(drew[who + 'Hand']).toHaveLength(hand - 1 + 2);
    expect(drew.onceFreeCasts?.[foretold.instanceId]).toBeDefined();
    // Spent for this turn: the Bears need their mana.
    expect(on(cast(drew, who, bears), bears.instanceId)).toBeFalsy();
    expect(on(cast({ ...drew, [who + 'ManaPool']: pool({ G: 1, C: 1 }) }, who, bears), bears.instanceId)).toBeTruthy();
    // Next turn it is back.
    const later = { ...drew, turnNumber: (drew.turnNumber || 1) + 4 };
    expect(onceFreeCastSource(later, who, bears)?.instanceId).toBe(foretold.instanceId);
    // Too few time counters for a mana value 3 spell.
    expect(onceFreeCastSource(board(who, { [who + 'Battlefield']: [{ ...foretold, counters: { time: 2 } }], [who + 'Hand']: [divination] }), who, divination)).toBeNull();
    const monolith = card('Darksteel Monolith', who), wurmcoil = card('Wurmcoil Engine', who), giant = card('Hill Giant', who);
    const m = board(who, { [who + 'Battlefield']: [monolith], [who + 'Hand']: [wurmcoil, giant] });
    expect(onceFreeCastSource(m, who, giant)).toBeNull();
    expect(on(cast(m, who, wurmcoil), wurmcoil.instanceId)).toBeTruthy();
  });
});

describe('Warped Space and One with the Multiverse (EDHREC cluster 283)', () => {
  it.each(ENGINE)("%s: a spell from exile for {0}; the top of the library on the seat's own turn only", who => {
    const foe = foeOf(who), foyer = card('Charred Foyer // Warped Space', who), bolt = card('Lightning Bolt', who, { castPermission: { by: who } }), foeBears = card('Grizzly Bears', foe);
    const placed = board(who, { [who + 'Battlefield']: [{ ...foyer, name: 'Warped Space', rulesText: fixture.cards.find(c => c.name === foyer.name).cardFaces[1].rulesText, roomUnlocked: [1], castFace: 1 }],
      [who + 'Exile']: [bolt], [foe + 'Battlefield']: [foeBears] });
    const bolted = cast(placed, who, bolt, { targetCardId: foeBears.instanceId });
    expect(on(bolted, foeBears.instanceId)).toBeFalsy();
    const multiverse = card('One with the Multiverse', who), divination = card('Divination', who);
    const t = board(who, { [who + 'Battlefield']: [multiverse], [who + 'Library']: [divination, ...Array.from({ length: 6 }, () => card('Island', who))] });
    expect(onceFreeCastSource(t, who, divination)?.instanceId).toBe(multiverse.instanceId);
    const drew = cast(t, who, divination);
    expect(drew[who + 'Graveyard'].map(c => c.instanceId)).toContain(divination.instanceId);
    expect(drew[who + 'Hand']).toHaveLength(2);
    // On an opponent's turn, no.
    expect(onceFreeCastSource({ ...t, activePlayer: foe }, who, divination)).toBeNull();
  });
});

describe('convoke from exile (EDHREC cluster 283)', () => {
  it.each(ENGINE)("%s: Party Thrasher's red creature pays a Bolt cast from exile; not one from the hand", who => {
    const foe = foeOf(who), thrasher = card('Party Thrasher', who), exiled = card('Lightning Bolt', who, { castPermission: { by: who } }), held = card('Lightning Bolt', who);
    const s = board(who, { [who + 'Battlefield']: [thrasher], [who + 'Exile']: [exiled], [who + 'Hand']: [held] });
    expect(hasConvoke(exiled, { battlefield: s[who + 'Battlefield'], castFrom: 'exile' })).toBe(true);
    expect(hasConvoke(held, { battlefield: s[who + 'Battlefield'], castFrom: 'hand' })).toBe(false);
    expect(hasConvoke(card('Grizzly Bears', who), { battlefield: s[who + 'Battlefield'], castFrom: 'exile' })).toBe(false);
    const fromHand = cast(s, who, held, { targetCardId: foe });
    expect(fromHand[foe + 'Life']).toBe(40);
    const fromExile = cast(s, who, exiled, { targetCardId: foe });
    expect(fromExile[foe + 'Life']).toBe(37);
    expect(on(fromExile, thrasher.instanceId).tapped).toBe(true);
    const broodlord = card('Hoarding Broodlord', who);
    expect(hasConvoke(card('Grizzly Bears', who), { battlefield: [broodlord], castFrom: 'exile' })).toBe(true);
  });
});

describe('the practice seat (EDHREC cluster 283)', () => {
  it('casts a spell As Foretold makes free with no mana open', () => {
    const foretold = card('As Foretold', 'ai', { counters: { time: 3 } }), divination = card('Divination', 'ai');
    const s = board('ai', { aiBattlefield: [foretold], aiHand: [divination] });
    const plan = generateDummyActions(s);
    expect(plan.actions.some(a => a.type === 'CAST_SPELL' && a.cardId === divination.instanceId)).toBe(true);
  });
});
