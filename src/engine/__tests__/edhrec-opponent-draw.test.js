// EDHREC top-1000 — the opponent-draw triggers. Razorkin Needlehead's "deals
// 1 damage to them" reads the drawer off the event (the seat Sheoldred's
// "they lose" already reads); Faerie Mastermind's "draws their second card
// each turn" is the draw event with an ordinal the matcher reads off the
// payload; Orcish Bowmasters' "When this creature enters and whenever an
// opponent draws a card except the first one they draw in each of their draw
// steps" is one trigger on two events with the draw-step exception on its
// draw half, and its "Then amass Orcs 1" rides every target the any-target
// damage rung offers — the AMASS applier minting a 0/0 black Zombie Army
// when there is none and growing the Army it finds otherwise.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, soleAnyTargetDamage, decisionServedTrigger } from '../abilities';
import { triggerEventsOf, triggerMatches } from '../abilityTriggers';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { chooseZoneTriggerTarget } from '../zoneTargets';
import { resolveScriptedItem } from '../resolution';
import { drawCards } from '../../services/gameEngine';
import '../abilityTriggers';
import { twoSeatState, fourSeatState, human, perm, bear, top } from './deckd.fixture';

const NEEDLEHEAD = 'This creature has first strike during your turn.\nWhenever an opponent draws a card, this creature deals 1 damage to them.';
const MASTERMIND = 'Flash\nFlying\nWhenever an opponent draws their second card each turn, you draw a card.\n{3}{U}: Each player draws a card.';
const BOWMASTERS = 'Flash\nWhen this creature enters and whenever an opponent draws a card except the first one they draw in each of their draw steps, this creature deals 1 damage to any target. Then amass Orcs 1.';
const DOUBLING = 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\nIf an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.';

const needlehead = (owner) => perm(owner, 'needle', 'Razorkin Needlehead', 'Creature — Human Assassin', { rulesText: NEEDLEHEAD, manaCost: '{R}{R}', cmc: 2, power: '2', toughness: '2' });
const mastermind = (owner) => perm(owner, 'faerie', 'Faerie Mastermind', 'Creature — Faerie Rogue', { rulesText: MASTERMIND, manaCost: '{1}{U}', cmc: 2, power: '2', toughness: '1', keywords: ['Flash', 'Flying'] });
const bowmasters = (owner) => perm(owner, 'bow', 'Orcish Bowmasters', 'Creature — Orc Archer', { rulesText: BOWMASTERS, manaCost: '{1}{B}', cmc: 2, power: '1', toughness: '1', keywords: ['Flash'] });
const trig = (card) => compileAbilities(card).find(a => a.kind === 'triggered');
const libraryOf = (owner, n) => Array.from({ length: n }, (_, i) => bear(owner, `lib${i}`));
const draw = (s, side, amount = 1) => applyMutations(s, [{ type: 'DRAW_CARDS', controller: side, amount }], side, {});
const stackNames = (s) => (s.stack || []).map(i => i.card.name);
const resolveTop = (s) => { const r = resolveScriptedItem(s, top(s), {}); expect(r.handled).toBe(true); return r; };

describe('the compiler and the matcher', () => {
  it('Needlehead: "them" on the trigger is the drawer', () => {
    const t = trig(needlehead('player'));
    expect(t).toMatchObject({ confidence: 'parsed', trigger: 'Whenever an opponent draws a card', effects: [{ kind: 'damage', target: 'them' }] });
    expect(toMutations(t, { controller: 'player', sourceCard: needlehead('player'), state: twoSeatState(), subject: bear('ai', 'x'), subjectController: 'ai' }))
      .toEqual([{ type: 'CHANGE_LIFE', target: 'ai', amount: -1, isDamage: true, sourceCard: expect.objectContaining({ name: 'Razorkin Needlehead' }), sourceSide: 'player' }]);
    expect(toMutations(t, { controller: 'player', sourceCard: needlehead('player'), state: twoSeatState() })).toEqual([]);
  });
  it('Mastermind: the draw event with an ordinal of two, an opponent\'s only', () => {
    const t = trig(mastermind('player'));
    expect(t).toMatchObject({ confidence: 'parsed', drawOrdinal: 2, effects: [{ kind: 'draw' }] });
    expect(triggerEventsOf(t.trigger)).toEqual(['draw']);
    const card = mastermind('player');
    expect(triggerMatches(t, card, 'draw', { controller: 'player', subjectController: 'ai', drawIndex: 1 })).toBe(false);
    expect(triggerMatches(t, card, 'draw', { controller: 'player', subjectController: 'ai', drawIndex: 2 })).toBe(true);
    expect(triggerMatches(t, card, 'draw', { controller: 'player', subjectController: 'ai', drawIndex: 3 })).toBe(false);
    expect(triggerMatches(t, card, 'draw', { controller: 'player', subjectController: 'player', drawIndex: 2 })).toBe(false);
  });
  it('Bowmasters: one trigger on two events, the draw half with the draw-step exception, and the amass rider', () => {
    const t = trig(bowmasters('player'));
    expect(t).toMatchObject({ confidence: 'parsed', entersOrOpponentDraw: { exceptFirstOfDrawStep: true },
      effects: [{ kind: 'damage', target: 'any target', amount: 1 }, { kind: 'amass', subtype: 'Orcs', amount: 1 }] });
    expect(triggerEventsOf(t.trigger)).toEqual(['etb', 'draw']);
    const card = bowmasters('player');
    expect(triggerMatches(t, card, 'etb', { controller: 'player', subjectController: 'player', subject: card })).toBe(true);
    expect(triggerMatches(t, card, 'etb', { controller: 'player', subjectController: 'player', subject: bear('player', 'other') })).toBe(false);
    expect(triggerMatches(t, card, 'draw', { controller: 'player', subjectController: 'ai', drawIndex: 1, firstOfDrawStep: true })).toBe(false);
    expect(triggerMatches(t, card, 'draw', { controller: 'player', subjectController: 'ai', drawIndex: 2, firstOfDrawStep: false })).toBe(true);
    expect(triggerMatches(t, card, 'draw', { controller: 'player', subjectController: 'ai', drawIndex: 1, firstOfDrawStep: false })).toBe(true);
    expect(triggerMatches(t, card, 'draw', { controller: 'player', subjectController: 'player', drawIndex: 2 })).toBe(false);
    expect(soleAnyTargetDamage(t)).toMatchObject({ amount: 1, riders: [{ kind: 'amass', subtype: 'Orcs', amount: 1 }] });
    expect(decisionServedTrigger(t)).toBe(true);
    expect(toMutations({ effects: [{ kind: 'amass', subtype: 'Orcs', amount: 1 }] }, { controller: 'player', sourceCard: card, state: twoSeatState() }))
      .toEqual([{ type: 'AMASS', controller: 'player', subtype: 'Orcs', amount: 1, sourceName: 'Orcish Bowmasters' }]);
  });
});

