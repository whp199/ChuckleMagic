// EDHREC cluster 381 — doubles and twice: every kind of counter on a target
// (Vorel of the Hull Clade, Aetheric Amplifier) or on a player, one kind on the
// permanent itself (The Millennium Calendar), unspent mana (Doubling Cube),
// "twice the number of …" (Surgehacker Mech), "twice X" counters with affinity
// for Foods (Banquet Guests), affinity for tokens (Junk Winder) and Neriv,
// Heart of the Storm's damage. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-doubles-381.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, activatableAbilities, toMutations, modalMutations } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { replaceDamageAmount } from '../replacements';
import { normalizeCounters } from '../../services/rules';
import { turnOrdinal } from '../phases';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_db_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const count = (c, kind = '+1/+1') => Number(normalizeCounters(c || {})[kind] || 0);
const food = (who) => ({ instanceId: `${who}_food_${++seq}`, owner: who, name: 'Food Token', typeLine: 'Token Artifact — Food', isToken: true,
  rulesText: '{2}, {T}, Sacrifice this token: You gain 3 life.', keywords: [], counters: {}, enteredAt: seq, tapped: false });

describe('doubles and twice (EDHREC cluster 381)', () => {
  it.each(ENGINE)('%s: Vorel doubles every kind of counter on its target', who => {
    const vorel = card('Vorel of the Hull Clade', who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 2, shield: 1 } });
    const s = board(who, { [who + 'Battlefield']: [vorel, bears], [who + 'ManaPool']: pool({ G: 1, U: 1 }) });
    const ability = activatableAbilities(vorel, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'doubleCounters');
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: vorel.instanceId, abilityId: ability.id, targetCardId: bears.instanceId });
    expect(count(live(done, bears))).toBe(4);
    expect(count(live(done, bears), 'shield')).toBe(2);
  });

  it.each(ENGINE)("%s: Aetheric Amplifier's modes double a permanent's counters or its controller's own, at sorcery speed", who => {
    const amp = card('Aetheric Amplifier', who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 3 } });
    const s = board(who, { [who + 'Battlefield']: [amp, bears], playerCounters: { [who]: { energy: 3, experience: 1 } } });
    const modal = compileAbilities(amp).find(a => a.modes?.length === 2);
    expect(modal.timing).toBe('sorcery');
    const ctx = { state: s, controller: who, sourceCard: amp };
    expect(applyMutations(s, modalMutations(modal, [0], { ...ctx, targetId: bears.instanceId }), who)[who + 'Battlefield']
      .find(c => c.instanceId === bears.instanceId).counters['+1/+1']).toBe(6);
    expect(applyMutations(s, modalMutations(modal, [1], ctx), who).playerCounters[who]).toMatchObject({ energy: 6, experience: 2 });
  });

  it.each(ENGINE)("%s: The Millennium Calendar doubles its own time counters", who => {
    const calendar = card('The Millennium Calendar', who, { counters: { time: 5 } });
    const s = board(who, { [who + 'Battlefield']: [calendar], [who + 'ManaPool']: pool({ C: 2 }) });
    const ability = activatableAbilities(calendar, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'doubleCounters');
    expect(count(live(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: calendar.instanceId, abilityId: ability.id }), calendar), 'time')).toBe(10);
  });

  it.each(ENGINE)('%s: Doubling Cube doubles each type of unspent mana', who => {
    const cube = card('Doubling Cube', who);
    const s = board(who, { [who + 'Battlefield']: [cube], [who + 'ManaPool']: pool({ R: 2, G: 1 }) });
    const [ability] = compileAbilities(cube).filter(a => a.effects?.[0]?.kind === 'doubleManaPool');
    const after = applyMutations(s, toMutations(ability, { state: s, controller: who, sourceCard: cube }), who);
    expect(after[who + 'ManaPool']).toMatchObject({ R: 4, G: 2 });
  });

  it.each(ENGINE)("%s: Surgehacker Mech deals twice the number of its controller's Vehicles to an opponent's creature", who => {
    const [foe] = foesOf(who);
    const hit = vehicles => {
      const mech = card('Surgehacker Mech', who), giant = card('Hill Giant', foe, { toughness: '5' });
      const extra = Array.from({ length: vehicles - 1 }, () => card("Smuggler's Copter", who));
      const s = board(who, { [who + 'Battlefield']: [mech, ...extra], [foe + 'Battlefield']: [giant] });
      const done = drain(emitEvent(s, { type: 'etb', controller: who, subject: mech }, { forceStackTriggers: true }).state);
      return live(done, giant)?.damageMarked || 0;
    };
    expect(hit(1)).toBe(2);
    expect(hit(2)).toBe(4);
  });

  it.each(ENGINE)('%s: Banquet Guests costs {1} less for each Food and enters with twice X counters', who => {
    const guests = card('Banquet Guests', who);
    const s = board(who, { [who + 'Hand']: [guests], [who + 'Battlefield']: [food(who), food(who)], [who + 'ManaPool']: pool({ G: 1, W: 1 }) });
    const done = act(s, who, { type: 'CAST_SPELL', cardId: guests.instanceId, xValue: 2 });
    expect(count(live(done, guests))).toBe(4);
  });

  it.each(ENGINE)('%s: Junk Winder costs {1} less for each token its controller controls', who => {
    const winder = card('Junk Winder', who);
    const tokens = Array.from({ length: 5 }, () => food(who));
    const s = board(who, { [who + 'Hand']: [winder], [who + 'Battlefield']: tokens, [who + 'ManaPool']: pool({ U: 2 }) });
    expect(live(act(s, who, { type: 'CAST_SPELL', cardId: winder.instanceId }), winder)).toBeTruthy();
  });

  it.each(ENGINE)("%s: Neriv doubles the damage its controller's creatures that entered this turn deal", who => {
    const [foe] = foesOf(who);
    const s = board(who, { [who + 'Battlefield']: [card('Neriv, Heart of the Storm', who)] });
    const fresh = card('Hill Giant', who, { enteredTurn: turnOrdinal(s) }), old = card('Hill Giant', who, { enteredTurn: turnOrdinal(s) - 1 });
    const theirs = card('Hill Giant', foe, { enteredTurn: turnOrdinal(s) });
    const amount = src => replaceDamageAmount(s, { amount: 3, sourceCard: src, sourceSide: src.owner, targetKind: 'player', targetSide: foe === src.owner ? who : foe, isCombat: true }).amount;
    expect(amount(fresh)).toBe(6);
    expect(amount(old)).toBe(3);
    expect(amount(theirs)).toBe(3);
  });
});
