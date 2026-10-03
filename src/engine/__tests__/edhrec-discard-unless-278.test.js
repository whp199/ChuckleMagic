import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-discard-unless-278.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { meetsDiscardUnless, discardUnlessAnswerOk } from '../discardUnless';
import { turnOrdinal } from '../phases';
import { applyMutations } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_du_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 24 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget && !n.pendingDiscardRequest; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => cards.map(c => c.name).sort();

describe('the reads (EDHREC cluster 278)', () => {
  it('reads "discard N unless you discard a <type> card" and the conditional discards', () => {
    const spell = name => compiledSpellEffects(card(name, 'ai'))[0].effects;
    expect(spell('Thirst for Knowledge')[1]).toMatchObject({ kind: 'discard', amount: 2, who: 'you', unless: { type: 'artifact' } });
    expect(spell('Thirst for Discovery')[1]).toMatchObject({ unless: { type: 'basic land' } });
    expect(spell('Compulsive Research')[1]).toMatchObject({ kind: 'discard', amount: 2, who: 'target', unless: { type: 'land' } });
    expect(compileAbilities(card("Bandit's Talent", 'ai'))[0].effects[0]).toMatchObject({ kind: 'discard', who: 'opponent', scope: 'each', unless: { type: 'nonland' } });
    expect(compileAbilities(card('Tezzeret, Betrayer of Flesh', 'ai')).find(a => a.kind === 'loyalty').effects[1]).toMatchObject({ unless: { type: 'artifact' } });
    expect(compileAbilities(card('Shoreline Looter', 'ai')).find(a => a.kind === 'triggered').effects[1]).toMatchObject({ kind: 'conditional', condition: { kind: 'graveyardBelow', below: 7 } });
    expect(compileAbilities(card('Moon-Circuit Hacker', 'ai')).find(a => a.kind === 'triggered').effects[1]).toMatchObject({ kind: 'ifYouDo',
      then: [expect.objectContaining({ kind: 'conditional', condition: { kind: 'notEnteredThisTurn' } })] });
    // The type tests and the answers.
    expect(meetsDiscardUnless({ type: 'basic land' }, card('Island', 'ai'))).toBe(true);
    expect(meetsDiscardUnless({ type: 'nonland' }, card('Island', 'ai'))).toBe(false);
    const hand = [card('Sol Ring', 'ai'), card('Grizzly Bears', 'ai'), card('Island', 'ai')];
    expect(discardUnlessAnswerOk({ type: 'artifact' }, hand, [hand[0]], 2)).toBe(true);
    expect(discardUnlessAnswerOk({ type: 'artifact' }, hand, [hand[1]], 2)).toBe(false);
    expect(discardUnlessAnswerOk({ type: 'artifact' }, hand, [hand[1], hand[2]], 2)).toBe(true);
  });
});

describe('Thirst for Knowledge (EDHREC cluster 278)', () => {
  it.each(ENGINE)('%s: holding an artifact, it discards that one card; without one, two cards', who => {
    const thirst = card('Thirst for Knowledge', who), ring = card('Sol Ring', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Hand']: [thirst, ring, bears], [who + 'ManaPool']: pool({ U: 1, C: 2 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: thirst.instanceId }));
    expect(done.stack).toHaveLength(0);
    expect(names(done[who + 'Graveyard'])).toEqual(['Sol Ring', 'Thirst for Knowledge']);
    expect(done[who + 'Hand']).toHaveLength(4);
    const thirst2 = card('Thirst for Knowledge', who);
    const t = board(who, { [who + 'Hand']: [thirst2, card('Grizzly Bears', who)], [who + 'ManaPool']: pool({ U: 1, C: 2 }) });
    const plain = drain(act(t, who, { type: 'CAST_SPELL', cardId: thirst2.instanceId }));
    expect(plain[who + 'Graveyard'].filter(c => c.name !== 'Thirst for Knowledge')).toHaveLength(2);
    expect(plain[who + 'Hand']).toHaveLength(2);
  });

  it('a human is asked for two cards or an artifact card, even holding no more than two', () => {
    const thirst = card('Thirst for Knowledge', 'player'), ring = card('Sol Ring', 'player');
    const s = human(board('player', { playerHand: [thirst, ring], playerManaPool: pool({ U: 1, C: 2 }) }), 'player');
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: thirst.instanceId }));
    expect(asked.playerHand).toHaveLength(4);
    expect(asked.pendingDiscardRequest).toMatchObject({ side: 'player', count: 2, unless: { type: 'artifact' } });
    expect(asked.logHistory.some(l => /must discard 2 card\(s\) unless they discard an artifact card/.test(l))).toBe(true);
    // Two cards in hand, one an artifact: still a choice, not the whole hand.
    const two = human(board('player', { playerHand: [card('Sol Ring', 'player'), card('Grizzly Bears', 'player')] }), 'player');
    const still = applyMutations(two, [{ type: 'DISCARD', controller: 'player', amount: 2, unless: { type: 'artifact' } }], 'player');
    expect(still.pendingDiscardRequest).toMatchObject({ count: 2, unless: { type: 'artifact' } });
    expect(still.playerHand).toHaveLength(2);
    // No artifact among them: both go, as any discard of the whole hand.
    const none = human(board('player', { playerHand: [card('Island', 'player'), card('Grizzly Bears', 'player')] }), 'player');
    const gone = applyMutations(none, [{ type: 'DISCARD', controller: 'player', amount: 2, unless: { type: 'artifact' } }], 'player');
    expect(gone.pendingDiscardRequest).toBeFalsy();
    expect(gone.playerHand).toHaveLength(0);
  });
});

