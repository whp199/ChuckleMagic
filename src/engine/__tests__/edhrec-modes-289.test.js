import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-modes-289.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, soleModalClause } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { findPermanent } from '../seats';
import { effectiveStats, computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_md_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget && !n.pendingKeepSacrifice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const cast = (s, who, c, extra = {}) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));
const tokens = (s, who, re) => s[who + 'Battlefield'].filter(c => c.isToken && re.test(`${c.name} ${c.typeLine}`));
const modesOf = name => {
  const c = card(name, 'ai');
  const modal = soleModalClause(c) || compileAbilities(c).find(a => a.modes);
  return modal.modes.map(m => m.effects.map(e => e.kind).join('+'));
};
// A modal trigger on the stack, its modes chosen as a player would.
const choose = (s, modes, extra = {}) => ({ ...s, stack: [...s.stack.slice(0, -1), { ...s.stack.at(-1), chosenModes: modes, ...extra }] });

describe('the reads (EDHREC cluster 289)', () => {
  it('reads every mode', () => {
    expect(modesOf("Umezawa's Jitte")).toEqual(['pumpHost', 'pump', 'life']);
    expect(modesOf('Tiller Engine')).toEqual(['untapSubject', 'tapTarget']);
    expect(modesOf('Pick Your Poison')).toEqual(['keepSacrifice', 'keepSacrifice', 'keepSacrifice']);
    expect(modesOf('Heartless Act')).toEqual(['destroy', 'removeCountersTarget']);
    expect(modesOf('Glissa Sunslayer')).toEqual(['draw+life', 'destroy', 'removeCountersTarget']);
    expect(modesOf('The Spear of Leonidas')).toEqual(['grantKeywordsIt', 'token', 'discard+draw']);
    expect(modesOf('Oltec Matterweaver')).toEqual(['token', 'tokenCopyOfTarget']);
    expect(modesOf("Tifa's Limit Break")).toEqual(['pump', 'doublePower', 'doublePower']);
    for (const name of ['Pick Your Poison', 'Heartless Act', "Tifa's Limit Break"]) expect(soleModalClause(card(name, 'ai')), name).toBeTruthy();
  });
});

describe('modal spells (EDHREC cluster 289)', () => {
  it.each(ENGINE)("%s: Pick Your Poison's flyer, Heartless Act's counters, Tifa's Limit Break", who => {
    const foe = foeOf(who), angel = card('Serra Angel', foe), bears = card('Grizzly Bears', foe), poison = card('Pick Your Poison', who);
    const p = cast(board(who, { [who + 'Hand']: [poison], [who + 'ManaPool']: pool({ G: 1 }), [foe + 'Battlefield']: [angel, bears] }), who, poison, { chosenModes: [2] });
    expect(on(p, angel.instanceId)).toBeFalsy();
    expect(on(p, bears.instanceId)).toBeTruthy();
    // Heartless Act: three counters off an opponent's creature, its shield first.
    const giant = card('Hill Giant', foe, { counters: { '+1/+1': 3, shield: 1 } }), act1 = card('Heartless Act', who);
    const h = cast(board(who, { [who + 'Hand']: [act1], [who + 'ManaPool']: pool({ B: 1, C: 1 }), [foe + 'Battlefield']: [giant] }), who, act1, { chosenModes: [1], targetCardIds: [giant.instanceId] });
    expect(on(h, giant.instanceId).counters).toEqual({ '+1/+1': 1 });
    // Its other mode: a creature with no counters is destroyed.
    const plain = card('Hill Giant', foe), act2 = card('Heartless Act', who);
    const d = cast(board(who, { [who + 'Hand']: [act2], [who + 'ManaPool']: pool({ B: 1, C: 1 }), [foe + 'Battlefield']: [plain] }), who, act2, { chosenModes: [0], targetCardIds: [plain.instanceId] });
    expect(on(d, plain.instanceId)).toBeFalsy();
    // Tifa's Limit Break: Meteor Strikes doubles, Final Heaven triples.
    const mine = card('Grizzly Bears', who), tifa = card("Tifa's Limit Break", who);
    const two = cast(board(who, { [who + 'Hand']: [tifa], [who + 'ManaPool']: pool({ G: 1, C: 2 }), [who + 'Battlefield']: [mine] }), who, tifa, { chosenModes: [1], targetCardIds: [mine.instanceId] });
    expect(effectiveStats(two, on(two, mine.instanceId))).toMatchObject({ power: 4, toughness: 4 });
    const tifa2 = card("Tifa's Limit Break", who);
    const three = cast(board(who, { [who + 'Hand']: [tifa2], [who + 'ManaPool']: pool({ G: 2, C: 6 }), [who + 'Battlefield']: [mine] }), who, tifa2, { chosenModes: [2], targetCardIds: [mine.instanceId] });
    expect(effectiveStats(three, on(three, mine.instanceId))).toMatchObject({ power: 6, toughness: 6 });
  });
});

