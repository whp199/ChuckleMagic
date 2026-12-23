// EDHREC cluster 399 — combat damage payoffs on "whenever one or more
// creatures you control deal combat damage to a player": a token the size of
// the damage the creatures with trample dealt (Quartzwood Crasher), a put from
// hand capped by the Dragons' damage (Broodcaller Scourge), a Treasure and the
// damaged player's top card manifested (Orochi Soul-Reaver), and a Treasure
// and the damaged player's top card exiled to be cast while it remains exiled
// (Rev, Tithe Extractor). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-combat-payoffs-399.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamageStep } from '../combatDamage';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_cb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const attacking = (c, at) => ({ ...c, attacking: true, attackingPlayer: at, tapped: true, blockedBy: [] });
const library = (owner, names) => names.map(n => card(n, owner));
// `who` attacks `foe` with `attackers`, unblocked; the damage step and its triggers.
const hit = (who, foe, attackers, over = {}) => drain(resolveCombatDamageStep({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'combatDamage' }),
  attackersDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])), ...over,
  [who + 'Battlefield']: [...(over[who + 'Battlefield'] || []), ...attackers.map(a => attacking(a, foe))] }));
const tokens = (s, seat, re) => (s[seat + 'Battlefield'] || []).filter(c => c.isToken && re.test(`${c.name} ${c.typeLine}`));

describe('combat damage payoffs (EDHREC cluster 399)', () => {
  it.each(ENGINE)("%s: Quartzwood Crasher makes a token the size of the damage its tramplers dealt", who => {
    const [foe] = foesOf(who);
    const done = hit(who, foe, [card('Quartzwood Crasher', who), card('Grizzly Bears', who)]);
    expect(done[foe + 'Life']).toBe(32);
    const [beast] = tokens(done, who, /Dinosaur Beast/);
    expect(beast).toMatchObject({ power: 6, toughness: 6 });
    // No trampler connecting: no token.
    const bears = hit(who, foe, [card('Grizzly Bears', who)], { [who + 'Battlefield']: [card('Quartzwood Crasher', who)] });
    expect(tokens(bears, who, /Dinosaur Beast/)).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Broodcaller Scourge puts a permanent card of mana value up to the Dragons’ damage from its controller’s hand', who => {
    const [foe] = foesOf(who);
    const giant = card('Hill Giant', who), dreadmaw = card('Colossal Dreadmaw', who);
    const done = hit(who, foe, [card('Broodcaller Scourge', who)], { [who + 'Hand']: [giant, dreadmaw] });
    expect(done[who + 'Battlefield'].some(c => c.instanceId === giant.instanceId)).toBe(true);
    expect(done[who + 'Hand'].some(c => c.instanceId === dreadmaw.instanceId)).toBe(true);
  });

  it.each(ENGINE)("%s: Orochi Soul-Reaver makes a Treasure and manifests the damaged player's top card", who => {
    const [foe] = foesOf(who);
    const top = library(foe, ['Hill Giant', 'Island']);
    const done = hit(who, foe, [card('Orochi Soul-Reaver', who)], { [foe + 'Library']: top });
    expect(tokens(done, who, /Treasure/)).toHaveLength(1);
    expect(done[foe + 'Library'].map(c => c.instanceId)).toEqual([top[1].instanceId]);
    const manifested = done[who + 'Battlefield'].find(c => c.instanceId === top[0].instanceId);
    expect(manifested?.faceDown).toBeTruthy();
  });

  it.each(ENGINE)("%s: Rev, Tithe Extractor makes a Treasure and exiles the damaged player's top card to cast while it remains exiled", who => {
    const [foe] = foesOf(who);
    const top = library(foe, ['Lightning Bolt', 'Island']);
    const done = hit(who, foe, [card('Rev, Tithe Extractor', who)], { [foe + 'Library']: top });
    expect(tokens(done, who, /Treasure/)).toHaveLength(1);
    const exiled = done[foe + 'Exile'].find(c => c.instanceId === top[0].instanceId);
    expect(exiled?.castPermission).toMatchObject({ by: who });
    expect(exiled.castPermission.expiresAfterTurn).toBeUndefined();
    // 0.101: face down, as printed, and not named in the public log.
    expect(exiled.faceDown).toBe(true);
    expect(done.logHistory.join('\n')).not.toContain('Lightning Bolt');
  });
});
