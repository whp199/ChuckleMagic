import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-top-dead-rows-267.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { enterBattlefield, applyMutations } from '../mutations';
import { effectiveStats } from '../statics';
import { generateDummyResponse } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_le_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
// The permanent enters with its entry trigger stacked and aimed, then the stack resolves.
const enterAimed = (s, permanent, who, targetId) => {
  const entered = enterBattlefield(s, permanent, who, { forceStackTriggers: true });
  const trigger = entered.stack.at(-1);
  return drain({ ...entered, stack: [...entered.stack.slice(0, -1), { ...trigger, targetCardId: targetId }] });
};
const destroy = (s, id, who) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard', destroy: true }], who);

describe('exile until this leaves the battlefield (EDHREC cluster 267)', () => {
  it('reads the duration off the exile, never into the target filter', () => {
    expect(compileAbilities(card('Banishing Light', 'ai'))[0].effects[0]).toMatchObject({ kind: 'exileTarget', target: 'nonland permanent an opponent controls', untilLeaves: true });
    expect(compileAbilities(card('Touch the Spirit Realm', 'ai'))[0].effects[0]).toMatchObject({ untilLeaves: true, targetMin: 0 });
    expect(compileAbilities(card('Hostage Taker', 'ai'))[0].effects.map(e => e.kind)).toEqual(['exileTarget', 'grantExiledCast']);
    expect(compileAbilities(card('Sheltered by Ghosts', 'ai')).find(a => a.kind === 'triggered').effects[0]).toMatchObject({ untilLeaves: true });
  });

  it.each(ENGINE)('%s: Banishing Light exiles the Serra Angel until it leaves; destroyed, the Angel returns to its owner', who => {
    const foe = foeOf(who), light = card('Banishing Light', who), angel = card('Serra Angel', foe);
    const s = board(who, { [foe + 'Battlefield']: [angel] });
    const exiled = enterAimed(s, light, who, angel.instanceId);
    expect(exiled[foe + 'Exile'].find(c => c.instanceId === angel.instanceId)?.exiledBy).toMatchObject({ id: light.instanceId, untilLeaves: true });
    const back = destroy(exiled, light.instanceId, foe);
    const angelBack = live(back, angel.instanceId);
    expect(angelBack).toBeTruthy();
    expect(back[foe + 'Battlefield'].some(c => c.instanceId === angel.instanceId)).toBe(true);
    expect(angelBack.exiledBy).toBeUndefined();
    expect(back.logHistory.some(l => /"Serra Angel" returns to the battlefield — "Banishing Light" left the battlefield\./.test(l))).toBe(true);
  });

  it('a Banishing Light gone before its trigger resolves exiles nothing', () => {
    const light = card('Banishing Light', 'ai'), angel = card('Serra Angel', 'ai2');
    const s = board('ai', { ai2Battlefield: [angel] });
    const entered = enterBattlefield(s, light, 'ai', { forceStackTriggers: true });
    const trigger = { ...entered.stack.at(-1), targetCardId: angel.instanceId };
    const gone = destroy({ ...entered, stack: [trigger] }, light.instanceId, 'ai2');
    const done = drain(gone);
    expect(live(done, angel.instanceId)).toBeTruthy();
    expect(done.ai2Exile).toHaveLength(0);
  });

  it('Touch the Spirit Realm takes a Sol Ring until it is bounced', () => {
    const touch = card('Touch the Spirit Realm', 'ai3'), ring = card('Sol Ring', 'ai');
    const s = board('ai3', { aiBattlefield: [ring] });
    const exiled = enterAimed(s, touch, 'ai3', ring.instanceId);
    expect(exiled.aiExile.map(c => c.instanceId)).toContain(ring.instanceId);
    const bounced = applyMutations(exiled, [{ type: 'MOVE_CARD', cardId: touch.instanceId, to: 'hand' }], 'ai3');
    expect(live(bounced, ring.instanceId)).toBeTruthy();
  });

  it.each(ENGINE)('%s: Hostage Taker\'s controller may cast the hostage with any mana; uncast, it goes home when the Taker dies', who => {
    const foe = foeOf(who), taker = card('Hostage Taker', who), bears = card('Grizzly Bears', foe);
    const s = board(who, { [foe + 'Battlefield']: [bears] });
    const taken = enterAimed(s, taker, who, bears.instanceId);
    const hostage = taken[foe + 'Exile'].find(c => c.instanceId === bears.instanceId);
    expect(hostage?.castPermission).toMatchObject({ by: who });
    const cast = drain(act({ ...taken, [who + 'ManaPool']: pool({ U: 2 }) }, who, { type: 'CAST_SPELL', cardId: bears.instanceId }));
    expect(cast[who + 'Battlefield'].some(c => c.instanceId === bears.instanceId)).toBe(true);
    const freed = destroy(taken, taker.instanceId, foe);
    expect(freed[foe + 'Battlefield'].some(c => c.instanceId === bears.instanceId)).toBe(true);
  });
});

