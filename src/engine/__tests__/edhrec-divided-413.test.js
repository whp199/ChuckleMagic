// EDHREC cluster 413 — a spell's divided damage, its targets and division
// announced as it is cast: Forked Bolt's 2 among one or two targets,
// Electrolyze's then a card, Rolling Thunder's X, Shatterskull Smashing's X
// among up to two creatures and/or planeswalkers (twice X at 6 or more), and
// Fire Covenant's X life among any number of creatures. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-divided-413.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { announceZoneTargets, chooseZoneTriggerTarget, chooseDamageDivision } from '../zoneTargets';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_dv_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const engineFoe = who => foesOf(who).find(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const damageOf = (s, c) => SEATS.map(seat => (s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId)).find(Boolean)?.damageMarked ?? null;
const inYard = (s, seat, c) => (s[seat + 'Graveyard'] || []).some(x => x.instanceId === c.instanceId);
const lifeLost = (s, seats) => seats.reduce((n, seat) => n + 40 - s[seat + 'Life'], 0);

describe('divided damage spells (EDHREC cluster 413)', () => {
  it.each(ENGINE)("%s: an engine seat's Forked Bolt divides its 2 damage among the opposition", who => {
    const foe = engineFoe(who), bolt = card('Forked Bolt', who), bears = card('Grizzly Bears', foe);
    const done = act(table(who, { [who + 'Hand']: [bolt], [who + 'ManaPool']: pool({ R: 1 }), [foe + 'Battlefield']: [bears] }), who,
      { type: 'CAST_SPELL', cardId: bolt.instanceId });
    expect(inYard(done, who, bolt)).toBe(true);
    const dealt = lifeLost(done, foesOf(who)) + (inYard(done, foe, bears) ? 2 : Number(damageOf(done, bears)) || 0);
    expect(dealt).toBeGreaterThanOrEqual(2);
    expect(done[who + 'Life']).toBe(40);
  });

  it.each(ENGINE)('%s: the human divides Forked Bolt — 1 to a Grizzly Bears, 1 to its controller', who => {
    const bolt = card('Forked Bolt', 'player'), bears = card('Grizzly Bears', who);
    const s = table('player', { seats: { ...fourSeatState().seats, player: { kind: 'human' } }, [who + 'Battlefield']: [bears],
      stack: [{ instanceId: 'stack_bolt', controller: 'player', card: bolt }] });
    const asked = announceZoneTargets(s);
    expect(asked.pendingZoneTarget?.stackItemId).toBe('stack_bolt');
    const targeted = chooseZoneTriggerTarget(asked, [bears.instanceId, who]);
    const divided = chooseDamageDivision(targeted, [{ targetId: bears.instanceId, amount: 1 }, { targetId: who, amount: 1 }]);
    const done = drain(divided);
    expect([damageOf(done, bears), done[who + 'Life']]).toEqual([1, 39]);
  });

  it.each(ENGINE)('%s: Electrolyze draws a card after its damage; Rolling Thunder divides its X', who => {
    const foe = engineFoe(who), electrolyze = card('Electrolyze', who), library = [card('Island', who), card('Island', who)];
    const zapped = act(table(who, { [who + 'Hand']: [electrolyze], [who + 'Library']: library, [who + 'ManaPool']: pool({ U: 1, R: 1, C: 1 }) }), who,
      { type: 'CAST_SPELL', cardId: electrolyze.instanceId });
    expect(zapped[who + 'Hand']).toHaveLength(1);
    expect(lifeLost(zapped, foesOf(who))).toBe(2);
    const thunder = card('Rolling Thunder', who);
    const rolled = act(table(who, { [who + 'Hand']: [thunder], [who + 'ManaPool']: pool({ R: 2, C: 4 }) }), who,
      { type: 'CAST_SPELL', cardId: thunder.instanceId, xValue: 4 });
    expect(lifeLost(rolled, foesOf(who))).toBe(4);
    expect(rolled[foe + 'Life']).toBeLessThanOrEqual(40);
  });

  it.each(ENGINE)('%s: Shatterskull Smashing deals twice X among up to two creatures at X 6 or more', who => {
    const foe = engineFoe(who), smash = card('Shatterskull Smashing // Shatterskull, the Hammer Pass', who);
    const angel = card('Serra Angel', foe), giant = card('Hill Giant', foe);
    const done = act(table(who, { [who + 'Hand']: [smash], [who + 'ManaPool']: pool({ R: 2, C: 6 }), [foe + 'Battlefield']: [angel, giant] }), who,
      { type: 'CAST_SPELL', cardId: smash.instanceId, xValue: 6 });
    // Twelve damage between them: both die.
    expect(inYard(done, foe, angel) && inYard(done, foe, giant)).toBe(true);
    expect(lifeLost(done, foesOf(who))).toBe(0);
  });

  it.each(ENGINE)('%s: Fire Covenant pays X life and divides X damage among creatures only', who => {
    const foe = engineFoe(who), covenant = card('Fire Covenant', who), angel = card('Serra Angel', foe);
    const done = act(table(who, { [who + 'Hand']: [covenant], [who + 'ManaPool']: pool({ B: 1, R: 1, C: 1 }), [foe + 'Battlefield']: [angel] }), who,
      { type: 'CAST_SPELL', cardId: covenant.instanceId, xValue: 4 });
    expect(done[who + 'Life']).toBe(36);
    expect(inYard(done, foe, angel)).toBe(true);
    expect(lifeLost(done, foesOf(who))).toBe(0);
  });
});
