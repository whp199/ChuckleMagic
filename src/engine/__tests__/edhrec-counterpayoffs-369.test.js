import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-counterpayoffs-369.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { hasKeywordWithStatics, normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const live = (s, who, c) => s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const count = (c, kind = '+1/+1') => Number(normalizeCounters(c || {})[kind] || 0);
const tokens = (s, who, subtype) => s[who + 'Battlefield'].filter(c => c.isToken && new RegExp(`\\b${subtype}\\b`).test(c.typeLine || c.name || ''));
// Counters put by `by`'s effect: the placement batch's controller is the putter.
const put = (s, by, target, kind, amount) => drain(applyMutations(s, [{ type: 'ADD_COUNTER', cardId: target.instanceId, counterType: kind, amount }], by, { forceStackTriggers: true }));
const foeLife = (s, who) => foesOf(who).reduce((sum, f) => sum + s[f + 'Life'], 0);

describe('counter payoffs (EDHREC cluster 369)', () => {
  it.each(ENGINE)('%s: Shalai and Hallar deals that much damage to an opponent for counters on its controller\'s creatures', who => {
    const bears = card('Grizzly Bears', who), [foe] = foesOf(who), theirs = card('Hill Giant', foe);
    const s = board(who, { [who + 'Battlefield']: [card('Shalai and Hallar', who), bears], [foe + 'Battlefield']: [theirs] });
    const hit = put(s, who, bears, '+1/+1', 3);
    expect(foeLife(hit, who)).toBe(foeLife(s, who) - 3);
    expect(hit[who + 'Life']).toBe(40);
    // Counters on an opponent's creature are not the trigger's.
    expect(foeLife(put(s, who, theirs, '+1/+1', 2), who)).toBe(foeLife(s, who));
  });

  it.each(ENGINE)('%s: Wildwood Scourge grows for counters on another non-Hydra creature its controller controls', who => {
    // Both Hydras are 0/0s that entered with one counter.
    const scourge = card('Wildwood Scourge', who, { counters: { '+1/+1': 1 } }), bears = card('Grizzly Bears', who), hydra = card('Wildwood Scourge', who, { counters: { '+1/+1': 1 } }), [foe] = foesOf(who), theirs = card('Hill Giant', foe);
    const s = board(who, { [who + 'Battlefield']: [scourge, bears, hydra], [foe + 'Battlefield']: [theirs] });
    expect(count(live(put(s, who, bears, '+1/+1', 2), who, scourge))).toBe(2);
    // Another Hydra, the Scourge itself, and an opponent's creature give nothing.
    expect(count(live(put(s, who, hydra, '+1/+1', 1), who, scourge))).toBe(1);
    expect(count(live(put(s, who, scourge, '+1/+1', 1), who, scourge))).toBe(2);
    expect(count(live(put(s, foe, theirs, '+1/+1', 1), who, scourge))).toBe(1);
  });

  it.each(ENGINE)('%s: Nest of Scarabs makes an Insect for each -1/-1 counter its controller puts, on anyone\'s creature', who => {
    const [foe] = foesOf(who), theirs = card('Hill Giant', foe), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [card('Nest of Scarabs', who), bears], [foe + 'Battlefield']: [theirs] });
    expect(tokens(put(s, who, theirs, '-1/-1', 2), who, 'Insect')).toHaveLength(2);
    // An opponent's -1/-1 counters, and +1/+1 counters, make none.
    expect(tokens(put(s, foe, bears, '-1/-1', 1), who, 'Insect')).toHaveLength(0);
    expect(tokens(put(s, who, bears, '+1/+1', 1), who, 'Insect')).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Hapatra makes one deathtouch Snake however many -1/-1 counters its controller puts', who => {
    const [foe] = foesOf(who), theirs = card('Hill Giant', foe);
    const s = board(who, { [who + 'Battlefield']: [card('Hapatra, Vizier of Poisons', who)], [foe + 'Battlefield']: [theirs] });
    const snakes = tokens(put(s, who, theirs, '-1/-1', 2), who, 'Snake');
    expect(snakes).toHaveLength(1);
    expect(hasKeywordWithStatics(snakes[0], 'deathtouch', null)).toBe(true);
  });

  it.each(ENGINE)('%s: Obelisk Spider drains each opponent when its controller puts -1/-1 counters', who => {
    const [foe] = foesOf(who), theirs = card('Hill Giant', foe);
    const s = board(who, { [who + 'Battlefield']: [card('Obelisk Spider', who)], [foe + 'Battlefield']: [theirs] });
    const drained = put(s, who, theirs, '-1/-1', 3);
    for (const f of foesOf(who)) expect(drained[f + 'Life']).toBe(39);
    expect(drained[who + 'Life']).toBe(41);
  });

  it.each(ENGINE)('%s: Flourishing Defenses makes an Elf Warrior for each -1/-1 counter anyone puts on a creature', who => {
    const [foe] = foesOf(who), bears = card('Grizzly Bears', who), theirs = card('Hill Giant', foe);
    const s = board(who, { [who + 'Battlefield']: [card('Flourishing Defenses', who), bears], [foe + 'Battlefield']: [theirs] });
    expect(tokens(put(s, foe, theirs, '-1/-1', 2), who, 'Elf')).toHaveLength(2);
    expect(tokens(put(s, who, bears, '-1/-1', 1), who, 'Elf')).toHaveLength(1);
    expect(tokens(put(s, who, bears, '+1/+1', 1), who, 'Elf')).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Rikku makes a creature its controller put counters on unblockable, and Steal moves one over', who => {
    const [foe] = foesOf(who), rikku = card('Rikku, Resourceful Guardian', who), bears = card('Grizzly Bears', who), theirs = card('Hill Giant', foe, { counters: { '+1/+1': 2 } });
    const s = board(who, { [who + 'Battlefield']: [rikku, bears, card('Island', who)], [foe + 'Battlefield']: [theirs], [who + 'ManaPool']: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 } });
    const blessed = put(s, who, bears, '+1/+1', 1);
    expect(hasKeywordWithStatics(live(blessed, who, bears), 'unblockable', computeStatics(blessed))).toBe(true);
    // Counters an opponent put are not the trigger's.
    const theirsPut = put(s, foe, bears, '+1/+1', 1);
    expect(hasKeywordWithStatics(live(theirsPut, who, bears), 'unblockable', computeStatics(theirsPut))).toBe(false);
    const steal = activatableAbilities(rikku, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'moveCounter');
    const action = { type: 'ACTIVATE_ABILITY', cardId: rikku.instanceId, abilityId: steal.id, targetCardIds: [theirs.instanceId, bears.instanceId] };
    const stolen = drain(fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who));
    expect(count(stolen[foe + 'Battlefield'].find(c => c.instanceId === theirs.instanceId))).toBe(1);
    expect(count(live(stolen, who, bears))).toBe(1);
    expect(hasKeywordWithStatics(live(stolen, who, bears), 'unblockable', computeStatics(stolen))).toBe(true);
  });
});
