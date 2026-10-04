import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-gates-339.json';
import { fourSeatState, SEATS, human, spellItem, abilityItem, triggerItem } from './deckd.fixture';
import { compileAbilities, solePayGateShape } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { emitEvent, pushSpellToStack } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_gt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const token = (owner, name, typeLine, extra = {}) => ({ name, typeLine, rulesText: '', isToken: true, instanceId: `${owner}_tk_${++seq}`, owner, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const loyalty = c => compileAbilities(c).filter(a => a.kind === 'loyalty');
const activate = (s, who, source, ability) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id }));
const upkeep = s => drain(beginPhaseTriggers({ ...s, currentPhase: 'upkeep', phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const triggered = (c, re) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger || ''));
const lands = (who, n) => Array.from({ length: n }, () => card('Swamp', who));

describe('the reads (EDHREC cluster 339)', () => {
  it('reads each gate and what it pays for', () => {
    const speaker = solePayGateShape(triggered(card('Formidable Speaker', 'ai'), /enters/));
    expect(speaker.gate.discard).toBe(1);
    expect(speaker.thenSearch).toMatchObject({ destination: 'hand', reveal: true, amount: 1, filter: { types: ['creature'] } });
    const sanctum = solePayGateShape(triggered(card('Sanctum of Ugin', 'ai'), /colorless spell/));
    expect(sanctum.gate.sacrificeSelf).toBe('land');
    expect(sanctum.thenSearch).toMatchObject({ destination: 'hand', filter: { types: ['creature'], color: 'colorless' } });
    expect(solePayGateShape(triggered(card('Sauron, the Dark Lord', 'ai'), /Ring tempts/))).toMatchObject({ gate: { discardHand: true }, then: [{ kind: 'draw', amount: 4 }] });
    expect(solePayGateShape(triggered(card('Ingenious Prodigy', 'ai'), /upkeep/))).toMatchObject({ gate: { removeCounters: { counterType: '+1/+1', amount: 1 } }, then: [{ kind: 'draw', amount: 1 }] });
    expect(loyalty(card('Vraska, Golgari Queen', 'ai'))[0].effects).toMatchObject([{ kind: 'sacrificeGate', optional: true, filter: 'permanent', another: true,
      then: [{ kind: 'life', amount: 1 }, { kind: 'draw', amount: 1 }] }]);
    expect(loyalty(card('Tevesh Szat, Doom of Fools', 'ai'))[1].effects).toMatchObject([{ kind: 'sacrificeGate', filter: 'creature or planeswalker', another: true,
      then: [{ kind: 'draw', amount: 2 }, { kind: 'conditional', condition: { kind: 'sacrificedCommander' } }] }]);
  });
});

describe('gates that search (EDHREC cluster 339)', () => {
  it.each(ENGINE)('%s: Formidable Speaker discards a card for a creature card, and keeps its hand when none is left to find', who => {
    const speaker = card('Formidable Speaker', who), bolt = card('Lightning Bolt', who), giant = card('Hill Giant', who);
    const s = drain(pushSpellToStack(board(who, { [who + 'Hand']: [bolt], [who + 'Library']: [card('Island', who), giant, card('Island', who)] }), spellItem(speaker, who)).state);
    expect(s[who + 'Hand'].map(c => c.instanceId)).toEqual([giant.instanceId]);
    expect(s[who + 'Graveyard'].some(c => c.instanceId === bolt.instanceId)).toBe(true);
    const t = drain(pushSpellToStack(board(who, { [who + 'Hand']: [bolt] }), spellItem(card('Formidable Speaker', who), who)).state);
    expect(t[who + 'Hand'].map(c => c.instanceId)).toEqual([bolt.instanceId]);
  });

  it.each(ENGINE)("%s: Sanctum of Ugin trades itself for a colorless creature card as a colorless spell of mana value 7 or more is cast", who => {
    const sanctum = card('Sanctum of Ugin', who), cast = card("Ulamog's Crusher", who), found = card("Ulamog's Crusher", who);
    const s = drain(pushSpellToStack(board(who, { [who + 'Battlefield']: [sanctum], [who + 'Library']: [card('Island', who), found] }), spellItem(cast, who)).state);
    expect(on(s, who, sanctum)).toBeUndefined();
    expect(s[who + 'Graveyard'].some(c => c.instanceId === sanctum.instanceId)).toBe(true);
    expect(s[who + 'Hand'].map(c => c.instanceId)).toEqual([found.instanceId]);
    const keep = card('Sanctum of Ugin', who);
    const t = drain(pushSpellToStack(board(who, { [who + 'Battlefield']: [keep] }), spellItem(card("Ulamog's Crusher", who), who)).state);
    expect(on(t, who, keep)).toBeDefined();
  });
});

describe('gates paid from hand and counters (EDHREC cluster 339)', () => {
  it.each(ENGINE)("%s: Sauron discards a small hand for four cards, and keeps a big one", who => {
    const sauron = card('Sauron, the Dark Lord', who), hand = [card('Island', who), card('Forest', who)];
    const tempt = s => drain(emitEvent(s, { type: 'ringTempts', controller: who, subject: null, payload: {} }, { forceStackTriggers: true }).state);
    const s = tempt(board(who, { [who + 'Battlefield']: [sauron], [who + 'Hand']: hand }));
    expect(s[who + 'Hand']).toHaveLength(4);
    expect(hand.every(c => s[who + 'Graveyard'].some(g => g.instanceId === c.instanceId))).toBe(true);
    const big = Array.from({ length: 5 }, () => card('Island', who));
    const t = tempt(board(who, { [who + 'Battlefield']: [card('Sauron, the Dark Lord', who)], [who + 'Hand']: big }));
    expect(t[who + 'Hand'].map(c => c.instanceId)).toEqual(big.map(c => c.instanceId));
  });

  it.each(ENGINE)('%s: Ingenious Prodigy removes a +1/+1 counter to draw a card at upkeep', who => {
    const prodigy = card('Ingenious Prodigy', who, { counters: { '+1/+1': 3 } });
    const s = upkeep(board(who, { currentPhase: 'upkeep', [who + 'Battlefield']: [prodigy] }));
    expect(on(s, who, prodigy).counters['+1/+1']).toBe(2);
    expect(s[who + 'Hand']).toHaveLength(1);
    const bare = card('Ingenious Prodigy', who);
    const t = upkeep(board(who, { currentPhase: 'upkeep', [who + 'Battlefield']: [bare] }));
    expect(t[who + 'Hand']).toHaveLength(0);
  });
});

describe('sacrifice gates (EDHREC cluster 339)', () => {
  it.each(ENGINE)("%s: Vraska, Golgari Queen's +2 sacrifices a Treasure for a card and a life, and spares a Bear and its lands", who => {
    const vraska = card('Vraska, Golgari Queen', who, { counters: { loyalty: 4 } }), treasure = token(who, 'Treasure', 'Token Artifact — Treasure');
    const s = activate(board(who, { [who + 'Battlefield']: [vraska, treasure, ...lands(who, 4)], [who + 'Life']: 40 }), who, vraska, loyalty(vraska)[0]);
    expect(on(s, who, treasure)).toBeUndefined();
    expect(s[who + 'Life']).toBe(41);
    expect(s[who + 'Hand']).toHaveLength(1);
    const v2 = card('Vraska, Golgari Queen', who, { counters: { loyalty: 4 } }), bears = card('Grizzly Bears', who), field = lands(who, 4);
    const t = activate(board(who, { [who + 'Battlefield']: [v2, bears, ...field], [who + 'Life']: 40 }), who, v2, loyalty(v2)[0]);
    expect(on(t, who, bears)).toBeDefined();
    expect(field.every(l => on(t, who, l))).toBe(true);
    expect(t[who + 'Hand']).toHaveLength(0);
    expect(on(t, who, v2).counters.loyalty).toBe(6);
  });

  it.each(ENGINE)("%s: Tevesh Szat's +1 sacrifices a Thrull for two cards; High-Society Hunter grows off a token", who => {
    const tevesh = card('Tevesh Szat, Doom of Fools', who, { counters: { loyalty: 2 } }), thrull = token(who, 'Thrull Token', 'Token Creature — Thrull', { power: '0', toughness: '1' });
    const s = activate(board(who, { [who + 'Battlefield']: [tevesh, thrull] }), who, tevesh, loyalty(tevesh)[1]);
    expect(on(s, who, thrull)).toBeUndefined();
    expect(s[who + 'Hand']).toHaveLength(2);
    const foe = SEATS.find(x => x !== who), hunter = card('High-Society Hunter', who, { attacking: true, attackingPlayer: foe, tapped: true });
    const squirrel = token(who, 'Squirrel Token', 'Token Creature — Squirrel', { power: '1', toughness: '1' });
    const a = drain(emitEvent(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [hunter, squirrel] }),
      { type: 'attack', controller: who, subject: hunter, payload: { defender: foe, firstAttackThisTurn: true } }, { forceStackTriggers: true }).state);
    expect(on(a, who, squirrel)).toBeUndefined();
    expect(on(a, who, hunter).counters['+1/+1']).toBe(1);
  });

  it.each(ENGINE)("%s: Witherbloom Charm's first mode sacrifices a Treasure for two cards", who => {
    const charm = card('Witherbloom Charm', who), treasure = token(who, 'Treasure', 'Token Artifact — Treasure');
    const s = drain(pushSpellToStack(board(who, { [who + 'Battlefield']: [treasure] }), spellItem(charm, who, { chosenModes: [0] })).state);
    expect(on(s, who, treasure)).toBeUndefined();
    expect(s[who + 'Hand']).toHaveLength(2);
    expect(s[who + 'Graveyard'].some(c => c.instanceId === charm.instanceId)).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 339)', () => {
  it("pays Formidable Speaker's discard, then chooses the creature card found", () => {
    const speaker = card('Formidable Speaker', 'player'), bolt = card('Lightning Bolt', 'player'), giant = card('Hill Giant', 'player'), bears = card('Grizzly Bears', 'player');
    const s = human(board('player', { playerBattlefield: [speaker], playerHand: [bolt], playerLibrary: [card('Island', 'player'), giant, bears] }), 'player');
    const etb = triggered(speaker, /enters/);
    const r = resolveScriptedItem({ ...s, stack: [triggerItem(speaker, etb, 'player')] }, triggerItem(speaker, etb, 'player'));
    const req = r.requests[0];
    expect(req).toMatchObject({ type: 'payGate', discard: 1, costLabel: 'discard 1 card(s)' });
    // The table pays: the discard, then the search the payoff rides.
    const paid = applyMutations({ ...s, stack: [] }, [{ type: 'DISCARD', controller: 'player', amount: 1 }, ...req.payoffMutations], 'player', {});
    expect(paid.pendingResolutionChoice).toMatchObject({ resumeKey: 'librarySearchChoice', min: 0, max: 1 });
    expect(paid.pendingResolutionChoice.cards.map(c => c.instanceId).sort()).toEqual([giant.instanceId, bears.instanceId].sort());
    const found = answerResolutionChoice(paid, [giant.instanceId]);
    expect(found.pendingResolutionChoice).toBeFalsy();
    expect(found.playerHand.map(c => c.instanceId)).toEqual([giant.instanceId]);
    expect(found.playerLibrary).toHaveLength(2);
  });

  it("is asked Sauron's whole hand and Ingenious Prodigy's counter as pay gates", () => {
    const sauron = card('Sauron, the Dark Lord', 'player');
    const s = human(board('player', { playerBattlefield: [sauron], playerHand: [card('Island', 'player')] }), 'player');
    const ring = triggered(sauron, /Ring tempts/);
    expect(resolveScriptedItem({ ...s, stack: [triggerItem(sauron, ring, 'player')] }, triggerItem(sauron, ring, 'player')).requests[0])
      .toMatchObject({ type: 'payGate', discardHand: true, costLabel: 'discard your hand' });
    const prodigy = card('Ingenious Prodigy', 'player', { counters: { '+1/+1': 2 } }), up = triggered(prodigy, /upkeep/);
    const t = human(board('player', { playerBattlefield: [prodigy] }), 'player');
    expect(resolveScriptedItem({ ...t, stack: [triggerItem(prodigy, up, 'player')] }, triggerItem(prodigy, up, 'player')).requests[0])
      .toMatchObject({ type: 'payGate', removeCounters: { counterType: '+1/+1', amount: 1 }, costLabel: 'remove a +1/+1 counter from it' });
  });

  it("sacrifices their commander to Tevesh Szat's +1 and draws three", () => {
    const tevesh = card('Tevesh Szat, Doom of Fools', 'player', { counters: { loyalty: 2 } }), commander = card('Hill Giant', 'player', { isCommander: true }), bears = card('Grizzly Bears', 'player');
    const s = human(board('player', { playerBattlefield: [tevesh, commander, bears] }), 'player');
    const item = abilityItem(tevesh, loyalty(tevesh)[1], 'player');
    const asked = resolveScriptedItem({ ...s, stack: [item] }, item).state;
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'sacrificeGate', min: 0, max: 1 });
    expect(asked.pendingResolutionChoice.prompt).toMatch(/another creature or planeswalker/);
    const done = answerResolutionChoice(asked, [commander.instanceId]);
    expect(on(done, 'player', commander)).toBeUndefined();
    expect(done.playerHand).toHaveLength(3);
  });
});
