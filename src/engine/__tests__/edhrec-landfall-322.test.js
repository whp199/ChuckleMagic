import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-landfall-322.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_lf_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who && s !== 'player') || SEATS.find(s => s !== who);
const othersOf = who => SEATS.filter(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
// A land played from hand, its triggers resolved; the land drop is reset so a
// test can play several in one turn.
const play = (s, who, land) => drain(act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), land], landsPlayedThisTurn: 0, hasPlayedLandThisTurn: false }, who,
  { type: 'PLAY_LAND', cardId: land.instanceId }));

describe('the reads (EDHREC cluster 322)', () => {
  it('reads each landfall payoff, and "Whenever a land enters" as every land', () => {
    const triggers = name => compileAbilities(card(name, 'ai')).filter(a => a.kind === 'triggered');
    expect(triggers('Zo-Zu the Punisher')[0]).toMatchObject({ trigger: 'Whenever a land enters', effects: [{ kind: 'damage', amount: 2, target: "that land's controller" }] });
    expect(triggers('Ob Nixilis, the Fallen')[0].effects).toMatchObject([{ kind: 'life', amount: -3, scope: 'target' }, { kind: 'counter', amount: 3, counterType: '+1/+1' }]);
    expect(triggers('Mightform Harmonizer')[0].effects).toMatchObject([{ kind: 'doublePower', target: 'target creature you control' }]);
    expect(triggers('Chocobo Racetrack')[0].effects[0]).toMatchObject({ kind: 'token', subtype: 'Bird', rulesText: expect.stringMatching(/this token gets \+1\/\+0/) });
    expect(triggers('The Necrobloom')[0].effects[0]).toMatchObject({ kind: 'conditional', condition: { kind: 'landsDifferentNames', min: 7 } });
    expect(triggers('Omnath, Locus of Creation')[1]).toMatchObject({ effects: [{ kind: 'life', amount: 4 }], nthResolution: [{ n: 2 }, { n: 3 }] });
    expect(triggers('Valakut Exploration').map(a => a.effects.map(e => e.kind))).toEqual([['exileTopSelf', 'playExiledUnbounded'], ['exiledWithToGraveyardBurn']]);
  });
});

