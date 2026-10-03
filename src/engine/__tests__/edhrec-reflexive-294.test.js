import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-reflexive-294.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, decisionServedTrigger, decisionServedActivated, solePayGateShape } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { emitEvent } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';
import { findPermanent } from '../seats';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_rf_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const token = (owner, name, type, power, toughness, extra = {}) => ({ name, typeLine: `Token Creature — ${type}`, power: String(power), toughness: String(toughness),
  rulesText: '', manaCost: '', cmc: 0, isToken: true, instanceId: `${owner}_rt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const abilityOf = (c, re) => compileAbilities(c).find(a => re.test(a.raw || ''));
const activate = (s, who, c, re) => drain(act({ ...s, priorityPlayer: who }, who, { type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: abilityOf(c, re).id }));
const lifeOf = (s, seat) => s[seat + 'Life'];
const graveNames = (s, seat) => s[seat + 'Graveyard'].map(c => c.name);

describe('the reads (EDHREC cluster 294)', () => {
  it('reads each gate and its reflexive payoff', () => {
    const grist = abilityOf(card('Grist, the Hunger Tide', 'ai'), /When you do, destroy/);
    expect(grist.effects).toMatchObject([{ kind: 'sacrificeGate', optional: true, filter: 'creature', reflexive: true, then: [{ kind: 'destroy' }] }]);
    expect(decisionServedActivated(grist)).toBe(true);
    const sorin = abilityOf(card('Sorin, Imperious Bloodlord', 'ai'), /sacrifice a Vampire/);
    expect(sorin.effects).toMatchObject([{ kind: 'sacrificeGate', filter: 'vampire', reflexive: true, then: [{ kind: 'damage', amount: 3 }, { kind: 'life', amount: 3 }] }]);
    const ziatora = compileAbilities(card('Ziatora, the Incinerator', 'ai')).find(a => a.kind === 'triggered');
    expect(ziatora.effects).toMatchObject([{ kind: 'sacrificeGate', another: true, reflexive: true,
      then: [{ kind: 'damage', amountFromCost: 'sacrificedPower' }, { kind: 'token', amount: 3, subtype: 'Treasure' }] }]);
    expect(decisionServedTrigger(ziatora)).toBe(true);
    const minsc = abilityOf(card('Minsc & Boo, Timeless Heroes', 'ai'), /Hamster, draw/);
    expect(minsc.effects).toMatchObject([{ kind: 'sacrificeGate', optional: false, reflexive: true,
      then: [{ kind: 'damage', amountFromCost: 'sacrificedPower' }, { kind: 'conditional', condition: { kind: 'sacrificedSubtype', subtype: 'Hamster' } }] }]);
    expect(decisionServedActivated(minsc)).toBe(true);
    const eden = abilityOf(card('Eden, Seat of the Sanctum', 'ai'), /Mill two/);
    expect(eden.effects).toMatchObject([{ kind: 'sacrificeGate', self: true, filter: 'land', pre: [{ kind: 'mill', amount: 2 }],
      then: [{ kind: 'regrowth', filter: 'permanent', another: true }] }]);
    expect(decisionServedActivated(eden)).toBe(true);
    const inti = compileAbilities(card('Inti, Seneschal of the Sun', 'ai')).find(a => /When you do/.test(a.raw || ''));
    expect(solePayGateShape(inti)).toMatchObject({ reflexive: true, gate: { discard: 1 }, then: [{ kind: 'reflexive', effects: [{ kind: 'counter' }, { kind: 'grantKeywordsIt' }] }] });
    expect(decisionServedTrigger(inti)).toBe(true);
    const eiganjo = compileAbilities(card('The Restoration of Eiganjo // Architect of Restoration', 'ai')).find(a => /When you do/.test(a.raw || ''));
    expect(solePayGateShape(eiganjo)).toMatchObject({ reflexive: true, then: [{ kind: 'reflexive', effects: [{ kind: 'graveyardReturn', maxManaValue: 2, tapped: true }] }] });
  });
});

describe('reflexive sacrifice gates (EDHREC cluster 294)', () => {
  it.each(ENGINE)("%s: Grist's −2 sacrifices the Elves and destroys the foe's Hill Giant; with nothing to destroy it keeps its creature", who => {
    const foe = foeOf(who), grist = card('Grist, the Hunger Tide', who, { counters: { loyalty: 3 } }), elves = card('Llanowar Elves', who), giant = card('Hill Giant', foe);
    const s = activate(board(who, { [who + 'Battlefield']: [grist, elves], [foe + 'Battlefield']: [giant] }), who, grist, /When you do, destroy/);
    expect(graveNames(s, who)).toContain('Llanowar Elves');
    expect(graveNames(s, foe)).toContain('Hill Giant');
    expect(s.logHistory.some(l => /reflexive ability goes on the stack/.test(l))).toBe(true);
    const t = activate(board(who, { [who + 'Battlefield']: [grist, elves] }), who, grist, /When you do, destroy/);
    expect(on(t, elves.instanceId)).toBeTruthy();
  });

  it.each(ENGINE)("%s: Sorin's +1 sacrifices a Vampire for 3 damage and 3 life", who => {
    const sorin = card('Sorin, Imperious Bloodlord', who, { counters: { loyalty: 4 } }), vampire = token(who, 'Vampire Token', 'Vampire', 1, 1);
    const s0 = board(who, { [who + 'Battlefield']: [sorin, vampire] });
    const s = activate(s0, who, sorin, /sacrifice a Vampire/);
    expect(on(s, vampire.instanceId)).toBeFalsy();
    expect(lifeOf(s, who)).toBe(lifeOf(s0, who) + 3);
    expect(SEATS.filter(seat => seat !== who).reduce((n, seat) => n + lifeOf(s0, seat) - lifeOf(s, seat), 0)).toBe(3);
  });

  it.each(ENGINE)('%s: Ziatora sacrifices the Hill Giant at its end step: 3 damage and three Treasures', who => {
    const ziatora = card('Ziatora, the Incinerator', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Battlefield']: [ziatora, giant], currentPhase: 'end' });
    const s = drain(beginPhaseTriggers(s0, 'end', who));
    expect(graveNames(s, who)).toContain('Hill Giant');
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Treasure/.test(c.name))).toHaveLength(3);
    expect(SEATS.filter(seat => seat !== who).reduce((n, seat) => n + lifeOf(s0, seat) - lifeOf(s, seat), 0)).toBe(3);
  });

  it.each(ENGINE)("%s: Minsc & Boo's −2 sacrifices Boo: damage and cards equal to its power", who => {
    const minsc = card('Minsc & Boo, Timeless Heroes', who, { counters: { loyalty: 3 } }), boo = token(who, 'Boo', 'Hamster', 1, 1, { counters: { '+1/+1': 3 } });
    const s0 = board(who, { [who + 'Battlefield']: [minsc, boo] });
    const s = activate(s0, who, minsc, /Hamster, draw/);
    expect(on(s, boo.instanceId)).toBeFalsy();
    expect(s[who + 'Hand'].length - s0[who + 'Hand'].length).toBe(4);
    expect(SEATS.filter(seat => seat !== who).reduce((n, seat) => n + lifeOf(s0, seat) - lifeOf(s, seat), 0)).toBe(4);
  });

  it.each(ENGINE)('%s: Eden mills two, then sacrifices itself to return another permanent card', who => {
    const eden = card('Eden, Seat of the Sanctum', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Battlefield']: [eden], [who + 'Graveyard']: [giant], [who + 'ManaPool']: pool({ C: 5 }) });
    const s = activate(s0, who, eden, /Mill two/);
    expect(s[who + 'Library']).toHaveLength(8);
    expect(on(s, eden.instanceId)).toBeFalsy();
    expect(s[who + 'Hand'].map(c => c.instanceId)).toContain(giant.instanceId);
    expect(s[who + 'Hand'].map(c => c.instanceId)).not.toContain(eden.instanceId);
  });
});

describe('reflexive discard gates (EDHREC cluster 294)', () => {
  it.each(ENGINE)("%s: Inti's discard puts a counter on an attacker, which gains trample", who => {
    const foe = foeOf(who), inti = card('Inti, Seneschal of the Sun', who), bears = card('Grizzly Bears', who, { attacking: true });
    const s0 = board(who, { [who + 'Battlefield']: [inti, bears], [who + 'Hand']: [card('Island', who)], currentPhase: 'declareAttackers' });
    const s = drain(emitEvent(s0, { type: 'attackDeclared', controller: who, subject: bears,
      payload: { attacks: [{ cardId: bears.instanceId, defender: foe, power: 2 }], attackerCount: 1 } }, { forceStackTriggers: true }).state);
    expect(s[who + 'Hand']).toHaveLength(0);
    expect(on(s, bears.instanceId).counters['+1/+1']).toBe(1);
    expect(JSON.stringify(on(s, bears.instanceId))).toMatch(/trample/);
  });

  it.each(ENGINE)("%s: The Restoration of Eiganjo's chapter II discards a land and returns it tapped", who => {
    const saga = card('The Restoration of Eiganjo // Architect of Restoration', who), plains = card('Plains', who);
    const s0 = board(who, { [who + 'Battlefield']: [{ ...saga, counters: { lore: 1 } }], [who + 'Hand']: [plains] });
    const s = drain(applyMutations(s0, [{ type: 'ADD_COUNTER', cardId: saga.instanceId, counterType: 'lore', amount: 1 }], who, { forceStackTriggers: true }));
    expect(on(s, plains.instanceId)).toMatchObject({ tapped: true });
  });
});

describe('the human answers (EDHREC cluster 294)', () => {
  it("is asked which creature Grist's −2 sacrifices, then aims the destroy", () => {
    const grist = card('Grist, the Hunger Tide', 'player', { counters: { loyalty: 3 } }), elves = card('Llanowar Elves', 'player'), giant = card('Hill Giant', 'ai');
    const s0 = human(board('player', { playerBattlefield: [grist, elves], aiBattlefield: [giant] }), 'player');
    const asked = activate(s0, 'player', grist, /When you do, destroy/);
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'sacrificeGate', min: 0 });
    const answered = answerResolutionChoice(asked, [elves.instanceId]);
    expect(graveNames(answered, 'player')).toContain('Llanowar Elves');
    // The reflexive ability is on the stack; the table's click-to-target owns
    // the human's target, so the engine waits for it.
    const reflexive = answered.stack.at(-1);
    expect(reflexive.card.name).toMatch(/Reflexive Trigger/);
    expect(resolveScriptedItem(answered, reflexive).handled).toBe(false);
    const aimed = { ...answered, stack: answered.stack.map(i => i === reflexive ? { ...i, targetCardId: giant.instanceId } : i) };
    expect(graveNames(drain(aimed), 'ai')).toContain('Hill Giant');
  });

  it('declines the sacrifice: nothing is sacrificed and nothing triggers', () => {
    const grist = card('Grist, the Hunger Tide', 'player', { counters: { loyalty: 3 } }), elves = card('Llanowar Elves', 'player'), giant = card('Hill Giant', 'ai');
    const asked = activate(human(board('player', { playerBattlefield: [grist, elves], aiBattlefield: [giant] }), 'player'), 'player', grist, /When you do, destroy/);
    const declined = drain(answerResolutionChoice(asked, []));
    expect(on(declined, elves.instanceId)).toBeTruthy();
    expect(declined.stack).toHaveLength(0);
    expect(on(declined, giant.instanceId)).toBeTruthy();
  });
});
