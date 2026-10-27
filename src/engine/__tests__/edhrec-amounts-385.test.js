// EDHREC cluster 385 — counted and conditional amounts, and colour-keyed
// targets: damage counted by Goblins to a player or planeswalker (Goblin War
// Strike, at a planeswalker too), metalcraft's larger amount on its own line
// (Galvanic Blast), a
// multicolored creature's double strike (Psychotic Fury), a creature turned
// blue and untapped (Cerulean Wisps), a creature removed from combat
// (Labyrinth of Skophos) and every graveyard exiled for Spirits (Kaya, Geist
// Hunter's −6) — and her −2's token doubler, for the turn only. Real Scryfall
// text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-amounts-385.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, activatableAbilities } from '../abilities';
import { applyMutations } from '../mutations';
import { clearCleanupEffects } from '../../services/gameEngine';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { hasKeywordWithStatics } from '../../services/rules';
import { cardColors } from '../colors';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_am_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const view = (s, who, a) => [viewFor(s, who), swapAction(a, who, 'ai')];
const act = (s, who, a) => drain(fromView(applyAiAction(...view(s, who, a)).state, who));
const valid = (s, who, a) => validateAiAction(...view(s, who, a)).ok;
const cast = (s, who, spell, extra = {}) => act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const library = (who, n = 4) => Array.from({ length: n }, () => card('Island', who));