describe('landfall payoffs (EDHREC cluster 322)', () => {
  it.each(ENGINE)("%s: Zo-Zu the Punisher and Ankh of Mishra hit whoever's land entered — its controller's own too", who => {
    const foe = foeOf(who);
    for (const name of ['Zo-Zu the Punisher', 'Ankh of Mishra']) {
      const s0 = board(foe, { [who + 'Battlefield']: [card(name, who)] });
      const s = play(s0, foe, card('Forest', foe));
      expect(s[foe + 'Life']).toBe(s0[foe + 'Life'] - 2);
      expect(s[who + 'Life']).toBe(s0[who + 'Life']);
      const t0 = board(who, { [who + 'Battlefield']: [card(name, who)] });
      expect(play(t0, who, card('Forest', who))[who + 'Life']).toBe(t0[who + 'Life'] - 2);
    }
  });

  it.each(ENGINE)("%s: Ob Nixilis, the Fallen drains an opponent for 3 and grows by three counters", who => {
    const ob = card('Ob Nixilis, the Fallen', who), s0 = board(who, { [who + 'Battlefield']: [ob] });
    const s = play(s0, who, card('Swamp', who));
    expect(on(s, who, ob).counters['+1/+1']).toBe(3);
    expect(othersOf(who).map(seat => s0[seat + 'Life'] - s[seat + 'Life']).sort()).toEqual([0, 0, 3]);
  });

  it.each(ENGINE)("%s: Mightform Harmonizer doubles its controller's creature's power", who => {
    const giant = card('Hill Giant', who), s0 = board(who, { [who + 'Battlefield']: [card('Mightform Harmonizer', who), giant] });
    const s = play(s0, who, card('Forest', who));
    const powers = s[who + 'Battlefield'].filter(c => /\bcreature\b/i.test(c.typeLine)).map(c => effectiveStats(s, c).power);
    expect(powers.some((p, i) => p === 2 * effectiveStats(s0, s0[who + 'Battlefield'].filter(c => /\bcreature\b/i.test(c.typeLine))[i]).power && p > 0)).toBe(true);
  });

  it.each(ENGINE)("%s: Chocobo Racetrack's Birds, each pumped by the next land", who => {
    const s0 = board(who, { [who + 'Battlefield']: [card('Chocobo Racetrack', who)] });
    const s = play(play(s0, who, card('Forest', who)), who, card('Plains', who));
    const birds = s[who + 'Battlefield'].filter(c => c.isToken && /Bird/.test(c.name));
    expect(birds).toHaveLength(2);
    expect(birds.map(c => effectiveStats(s, c).power).sort()).toEqual([2, 3]);
  });

  it.each(ENGINE)("%s: The Necrobloom makes a Plant, or a Zombie with seven differently named lands", who => {
    const plants = s => s[who + 'Battlefield'].filter(c => c.isToken && /Plant/.test(c.name)).length;
    const zombies = s => s[who + 'Battlefield'].filter(c => c.isToken && /Zombie/.test(c.name)).length;
    const few = play(board(who, { [who + 'Battlefield']: [card('The Necrobloom', who), card('Forest', who)] }), who, card('Island', who));
    expect([plants(few), zombies(few)]).toEqual([1, 0]);
    const lands = ['Forest', 'Island', 'Plains', 'Swamp', 'Command Tower', 'Exotic Orchard'].map(n => card(n, who));
    const many = play(board(who, { [who + 'Battlefield']: [card('The Necrobloom', who), ...lands] }), who, card('Mountain', who));
    expect([plants(many), zombies(many)]).toEqual([0, 1]);
  });

  it.each(ENGINE)("%s: Omnath, Locus of Creation: 4 life, then {R}{G}{W}{U}, then 4 to each opponent and their planeswalkers", who => {
    const foe = foeOf(who), jace = card('Jace Beleren', foe, { counters: { loyalty: 5 } });
    const s0 = board(who, { [who + 'Battlefield']: [card('Omnath, Locus of Creation', who)], [foe + 'Battlefield']: [jace] });
    const one = play(s0, who, card('Forest', who));
    expect(one[who + 'Life']).toBe(s0[who + 'Life'] + 4);
    const two = play(one, who, card('Island', who));
    expect(two[who + 'ManaPool']).toMatchObject({ R: 1, G: 1, W: 1, U: 1 });
    expect(two[who + 'Life']).toBe(one[who + 'Life']);
    const three = play(two, who, card('Plains', who));
    for (const seat of othersOf(who)) expect(three[seat + 'Life']).toBe(two[seat + 'Life'] - 4);
    expect(on(three, foe, jace)?.counters.loyalty ?? 0).toBeLessThanOrEqual(1);
  });

  it.each(ENGINE)("%s: Valakut Exploration exiles for good, then burns each opponent for what is left at its end step", who => {
    const valakut = card('Valakut Exploration', who), bolt = card('Lightning Bolt', who), dragon = card('Shivan Dragon', who);
    const s0 = board(who, { [who + 'Battlefield']: [valakut], [who + 'Library']: [bolt, dragon, card('Island', who)] });
    const s = play(play(s0, who, card('Mountain', who)), who, card('Forest', who));
    const exiled = s[who + 'Exile'].filter(c => c.exiledWith === valakut.instanceId);
    expect(exiled.map(c => c.name).sort()).toEqual(['Lightning Bolt', 'Shivan Dragon']);
    expect(exiled.every(c => c.castPermission?.by === who && c.castPermission.expiresAfterTurn == null)).toBe(true);
    const end = drain(beginPhaseTriggers({ ...s, currentPhase: 'end', phaseTriggersFiredFor: null }));
    expect(end[who + 'Graveyard'].map(c => c.name).sort()).toEqual(expect.arrayContaining(['Lightning Bolt', 'Shivan Dragon']));
    for (const seat of othersOf(who)) expect(end[seat + 'Life']).toBe(s[seat + 'Life'] - 2);
  });
});

describe('the human decides (EDHREC cluster 322)', () => {
  it("takes Zo-Zu's 2 for their own land and deals 2 to an engine seat for its land", () => {
    const zozu = card('Zo-Zu the Punisher', 'ai');
    const s0 = human(board('player', { aiBattlefield: [zozu] }), 'player');
    const s = play(s0, 'player', card('Forest', 'player'));
    expect(s.playerLife).toBe(s0.playerLife - 2);
    const t0 = human(board('ai', { playerBattlefield: [card('Zo-Zu the Punisher', 'player')] }), 'player');
    expect(play(t0, 'ai', card('Forest', 'ai')).aiLife).toBe(t0.aiLife - 2);
  });
});
