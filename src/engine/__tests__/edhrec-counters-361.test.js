import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-counters-361.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { emitEvent } from '../events';
import { transformPermanent } from '../transform';
import { resolveCombatDamageStep } from '../combatDamage';
import { validateCosts, crewBonusOf, crewPowerOf } from '../abilityCosts';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name || c.name.startsWith(`${name} // `)), instanceId: `${owner}_ctr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const fire = (s, event) => drain(emitEvent(s, event, { forceStackTriggers: true }).state);
// `who` hits `foe` with an unblocked Grizzly Bears beside `extra`.
const swing = (who, foe, extra) => drain(resolveCombatDamageStep(board(who, { currentPhase: 'combatDamage', attackersDeclared: true,
  blocksDeclaredBy: Object.fromEntries(SEATS.map(s => [s, true])),
  [who + 'Battlefield']: [...extra, card('Grizzly Bears', who, { attacking: true, attackingPlayer: foe, tapped: true, blockedBy: [] })] })));
const library = (who, n = 5) => Array.from({ length: n }, () => card('Grizzly Bears', who));
const field = (s, who) => s[who + 'Battlefield'];
const live = (s, who, c) => field(s, who).find(x => x.instanceId === c.instanceId);
// `who` activates `source`'s ability (the first matching `pick`) through the engine seat's executor.
const activate = (s, who, source, pick, extra = {}) => {
  const ability = activatableAbilities(source, computeStatics(s)).find(pick) || compileAbilities(source).find(a => a.kind === 'mana' && pick(a));
  const action = { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, ...extra };
  return drain(fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who));
};

describe('the reads (EDHREC cluster 361)', () => {
  it('reads counter costs, the once-each-turn sorcery limit, the source-counter conditions and the Pilot', () => {
    const fain = compileAbilities(card('Fain, the Broker', 'ai')).filter(a => a.kind === 'activated');
    expect(fain[1].costs).toContainEqual({ kind: 'removeCounterFrom', filter: 'creature', amount: 1 });
    expect(compileAbilities(card("O'aka, Traveling Merchant", 'ai'))[0].costs).toContainEqual({ kind: 'removeCounterFrom', filter: 'nonland permanent', amount: 1 });
    expect(compileAbilities(card('Power Conduit', 'ai'))[0].costs).toContainEqual({ kind: 'removeCounterFrom', filter: 'permanent', amount: 1 });
    expect(compileAbilities(card('Shorikai, Genesis Engine', 'ai')).find(a => a.kind === 'activated').effects.at(-1))
      .toMatchObject({ kind: 'token', subtype: 'Pilot', power: 1, toughness: 1, rulesText: 'This token crews Vehicles as though its power were 2 greater.' });
    const spring = compileAbilities(card('Invigorating Hot Spring', 'ai')).find(a => a.kind === 'activated');
    expect(spring).toMatchObject({ timing: 'sorcery', activationLimit: 1 });
    const dawn = compileAbilities(card('Dawn of a New Age', 'ai')).find(a => a.kind === 'triggered');
    expect(dawn.effects.map(e => e.condition?.kind)).toEqual(['selfCountersAtLeast', 'sourceNoCounters']);
    const map = compileAbilities(card('Treasure Map', 'ai')).find(a => a.kind === 'activated');
    expect(map.effects.at(-1)).toMatchObject({ kind: 'conditional', condition: { kind: 'selfCountersAtLeast', counterType: 'landmark', min: 3 } });
    expect(map.effects.at(-1).then.map(e => e.kind)).toEqual(['removeAllOwnCounters', 'transformSelf', 'token']);
    expect(compileAbilities(card('Gemstone Mine', 'ai')).find(a => a.costs?.some(c => c.kind === 'removeCounter')).kind).toBe('mana');
    expect(crewBonusOf({ rulesText: 'This token crews Vehicles as though its power were 2 greater.' })).toBe(2);
    expect(crewBonusOf({ rulesText: 'This token crews Vehicles as though its power were 2 greater.' }, true)).toBe(0);
    expect(crewBonusOf({ rulesText: 'This token saddles Mounts and crews Vehicles as though its power were 2 greater.' }, true)).toBe(2);
  });
});

describe('counters as costs (EDHREC cluster 361)', () => {
  it.each(ENGINE)("%s: Fain removes a counter from its controller's creature for a Treasure; O'aka refuses a land's counter", who => {
    const fain = card('Fain, the Broker', who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 2 } });
    const s = board(who, { [who + 'Battlefield']: [fain, bears], [who + 'Library']: library(who) });
    const done = activate(s, who, fain, a => a.effects?.[0]?.kind === 'token' && a.effects[0].subtype === 'Treasure');
    expect(live(done, who, bears).counters['+1/+1']).toBe(1);
    expect(field(done, who).some(c => /Treasure/.test(c.name))).toBe(true);
    const bare = board(who, { [who + 'Battlefield']: [fain, card('Grizzly Bears', who)] });
    const treasure = compileAbilities(fain).filter(a => a.kind === 'activated')[1];
    expect(validateCosts(treasure, fain, bare, who).ok).toBe(false);
    const oaka = card("O'aka, Traveling Merchant", who), mine = card('Gemstone Mine', who, { counters: { mining: 3 } });
    const draw = compileAbilities(oaka)[0];
    expect(validateCosts(draw, oaka, board(who, { [who + 'Battlefield']: [oaka, mine] }), who).ok).toBe(false);
    const dawn = card('Dawn of a New Age', who, { counters: { hope: 2 } });
    const t = board(who, { [who + 'Battlefield']: [oaka, mine, dawn], [who + 'Library']: library(who) });
    const drew = activate(t, who, oaka, a => a.effects?.[0]?.kind === 'draw');
    expect(live(drew, who, dawn).counters.hope).toBe(1);
    expect(live(drew, who, mine).counters.mining).toBe(3);
    expect(drew[who + 'Hand'].length).toBe((t[who + 'Hand'] || []).length + 1);
  });

  it.each(ENGINE)('%s: Invigorating Hot Spring moves a +1/+1 counter once each turn, as a sorcery', who => {
    const spring = card('Invigorating Hot Spring', who, { counters: { '+1/+1': 3 } }), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [spring, bears] });
    const ability = compileAbilities(spring).find(a => a.kind === 'activated');
    const once = activate(s, who, spring, a => a.id === ability.id, { targetCardId: bears.instanceId });
    expect(live(once, who, bears).counters['+1/+1']).toBe(1);
    expect(live(once, who, spring).counters['+1/+1']).toBe(2);
    const action = { type: 'ACTIVATE_ABILITY', cardId: spring.instanceId, abilityId: ability.id, targetCardId: bears.instanceId };
    const twice = drain(fromView(applyAiAction(viewFor(once, who), swapAction(action, who, 'ai')).state, who));
    expect(live(twice, who, bears).counters['+1/+1']).toBe(1);
    expect(live(twice, who, spring).counters['+1/+1']).toBe(2);
    const combat = { ...s, currentPhase: 'declareAttackers' };
    const instant = drain(fromView(applyAiAction(viewFor(combat, who), swapAction(action, who, 'ai')).state, who));
    expect(live(instant, who, bears).counters['+1/+1'] || 0).toBe(0);
  });
});

describe('counters read as the instruction resolves (EDHREC cluster 361)', () => {
  it.each(ENGINE)('%s: Dawn of a New Age draws while it has hope; the last counter also sacrifices it for 4 life; none left sacrifices it without a draw', who => {
    const run = hope => {
      const dawn = card('Dawn of a New Age', who, { counters: { hope } });
      const s = board(who, { currentPhase: 'end', [who + 'Battlefield']: [dawn], [who + 'Library']: library(who), [who + 'Hand']: [], [who + 'Life']: 40 });
      const done = fire(s, { type: 'endStep', controller: who });
      return { hand: done[who + 'Hand'].length, life: done[who + 'Life'], dawn: live(done, who, dawn) };
    };
    expect(run(2)).toMatchObject({ hand: 1, life: 40, dawn: { counters: { hope: 1 } } });
    expect(run(1)).toMatchObject({ hand: 1, life: 44, dawn: undefined });
    expect(run(0)).toMatchObject({ hand: 0, life: 44, dawn: undefined });
  });

  it.each(ENGINE)('%s: Reckoner Bankbuster draws; its last charge counter also makes a Treasure and a Pilot, which crews as though its power were 2 greater', who => {
    const bank = card('Reckoner Bankbuster', who, { counters: { charge: 1 } });
    const s = board(who, { [who + 'Battlefield']: [bank], [who + 'Library']: library(who), [who + 'ManaPool']: pool({ C: 2 }) });
    const done = activate(s, who, bank, a => a.effects?.[0]?.kind === 'draw');
    expect(done[who + 'Hand'].length).toBe((s[who + 'Hand'] || []).length + 1);
    const pilot = field(done, who).find(c => /Pilot/.test(c.name));
    expect(field(done, who).some(c => /Treasure/.test(c.name))).toBe(true);
    expect(pilot).toBeTruthy();
    const fresh = card('Reckoner Bankbuster', who, { counters: { charge: 3 } });
    const kept = activate(board(who, { [who + 'Battlefield']: [fresh], [who + 'Library']: library(who), [who + 'ManaPool']: pool({ C: 2 }) }), who, fresh, a => a.effects?.[0]?.kind === 'draw');
    expect(live(kept, who, fresh).counters.charge).toBe(2);
    expect(field(kept, who).some(c => /Pilot|Treasure/.test(c.name))).toBe(false);
    const vehicle = card('Reckoner Bankbuster', who), crew = compileAbilities(vehicle).find(a => a.keyword === 'crew');
    const live1 = { ...pilot, tapped: false, summoningSickness: false };
    expect(crewPowerOf(done, live1, crew.costs.find(c => c.kind === 'crew'))).toBe(3);
    expect(validateCosts(crew, vehicle, board(who, { [who + 'Battlefield']: [vehicle, live1] }), who).ok).toBe(true);
    expect(validateCosts(crew, vehicle, board(who, { [who + 'Battlefield']: [vehicle, card('Grizzly Bears', who)] }), who).ok).toBe(false);
  });

  it.each(ENGINE)('%s: Treasure Map transforms on its third landmark counter and makes three Treasures', who => {
    const map = card('Treasure Map', who, { counters: { landmark: 2 } });
    const s = board(who, { [who + 'Battlefield']: [map], [who + 'Library']: library(who), [who + 'ManaPool']: pool({ C: 1 }) });
    const done = activate(s, who, map, a => a.effects?.some(e => e.kind === 'scry'));
    const after = live(done, who, map);
    expect(after.transformFaceIndex).toBe(1);
    expect(after.name).toBe('Treasure Cove');
    expect(after.counters.landmark || 0).toBe(0);
    expect(field(done, who).filter(c => /Treasure/.test(c.name) && c.instanceId !== map.instanceId).length).toBe(3);
    const first = card('Treasure Map', who);
    const one = activate(board(who, { [who + 'Battlefield']: [first], [who + 'Library']: library(who), [who + 'ManaPool']: pool({ C: 1 }) }), who, first, a => a.effects?.some(e => e.kind === 'scry'));
    expect(live(one, who, first)).toMatchObject({ counters: { landmark: 1 } });
    expect(live(one, who, first).transformFaceIndex ?? 0).toBe(0);
  });

  it.each(ENGINE)("%s: Edgar Markov's Coffin makes a Vampire and transforms back into Edgar on its third bloodline counter", who => {
    const coffin = transformPermanent(card('Edgar, Charmed Groom', who, { counters: { bloodline: 2 } }));
    expect(coffin.name).toBe("Edgar Markov's Coffin");
    const s = board(who, { currentPhase: 'upkeep', [who + 'Battlefield']: [coffin] });
    const done = fire(s, { type: 'upkeep', controller: who });
    const edgar = live(done, who, coffin);
    expect(edgar.name).toMatch(/^Edgar, Charmed Groom/);
    expect(edgar.transformFaceIndex).toBe(0);
    expect(edgar.counters.bloodline || 0).toBe(0);
    expect(field(done, who).filter(c => /Vampire/.test(c.name)).length).toBe(1);
    const early = transformPermanent(card('Edgar, Charmed Groom', who));
    const once = fire(board(who, { currentPhase: 'upkeep', [who + 'Battlefield']: [early] }), { type: 'upkeep', controller: who });
    expect(live(once, who, early)).toMatchObject({ name: "Edgar Markov's Coffin", counters: { bloodline: 1 } });
  });

  it.each(ENGINE)('%s: Strixhaven Stadium makes the damaged opponent lose on its tenth point counter', who => {
    const foe = foeOf(who), stadium = card('Strixhaven Stadium', who, { counters: { point: 9 } });
    const done = swing(who, foe, [stadium]);
    expect(done.seats[foe].eliminated).toBeTruthy();
    expect(live(done, who, stadium).counters.point || 0).toBe(0);
    const early = card('Strixhaven Stadium', who, { counters: { point: 3 } });
    const once = swing(who, foe, [early]);
    expect(once.seats[foe].eliminated).toBeFalsy();
    expect(live(once, who, early).counters.point).toBe(4);
  });

  it.each(ENGINE)('%s: Gemstone Mine taps for any colour off a mining counter, and is sacrificed with its last', who => {
    const mine = card('Gemstone Mine', who, { counters: { mining: 1 } });
    const s = board(who, { [who + 'Battlefield']: [mine] });
    const done = activate(s, who, mine, a => a.kind === 'mana', { manaColors: 'G' });
    expect(done[who + 'ManaPool'].G).toBe(1);
    expect(live(done, who, mine)).toBeUndefined();
    expect(done[who + 'Graveyard'].some(c => c.name === 'Gemstone Mine')).toBe(true);
    const full = card('Gemstone Mine', who, { counters: { mining: 3 } });
    const kept = activate(board(who, { [who + 'Battlefield']: [full] }), who, full, a => a.kind === 'mana', { manaColors: 'U' });
    expect(kept[who + 'ManaPool'].U).toBe(1);
    expect(live(kept, who, full).counters.mining).toBe(2);
  });
});
