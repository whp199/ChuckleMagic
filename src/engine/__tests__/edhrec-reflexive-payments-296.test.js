import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-reflexive-payments-296.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { answerResolutionChoice } from '../resolutionChoices';
import { resumeRequest } from '../requests';
import { compileAbilities, solePayGateShape, soleMayGateShape, decisionServedTrigger, mandatoryReflexive } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { emitEvent } from '../events';
import { findPermanent } from '../seats';
import { transformFace } from '../transform';
import { effectiveTypeLine } from '../replacements';
import { computeStatics } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_rp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const lostBy = (s0, s, who) => SEATS.filter(seat => seat !== who).reduce((n, seat) => n + s0[seat + 'Life'] - s[seat + 'Life'], 0);
const reflexiveOf = ab => (ab.effects || []).find(e => e.kind === 'whenYouDo');
const kill = (s, who, c) => drain(applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: c.instanceId, amount: 20 }], who, { forceStackTriggers: true }));
const attack = (s, who, attacker, foe) => drain(emitEvent(s, { type: 'attackDeclared', controller: who, subject: attacker,
  payload: { attacks: [{ cardId: attacker.instanceId, defender: foe, power: 2 }], attackerCount: 1 } }, { forceStackTriggers: true }).state);

describe('the reads (EDHREC cluster 296)', () => {
  it('reads each payment or instruction and its reflexive payoff', () => {
    const trigger = (name, re) => compileAbilities(card(name, 'ai')).find(a => re.test(a.raw || ''));
    expect(solePayGateShape(trigger('Electro, Assaulting Battery', /pay \{X\}/))).toMatchObject({ reflexive: true, gate: { manaCost: '{X}' } });
    expect(solePayGateShape(trigger('Leyline Tyrant', /any amount/))).toMatchObject({ reflexive: true, gate: { anyAmountOf: 'R' } });
    expect(solePayGateShape(trigger('Guide of Souls', /\{E\}\{E\}\{E\}/))).toMatchObject({ reflexive: true, gate: { energy: 3 },
      then: [{ kind: 'reflexive', effects: [{ kind: 'counter', amount: 2, counterType: '+1/+1' }, { kind: 'counter', counterType: 'flying' }, { kind: 'addTypeIt' }] }] });
    expect(soleMayGateShape(trigger('Generous Plunderer', /When you do/))).toMatchObject({ may: [{ kind: 'token' }, { kind: 'reflexive' }] });
    expect(soleMayGateShape(trigger('The Balrog of Moria', /When you do/))).toMatchObject({ may: [{ kind: 'exileTarget' }, { kind: 'reflexive' }] });
    for (const name of ['Electro, Assaulting Battery', 'Leyline Tyrant', 'Guide of Souls', 'Generous Plunderer', 'The Balrog of Moria'])
      expect(decisionServedTrigger(compileAbilities(card(name, 'ai')).find(a => /When you do/.test(a.raw || ''))), name).toBe(true);
    const ajani = compileAbilities(transformFace(card('Ajani, Nacatl Pariah // Ajani, Nacatl Avenger', 'ai'), 1)).find(a => /When you do/.test(a.raw || ''));
    expect(reflexiveOf(ajani)).toMatchObject({ interveningIf: { kind: 'boardTrigger', condition: 'colorPermanent', params: { color: 'red', other: true } } });
    expect(mandatoryReflexive(ajani)).toBe(true);
    const ascension = trigger('Earthbender Ascension', /When you do/);
    expect(reflexiveOf(ascension)).toMatchObject({ interveningIf: { kind: 'boardTrigger', condition: 'sourceCounters', params: { min: 4, counterType: 'quest' } } });
    expect(mandatoryReflexive(ascension)).toBe(true);
  });
});