describe('through the bus', () => {
  it('Needlehead: an opponent\'s draw stacks the trigger, and the drawer takes 1 damage; my own draw does not', () => {
    const s = twoSeatState();
    s.playerBattlefield = [needlehead('player')];
    s.aiLibrary = libraryOf('ai', 3); s.playerLibrary = libraryOf('player', 3);
    // A compiled trigger whose mutations need no decision applies inline on this bus.
    const drawn = draw(s, 'ai');
    expect(drawn.aiLife).toBe(39);
    expect(drawn.playerLife).toBe(40);
    expect(drawn.logHistory.join('\n')).toMatch(/Razorkin Needlehead/);
    const mine = draw(s, 'player');
    expect(mine.playerLife).toBe(40);
    expect(mine.aiLife).toBe(40);
  });
  it('Mastermind: the opponent\'s second draw of the turn draws me a card, the first and third do not', () => {
    const s = twoSeatState();
    s.playerBattlefield = [mastermind('player')];
    s.aiLibrary = libraryOf('ai', 4); s.playerLibrary = libraryOf('player', 3); s.playerHand = [];
    const first = draw(s, 'ai');
    expect(first.playerHand).toHaveLength(0);
    expect(stackNames(first)).toEqual([]);
    // A compiled draw applies inline on this bus, the second draw only.
    const second = draw(first, 'ai');
    expect(stackNames(second)).toEqual([]);
    expect(second.playerHand).toHaveLength(1);
    const third = draw(second, 'ai');
    expect(stackNames(third)).toEqual([]);
    expect(third.playerHand).toHaveLength(1);
  });
  it('the game\'s draw stamps the ordinal and the draw-step flag on the event', () => {
    const s = twoSeatState();
    s.aiLibrary = libraryOf('ai', 3); s.activePlayer = 'ai'; s.currentPhase = 'draw';
    const one = drawCards(s, 'ai', 1);
    expect(one.pendingDrawEvents.map(e => e.payload)).toEqual([{ drawIndex: 1, firstOfDrawStep: true }]);
    const two = drawCards({ ...one, pendingDrawEvents: [] }, 'ai', 1);
    expect(two.pendingDrawEvents.map(e => e.payload)).toEqual([{ drawIndex: 2, firstOfDrawStep: false }]);
    const main = drawCards({ ...s, currentPhase: 'main1' }, 'ai', 1);
    expect(main.pendingDrawEvents.map(e => e.payload)).toEqual([{ drawIndex: 1, firstOfDrawStep: false }]);
  });
});