describe('modal abilities (EDHREC cluster 289)', () => {
  it.each(ENGINE)("%s: Umezawa's Jitte pumps its creature; Tiller Engine untaps the land", who => {
    const bears = card('Grizzly Bears', who), jitte = card("Umezawa's Jitte", who, { attachedTo: bears.instanceId, counters: { charge: 2 } });
    const ability = compileAbilities(jitte).find(a => a.kind === 'activated' && a.modes);
    const j = drain(act(board(who, { [who + 'Battlefield']: [bears, jitte] }), who, { type: 'ACTIVATE_ABILITY', cardId: jitte.instanceId, abilityId: ability.id }));
    expect(effectiveStats(j, on(j, bears.instanceId))).toMatchObject({ power: 4, toughness: 4 });
    expect(on(j, jitte.instanceId).counters.charge).toBe(1);
    // Tiller Engine: a land entering tapped is untapped by the first mode.
    const engine = card('Tiller Engine', who), gate = card('Simic Guildgate', who);
    const t0 = board(who, { [who + 'Battlefield']: [engine], [who + 'Hand']: [gate] });
    const t1 = drain(act(t0, who, { type: 'PLAY_LAND', cardId: gate.instanceId }));
    expect(on(t1, gate.instanceId)).toMatchObject({ tapped: false });
    expect(t1.logHistory.some(l => /Tiller Engine/.test(l))).toBe(true);
  });

  it.each(ENGINE)('%s: The Spear of Leonidas, Glissa Sunslayer and Oltec Matterweaver, each mode as chosen', who => {
    const foe = foeOf(who), giant = card('Hill Giant', who), spear = card('The Spear of Leonidas', who, { attachedTo: giant.instanceId });
    const s0 = { ...board(who, { [who + 'Battlefield']: [giant, spear] }), currentPhase: 'declareAttackers' };
    const declared = act(s0, who, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: giant.instanceId, target: foe }] });
    // Bull Rush: the attacking creature gains double strike.
    const rush = drain(choose(declared, [0]));
    expect(hasKeywordWithStatics(on(rush, giant.instanceId), 'double strike', computeStatics(rush))).toBe(true);
    // Summon: Phobos, a legendary 3/2 Horse.
    const summoned = drain(choose(declared, [1]));
    const phobos = tokens(summoned, who, /Phobos/)[0];
    expect(phobos).toMatchObject({ name: 'Phobos', power: 3, toughness: 2 });
    expect(phobos.typeLine).toMatch(/Legendary/);
    // Glissa: three counters off the opponent's planeswalker.
    const glissa = card('Glissa Sunslayer', who), walker = card('Liliana of the Veil', foe, { counters: { loyalty: 5 } });
    const g0 = emitEvent(board(who, { [who + 'Battlefield']: [glissa], [foe + 'Battlefield']: [walker] }), { type: 'combatDamageToPlayer', controller: who, subject: glissa, payload: { defender: foe, damage: 3 } }, { forceStackTriggers: true }).state;
    const g1 = drain(choose(g0, [2], { targetCardIds: [walker.instanceId] }));
    expect(on(g1, walker.instanceId).counters.loyalty).toBe(2);
    // Oltec Matterweaver: a creature spell; the second mode copies an artifact token.
    const oltec = card('Oltec Matterweaver', who), treasure = { instanceId: `${who}_tr_${++seq}`, owner: who, name: 'Treasure', typeLine: 'Token Artifact — Treasure', isToken: true, rulesText: '{T}, Sacrifice this token: Add one mana of any color.', counters: {}, enteredAt: seq };
    const bears = card('Grizzly Bears', who);
    const o0 = act(board(who, { [who + 'Battlefield']: [oltec, treasure], [who + 'Hand']: [bears], [who + 'ManaPool']: pool({ G: 1, C: 1 }) }), who, { type: 'CAST_SPELL', cardId: bears.instanceId });
    const o1 = drain(choose(o0, [1], { targetCardIds: [treasure.instanceId] }));
    expect(tokens(o1, who, /Treasure/)).toHaveLength(2);
  });

  it.each(ENGINE)("%s: the same reads elsewhere — Worldwalker Helm's artifact-token copy, Kiora's Scion of the Deep", who => {
    const foe = foeOf(who), helm = card('Worldwalker Helm', who), treasure = { instanceId: `${who}_tr_${++seq}`, owner: who, name: 'Treasure', typeLine: 'Token Artifact — Treasure', isToken: true, rulesText: '{T}, Sacrifice this token: Add one mana of any color.', counters: {}, enteredAt: seq };
    const copy = compileAbilities(helm).find(a => a.kind === 'activated' && a.effects?.[0]?.kind === 'tokenCopyOfTarget');
    const h = drain(act(board(who, { [who + 'Battlefield']: [helm, treasure], [who + 'ManaPool']: pool({ U: 1, C: 1 }) }), who, { type: 'ACTIVATE_ABILITY', cardId: helm.instanceId, abilityId: copy.id, targetCardId: treasure.instanceId }));
    expect(tokens(h, who, /Treasure/).length).toBeGreaterThanOrEqual(2);
    // Kiora: with seven cards in the graveyard, her attack makes the 8/8 legendary Octopus.
    const kiora = card('Kiora, the Rising Tide', who);
    const k0 = { ...board(who, { [who + 'Battlefield']: [kiora], [who + 'Graveyard']: Array.from({ length: 7 }, () => card('Island', who)) }), currentPhase: 'declareAttackers' };
    const k1 = drain(act(k0, who, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: kiora.instanceId, target: foe }] }));
    const scion = tokens(k1, who, /Scion of the Deep/)[0];
    expect(scion).toMatchObject({ name: 'Scion of the Deep', power: 8, toughness: 8 });
    expect(scion.typeLine).toMatch(/Legendary/);
  });
});