describe('reflexive payoffs after a payment (EDHREC cluster 296)', () => {
  it.each(ENGINE)('%s: Electro leaves; its controller pays {X} = 3 and Electro deals 3 to an opponent', who => {
    const electro = card('Electro, Assaulting Battery', who);
    const s0 = board(who, { [who + 'Battlefield']: [electro, ...Array.from({ length: 3 }, () => card('Mountain', who))] });
    const s = kill(s0, who, electro);
    expect(lostBy(s0, s, who)).toBe(3);
    expect(s[who + 'Battlefield'].filter(c => /Mountain/.test(c.name) && c.tapped)).toHaveLength(3);
  });

  it.each(ENGINE)('%s: Leyline Tyrant dies; its controller pays its {R}{R} and it deals 2 to any target', who => {
    const tyrant = card('Leyline Tyrant', who);
    const s0 = board(who, { [who + 'Battlefield']: [tyrant], [who + 'ManaPool']: pool({ R: 2, G: 1 }) });
    const s = kill(s0, who, tyrant);
    expect(s[who + 'ManaPool']).toMatchObject({ R: 0, G: 1 });
    expect(lostBy(s0, s, who)).toBe(2);
  });

  it.each(ENGINE)('%s: Guide of Souls pays three energy: its attacker gets two +1/+1 counters, a flying counter, and becomes an Angel', who => {
    const foe = foeOf(who), guide = card('Guide of Souls', who), bears = card('Grizzly Bears', who, { attacking: true });
    const s0 = board(who, { [who + 'Battlefield']: [guide, bears], playerCounters: { [who]: { energy: 3 } }, currentPhase: 'declareAttackers' });
    const s = attack(s0, who, bears, foe);
    expect(on(s, bears.instanceId).counters).toMatchObject({ '+1/+1': 2, flying: 1 });
    expect(effectiveTypeLine(on(s, bears.instanceId), computeStatics(s))).toMatch(/Angel/);
    expect(s.playerCounters?.[who]?.energy || 0).toBe(0);
    // Without the energy, nothing is paid and nothing triggers.
    const t = attack({ ...s0, playerCounters: { [who]: { energy: 2 } } }, who, bears, foe);
    expect(on(t, bears.instanceId).counters['+1/+1'] || 0).toBe(0);
  });
});