describe('linked exiles (EDHREC cluster 267)', () => {
  it.each(ENGINE)('%s: Skyclave Apparition exiles a Hill Giant for good; when it leaves, the Giant\'s owner gets a 4/4 Illusion', who => {
    const foe = foeOf(who), sky = card('Skyclave Apparition', who), giant = card('Hill Giant', foe);
    const s = board(who, { [foe + 'Battlefield']: [giant] });
    const exiled = enterAimed(s, sky, who, giant.instanceId);
    expect(exiled[foe + 'Exile'].map(c => c.instanceId)).toContain(giant.instanceId);
    const left = drain(destroy(exiled, sky.instanceId, foe));
    const illusion = left[foe + 'Battlefield'].find(c => c.isToken && c.name === 'Illusion');
    expect(illusion).toBeTruthy();
    expect(effectiveStats(left, illusion)).toMatchObject({ power: 4, toughness: 4 });
    expect(left[foe + 'Exile'].map(c => c.instanceId)).toContain(giant.instanceId);
  });

  it.each(ENGINE)('%s: an engine seat\'s Skyclave Apparition picks a legal permanent itself — the Hill Giant, not the Dragon', who => {
    const foe = foeOf(who), sky = card('Skyclave Apparition', who), dragon = card('Shivan Dragon', foe), giant = card('Hill Giant', foe);
    const s = board(who, { [foe + 'Battlefield']: [dragon, giant] });
    const done = drain(enterBattlefield(s, sky, who, { forceStackTriggers: true }));
    expect(done[foe + 'Exile'].map(c => c.instanceId)).toEqual([giant.instanceId]);
    expect(live(done, dragon.instanceId)).toBeTruthy();
  });

  it('Skyclave Apparition cannot aim at a mana value over 4, a token or a land', () => {
    const sky = card('Skyclave Apparition', 'ai'), dragon = card('Shivan Dragon', 'ai2'), token = { ...card('Grizzly Bears', 'ai2'), isToken: true }, forest = card('Forest', 'ai2');
    const spec = compileAbilities(sky)[0];
    const s = board('ai', { ai2Battlefield: [dragon, token, forest] });
    const done = enterAimed(s, sky, 'ai', dragon.instanceId);
    expect(live(done, dragon.instanceId)).toBeTruthy();
    expect(spec.effects[0].targetMin).toBe(0);
  });

  it('Journey to Nowhere (the older two-trigger wording) returns the creature when it leaves', () => {
    const journey = card('Journey to Nowhere', 'player'), bears = card('Grizzly Bears', 'ai');
    const s = human(board('player', { aiBattlefield: [bears] }), 'player');
    const exiled = enterAimed(s, journey, 'player', bears.instanceId);
    expect(exiled.aiExile.map(c => c.instanceId)).toContain(bears.instanceId);
    const back = drain(destroy(exiled, journey.instanceId, 'ai'));
    expect(live(back, bears.instanceId)).toBeTruthy();
  });
});

describe('a target filter with a mana value (EDHREC cluster 267)', () => {
  // Abrupt Decay's "with mana value 3 or less" is enforced now; the practice
  // seat's removal responder aims only at an attacker the spell may take.
  const decay = { instanceId: 'ai_decay', owner: 'ai', name: 'Abrupt Decay', typeLine: 'Instant', manaCost: '{B}{G}', cmc: 2, colors: ['B', 'G'],
    rulesText: "This spell can't be countered.\nDestroy target nonland permanent with mana value 3 or less." };
  const attacked = name => {
    const attacker = card(name, 'ai2', { attacking: true, tapped: true, attackingPlayer: 'ai', blockedBy: [] });
    return { attacker, state: { ...fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true }), aiHand: [decay], aiManaPool: pool({ B: 1, G: 1 }), ai2Battlefield: [attacker] } };
  };
  it('holds Abrupt Decay against a Serra Angel and casts it at the Grizzly Bears', () => {
    expect(generateDummyResponse(attacked('Serra Angel').state).actions || []).toHaveLength(0);
    const { attacker, state } = attacked('Grizzly Bears');
    const [action] = generateDummyResponse(state).actions;
    expect(action).toMatchObject({ type: 'CAST_SPELL', cardId: 'ai_decay', targetCardId: attacker.instanceId });
    expect(validateAiAction(state, action).ok).toBe(true);
    const angel = card('Serra Angel', 'ai2');
    expect(validateAiAction({ ...state, ai2Battlefield: [attacker, angel] }, { ...action, targetCardId: angel.instanceId }).ok).toBe(false);
  });
});
