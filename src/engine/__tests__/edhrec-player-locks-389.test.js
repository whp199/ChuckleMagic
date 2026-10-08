// EDHREC cluster 389 — player locks and exchanges: a life total that can't
// change (Platinum Emperion), a player with shroud and a ransom paid in a
// discard (Solitary Confinement), an enchanted player who can't gain life
// (Grievous Wound), spells and abilities that can't be countered
// (Spider-Punk), counters that can't be put (Solemnity) and a life total
// exchanged with a toughness (Tree of Perdition, Tree of Redemption). Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-player-locks-389.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { normalizeCounters } from '../../services/rules';
import { playerCountersOf } from '../playerCounters';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_pl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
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
const plus = c => Number(normalizeCounters(c || {})['+1/+1'] || 0);
const life = (s, seat, amount) => applyMutations(s, [{ type: 'CHANGE_LIFE', target: seat, amount }], seat);

describe('player locks and exchanges (EDHREC cluster 389)', () => {
  it.each(ENGINE)("%s: Platinum Emperion's controller neither gains nor loses life", who => {
    const [foe] = foesOf(who);
    const s = board(who, { [who + 'Battlefield']: [card('Platinum Emperion', who)], [foe + 'ManaPool']: pool({ R: 1 }), activePlayer: foe, priorityPlayer: foe });
    expect(life(s, who, -5)[who + 'Life']).toBe(40);
    expect(life(s, who, 5)[who + 'Life']).toBe(40);
    expect(cast(s, foe, card('Lightning Bolt', foe), { targetCardId: who })[who + 'Life']).toBe(40);
    expect(life(s, foe, -5)[foe + 'Life']).toBe(35);
  });

  it.each(ENGINE)('%s: Solitary Confinement gives its controller shroud and asks a card each upkeep', who => {
    const [foe] = foesOf(who);
    const confinement = card('Solitary Confinement', who);
    const s = board(who, { [who + 'Battlefield']: [confinement], [foe + 'ManaPool']: pool({ R: 1 }), activePlayer: foe, priorityPlayer: foe });
    const bolt = card('Lightning Bolt', foe);
    expect(valid({ ...s, [foe + 'Hand']: [bolt] }, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: who })).toBe(false);
    const upkeep = st => drain(emitEvent({ ...st, activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }, { type: 'upkeep', controller: who }, { forceStackTriggers: true }).state);
    const kept = upkeep({ ...s, [who + 'Hand']: [card('Island', who)] });
    expect(live(kept, confinement)).toBeTruthy();
    expect(kept[who + 'Hand']).toHaveLength(0);
    expect(live(upkeep({ ...s, [who + 'Hand']: [] }), confinement)).toBeUndefined();
  });

  it.each(ENGINE)('%s: Grievous Wound keeps the enchanted player from gaining life', who => {
    const [foe] = foesOf(who);
    const s = board(who, { [who + 'Battlefield']: [card('Grievous Wound', who, { attachedToPlayer: foe })], [foe + 'Life']: 30, [who + 'Life']: 30 });
    expect(life(s, foe, 4)[foe + 'Life']).toBe(30);
    expect(life(s, who, 4)[who + 'Life']).toBe(34);
  });

  it.each(ENGINE)("%s: Spider-Punk keeps spells and abilities from being countered", who => {
    const [foe] = foesOf(who);
    const spell = { instanceId: 'stack_spell', controller: foe, card: { ...card('Lightning Bolt', foe) }, targetCardId: who };
    const ability = { instanceId: 'stack_ability', controller: foe, isAbility: true, card: { name: 'Tree of Redemption Ability', isAbility: true } };
    const s = board(who, { [who + 'Battlefield']: [card('Spider-Punk', who)], stack: [spell, ability] });
    const counter = (st, id) => applyMutations(st, [{ type: 'COUNTER_STACK_ITEM', stackItemId: id }], who);
    expect(counter(s, 'stack_spell').stack.some(i => i.instanceId === 'stack_spell' && !i.countered)).toBe(true);
    expect(counter(s, 'stack_ability').stack.some(i => i.instanceId === 'stack_ability' && !i.countered)).toBe(true);
    const bare = { ...s, [who + 'Battlefield']: [] };
    expect(counter(bare, 'stack_spell').stack.some(i => i.instanceId === 'stack_spell' && !i.countered)).toBe(false);
  });

  it.each(ENGINE)('%s: Solemnity keeps counters off players and off creatures, never off a planeswalker', who => {
    const [foe] = foesOf(who);
    const bears = card('Grizzly Bears', who), ajani = card('Ajani Goldmane', who, { counters: { loyalty: 4 } });
    const s = board(who, { [who + 'Battlefield']: [card('Solemnity', who), bears, ajani], [who + 'ManaPool']: pool({ W: 1 }) });
    const placed = applyMutations(s, [{ type: 'ADD_COUNTER', cardId: bears.instanceId, counterType: '+1/+1', amount: 2 },
      { type: 'ADD_PLAYER_COUNTER', target: foe, counterType: 'poison', amount: 3 }, { type: 'ADD_COUNTER', cardId: ajani.instanceId, counterType: 'loyalty', amount: 1 }], who);
    expect(plus(live(placed, bears))).toBe(0);
    expect(playerCountersOf(placed, foe).poison || 0).toBe(0);
    expect(Number(live(placed, ajani).counters.loyalty)).toBe(5);
    // A 0/0 that would enter with a +1/+1 counter enters with none, and dies.
    const servant = card('Servant of the Scale', who);
    const done = cast({ ...s, [who + 'ManaPool']: pool({ G: 1 }) }, who, servant);
    expect(live(done, servant)).toBeUndefined();
    expect(done[who + 'Graveyard'].some(c => c.instanceId === servant.instanceId)).toBe(true);
  });

  it.each(ENGINE)("%s: Tree of Perdition exchanges an opponent's life total with its toughness", who => {
    const tree = card('Tree of Perdition', who);
    const s = board(who, { [who + 'Battlefield']: [tree] });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: tree.instanceId, abilityId: activatableAbilities(tree, computeStatics(s))[0].id });
    const hit = foesOf(who).filter(seat => done[seat + 'Life'] === 13);
    expect(hit).toHaveLength(1);
    expect(effectiveStats(done, live(done, tree)).toughness).toBe(40);
    expect(done[who + 'Life']).toBe(40);
  });

  it.each(ENGINE)('%s: Tree of Redemption exchanges its controller\'s life total with its toughness, and a locked life total exchanges nothing', who => {
    const tree = card('Tree of Redemption', who);
    const s = board(who, { [who + 'Battlefield']: [tree], [who + 'Life']: 7 });
    const activate = st => act(st, who, { type: 'ACTIVATE_ABILITY', cardId: tree.instanceId, abilityId: activatableAbilities(tree, computeStatics(st))[0].id });
    const done = activate(s);
    expect(done[who + 'Life']).toBe(13);
    expect(effectiveStats(done, live(done, tree))).toMatchObject({ power: 0, toughness: 7 });
    const locked = activate({ ...s, [who + 'Battlefield']: [tree, card('Platinum Emperion', who)] });
    expect(locked[who + 'Life']).toBe(7);
    expect(effectiveStats(locked, live(locked, tree)).toughness).toBe(13);
  });
});