describe('reflexive payoffs after an instruction (EDHREC cluster 296)', () => {
  it.each(ENGINE)("%s: Generous Plunderer's Treasure, then a tapped Treasure for an opponent", who => {
    const plunderer = card('Generous Plunderer', who);
    const s = drain(beginPhaseTriggers(board(who, { [who + 'Battlefield']: [plunderer], currentPhase: 'upkeep' }), 'upkeep', who));
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Treasure/.test(c.name))).toHaveLength(1);
    const given = SEATS.filter(seat => seat !== who).flatMap(seat => s[seat + 'Battlefield'].filter(c => c.isToken && /Treasure/.test(c.name)));
    expect(given).toHaveLength(1);
    expect(given[0].tapped).toBe(true);
  });

  it.each(ENGINE)("%s: The Balrog of Moria dies; exiled, it exiles each opponent's best creature", who => {
    const balrog = card('The Balrog of Moria', who);
    const foes = SEATS.filter(seat => seat !== who);
    const s0 = board(who, { [who + 'Battlefield']: [balrog], ...Object.fromEntries(foes.map(f => [f + 'Battlefield', [card('Hill Giant', f)]])) });
    const s = kill(s0, who, balrog);
    expect(s[who + 'Exile'].map(c => c.name)).toContain('The Balrog of Moria');
    for (const f of foes) expect(s[f + 'Exile'].map(c => c.name)).toContain('Hill Giant');
  });

  it.each(ENGINE)("%s: Ajani's 0 makes a Cat Warrior; with a red permanent it deals damage equal to the creatures its controller controls", who => {
    const ajani = transformFace(card('Ajani, Nacatl Pariah // Ajani, Nacatl Avenger', who, { counters: { loyalty: 3 } }), 1);
    const giant = card('Hill Giant', who);
    const zero = compileAbilities(ajani).find(a => /When you do/.test(a.raw || ''));
    const s0 = board(who, { [who + 'Battlefield']: [ajani, giant] });
    const s = drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: ajani.instanceId, abilityId: zero.id }));
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Cat Warrior/.test(c.name))).toHaveLength(1);
    expect(lostBy(s0, s, who) + SEATS.filter(seat => seat !== who).flatMap(seat => s[seat + 'Graveyard']).length).toBeGreaterThan(0);
    const t0 = board(who, { [who + 'Battlefield']: [ajani, card('Grizzly Bears', who)] });
    const t = drain(act(t0, who, { type: 'ACTIVATE_ABILITY', cardId: ajani.instanceId, abilityId: zero.id }));
    expect(lostBy(t0, t, who)).toBe(0);
  });

  it.each(ENGINE)("%s: Earthbender Ascension's fourth quest counter puts a +1/+1 counter on a creature, which gains trample", who => {
    const ascension = card('Earthbender Ascension', who, { counters: { quest: 3 } }), bears = card('Grizzly Bears', who), forest = card('Forest', who);
    const s0 = board(who, { [who + 'Battlefield']: [ascension, bears], [who + 'Hand']: [forest] });
    const s = drain(act(s0, who, { type: 'PLAY_LAND', cardId: forest.instanceId }));
    expect(on(s, ascension.instanceId).counters.quest).toBe(4);
    expect(on(s, bears.instanceId).counters['+1/+1']).toBe(1);
    const low = card('Earthbender Ascension', who, { counters: { quest: 1 } }), forest2 = card('Forest', who);
    const t = drain(act(board(who, { [who + 'Battlefield']: [low, bears], [who + 'Hand']: [forest2] }), who, { type: 'PLAY_LAND', cardId: forest2.instanceId }));
    expect(on(t, bears.instanceId).counters['+1/+1'] || 0).toBe(0);
  });
});

describe('the human answers (EDHREC cluster 296)', () => {
  it("is asked how much X Electro's leave trigger pays, then aims the damage", () => {
    const electro = card('Electro, Assaulting Battery', 'player');
    const s0 = human(board('player', { playerBattlefield: [electro, ...Array.from({ length: 3 }, () => card('Mountain', 'player'))] }), 'player');
    const asked = kill(s0, 'player', electro);
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'reflexivePayment', labels: ['Pay {3} (X = 3)', 'Pay {2} (X = 2)', 'Pay {1} (X = 1)', 'Decline'] });
    const paid = answerResolutionChoice(asked, 1);
    expect(paid.playerBattlefield.filter(c => /Mountain/.test(c.name) && c.tapped)).toHaveLength(2);
    expect(paid.stack.at(-1).card.name).toMatch(/Reflexive Trigger/);
    // The reflexive ability asks which player; AI2 takes the 2.
    const asking = drain(paid);
    expect(asking.pendingPlayerChoice).toMatchObject({ who: 'player', purpose: 'damage' });
    const done = drain(resumeRequest(asking, asking.pendingPlayerChoice, 'ai2', {}).state);
    expect(done.ai2Life).toBe(s0.ai2Life - 2);
  });

  it('declines Guide of Souls\' energy: nothing is paid and nothing triggers', () => {
    const guide = card('Guide of Souls', 'player'), bears = card('Grizzly Bears', 'player', { attacking: true });
    const s0 = human(board('player', { playerBattlefield: [guide, bears], playerCounters: { player: { energy: 3 } }, currentPhase: 'declareAttackers' }), 'player');
    const asked = attack(s0, 'player', bears, 'ai');
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'reflexivePayment', labels: ['Pay {E}{E}{E}', 'Decline'] });
    const declined = drain(answerResolutionChoice(asked, 1));
    expect(declined.playerCounters.player.energy).toBe(3);
    expect(declined.stack).toHaveLength(0);
  });
});