describe('Compulsive Research, Tezzeret and Bandit\'s Talent (EDHREC cluster 278)', () => {
  it.each(ENGINE)('%s: a land instead of two (Compulsive Research), an artifact (Tezzeret\'s +1), each opponent\'s nonland card (Bandit\'s Talent)', who => {
    const research = card('Compulsive Research', who), forest = card('Forest', who), bolt = card('Lightning Bolt', who);
    const s = board(who, { [who + 'Hand']: [research, forest, bolt], [who + 'ManaPool']: pool({ U: 1, C: 2 }), [who + 'Battlefield']: Array.from({ length: 6 }, () => card('Island', who)) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: research.instanceId }));
    expect(names(done[who + 'Graveyard'])).toEqual(['Compulsive Research', 'Forest']);
    const tez = card('Tezzeret, Betrayer of Flesh', who, { counters: { loyalty: 4 } }), stone = card('Mind Stone', who);
    const t = board(who, { [who + 'Battlefield']: [tez], [who + 'Hand']: [stone, card('Grizzly Bears', who)] });
    const plus = compileAbilities(tez).find(a => a.kind === 'loyalty');
    const used = drain(act(t, who, { type: 'ACTIVATE_ABILITY', cardId: tez.instanceId, abilityId: plus.id }));
    expect(names(used[who + 'Graveyard'])).toEqual(['Mind Stone']);
    const talent = card("Bandit's Talent", who);
    const others = SEATS.filter(x => x !== who);
    const u = board(who, { [who + 'Hand']: [talent], [who + 'ManaPool']: pool({ B: 1, C: 1 }),
      ...Object.fromEntries(others.map(x => [x + 'Hand', [card('Hill Giant', x), card('Island', x), card('Island', x)]])) });
    const hit = drain(act(u, who, { type: 'CAST_SPELL', cardId: talent.instanceId }));
    for (const x of others) expect(names(hit[x + 'Graveyard'])).toEqual(['Hill Giant']);
  });
});

describe('Shoreline Looter and Moon-Circuit Hacker (EDHREC cluster 278)', () => {
  const hit = (s, who, subject) => drain(emitEvent(s, { type: 'combatDamageToPlayer', controller: who, subject, payload: { damage: 1, isCombat: true, targetKind: 'player', defender: who === 'ai' ? 'ai2' : 'ai' } }, { forceStackTriggers: true }).state);
  it.each(ENGINE)('%s: the Looter discards below threshold only; the Hacker discards unless it entered this turn', who => {
    const looter = card('Shoreline Looter', who);
    const grave = n => Array.from({ length: n }, () => card('Island', who));
    const below = hit(board(who, { [who + 'Battlefield']: [looter], [who + 'Hand']: [card('Grizzly Bears', who)], [who + 'Graveyard']: grave(6) }), who, looter);
    expect(below[who + 'Hand']).toHaveLength(1);
    expect(below[who + 'Graveyard']).toHaveLength(7);
    const at = hit(board(who, { [who + 'Battlefield']: [looter], [who + 'Hand']: [card('Grizzly Bears', who)], [who + 'Graveyard']: grave(7) }), who, looter);
    expect(at[who + 'Hand']).toHaveLength(2);
    expect(at[who + 'Graveyard']).toHaveLength(7);
    const s = board(who, {});
    const hackerOld = card('Moon-Circuit Hacker', who, { enteredTurn: turnOrdinal(s) - 1 });
    const old = hit({ ...s, [who + 'Battlefield']: [hackerOld], [who + 'Hand']: [card('Grizzly Bears', who)] }, who, hackerOld);
    expect(old[who + 'Hand']).toHaveLength(1);
    const hackerNew = card('Moon-Circuit Hacker', who, { enteredTurn: turnOrdinal(s) });
    const fresh = hit({ ...s, [who + 'Battlefield']: [hackerNew], [who + 'Hand']: [card('Grizzly Bears', who)] }, who, hackerNew);
    expect(fresh[who + 'Hand']).toHaveLength(2);
  });
});

describe('"When this Class / Siege enters" (EDHREC cluster 278)', () => {
  it.each(ENGINE)("%s: Fighter Class's entry tutors an Equipment; a Siege's entry trigger fires", who => {
    const fighter = card('Fighter Class', who), splitter = card('Bonesplitter', who);
    const s = board(who, { [who + 'Hand']: [fighter], [who + 'ManaPool']: pool({ R: 1, W: 1 }), [who + 'Library']: [card('Island', who), splitter, card('Island', who)] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: fighter.instanceId }));
    expect(done.stack).toHaveLength(0);
    expect(done[who + 'Hand'].map(c => c.name)).toContain('Bonesplitter');
    const siege = card('Invasion of Zendikar // Awakened Skyclave', who);
    const t = board(who, { [who + 'Battlefield']: [siege], [who + 'Library']: [card('Forest', who), card('Island', who), card('Plains', who)] });
    const entered = emitEvent(t, { type: 'etb', controller: who, subject: siege }, { forceStackTriggers: true }).state;
    expect(entered.stack.some(i => i.card.originalCard?.instanceId === siege.instanceId)).toBe(true);
  });
});
