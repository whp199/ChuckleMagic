// EDHREC cluster 384 — one-line spells and abilities: six targets bounced
// (Aether Gale), a token then a mill (Argoth, Sanctum of Nature), the
// sacrificed permanent's mana value in life (Reckoner's Bargain), a Food and
// a graveyard exile (Restless Cottage), a dead artifact shuffled home (Lembas),
// a mass flicker until the end step (Ghostway), a graveyard card to the
// bottom (Barkform Harvester), every graveyard's artifacts and enchantments
// back (Open the Vaults), the life lost this turn regained (Children of
// Korlis), a non-Zombie sweep (Noxious Ghoul) and draws that wait on card
// types (Roadside Reliquary). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-oneliners-384.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { emitEvent } from '../events';
import { announceZoneTargets } from '../zoneTargets';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ol_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const cast = (s, who, spell, extra = {}) => act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const library = (who, n = 6) => Array.from({ length: n }, () => card('Island', who));
const abilityOf = (s, c, kind) => activatableAbilities(c, computeStatics(s)).find(a => a.effects?.some(e => e.kind === kind));

describe('one-line spells and abilities (EDHREC cluster 384)', () => {
  it.each(ENGINE)('%s: Aether Gale returns six target nonland permanents', who => {
    const [foe, other] = foesOf(who);
    const theirs = [card('Grizzly Bears', foe), card('Hill Giant', foe), card('Sol Ring', foe), card('Grizzly Bears', other), card('Ornithopter', other), card('Sol Ring', other)];
    const s = board(who, { [foe + 'Battlefield']: theirs.slice(0, 3), [other + 'Battlefield']: theirs.slice(3), [who + 'ManaPool']: pool({ U: 2, C: 3 }) });
    const done = cast(s, who, card('Aether Gale', who), { targetCardIds: theirs.map(c => c.instanceId) });
    expect(theirs.every(c => !live(done, c))).toBe(true);
    expect(done[foe + 'Hand']).toHaveLength(3);
  });

  it.each(ENGINE)('%s: Argoth makes a Bear, then mills three', who => {
    const argoth = card('Argoth, Sanctum of Nature', who);
    const s = board(who, { [who + 'Battlefield']: [argoth], [who + 'ManaPool']: pool({ G: 2, C: 2 }), [who + 'Library']: library(who) });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: argoth.instanceId, abilityId: abilityOf(s, argoth, 'mill').id });
    expect(done[who + 'Battlefield'].filter(c => c.isToken && /Bear/.test(c.typeLine))).toHaveLength(1);
    expect(done[who + 'Graveyard']).toHaveLength(3);
  });

  it.each(ENGINE)("%s: Reckoner's Bargain gains the sacrificed permanent's mana value and draws two", who => {
    const giant = card('Hill Giant', who);
    const s = board(who, { [who + 'Battlefield']: [giant], [who + 'ManaPool']: pool({ B: 1, C: 1 }), [who + 'Library']: library(who) });
    const done = cast(s, who, card("Reckoner's Bargain", who));
    expect(live(done, giant)).toBeUndefined();
    expect(done[who + 'Life']).toBe(44);
    expect(done[who + 'Hand']).toHaveLength(2);
  });

  it.each(ENGINE)('%s: Restless Cottage makes a Food and exiles a graveyard card as it attacks', who => {
    const [foe] = foesOf(who);
    const cottage = card('Restless Cottage', who), dead = card('Grizzly Bears', foe);
    const s = board(who, { [who + 'Battlefield']: [cottage], [foe + 'Graveyard']: [dead] });
    // The card is chosen as the trigger goes on the stack (CR 603.3d).
    const done = drain(announceZoneTargets(emitEvent(s, { type: 'attack', controller: who, subject: cottage, defender: foe, payload: { defender: foe } }).state));
    expect(done[who + 'Battlefield'].filter(c => c.isToken && /Food/.test(c.typeLine))).toHaveLength(1);
    expect(done[foe + 'Exile'].some(c => c.instanceId === dead.instanceId)).toBe(true);
  });

  it.each(ENGINE)('%s: Lembas is shuffled into its owner\'s library when it goes to the graveyard', who => {
    const lembas = card('Lembas', who);
    const s = board(who, { [who + 'Battlefield']: [lembas], [who + 'Library']: library(who, 3) });
    const done = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: lembas.instanceId, to: 'graveyard' }], who, { forceStackTriggers: true }));
    expect(done[who + 'Graveyard'].some(c => c.instanceId === lembas.instanceId)).toBe(false);
    expect(done[who + 'Library'].some(c => c.instanceId === lembas.instanceId)).toBe(true);
  });

  it.each(ENGINE)('%s: Ghostway exiles its caster\'s creatures and returns them at the next end step', who => {
    const [foe] = foesOf(who);
    const bears = card('Grizzly Bears', who), giant = card('Hill Giant', who), theirs = card('Grizzly Bears', foe);
    const s = board(who, { [who + 'Battlefield']: [bears, giant], [foe + 'Battlefield']: [theirs], [who + 'ManaPool']: pool({ W: 1, C: 2 }) });
    const gone = cast(s, who, card('Ghostway', who));
    expect([bears, giant].every(c => !live(gone, c))).toBe(true);
    expect(live(gone, theirs)).toBeTruthy();
    const back = drain(emitEvent({ ...gone, currentPhase: 'end' }, { type: 'endStep', controller: who }, { forceStackTriggers: true }).state);
    expect([bears, giant].every(c => !!live(back, c))).toBe(true);
  });

  it.each(ENGINE)('%s: Barkform Harvester puts a graveyard card on the bottom of its controller\'s library', who => {
    const harvester = card('Barkform Harvester', who), dead = card('Hill Giant', who);
    const s = board(who, { [who + 'Battlefield']: [harvester], [who + 'Graveyard']: [dead], [who + 'ManaPool']: pool({ C: 2 }), [who + 'Library']: library(who, 3) });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: harvester.instanceId, abilityId: abilityOf(s, harvester, 'graveyardReturn').id, targetCardId: dead.instanceId });
    expect(done[who + 'Library'].at(-1)?.instanceId).toBe(dead.instanceId);
  });

  it.each(ENGINE)("%s: Open the Vaults returns every graveyard's artifacts and enchantments under their owners' control", who => {
    const [foe] = foesOf(who);
    const ring = card('Sol Ring', foe), pacifism = card('Pacifism', who), bears = card('Grizzly Bears', foe);
    const s = board(who, { [foe + 'Graveyard']: [ring, bears], [who + 'Graveyard']: [pacifism], [who + 'ManaPool']: pool({ W: 2, C: 4 }) });
    const done = cast(s, who, card('Open the Vaults', who));
    expect(done[foe + 'Battlefield'].some(c => c.instanceId === ring.instanceId)).toBe(true);
    expect(done[foe + 'Graveyard'].some(c => c.instanceId === bears.instanceId)).toBe(true);
  });

  it.each(ENGINE)('%s: Children of Korlis regains the life its controller lost this turn', who => {
    const children = card('Children of Korlis', who);
    const s = board(who, { [who + 'Battlefield']: [children], [who + 'Life']: 33, lifeLostThisTurn: { [who]: 7 } });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: children.instanceId, abilityId: abilityOf(s, children, 'life').id });
    expect(done[who + 'Life']).toBe(40);
  });

  it.each(ENGINE)('%s: Noxious Ghoul shrinks every non-Zombie creature as a Zombie enters', who => {
    const [foe] = foesOf(who);
    const ghoul = card('Noxious Ghoul', who), bears = card('Grizzly Bears', who), theirs = card('Hill Giant', foe), zombie = card('Walking Corpse', foe);
    const s = board(who, { [who + 'Battlefield']: [ghoul, bears], [foe + 'Battlefield']: [theirs, zombie] });
    const done = drain(emitEvent(s, { type: 'etb', controller: who, subject: ghoul }, { forceStackTriggers: true }).state);
    expect(effectiveStats(done, live(done, bears))).toMatchObject({ power: 1, toughness: 1 });
    expect(effectiveStats(done, live(done, theirs))).toMatchObject({ power: 2, toughness: 2 });
    expect(effectiveStats(done, live(done, zombie))).toMatchObject({ power: 2, toughness: 2 });
  });

  it.each(ENGINE)('%s: Roadside Reliquary draws for an artifact, not for a missing enchantment', who => {
    const reliquary = card('Roadside Reliquary', who);
    const s = board(who, { [who + 'Battlefield']: [reliquary, card('Sol Ring', who)], [who + 'ManaPool']: pool({ C: 2 }), [who + 'Library']: library(who) });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: reliquary.instanceId, abilityId: abilityOf(s, reliquary, 'conditional').id });
    expect(done[who + 'Hand']).toHaveLength(1);
  });
});
