// EDHREC cluster 393 — control changes: a steal for as long as its source
// remains on the battlefield (Sower of Temptation), steals until end of turn
// with the stolen creature retyped or remade (Coercive Recruiter, Flayer of
// Loyalties), a steal bounded by X that copies the creature when X is 5 or
// more (Blue Sun's Twilight), "untap target creature and gain control of it"
// (Threaten), and every creature of a power taken (Mob Rule). Real Scryfall
// text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-control-393.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ct_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const castOnly = (s, who, spell, extra = {}) => fromView(applyAiAction(viewFor({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who),
  swapAction({ type: 'CAST_SPELL', cardId: spell.instanceId, ...extra }, who, 'ai')).state, who);
const cast = (s, who, spell, extra = {}) => drain(castOnly(s, who, spell, extra));
const holder = (s, c) => SEATS.find(seat => (s[seat + 'Battlefield'] || []).some(x => x.instanceId === c.instanceId));
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);

describe('control changes (EDHREC cluster 393)', () => {
  it.each(ENGINE)('%s: Sower of Temptation keeps the stolen creature only while it remains on the battlefield', who => {
    const [foe] = foesOf(who);
    const giant = card('Hill Giant', foe);
    const s = board(who, { [foe + 'Battlefield']: [giant], [who + 'ManaPool']: pool({ U: 2, C: 2 }) });
    const sower = card('Sower of Temptation', who);
    const done = cast(s, who, sower);
    expect(holder(done, giant)).toBe(who);
    // The Sower leaves: the Giant goes home.
    const gone = applyMutations(done, [{ type: 'MOVE_CARD', cardId: sower.instanceId, to: 'graveyard' }], who);
    expect(holder(gone, giant)).toBe(foe);
    // A Sower gone before its trigger resolves takes nothing.
    let early = castOnly(s, who, card('Sower of Temptation', who));
    early = resolveScriptedItem(early, early.stack.at(-1)).state;
    const trigger = early.stack.at(-1);
    expect(trigger?.card?.isTrigger).toBe(true);
    const sowerNow = early[who + 'Battlefield'].find(c => c.name === 'Sower of Temptation');
    early = applyMutations(early, [{ type: 'MOVE_CARD', cardId: sowerNow.instanceId, to: 'graveyard' }], who);
    expect(holder(drain(early), giant)).toBe(foe);
  });

  it.each(ENGINE)('%s: Coercive Recruiter steals a creature until end of turn, untapped, hasty and a Pirate', who => {
    const [foe] = foesOf(who);
    const giant = card('Hill Giant', foe, { tapped: true });
    const done = cast(board(who, { [foe + 'Battlefield']: [giant], [who + 'ManaPool']: pool({ R: 1, C: 4 }) }), who, card('Coercive Recruiter', who));
    expect(holder(done, giant)).toBe(who);
    const stolen = live(done, giant), statics = computeStatics(done);
    expect(stolen.tapped).toBe(false);
    expect(stolen.controlUntilEndOfTurn).toBe(true);
    expect(hasKeywordWithStatics(stolen, 'haste', statics)).toBe(true);
    expect(effectiveTypeLine(stolen, statics)).toMatch(/\bPirate\b/);
  });

  it.each(ENGINE)('%s: Flayer of Loyalties steals a creature as it is cast and makes it a 10/10 with trample, annihilator 2 and haste', who => {
    const [foe] = foesOf(who);
    const bears = card('Grizzly Bears', foe, { tapped: true });
    const s = board(who, { [foe + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ C: 10 }) });
    const flayer = card('Flayer of Loyalties', who);
    let n = castOnly(s, who, flayer);
    // The cast trigger resolves above the spell.
    n = resolveScriptedItem(n, n.stack.at(-1)).state;
    expect(n.stack.at(-1)?.card?.name).toBe('Flayer of Loyalties');
    expect(holder(n, bears)).toBe(who);
    const stolen = live(n, bears), statics = computeStatics(n);
    expect(effectiveStats(n, stolen)).toMatchObject({ power: 10, toughness: 10 });
    expect(stolen.tapped).toBe(false);
    expect(['trample', 'haste'].every(k => hasKeywordWithStatics(stolen, k, statics))).toBe(true);
    expect((stolen.tempKeywordGrants || []).some(g => g.keyword === 'annihilator' && g.amount === 2)).toBe(true);
  });

  it.each(ENGINE)("%s: Blue Sun's Twilight steals a creature of mana value X or less, and copies it when X is 5 or more", who => {
    const [foe] = foesOf(who);
    const giant = card('Hill Giant', foe), wurm = card('Craw Wurm', foe);
    const s = board(who, { [foe + 'Battlefield']: [giant, wurm] });
    const small = cast({ ...s, [who + 'ManaPool']: pool({ U: 2, C: 4 }) }, who, card("Blue Sun's Twilight", who), { targetCardId: giant.instanceId, xValue: 4 });
    expect(holder(small, giant)).toBe(who);
    expect(small[who + 'Battlefield'].filter(c => c.isToken)).toHaveLength(0);
    const big = cast({ ...s, [who + 'ManaPool']: pool({ U: 2, C: 6 }) }, who, card("Blue Sun's Twilight", who), { targetCardId: wurm.instanceId, xValue: 6 });
    expect(holder(big, wurm)).toBe(who);
    expect(big[who + 'Battlefield'].filter(c => c.isToken && c.name === 'Craw Wurm')).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Threaten untaps a creature and takes it until end of turn with haste', who => {
    const [foe] = foesOf(who);
    const giant = card('Hill Giant', foe, { tapped: true });
    const done = cast(board(who, { [foe + 'Battlefield']: [giant], [who + 'ManaPool']: pool({ R: 1, C: 2 }) }), who, card('Threaten', who), { targetCardId: giant.instanceId });
    const stolen = live(done, giant);
    expect(holder(done, giant)).toBe(who);
    expect(stolen.tapped).toBe(false);
    expect(stolen.controlUntilEndOfTurn).toBe(true);
    expect(hasKeywordWithStatics(stolen, 'haste', computeStatics(done))).toBe(true);
  });

  it.each(ENGINE)('%s: Mob Rule takes every creature of power 4 or greater, or of power 3 or less', who => {
    const [foe, other] = foesOf(who);
    const wurm = card('Craw Wurm', foe), bears = card('Grizzly Bears', other), dreadmaw = card('Colossal Dreadmaw', other);
    const s = board(who, { [foe + 'Battlefield']: [wurm], [other + 'Battlefield']: [bears, dreadmaw], [who + 'ManaPool']: pool({ R: 2, C: 4 }) });
    const big = cast(s, who, card('Mob Rule', who), { chosenModes: [0] });
    expect([wurm, dreadmaw, bears].map(c => holder(big, c))).toEqual([who, who, other]);
    expect(hasKeywordWithStatics(live(big, wurm), 'haste', computeStatics(big))).toBe(true);
    const small = cast(s, who, card('Mob Rule', who), { chosenModes: [1] });
    expect([wurm, dreadmaw, bears].map(c => holder(small, c))).toEqual([foe, other, who]);
  });
});