describe('Orcish Bowmasters', () => {
  // The any-target is ANNOUNCED as the trigger is stacked (CR 603.3d): an AI
  // seat's announcement pass picks it, a human is asked through the table's
  // zone-target picker (chooseZoneTriggerTarget), and the announced-target
  // arm resolves the damage with the amass riding along.
  const board = (owner = 'ai') => {
    const s = twoSeatState();
    const other = owner === 'ai' ? 'player' : 'ai';
    s[`${owner}Battlefield`] = [bowmasters(owner)];
    s[`${other}Battlefield`] = [bear(other, 'theirs')];
    s[`${other}Library`] = libraryOf(other, 4);
    return s;
  };
  const drawBy = (s, side, payload) => emitEvent(s, { type: 'draw', controller: side, subject: bear(side, 'd'), payload }, {}).state;
  it('the first draw-step draw is not its business; a later draw is, and the AI seat announces a target, shoots and amasses an Orc Army', () => {
    const s = board('ai');
    expect(stackNames(drawBy(s, 'player', { drawIndex: 1, firstOfDrawStep: true }))).toEqual([]);
    const fired = drawBy(s, 'player', { drawIndex: 2, firstOfDrawStep: false });
    expect(stackNames(fired)).toEqual(['Orcish Bowmasters Draw Trigger']);
    expect(top(fired).zoneTargetAnnounced).toBe(true);
    const done = resolveTop(fired).state;
    expect(done.stack).toEqual([]);
    const damaged = done.playerLife < 40 || (done.playerBattlefield.find(c => c.instanceId === 'player_theirs')?.damage || 0) > 0 || done.playerBattlefield.length === 0;
    expect(damaged).toBe(true);
    const army = done.aiBattlefield.find(c => /Army/.test(c.typeLine));
    expect(army).toMatchObject({ isToken: true, power: '0', toughness: '0', typeLine: 'Token Creature — Zombie Orc Army', counters: { '+1/+1': 1 } });
    expect(done.logHistory.join('\n')).toMatch(/\[Amass\] AI amasses Orcs 1: "Zombie Army Token" gets 1 \+1\/\+1 counter\(s\) and is an Orc Army\./);
    // A second amass grows the same Army rather than minting another.
    const again = resolveTop(drawBy(done, 'player', { drawIndex: 3, firstOfDrawStep: false })).state;
    expect(again.aiBattlefield.filter(c => /Army/.test(c.typeLine))).toHaveLength(1);
    expect(again.aiBattlefield.find(c => /Army/.test(c.typeLine)).counters).toEqual({ '+1/+1': 2 });
  });
  it('a human controller is asked to announce the target, and the announced damage amasses; under Doubling Season the Army enters doubled with doubled counters', () => {
    const s = human(board('player'), 'player');
    const fired = drawBy(s, 'ai', { drawIndex: 2, firstOfDrawStep: false });
    expect(stackNames(fired)).toEqual(['Orcish Bowmasters Draw Trigger']);
    expect(fired.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Orcish Bowmasters' });
    expect(top(fired).awaitingZoneTarget).toBe(true);
    const announced = chooseZoneTriggerTarget(fired, 'ai_theirs');
    expect(top(announced)).toMatchObject({ targetCardId: 'ai_theirs', zoneTargetAnnounced: true });
    const done = resolveTop(announced).state;
    expect(done.aiBattlefield.find(c => c.instanceId === 'ai_theirs')?.damage ?? 1).toBe(1);
    expect(done.playerBattlefield.find(c => /Army/.test(c.typeLine))).toMatchObject({ counters: { '+1/+1': 1 } });
    const ds = board('ai'); ds.aiBattlefield.push(perm('ai', 'ds', 'Doubling Season', 'Enchantment', { rulesText: DOUBLING }));
    // Doubling Season mints two 0/0 Armies; the doubled counters land on one and the other dies to state-based actions.
    const grown = resolveTop(drawBy(ds, 'player', { drawIndex: 2, firstOfDrawStep: false })).state;
    const armies = grown.aiBattlefield.filter(c => /Army/.test(c.typeLine));
    expect(armies).toHaveLength(1);
    expect(armies[0].counters).toEqual({ '+1/+1': 2 });
    expect(grown.logHistory.join('\n')).toMatch(/\[Replacement\] "Doubling Season": 1 token becomes 2\./);
    expect(grown.logHistory.join('\n')).toMatch(/"Zombie Army Token" has toughness 0 and dies/);
  });
  it('entering fires the same trigger: the AI seat announces, shoots and amasses on entry', () => {
    const s = twoSeatState();
    s.playerBattlefield = [bear('player', 'theirs')];
    s.aiHand = [bowmasters('ai')];
    const put = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'ai_bow', to: 'battlefield', controller: 'ai' }], 'ai', {});
    expect(stackNames(put)).toEqual(['Orcish Bowmasters ETB Trigger']);
    expect(top(put).zoneTargetAnnounced).toBe(true);
    const done = resolveTop(put).state;
    expect(done.aiBattlefield.some(c => /Army/.test(c.typeLine))).toBe(true);
  });
  it('at four seats the compound reads each opponent, never the listener\'s seat', () => {
    const s = fourSeatState();
    s.ai2Battlefield = [bowmasters('ai2')];
    s.ai3Library = libraryOf('ai3', 3); s.ai2Library = libraryOf('ai2', 3);
    expect(stackNames(drawBy(s, 'ai3', { drawIndex: 1, firstOfDrawStep: false }))).toEqual(['Orcish Bowmasters Draw Trigger']);
    expect(stackNames(drawBy(s, 'ai2', { drawIndex: 2, firstOfDrawStep: false }))).toEqual([]);
  });
});