describe('counted and conditional amounts (EDHREC cluster 385)', () => {
  it.each(ENGINE)("%s: Goblin War Strike deals the number of its caster's Goblins to a target player", who => {
    const [foe] = foesOf(who);
    const s = board(who, { [who + 'Battlefield']: [card('Goblin Guide', who), card('Goblin Guide', who), card('Goblin Guide', who)], [who + 'ManaPool']: pool({ R: 1 }) });
    expect(cast(s, who, card('Goblin War Strike', who), { targetCardId: foe })[foe + 'Life']).toBe(37);
  });

  it.each(ENGINE)("%s: Goblin War Strike burns a planeswalker's loyalty and refuses a creature", who => {
    const [foe] = foesOf(who);
    const kaya = card('Kaya, Geist Hunter', foe, { counters: { loyalty: 7 } }), bears = card('Grizzly Bears', foe);
    const s = board(who, { [who + 'Battlefield']: [card('Goblin Guide', who), card('Goblin Guide', who), card('Goblin Guide', who)], [foe + 'Battlefield']: [kaya, bears], [who + 'ManaPool']: pool({ R: 1 }) });
    const strike = card('Goblin War Strike', who);
    expect(valid({ ...s, [who + 'Hand']: [strike] }, who, { type: 'CAST_SPELL', cardId: strike.instanceId, targetCardId: bears.instanceId })).toBe(false);
    const done = cast(s, who, card('Goblin War Strike', who), { targetCardId: kaya.instanceId });
    expect(live(done, kaya)?.counters?.loyalty).toBe(4);
    expect(done[foe + 'Life']).toBe(40);
  });

  it.each(ENGINE)('%s: Galvanic Blast deals 2, or 4 with metalcraft', who => {
    const [foe] = foesOf(who);
    const base = board(who, { [who + 'ManaPool']: pool({ R: 1 }) });
    expect(cast(base, who, card('Galvanic Blast', who), { targetCardId: foe })[foe + 'Life']).toBe(38);
    const metal = { ...base, [who + 'Battlefield']: [card('Sol Ring', who), card('Sol Ring', who), card('Sol Ring', who)] };
    expect(cast(metal, who, card('Galvanic Blast', who), { targetCardId: foe })[foe + 'Life']).toBe(36);
  });

  it.each(ENGINE)('%s: Psychotic Fury gives a multicolored creature double strike and refuses a mono-coloured one', who => {
    const guildmage = card('Boros Guildmage', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [guildmage, bears], [who + 'ManaPool']: pool({ R: 1, C: 1 }), [who + 'Library']: library(who) });
    const fury = card('Psychotic Fury', who);
    expect(valid({ ...s, [who + 'Hand']: [fury] }, who, { type: 'CAST_SPELL', cardId: fury.instanceId, targetCardId: bears.instanceId })).toBe(false);
    const done = cast(s, who, card('Psychotic Fury', who), { targetCardId: guildmage.instanceId });
    expect(hasKeywordWithStatics(live(done, guildmage), 'double strike', computeStatics(done))).toBe(true);
    expect(done[who + 'Hand']).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Cerulean Wisps turns a creature blue and untaps it', who => {
    const giant = card('Hill Giant', who, { tapped: true });
    const s = board(who, { [who + 'Battlefield']: [giant], [who + 'ManaPool']: pool({ U: 1 }), [who + 'Library']: library(who) });
    const done = cast(s, who, card('Cerulean Wisps', who), { targetCardId: giant.instanceId });
    expect([...cardColors(live(done, giant), computeStatics(done))]).toEqual(['blue']);
    expect(live(done, giant).tapped).toBe(false);
  });

  it.each(ENGINE)('%s: Labyrinth of Skophos removes an attacking creature from combat', who => {
    const [foe] = foesOf(who);
    const labyrinth = card('Labyrinth of Skophos', who), attacker = card('Hill Giant', foe, { attacking: true, attackingPlayer: who });
    const s = board(who, { activePlayer: foe, currentPhase: 'declareBlockers', blocksDeclared: true, priorityPlayer: who, [who + 'Battlefield']: [labyrinth], [foe + 'Battlefield']: [attacker], [who + 'ManaPool']: pool({ C: 4 }) });
    const ability = activatableAbilities(labyrinth, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'removeFromCombat');
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: labyrinth.instanceId, abilityId: ability.id, targetCardId: attacker.instanceId });
    expect(live(done, attacker).attacking).toBeFalsy();
  });

  it.each(ENGINE)("%s: Kaya, Geist Hunter's −6 exiles every graveyard and makes a Spirit for each card", who => {
    const [foe] = foesOf(who);
    const kaya = card('Kaya, Geist Hunter', who, { counters: { loyalty: 7 } });
    const s = board(who, { [who + 'Battlefield']: [kaya], [who + 'Graveyard']: library(who, 2), [foe + 'Graveyard']: library(foe, 3) });
    const ultimate = compileAbilities(kaya).filter(a => a.kind === 'loyalty').at(-1);
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: kaya.instanceId, abilityId: ultimate.id });
    expect(done[who + 'Graveyard']).toHaveLength(0);
    expect(done[foe + 'Graveyard']).toHaveLength(0);
    expect(done[who + 'Battlefield'].filter(c => c.isToken && /Spirit/.test(c.typeLine))).toHaveLength(5);
  });

  it.each(ENGINE)("%s: Kaya, Geist Hunter's −2 doubles its controller's tokens for the turn only", who => {
    const [foe] = foesOf(who);
    const kaya = card('Kaya, Geist Hunter', who, { counters: { loyalty: 4 } });
    const s = board(who, { [who + 'Battlefield']: [kaya] });
    const make = (st, seat) => applyMutations(st, [{ type: 'CREATE_TOKEN', controller: seat, amount: 1, name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: 1, toughness: 1, color: 'white' }], seat);
    const soldiers = (st, seat) => st[seat + 'Battlefield'].filter(c => c.isToken && /Soldier/.test(c.typeLine)).length;
    // Kaya on the battlefield doubles nothing by herself.
    expect(soldiers(make(s, who), who)).toBe(1);
    const minusTwo = compileAbilities(kaya).filter(a => a.kind === 'loyalty')[1];
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: kaya.instanceId, abilityId: minusTwo.id });
    expect(soldiers(make(done, who), who)).toBe(2);
    expect(soldiers(make(done, foe), foe)).toBe(1);
    expect(soldiers(make(clearCleanupEffects(done), who), who)).toBe(1);
  });
});
