import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-actions-378.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { declareAttackers } from '../attackers';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ax_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const library = (who, n = 8) => Array.from({ length: n }, () => card('Island', who));
const run = (s, who, muts) => drain(applyMutations(s, muts, who, { forceStackTriggers: true }));
const live = (s, who, c) => s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const count = (c, kind = '+1/+1') => Number(normalizeCounters(c || {})[kind] || 0);
const hand = (s, who) => (s[who + 'Hand'] || []).length;

describe('scry, proliferate, token and tap payoffs (EDHREC cluster 378)', () => {
  it.each(ENGINE)('%s: Matoya draws when its controller scries or surveils, not when an opponent does', who => {
    const [foe] = foesOf(who);
    const s = board(who, { [who + 'Battlefield']: [card('Matoya, Archon Elder', who)], [who + 'Library']: library(who), [foe + 'Library']: library(foe) });
    expect(hand(run(s, who, [{ type: 'LOOK_TOP', controller: who, mode: 'scry', amount: 1 }]), who)).toBe(1);
    expect(hand(run(s, who, [{ type: 'LOOK_TOP', controller: who, mode: 'surveil', amount: 2 }]), who)).toBe(1);
    expect(hand(run(s, foe, [{ type: 'LOOK_TOP', controller: foe, mode: 'scry', amount: 1 }]), who)).toBe(0);
  });

  it.each(ENGINE)('%s: Ezuri draws each time its controller proliferates', who => {
    const bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } });
    const s = board(who, { [who + 'Battlefield']: [card('Ezuri, Stalker of Spheres', who), bears], [who + 'Library']: library(who) });
    const twice = run(s, who, [{ type: 'PROLIFERATE', controller: who }, { type: 'PROLIFERATE', controller: who }]);
    expect(hand(twice, who)).toBe(2);
    expect(count(live(twice, who, bears))).toBe(3);
  });

  it.each(ENGINE)('%s: Staff of the Storyteller gets one story counter for a batch of creature tokens, none for a Treasure', who => {
    const staff = card('Staff of the Storyteller', who);
    const s = board(who, { [who + 'Battlefield']: [staff] });
    const pair = run(s, who, [{ type: 'CREATE_TOKEN', controller: who, amount: 2, name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: 1, toughness: 1, color: 'white' }]);
    expect(count(live(pair, who, staff), 'story')).toBe(1);
    const treasure = run(s, who, [{ type: 'CREATE_TOKEN', controller: who, amount: 1, name: 'Treasure Token', typeLine: 'Token Artifact — Treasure', rulesText: '{T}, Sacrifice this artifact: Add one mana of any color.' }]);
    expect(count(live(treasure, who, staff), 'story')).toBe(0);
  });

  it.each(ENGINE)('%s: Treebeard puts the life its controller gained as counters on a Treefolk', who => {
    const treebeard = card('Treebeard, Gracious Host', who);
    const s = board(who, { [who + 'Battlefield']: [treebeard] });
    const gained = run(s, who, [{ type: 'CHANGE_LIFE', target: who, amount: 3 }]);
    expect(count(live(gained, who, treebeard))).toBe(3);
  });

  it.each(ENGINE)('%s: Kilo proliferates when it becomes tapped attacking', who => {
    const [foe] = foesOf(who), kilo = card('Kilo, Apogee Mind', who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 2 } });
    const s = board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [kilo, bears] });
    const attacked = drain(declareAttackers(s, who, [{ cardId: kilo.instanceId, defender: foe }]).state);
    expect(count(live(attacked, who, bears))).toBe(3);
  });
});
