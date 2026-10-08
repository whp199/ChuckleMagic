// EDHREC cluster 404 — sweeps and riders: a creature's power dealt to each
// other creature, and cast from a graveyard a new hand of four (Nibelheim
// Aflame); a larger mint for a tougher creature sacrificed (Witch's Oven); a
// land's controller exiling the top two cards of their library while its
// watcher draws two (Sire of Stagnation); and an instant or sorcery returned
// at random from the graveyard (Exalted Flamer of Tzeentch). Real Scryfall
// text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-sweeps-riders-404.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_sr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const engineFoe = who => foesOf(who).find(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const library = (owner, n = 6) => Array.from({ length: n }, () => card('Island', owner));
const has = (s, seat, zone, c) => (s[seat + zone] || []).some(x => x.instanceId === c.instanceId);
const lifeOf = (s, seats) => seats.reduce((n, seat) => n + s[seat + 'Life'], 0);
// The spell on the stack as its cast left it: aimed at `target`, cast from `castFrom`.
const resolveSpell = (s, who, spell, target, castFrom) => drain({ ...s, stack: [{ instanceId: `stack_${++seq}`, controller: who, card: spell, targetCardId: target.instanceId, castFrom }] });

describe('sweeps and riders (EDHREC cluster 404)', () => {
  it.each(ENGINE)("%s: Nibelheim Aflame — its creature's power to each other creature, and no player", who => {
    const foe = engineFoe(who);
    const giant = card('Hill Giant', who), bears = card('Grizzly Bears', who), angel = card('Serra Angel', foe), theirBears = card('Grizzly Bears', foe);
    const s = table(who, { [who + 'Battlefield']: [giant, bears], [foe + 'Battlefield']: [angel, theirBears], [who + 'Hand']: [card('Island', who)], [who + 'Library']: library(who) });
    const done = resolveSpell(s, who, card('Nibelheim Aflame', who), giant, 'hand');
    // Hill Giant's 3: the Bears on both sides die, the Serra Angel lives, nobody loses life.
    expect(has(done, who, 'Graveyard', bears) && has(done, foe, 'Graveyard', theirBears)).toBe(true);
    expect(has(done, foe, 'Battlefield', angel) && has(done, who, 'Battlefield', giant)).toBe(true);
    expect(lifeOf(done, SEATS)).toBe(160);
    expect(done[who + 'Hand']).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Nibelheim Aflame cast from a graveyard — its controller discards their hand and draws four', who => {
    const giant = card('Hill Giant', who), kept = [card('Island', who), card('Lightning Bolt', who)];
    const s = table(who, { [who + 'Battlefield']: [giant], [who + 'Hand']: kept, [who + 'Library']: library(who) });
    const done = resolveSpell(s, who, card('Nibelheim Aflame', who), giant, 'graveyard');
    expect(kept.every(c => has(done, who, 'Graveyard', c))).toBe(true);
    expect(done[who + 'Hand']).toHaveLength(4);
  });

  it.each(ENGINE)("%s: Witch's Oven makes two Foods for a creature of toughness 4 or greater, else one", who => {
    const oven = card("Witch's Oven", who), angel = card('Serra Angel', who), bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [oven, angel, bears] });
    const ability = activatableAbilities(oven, computeStatics(s)).find(a => /Food/.test(a.raw || ''));
    const foods = st => st[who + 'Battlefield'].filter(c => c.isToken && /Food/.test(`${c.name} ${c.typeLine}`)).length;
    const big = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: oven.instanceId, abilityId: ability.id, costChoices: { 0: [angel.instanceId] } });
    expect(has(big, who, 'Graveyard', angel)).toBe(true);
    expect(foods(big)).toBe(2);
    const small = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: oven.instanceId, abilityId: ability.id, costChoices: { 0: [bears.instanceId] } });
    expect(foods(small)).toBe(1);
  });

  it.each(ENGINE)("%s: Sire of Stagnation — an opponent's land: they exile two from the top, its controller draws two", who => {
    const foe = engineFoe(who);
    const sire = card('Sire of Stagnation', who), forest = card('Forest', foe);
    const top = library(foe, 3);
    const s = table(foe, { [who + 'Battlefield']: [sire], [who + 'Library']: library(who), [foe + 'Library']: top, [foe + 'Battlefield']: [forest] });
    const done = drain(emitEvent(s, { type: 'etb', controller: foe, subject: forest }, { forceStackTriggers: true }).state);
    expect(done[foe + 'Exile'].map(c => c.instanceId)).toEqual([top[0].instanceId, top[1].instanceId]);
    expect(done[who + 'Hand']).toHaveLength(2);
    // Its controller's own land: nothing.
    const own = card('Forest', who);
    const quiet = drain(emitEvent({ ...s, [who + 'Battlefield']: [sire, own] }, { type: 'etb', controller: who, subject: own }, { forceStackTriggers: true }).state);
    expect(quiet[who + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Exalted Flamer of Tzeentch returns an instant or sorcery from its graveyard at its upkeep', who => {
    const flamer = card('Exalted Flamer of Tzeentch', who), bolt = card('Lightning Bolt', who), bears = card('Grizzly Bears', who);
    const s = table(who, { currentPhase: 'upkeep', [who + 'Battlefield']: [flamer], [who + 'Graveyard']: [bears, bolt] });
    const done = drain(emitEvent(s, { type: 'upkeep', controller: who }, { forceStackTriggers: true }).state);
    expect(has(done, who, 'Hand', bolt)).toBe(true);
    expect(has(done, who, 'Graveyard', bears)).toBe(true);
    // No instant or sorcery: nothing returns.
    const none = drain(emitEvent({ ...s, [who + 'Graveyard']: [bears] }, { type: 'upkeep', controller: who }, { forceStackTriggers: true }).state);
    expect(none[who + 'Hand']).toHaveLength(0);
  });
});
