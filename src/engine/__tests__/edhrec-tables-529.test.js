// EDHREC cluster 529 — d20 tables. A table's roll is made as its ability
// resolves and logged before anything reads it (CR 706.2); what the roll line
// chose is checked first, and a human is asked what a row leaves open.
// Delina, Wild Mage: "Whenever Delina attacks, choose target creature you
// control, then roll a d20. 1—14 | Create a tapped and attacking token that's
// a copy of that creature, except it's not legendary and it has "At end of
// combat, exile this token." 15—20 | Create one of those tokens. You may roll
// again." Ancient Brass Dragon and Ancient Bronze Dragon: "Whenever this
// creature deals combat damage to a player, roll a d20. When you do, …, where
// X is the result." — a reflexive ability (CR 603.12) put on the stack with
// the roll written in, its targets chosen there. Wand of Wonder: "{4}, {T}:
// Roll a d20. Each opponent exiles cards from the top of their library until
// they exile an instant or sorcery card, then shuffles the rest into their
// library. You may cast up to X instant and/or sorcery spells from among
// cards exiled this way without paying their mana costs. 1—9 | X is one.
// 10—19 | X is two. 20 | X is three." — cast as it resolves (CR 608.2g).
// Lae'zel's Acrobatics: "Exile all nontoken creatures you control, then roll
// a d20. 1—9 | Return those cards to the battlefield under their owner's
// control at the beginning of the next end step. 10—20 | Return those cards
// …, then exile them again. Return those cards … at the beginning of the next
// end step." The Deck of Many Things: "{2}, {T}: Roll a d20 and subtract the
// number of cards in your hand. If the result is 0 or less, discard your
// hand. 1—9 | Return a card at random from your graveyard to your hand.
// 10—19 | Draw two cards. 20 | Put a creature card from any graveyard onto
// the battlefield under your control. When that creature dies, its owner
// loses the game." Treasure Chest: "{4}, Sacrifice this artifact: Roll a d20.
// 1 | Trapped! — You lose 3 life. 2—9 | Create five Treasure tokens. 10—19 |
// You gain 3 life and draw three cards. 20 | Search your library for a card.
// If it's an artifact card, you may put it onto the battlefield. Otherwise,
// put that card into your hand. Then shuffle." Real Scryfall text.
import { describe, it, expect, vi } from 'vitest';

// The one source of randomness a roll uses (engine/dice.js); the rest of
// gameEngine stays real.
const { queue } = vi.hoisted(() => ({ queue: [] }));
vi.mock('../../services/gameEngine', async (importOriginal) => ({ ...(await importOriginal()),
  rollDice: (count = 1) => Array.from({ length: Math.max(1, parseInt(count, 10) || 1) }, () => (queue.length ? queue.shift() : 1)) }));
const rolls = (...values) => { queue.length = 0; queue.push(...values); };

import fixture from './fixtures/edhrec-tables-529.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, diceTable, triggerTargetSpec, soleInlineDiceShape, parseEffectAtoms, rolledPayoffAtoms } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { beginPhaseTriggers, completeAsEntersChoice, applyMutations } from '../mutations';
import { isEliminated } from '../seats';
import { emitEvent } from '../events';
import { announcedItemSpec, zoneTargetCandidates, chooseZoneTriggerTarget } from '../zoneTargets';
import { finishResolutionCast } from '../resolutionCast';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_rt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
// Triggers go on the stack and are aimed there, as at the table.
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingAsEntersChoice && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const names = cards => (cards || []).map(c => c.name);
const logged = (s, re) => s.logHistory.some(l => re.test(l));
const fallback = s => logged(s, /\[Enactor\]|\[Validator\]|Could not resolve/);
const tokens = (s, who) => s[who + 'Battlefield'].filter(c => c.isToken);
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const plus = c => c.counters?.['+1/+1'] || 0;
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
// A seat's plan for its own main phase, and an action taken from its chair.
const plan = (s, who) => generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai'));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
// A seat's answer to the stack, from its chair.
const respond = (s, who) => generateDummyResponse(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai'))[0];
const endStep = s => drain(beginPhaseTriggers({ ...s, currentPhase: 'end', phaseTriggersFiredFor: null }));
const activated = c => compileAbilities(c).find(a => a.kind === 'activated');
const activation = c => ({ type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: activated(c).id });
// The human's announced targets: what the open session offers, and the answer.
const offered = s => zoneTargetCandidates(s, announcedItemSpec(s.stack.find(i => i.instanceId === s.pendingZoneTarget.stackItemId)), 'player');
const choose = (s, ...picks) => chooseZoneTriggerTarget(s, picks.map(c => c.instanceId));

describe('Delina, Wild Mage (EDHREC cluster 529)', () => {
  // `who` attacks `foe` with Delina beside the creatures named.
  const attack = (who, others, extra = {}, asHuman = false) => {
    const foe = foeOf(who), delina = card('Delina, Wild Mage', who, { attacking: true, attackingPlayer: foe, tapped: true });
    const rest = others.map(n => card(n, who));
    const s = board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [delina, ...rest], ...extra });
    return { foe, delina, rest, s: emitEvent(asHuman ? human(s, who) : s, { type: 'attack', controller: who, subject: delina, payload: { defender: foe } }, ctx).state };
  };
  const endCombat = s => drain(beginPhaseTriggers({ ...s, currentPhase: 'endCombat', phaseTriggersFiredFor: null }));

  it('reads the roll line with its target and both rows, the second making the token of the first', () => {
    const delina = card('Delina, Wild Mage', 'ai'), [trigger] = compileAbilities(delina);
    expect(trigger).toMatchObject({ kind: 'triggered', trigger: 'Whenever Delina attacks', confidence: 'parsed',
      effects: [{ kind: 'rollDice', count: 1, sides: 20, target: 'creature you control' }] });
    expect(triggerTargetSpec(trigger, delina)).toMatchObject({ ownSideOnly: true, prefersOwn: true, hint: 'creature you control' });
    const table = diceTable(delina), token = { kind: 'rollTokenCopy', tappedAttacking: true, nonLegendary: true, exileAtEndOfCombat: true };
    expect([table.staged, table.sides, table.rows.map(r => [r.min, r.max, r.effects.map(e => e.kind)])])
      .toEqual([true, 20, [[1, 14, ['rollTokenCopy']], [15, 20, ['rollTokenCopy', 'rollAgain']]]]);
    expect(table.rows.map(r => r.effects[0])).toMatchObject([token, token]);
    // Hoarding Ogre's plain table is not staged: the 0.6.2 rung still runs it.
    expect(diceTable(card('Hoarding Ogre', 'ai')).staged).toBe(undefined);
    // "One of those tokens" under no token row is a table nobody can run.
    expect(diceTable({ ...delina, rulesText: delina.rulesText.replace(/1—14 \| [^\n]+/, '1—14 | Draw a card.') })).toBe(null);
    // Wyll's Reversal, the family's card left out, still refuses whole: no table, no compiled spell.
    const wyll = card("Wyll's Reversal", 'ai');
    expect([diceTable(wyll), compiledSpellEffects(wyll)]).toEqual([null, []]);
  });

  it.each(ENGINE)('%s aims at its creature of the greatest power and copies it once per roll, rolling again on 15—20: three Craw Wurms attack beside Delina and are exiled at end of combat', who => {
    rolls(17, 20, 3);
    const { s: stacked, foe, rest } = attack(who, ['Isamaru, Hound of Konda', 'Craw Wurm', 'Brazen Dwarf']);
    expect(stacked.stack.map(i => [i.card.name, i.targetCardId, i.zoneTargetAnnounced])).toEqual([['Delina, Wild Mage Attack Trigger', rest[1].instanceId, true]]);
    const s = drain(stacked);
    expect(tokens(s, who).map(c => [c.name, c.typeLine, c.tapped, c.attacking, c.attackingPlayer]))
      .toEqual(Array.from({ length: 3 }, () => ['Craw Wurm', 'Token Creature — Wurm', true, true, foe]));
    expect(s.logHistory.filter(l => /^\[Dice\]/.test(l)).map(l => l.replace(/^\[Dice\] /, ''))).toEqual([
      expect.stringMatching(/rolls a d20 for "Delina, Wild Mage": 17\.$/), '17 — Create one of those tokens. You may roll again.', expect.stringMatching(/rolls again\.$/),
      expect.stringMatching(/: 20\.$/), '20 — Create one of those tokens. You may roll again.', expect.stringMatching(/rolls again\.$/),
      expect.stringMatching(/: 3\.$/), expect.stringMatching(/^3 — Create a tapped and attacking token that's a copy of that creature/)]);
    // Each roll is its own event: Brazen Dwarf deals 1 to each opponent three times.
    expect(SEATS.map(seat => s[seat + 'Life'])).toEqual(SEATS.map(seat => seat === who ? 40 : 37));
    expect([s.stack, queue.length, fallback(s)]).toEqual([[], 0, false]);
    const after = endCombat(s);
    expect([tokens(after, who), names(after[who + 'Battlefield']), after[who + 'Exile']]).toEqual([[], ['Delina, Wild Mage', 'Isamaru, Hound of Konda', 'Craw Wurm', 'Brazen Dwarf'], []]);
  });

  it.each(ENGINE)('%s copies Delina herself over a smaller legend, and a legend copied is a token that is not legendary; a 14 rolls once', who => {
    rolls(14, 20);
    const { s: stacked, delina } = attack(who, ['Isamaru, Hound of Konda']);
    expect(stacked.stack[0].targetCardId).toBe(delina.instanceId);
    const own = drain(stacked);
    expect(tokens(own, who).map(c => [c.name, c.typeLine, c.attacking])).toEqual([['Delina, Wild Mage', 'Token Creature — Elf Shaman', true]]);
    expect(queue).toEqual([20]);
    rolls(9);
    const { s: again, rest } = attack(who, ['Isamaru, Hound of Konda']);
    const s = drain({ ...again, stack: again.stack.map(i => ({ ...i, targetCardId: rest[0].instanceId, targetEnteredAt: rest[0].enteredAt })) });
    expect(tokens(s, who).map(c => [c.name, c.typeLine])).toEqual([['Isamaru, Hound of Konda', 'Token Creature — Dog']]);
    expect(names(s[who + 'Battlefield'])).toEqual(['Delina, Wild Mage', 'Isamaru, Hound of Konda', 'Isamaru, Hound of Konda']);
  });

  it('the human aims it as it goes on the stack, is asked after a 15 and after a 20 whether to roll again, then whom each token attacks', () => {
    rolls(15, 20, 2);
    const wurm = card('Craw Wurm', 'ai3');
    const { s: stacked, rest } = attack('player', ['Isamaru, Hound of Konda', 'Craw Wurm'], { ai3Battlefield: [wurm] }, true);
    // Its own creatures only; an opponent's Craw Wurm is refused.
    expect([stacked.pendingZoneTarget.sourceCardName, names(offered(stacked))]).toEqual(['Delina, Wild Mage', ['Delina, Wild Mage', 'Isamaru, Hound of Konda', 'Craw Wurm']]);
    expect(choose(stacked, wurm)).toBe(stacked);
    let s = choose(stacked, rest[0]);
    expect([s.pendingZoneTarget, s.stack[0].targetCardId, queue]).toEqual([null, rest[0].instanceId, [15, 20, 2]]);
    s = drain(s);
    expect(s.pendingResolutionChoice).toMatchObject({ kind: 'options', who: 'player', sourceCardName: 'Delina, Wild Mage', resumeKey: 'rollTable',
      labels: ['Roll again', 'Stop rolling'], choiceNote: 'You rolled 15. 1 token so far.' });
    expect([s.stack.length, tokens(s, 'player'), logged(s, /\[Dice\] 15 — Create one of those tokens\. You may roll again\./)]).toEqual([1, [], true]);
    s = answerResolutionChoice(s, 0, ctx);
    expect(s.pendingResolutionChoice).toMatchObject({ choiceNote: 'You rolled 20. 2 tokens so far.', payload: { stage: 'again2' } });
    s = answerResolutionChoice(s, 1, ctx);
    expect([s.pendingResolutionChoice ?? null, queue, logged(s, /PLAYER stops rolling\./)]).toEqual([null, [2], true]);
    // Two tokens, each asked its defender: AI3 for the first, AI for the second.
    expect(s.pendingAsEntersChoice).toMatchObject({ kind: 'attackingDefender', controller: 'player' });
    const seatAt = to => s.pendingAsEntersChoice.defenderOptions.findIndex(d => d.controller === to && !d.cardId);
    s = completeAsEntersChoice(s, seatAt('ai3'), ctx);
    s = completeAsEntersChoice(s, seatAt('ai'), ctx);
    expect(tokens(s, 'player').map(c => [c.name, c.typeLine, c.tapped, c.attackingPlayer]))
      .toEqual([['Isamaru, Hound of Konda', 'Token Creature — Dog', true, 'ai3'], ['Isamaru, Hound of Konda', 'Token Creature — Dog', true, 'ai']]);
    expect([s.stack, s.pendingAsEntersChoice ?? null, fallback(s)]).toEqual([[], null, false]);
    expect(tokens(endCombat(s), 'player')).toEqual([]);
  });

  it('its target gone or a new object, the trigger does not resolve and no die is thrown; an unaimed trigger asks the human to click, and does nothing when declined', () => {
    rolls(20, 20);
    const { s: stacked, rest } = attack('ai2', ['Craw Wurm']);
    const gone = drain({ ...stacked, ai2Battlefield: stacked.ai2Battlefield.filter(c => c.name !== 'Craw Wurm') });
    expect([gone.stack, tokens(gone, 'ai2'), queue, logged(gone, /\[Fizzle\] "Delina, Wild Mage": its target is no longer legal — no die is rolled\./)]).toEqual([[], [], [20, 20], true]);
    const blinked = drain({ ...stacked, ai2Battlefield: stacked.ai2Battlefield.map(c => c.name === 'Craw Wurm' ? { ...c, enteredAt: 999 } : c) });
    expect([tokens(blinked, 'ai2'), queue]).toEqual([[], [20, 20]]);
    // An opponent's creature is no target for it either.
    const wurm = card('Craw Wurm', 'ai3');
    const stolen = drain({ ...stacked, ai3Battlefield: [wurm], stack: stacked.stack.map(i => ({ ...i, targetCardId: wurm.instanceId, targetEnteredAt: wurm.enteredAt })) });
    expect([tokens(stolen, 'ai2'), queue, rest.length]).toEqual([[], [20, 20], 1]);
    // No announcement made (the stack item as a model seat's turn leaves it): the click flow owns the question.
    const { s: mine } = attack('player', ['Craw Wurm'], {}, true);
    const bare = { ...mine, pendingZoneTarget: null, stack: mine.stack.map(i => ({ ...i, awaitingZoneTarget: false })) };
    expect(resolveScriptedItem(bare, bare.stack.at(-1), ctx)).toEqual({ handled: false });
    const skipped = resolveScriptedItem(bare, bare.stack.at(-1), { ...ctx, skipTargeting: true });
    expect([skipped.state.stack, tokens(skipped.state, 'player'), queue, logged(skipped.state, /no creature you control chosen — no die is rolled\./)]).toEqual([[], [], [20, 20], true]);
  });
});

// `who`'s dragon deals combat damage to `foe`: the trigger on the stack.
const hit = (s, who, dragon) => emitEvent(s, { type: 'combatDamageToPlayer', controller: who, subject: dragon, payload: { defender: foeOf(who), damage: 7 } }, ctx).state;

describe('Ancient Brass Dragon (EDHREC cluster 529)', () => {
  // Creature cards in three graveyards: mana values 2, 6, 4, 6, 1 and 0, beside a Lightning Bolt.
  const table = (who, asHuman = false) => {
    const brass = card('Ancient Brass Dragon', who), others = SEATS.filter(s => s !== who);
    const yards = { [who]: ['Grizzly Bears', 'Lightning Bolt'], [others[0]]: ['Craw Wurm', 'Hill Giant'], [others[1]]: ['Craw Wurm', 'Llanowar Elves', 'Ornithopter'], [others[2]]: [] };
    const s = board(who, { currentPhase: 'combatDamage', [who + 'Battlefield']: [brass],
      ...Object.fromEntries(SEATS.map(seat => [seat + 'Graveyard', yards[seat].map(n => card(n, seat))])) });
    return { brass, others, s: asHuman ? human(s, who) : s };
  };
  const yard = (s, seat, name) => s[seat + 'Graveyard'].find(c => c.name === name);

  it('reads the roll and its reflexive ability; the payoff with a number in X reads as the capped graveyard session; an unread payoff refuses the sentence', () => {
    const trigger = compileAbilities(card('Ancient Brass Dragon', 'ai')).find(a => a.kind === 'triggered');
    expect(trigger).toMatchObject({ trigger: 'Whenever this creature deals combat damage to a player', confidence: 'parsed', effects: [{ kind: 'rollDice', sides: 20 },
      { kind: 'resultReflexive', payoff: 'put any number of target creature cards with total mana value X or less from graveyards onto the battlefield under your control' }] });
    expect(soleInlineDiceShape(trigger)).toMatchObject({ sides: 20, consumers: [{ kind: 'resultReflexive' }] });
    expect(rolledPayoffAtoms(trigger.effects[1].payoff, 13)).toMatchObject([{ kind: 'fixedTargets', zone: 'graveyard', action: 'reanimate', types: ['creature'], min: 0, anyGraveyard: true, totalManaValueMax: 13 }]);
    expect(parseEffectAtoms('Roll a d20. When you do, exile X target dreams, where X is the result.').map(e => e.kind)).toEqual(['rollDice', 'unparsed']);
    // Without the roll in front of it the sentence is nobody's: the ability stays refused.
    expect(soleInlineDiceShape({ effects: parseEffectAtoms('When you do, put X +1/+1 counters on each of up to two target creatures, where X is the result.') })).toBe(null);
  });

  it.each(ENGINE)('%s rolls a 9 and takes the greatest mana values that fit, from every graveyard: a Craw Wurm, the Grizzly Bears, the Llanowar Elves and the Ornithopter', who => {
    rolls(9);
    const { s: start, brass, others } = table(who);
    const rolled = drain(hit(start, who, brass));
    expect(logged(rolled, /\[Dice\] .+ rolls a d20 for "Ancient Brass Dragon": 9\./)).toBe(true);
    expect([names(rolled[who + 'Battlefield']), names(rolled[others[0] + 'Graveyard']), names(rolled[others[1] + 'Graveyard']), names(rolled[who + 'Graveyard'])])
      .toEqual([['Ancient Brass Dragon', 'Craw Wurm', 'Grizzly Bears', 'Llanowar Elves', 'Ornithopter'], ['Hill Giant'], ['Craw Wurm'], ['Lightning Bolt']]);
    // Under its control, their owners unchanged.
    expect(rolled[who + 'Battlefield'].slice(1).map(c => c.owner)).toEqual([others[0], who, others[1], others[1]]);
    expect([rolled.stack, queue.length, fallback(rolled)]).toEqual([[], 0, false]);
  });

  it.each(ENGINE)('%s: the reflexive ability goes on the stack with the roll written in and its targets chosen; one gone from its graveyard, the rest still return; a 1 finds only the Ornithopter', who => {
    rolls(7);
    const { s: start, brass, others } = table(who);
    const stacked = hit(start, who, brass), after = resolveScriptedItem(stacked, stacked.stack.at(-1), ctx).state;
    const wurm = yard(after, others[0], 'Craw Wurm'), elves = yard(after, others[1], 'Llanowar Elves'), thopter = yard(after, others[1], 'Ornithopter');
    expect(after.stack.map(i => [i.card.name, i.card.rulesText, i.targetCardIds]))
      .toEqual([['Ancient Brass Dragon Reflexive Trigger', 'When you do, put any number of target creature cards with total mana value 7 or less from graveyards onto the battlefield under your control.', [wurm.instanceId, elves.instanceId, thopter.instanceId]]]);
    const robbed = drain({ ...after, [others[0] + 'Graveyard']: after[others[0] + 'Graveyard'].filter(c => c.name !== 'Craw Wurm') });
    expect(names(robbed[who + 'Battlefield'])).toEqual(['Ancient Brass Dragon', 'Llanowar Elves', 'Ornithopter']);
    const emptied = drain({ ...after, ...Object.fromEntries(others.map(seat => [seat + 'Graveyard', []])) });
    expect([names(emptied[who + 'Battlefield']), logged(emptied, /\[Fizzle\] "Ancient Brass Dragon" has no legal targets\./)]).toEqual([['Ancient Brass Dragon'], true]);
    rolls(1);
    const low = drain(hit(start, who, brass));
    expect(names(low[who + 'Battlefield'])).toEqual(['Ancient Brass Dragon', 'Llanowar Elves', 'Ornithopter']);
  });

  it('the human chooses the targets once the roll is known: every creature card of mana value 9 or less is offered, a total over 9 is refused, and none may be chosen', () => {
    rolls(9, 9);
    const { s: start, brass } = table('player', true);
    let s = drain(hit(start, 'player', brass));
    expect([s.pendingZoneTarget.sourceCardName, s.stack.length, logged(s, /PLAYER rolls a d20 for "Ancient Brass Dragon": 9\./)]).toEqual(['Ancient Brass Dragon', 1, true]);
    expect(announcedItemSpec(s.stack[0])).toMatchObject({ zone: 'graveyard', min: 0, totalManaValueMax: 9, hint: 'creature cards with total mana value 9 or less in graveyards' });
    expect(names(offered(s))).toEqual(['Grizzly Bears', 'Craw Wurm', 'Hill Giant', 'Craw Wurm', 'Llanowar Elves', 'Ornithopter']);
    const [bears, wurm, giant, wurm2, elves] = offered(s);
    expect([choose(s, wurm, wurm2), choose(s, wurm, giant), choose(s, giant, bears, elves, wurm)].map(next => next === s)).toEqual([true, true, true]);
    const done = drain(choose(s, giant, bears, elves));
    expect([names(done.playerBattlefield), done.playerBattlefield.slice(1).map(c => c.owner), done.stack, fallback(done)])
      .toEqual([['Ancient Brass Dragon', 'Hill Giant', 'Grizzly Bears', 'Llanowar Elves'], ['ai', 'player', 'ai2'], [], false]);
    expect(logged(done, /\[Target\] PLAYER chooses Hill Giant, Grizzly Bears, Llanowar Elves for "Ancient Brass Dragon"\./)).toBe(true);
    s = drain(hit(start, 'player', brass));
    const none = drain(choose(s));
    expect([names(none.playerBattlefield), none.stack, logged(none, /"Ancient Brass Dragon": nothing is put onto the battlefield\./)]).toEqual([['Ancient Brass Dragon'], [], true]);
  });
});

describe('Wand of Wonder (EDHREC cluster 529)', () => {
  // `who` holds the Wand and {4}. Its opponents' libraries, in seat order: a
  // Divination third from the top, no instant or sorcery at all, a Shock on top.
  const table = (who, mana = 4, asHuman = false) => {
    const wand = card('Wand of Wonder', who), others = SEATS.filter(s => s !== who);
    const libraries = [['Island', 'Grizzly Bears', 'Divination', 'Forest'], ['Forest', 'Craw Wurm'], ['Shock', 'Island']];
    const s = board(who, { [who + 'Battlefield']: [wand], [who + 'ManaPool']: pool({ C: mana }),
      [who + 'Library']: Array.from({ length: 4 }, () => card('Island', who)),
      ...Object.fromEntries(others.map((seat, i) => [seat + 'Library', libraries[i].map(n => card(n, seat))])) });
    return { wand, others, s: asHuman ? human(s, who) : s };
  };
  const settle = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
  const exiled = (s, seat) => s[seat + 'Exile'].map(c => [c.name, !!c.castPermission]);

  it('reads the whole roll line as one roll that digs and casts up to X, and each row as what X is; an "X is" row under a plain roll refuses the table', () => {
    const wand = card('Wand of Wonder', 'ai'), ability = activated(wand);
    expect([ability.costs.map(c => c.kind), ability.effects, ability.confidence]).toMatchObject([['mana', 'tap'],
      [{ kind: 'rollDice', count: 1, sides: 20, then: { kind: 'opponentsDigCast', matchTypes: ['instant', 'sorcery'], upToX: true } }], 'parsed']);
    const table = diceTable(wand);
    expect([table.staged, table.rows.map(r => [r.min, r.max, r.effects])]).toMatchObject([true, [[1, 9, [{ kind: 'rollX', amount: 1 }]], [10, 19, [{ kind: 'rollX', amount: 2 }]], [20, 20, [{ kind: 'rollX', amount: 3 }]]]]);
    expect(diceTable({ ...wand, rulesText: '{T}: Roll a d20.\n1—9 | X is one.\n10—20 | Draw a card.' })).toBe(null);
    expect(diceTable({ ...wand, rulesText: wand.rulesText.replace('20 | X is three.', '20 | Draw a card.') })).toBe(null);
  });

  it.each(ENGINE)('%s rolls it with {4} to spare, not with {3}: on a 12 each opponent digs, one shuffling a library with no such card back, and it casts the Divination and the Shock for nothing', who => {
    rolls(12);
    const { s: start, wand, others } = table(who);
    expect([plan(start, who)[0], plan({ ...start, [who + 'ManaPool']: pool({ C: 3 }) }, who)[0].type]).toEqual([activation(wand), 'PASS_PHASE']);
    expect(validate(start, who, activation(wand)).ok).toBe(true);
    const paid = act(start, who, activation(wand));
    expect([names(paid.stack.map(i => i.card)), paid[who + 'ManaPool'].C, paid[who + 'Battlefield'][0].tapped]).toEqual([['Wand of Wonder Ability'], 0, true]);
    const cast = resolveScriptedItem(paid, paid.stack.at(-1), ctx).state;
    expect([names(cast.stack.map(i => i.card)), cast.stack.map(i => i.controller), cast.pendingResolutionCast ?? null]).toEqual([['Divination', 'Shock'], [who, who], null]);
    expect([logged(cast, /\[Dice\] 12 — X is two\./), logged(cast, /may cast up to 2 of "Divination", "Shock" without paying their mana costs\./),
      logged(cast, /turns over their whole library \(2 card\(s\)\) and finds nothing matching; all are shuffled back into it\./)]).toEqual([true, true, true]);
    // The cards passed over are back in their libraries; nothing is left in exile.
    expect(others.map(seat => [names(cast[seat + 'Library']).sort(), exiled(cast, seat)]))
      .toEqual([[['Forest', 'Grizzly Bears', 'Island'], []], [['Craw Wurm', 'Forest'], []], [['Island'], []]]);
    const done = settle(cast);
    expect([done[who + 'Hand'].length, SEATS.filter(seat => done[seat + 'Life'] === 38).length, names(done[others[0] + 'Graveyard']), names(done[others[2] + 'Graveyard']), done[who + 'Graveyard']])
      .toEqual([2, 1, ['Divination'], ['Shock'], []]);
    expect([done.stack, queue.length, fallback(done)]).toEqual([[], 0, false]);
  });

  it.each(ENGINE)('%s on a 5 may cast only one: it takes the greater mana value, and the Shock stays exiled with no way to cast it', who => {
    rolls(5);
    const { s: start, wand, others } = table(who);
    const paid = act(start, who, activation(wand)), cast = resolveScriptedItem(paid, paid.stack.at(-1), ctx).state;
    expect([names(cast.stack.map(i => i.card)), cast.pendingResolutionCast ?? null, exiled(cast, others[2]), logged(cast, /\[Dice\] 5 — X is one\./)])
      .toEqual([['Divination'], null, [['Shock', false]], true]);
  });

  it('the human casts as it resolves: the window offers both cards, closes when finished, and with X one closes on the first cast', () => {
    rolls(20, 3);
    const { s: start, wand } = table('player', 4, true);
    const paid = act(start, 'player', activation(wand));
    let s = resolveScriptedItem(paid, paid.stack.at(-1), ctx).state;
    const divination = s.aiExile[0], shock = s.ai3Exile[0];
    expect(s.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: 'Wand of Wonder', multiple: true, castsLeft: 3, cleanup: 'remainExiled',
      cardIds: [divination.instanceId, shock.instanceId] });
    expect([names(s.stack.map(i => i.card)), exiled(s, 'ai'), exiled(s, 'ai3'), logged(s, /\[Dice\] 20 — X is three\./)]).toEqual([['Wand of Wonder Ability'], [['Divination', true]], [['Shock', true]], true]);
    s = act(s, 'player', { type: 'CAST_SPELL', cardId: shock.instanceId, targetCardId: 'ai2' });
    expect(s.pendingResolutionCast).toMatchObject({ cardIds: [divination.instanceId], castsLeft: 2 });
    // "Finish casting": the Divination stays exiled, its permission gone, and the ability leaves the stack.
    s = finishResolutionCast(s, null, ctx);
    expect([s.pendingResolutionCast, names(s.stack.map(i => i.card)), exiled(s, 'ai')]).toEqual([null, ['Shock'], [['Divination', false]]]);
    const done = settle(s);
    expect([done.ai2Life, names(done.ai3Graveyard), done.playerHand.length, fallback(done)]).toEqual([38, ['Shock'], 0, false]);
    // X is one: the first cast is the last.
    const again = act(start, 'player', activation(wand));
    let one = resolveScriptedItem(again, again.stack.at(-1), ctx).state;
    expect(one.pendingResolutionCast).toMatchObject({ castsLeft: 1, cardIds: [one.aiExile[0].instanceId, one.ai3Exile[0].instanceId] });
    one = act(one, 'player', { type: 'CAST_SPELL', cardId: one.aiExile[0].instanceId });
    expect([one.pendingResolutionCast, names(one.stack.map(i => i.card)), exiled(one, 'ai3')]).toEqual([null, ['Divination'], [['Shock', false]]]);
  });

  it('with no instant or sorcery in any library, every library is shuffled back and nothing is cast', () => {
    rolls(20);
    const { s: start, wand, others } = table('ai');
    const bare = { ...start, ...Object.fromEntries(others.map(seat => [seat + 'Library', [card('Forest', seat), card('Island', seat)]])) };
    const paid = act(bare, 'ai', activation(wand)), done = settle(paid);
    expect([done.stack, done.pendingResolutionCast, others.map(seat => names(done[seat + 'Library']).sort()), logged(done, /no instant or sorcery card was exiled — nothing to cast\./)])
      .toEqual([[], null, others.map(() => ['Forest', 'Island']), true]);
  });
});

describe("Lae'zel's Acrobatics (EDHREC cluster 529)", () => {
  // `who` holds the Acrobatics and four Plains beside an Elvish Visionary, a
  // Craw Wurm, a Bear token and a Sol Ring; `foe` is the active player.
  const table = (who, extra = {}) => {
    const foe = foeOf(who), acrobatics = card("Lae'zel's Acrobatics", who), wurm = card('Craw Wurm', who);
    const bear = { ...card('Grizzly Bears', who), isToken: true, typeLine: 'Token Creature — Bear' };
    const s = { ...board(foe, { priorityPlayer: who }), [who + 'Hand']: [acrobatics], [who + 'Library']: Array.from({ length: 4 }, () => card('Island', who)),
      [who + 'Battlefield']: [card('Elvish Visionary', who), wurm, bear, card('Sol Ring', who), ...Array.from({ length: 4 }, () => card('Plains', who))], ...extra };
    return { foe, acrobatics, wurm, s };
  };
  const cast = c => ({ type: 'CAST_SPELL', cardId: c.instanceId });
  const creatures = (s, who) => names(s[who + 'Battlefield'].filter(c => /Creature/.test(c.typeLine)));

  it('reads the exile before the roll and the rows that bring "those cards" back; a row that does not, or a "those cards" row under a plain roll, refuses the table', () => {
    const acrobatics = card("Lae'zel's Acrobatics", 'ai'), [line] = compileAbilities(acrobatics);
    expect(line).toMatchObject({ kind: 'spell', confidence: 'parsed', effects: [{ kind: 'rollDice', count: 1, sides: 20, first: { kind: 'exileOwnCreatures', nontoken: true } }] });
    const rolled = diceTable(acrobatics);
    expect([rolled.staged, rolled.rows.map(r => [r.min, r.max, r.effects])]).toMatchObject([true, [[1, 9, [{ kind: 'rollReturnThose', atNextEndStep: true }]],
      [10, 20, [{ kind: 'rollReturnThose', exileAgain: true }, { kind: 'rollReturnThose', atNextEndStep: true }]]]]);
    expect(diceTable({ ...acrobatics, rulesText: acrobatics.rulesText.replace(/1—9 \| [^\n]+/, '1—9 | Draw a card.') })).toBe(null);
    expect(diceTable({ ...acrobatics, rulesText: acrobatics.rulesText.replace(/^[^\n]+/, 'Roll a d20.') })).toBe(null);
    // Ghostway's own sentence pair is untouched by the row reader.
    expect(parseEffectAtoms("Return those cards to the battlefield under their owner's control at the beginning of the next end step.").map(e => e.kind)).toEqual(['unparsed']);
  });

  it.each(ENGINE)("%s holds it in its own main phase and answers a Wrath of God with it: on a 3 its nontoken creatures sit the Wrath out in exile and return at the next end step", who => {
    rolls(3);
    const { s: start, foe, acrobatics } = table(who);
    expect(plan({ ...start, activePlayer: who }, who).map(a => a.type)).toEqual(['PASS_PHASE']);
    const wrath = spellItem(card('Wrath of God', foe), foe), s = { ...start, stack: [wrath] };
    expect([respond(s, who), validate(s, who, cast(acrobatics)).ok]).toEqual([cast(acrobatics), true]);
    const answered = act(s, who, respond(s, who)), flickered = resolveScriptedItem(answered, answered.stack.at(-1), ctx).state;
    expect([names(flickered.stack.map(i => i.card)), creatures(flickered, who), names(flickered[who + 'Exile']), names(flickered[who + 'Graveyard'])])
      .toEqual([['Wrath of God'], ['Grizzly Bears'], ['Elvish Visionary', 'Craw Wurm'], ["Lae'zel's Acrobatics"]]);
    expect(flickered.logHistory.filter(l => /Acrobatics|\[Dice\]/.test(l)).slice(1).map(l => l.replace(/^\[Dice\] \S+ rolls/, '[Dice] ~ rolls'))).toEqual([
      `"Lae'zel's Acrobatics" exiles "Elvish Visionary", "Craw Wurm".`, `[Dice] ~ rolls a d20 for "Lae'zel's Acrobatics": 3.`,
      "[Dice] 3 — Return those cards to the battlefield under their owner's control at the beginning of the next end step.",
      `"Lae'zel's Acrobatics": "Elvish Visionary", "Craw Wurm" return to the battlefield at the beginning of the next end step.`, `"Lae'zel's Acrobatics" resolves and moves to Graveyard.`]);
    const wiped = drain(flickered);
    expect([creatures(wiped, who), wiped[who + 'Hand'].length]).toEqual([[], 0]);
    const back = endStep(wiped);
    expect([creatures(back, who).sort(), names(back[who + 'Exile']), back[who + 'Hand'].length, back.delayedDepartures, fallback(back)])
      .toEqual([['Craw Wurm', 'Elvish Visionary'], [], 1, [], false]);
  });

  it.each(ENGINE)('%s on a 15 has them enter twice: back at once and exiled again (the Visionary draws), then back at the next end step (it draws again); a Murder or a Swords aimed at its creature is answered, a Bolt at its face is not', who => {
    rolls(15);
    const { s: start, foe, acrobatics, wurm } = table(who);
    const at = (name, targetCardId) => ({ ...start, stack: [spellItem(card(name, foe), foe, { targetCardId })] });
    expect([respond(at('Murder', wurm.instanceId), who), respond(at('Swords to Plowshares', wurm.instanceId), who), respond(at('Lightning Bolt', who), who), respond(at('Divination', null), who)])
      .toEqual([cast(acrobatics), cast(acrobatics), undefined, undefined]);
    const answered = act(at('Murder', wurm.instanceId), who, cast(acrobatics)), twice = resolveScriptedItem(answered, answered.stack.at(-1), ctx).state;
    expect([names(twice.stack.map(i => i.card)), creatures(twice, who), names(twice[who + 'Exile']), logged(twice, /"Elvish Visionary", "Craw Wurm" return to the battlefield and are exiled again\./)])
      .toEqual([['Murder', 'Elvish Visionary ETB Trigger'], ['Grizzly Bears'], ['Elvish Visionary', 'Craw Wurm'], true]);
    const settled = drain(twice);
    // The Murder's target is a new object in exile: it does nothing.
    expect([settled[who + 'Hand'].length, names(settled[who + 'Graveyard']), names(settled[who + 'Exile'])]).toEqual([1, ["Lae'zel's Acrobatics"], ['Elvish Visionary', 'Craw Wurm']]);
    const back = endStep(settled);
    expect([creatures(back, who).sort(), back[who + 'Hand'].length, fallback(back)]).toEqual([['Craw Wurm', 'Elvish Visionary', 'Grizzly Bears'], 2, false]);
  });

  it("the human's cast asks nothing: the roll is logged, a creature it controls but does not own returns to its owner, and one gone from exile by the end step is not found", () => {
    rolls(7, 20);
    const stolen = card('Hill Giant', 'ai2');
    const { s: start, acrobatics } = table('player');
    const h = human({ ...start, playerBattlefield: [...start.playerBattlefield, stolen] }, 'player');
    const done = drain(act(h, 'player', cast(acrobatics)));
    expect([done.stack, done.pendingResolutionChoice ?? null, names(done.playerExile), names(done.ai2Exile), logged(done, /\[Dice\] PLAYER rolls a d20 for "Lae'zel's Acrobatics": 7\./)])
      .toEqual([[], null, ['Elvish Visionary', 'Craw Wurm'], ['Hill Giant'], true]);
    const back = endStep({ ...done, playerExile: done.playerExile.filter(c => c.name !== 'Craw Wurm') });
    expect([creatures(back, 'player').sort(), creatures(back, 'ai2'), logged(back, /cannot find that card in exile — it already left\./), fallback(back)])
      .toEqual([['Elvish Visionary', 'Grizzly Bears'], ['Hill Giant'], true, false]);
    // With no nontoken creature the die is still thrown, and nothing moves.
    const bare = human({ ...start, playerBattlefield: start.playerBattlefield.filter(c => !/^Creature/.test(c.typeLine)) }, 'player');
    const none = drain(act(bare, 'player', cast(acrobatics)));
    expect([none.stack, names(none.playerExile), creatures(none, 'player'), queue.length, logged(none, /PLAYER controls no nontoken creature to exile\./), logged(none, /\[Dice\] 20 — Return those cards/)])
      .toEqual([[], [], ['Grizzly Bears'], 0, true, true]);
  });
});

describe('Ancient Bronze Dragon (EDHREC cluster 529)', () => {
  const table = (who, asHuman = false) => {
    const foe = foeOf(who), bronze = card('Ancient Bronze Dragon', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who), giant = card('Hill Giant', foe);
    const s = board(who, { currentPhase: 'combatDamage', [who + 'Battlefield']: [bronze, bears, wurm], [foe + 'Battlefield']: [giant] });
    return { foe, bronze, bears, wurm, giant, s: asHuman ? human(s, who) : s };
  };

  it('reads the roll and its reflexive ability, whose payoff with a number in X is the counters on each of up to two targets', () => {
    const trigger = compileAbilities(card('Ancient Bronze Dragon', 'ai')).find(a => a.kind === 'triggered');
    expect(trigger.effects).toMatchObject([{ kind: 'rollDice', sides: 20 }, { kind: 'resultReflexive', payoff: 'put X +1/+1 counters on each of up to two target creatures' }]);
    expect(soleInlineDiceShape(trigger)).toMatchObject({ sides: 20, consumers: [{ kind: 'resultReflexive' }] });
    for (const n of [1, 20]) expect(rolledPayoffAtoms(trigger.effects[1].payoff, n)).toMatchObject([{ kind: 'fixedTargets', action: 'counter', types: ['creature'], amount: n, counterType: '+1/+1', min: 0, max: 2 }]);
  });

  it.each(ENGINE)('%s rolls a 12 and puts twelve +1/+1 counters on each of its two biggest creatures, none on an opponent\'s', who => {
    rolls(12);
    const { s: start, bronze, foe } = table(who);
    const stacked = hit(start, who, bronze), rolled = resolveScriptedItem(stacked, stacked.stack.at(-1), ctx).state;
    expect(rolled.stack.map(i => [i.card.name, i.card.rulesText, i.targetCardIds.length]))
      .toEqual([['Ancient Bronze Dragon Reflexive Trigger', 'When you do, put 12 +1/+1 counters on each of up to two target creatures.', 2]]);
    const s = drain(rolled);
    expect([s[who + 'Battlefield'].map(c => [c.name, plus(c)]), s[foe + 'Battlefield'].map(plus)])
      .toEqual([[['Ancient Bronze Dragon', 12], ['Grizzly Bears', 0], ['Craw Wurm', 12]], [0]]);
    expect([s.stack, queue.length, fallback(s), logged(s, /\[Dice\] .+ rolls a d20 for "Ancient Bronze Dragon": 12\./)]).toEqual([[], 0, false, true]);
  });

  it.each(ENGINE)('%s: a target gone before the reflexive ability resolves gets nothing and the other still gets its counters; a 1 is one counter each', who => {
    rolls(5);
    const { s: start, bronze } = table(who);
    const stacked = hit(start, who, bronze), rolled = resolveScriptedItem(stacked, stacked.stack.at(-1), ctx).state;
    const s = drain({ ...rolled, [who + 'Battlefield']: rolled[who + 'Battlefield'].filter(c => c.name !== 'Craw Wurm') });
    expect(s[who + 'Battlefield'].map(c => [c.name, plus(c)])).toEqual([['Ancient Bronze Dragon', 5], ['Grizzly Bears', 0]]);
    rolls(1);
    const low = drain(hit(start, who, bronze));
    expect(low[who + 'Battlefield'].map(plus)).toEqual([1, 0, 1]);
  });

  it('the human chooses up to two target creatures once the roll is known — any creature, at most two, or none', () => {
    rolls(3, 3);
    const { s: start, bronze, bears, wurm, giant } = table('player', true);
    let s = drain(hit(start, 'player', bronze));
    expect([s.pendingZoneTarget.sourceCardName, names(offered(s)), logged(s, /PLAYER rolls a d20 for "Ancient Bronze Dragon": 3\./)])
      .toEqual(['Ancient Bronze Dragon', ['Ancient Bronze Dragon', 'Grizzly Bears', 'Craw Wurm', 'Hill Giant'], true]);
    expect(choose(s, bronze, bears, wurm)).toBe(s);
    const done = drain(choose(s, bears, giant));
    expect([done.playerBattlefield.map(plus), done.aiBattlefield.map(plus), done.stack, fallback(done)]).toEqual([[0, 3, 0], [3], [], false]);
    s = drain(hit(start, 'player', bronze));
    const none = drain(choose(s));
    expect([none.playerBattlefield.map(plus), none.aiBattlefield.map(plus), none.stack]).toEqual([[0, 0, 0], [0], []]);
  });
});

describe('The Deck of Many Things (EDHREC cluster 529)', () => {
  // `who` holds the Deck and {2}, `hand` Islands in hand; a Grizzly Bears in
  // its graveyard, a Craw Wurm and a Hill Giant in two others'.
  const table = (who, hand = 0, asHuman = false) => {
    const deck = card('The Deck of Many Things', who), others = SEATS.filter(s => s !== who);
    const s = board(who, { [who + 'Battlefield']: [deck], [who + 'ManaPool']: pool({ C: 2 }), [who + 'Hand']: Array.from({ length: hand }, () => card('Island', who)),
      [who + 'Library']: Array.from({ length: 4 }, () => card('Forest', who)), [who + 'Graveyard']: [card('Grizzly Bears', who)],
      [others[0] + 'Graveyard']: [card('Craw Wurm', others[0])], [others[1] + 'Graveyard']: [card('Hill Giant', others[1]), card('Lightning Bolt', others[1])] });
    return { deck, others, s: asHuman ? human(s, who) : s };
  };
  const draw = (s, who, deck) => drain(act(s, who, activation(deck)));
  const dies = (s, who, c) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' }], who, ctx));

  it('reads the roll with the hand taken off it and its floor, a card at random, two cards, and the creature card whose death loses its owner the game', () => {
    const deck = card('The Deck of Many Things', 'ai'), rolled = diceTable(deck);
    expect(activated(deck).effects).toMatchObject([{ kind: 'rollDice', count: 1, sides: 20, modifier: { sign: -1, of: 'cardsInHand' }, floor: { max: 0, text: 'Discard your hand.' } }]);
    expect([rolled.staged, rolled.rows.map(r => [r.min, r.max, r.effects])]).toMatchObject([true, [[1, 9, [{ kind: 'randomGraveyardReturn', types: null }]],
      [10, 19, [{ kind: 'draw', amount: 2 }]], [20, 20, [{ kind: 'rollReanimate', types: ['creature'], anyGraveyard: true, diesOwnerLoses: true }]]]]);
    // The typed random return reads as it did.
    expect(parseEffectAtoms('Return an instant or sorcery card at random from your graveyard to your hand.')).toMatchObject([{ kind: 'randomGraveyardReturn', types: ['instant', 'sorcery'] }]);
  });

  it.each(ENGINE)('%s rolls it with an empty hand, not with three cards: a 7 returns its one graveyard card, a 14 draws two; with three cards in hand a 2 is −1 and the hand is discarded', who => {
    const { s: start, deck } = table(who);
    const { s: full, deck: held } = table(who, 3);
    expect([plan(start, who)[0], plan(full, who).some(a => a.type === 'ACTIVATE_ABILITY'), validate(full, who, activation(held)).ok]).toEqual([activation(deck), false, true]);
    rolls(7);
    const back = draw(start, who, deck);
    expect([names(back[who + 'Hand']), back[who + 'Graveyard'], back[who + 'Battlefield'][0].tapped, back[who + 'ManaPool'].C]).toEqual([['Grizzly Bears'], [], true, 0]);
    rolls(14);
    const drew = draw(start, who, deck);
    expect([names(drew[who + 'Hand']), logged(drew, /subtracts 0 \(cards in hand\): 14\./), logged(drew, /\[Dice\] 14 — Draw two cards\./)]).toEqual([['Forest', 'Forest'], true, true]);
    rolls(2);
    const lost = draw(full, who, held);
    expect([lost[who + 'Hand'], names(lost[who + 'Graveyard']), logged(lost, /subtracts 3 \(cards in hand\): -1\./), logged(lost, /\[Dice\] -1 — the result is 0 or less: Discard your hand\./), lost.stack, fallback(lost)])
      .toEqual([[], ['Grizzly Bears', 'Island', 'Island', 'Island'], true, true, [], false]);
    // Three cards off a 12 is a 9: the low row, not the draw.
    rolls(12);
    const low = draw(full, who, held);
    expect([names(low[who + 'Hand']), low[who + 'Graveyard']]).toEqual([['Island', 'Island', 'Island', 'Grizzly Bears'], []]);
  });

  it.each(ENGINE)("%s on a 20 takes the creature card of the greatest mana value from any graveyard; when that creature dies its owner loses the game, and no other death wakes the Deck", who => {
    rolls(20);
    const { s: start, deck, others } = table(who);
    const raised = draw(start, who, deck), wurm = raised[who + 'Battlefield'].find(c => c.name === 'Craw Wurm');
    expect([names(raised[who + 'Battlefield']), wurm.owner, wurm.diesOwnerLoses, raised[others[0] + 'Graveyard'], logged(raised, /"Craw Wurm": when it dies, .+ loses the game \("The Deck of Many Things"\)\./)])
      .toEqual([['The Deck of Many Things', 'Craw Wurm'], others[0], { controller: who, owner: others[0], sourceName: 'The Deck of Many Things' }, [], true]);
    // Another creature's death is nothing to the Deck.
    const bears = card('Grizzly Bears', who), quiet = applyMutations({ ...raised, [who + 'Battlefield']: [...raised[who + 'Battlefield'], bears] }, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }], who, ctx);
    expect(quiet.stack).toEqual([]);
    const dead = applyMutations(raised, [{ type: 'MOVE_CARD', cardId: wurm.instanceId, to: 'graveyard' }], who, ctx);
    expect(dead.stack.map(i => [i.card.name, i.controller])).toEqual([['The Deck of Many Things Delayed Loss', who]]);
    const over = drain(dead);
    expect([SEATS.filter(seat => isEliminated(over, seat)), logged(over, /"Craw Wurm" died — .+, its owner, loses the game\./), over.stack, fallback(over)]).toEqual([[others[0]], true, [], false]);
  });

  it('the human on a 20 chooses the card from every graveyard — one must be chosen; the creature bounced and replayed, or exiled, loses nobody the game', () => {
    rolls(20);
    const { s: start, deck } = table('player', 0, true);
    let s = draw(start, 'player', deck);
    expect(s.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', sourceCardName: 'The Deck of Many Things', resumeKey: 'rollTable', min: 1, max: 1, payload: { stage: 'raise' } });
    expect([s.pendingResolutionChoice.cards.map(c => [c.name, c.targetZoneLabel]), answerResolutionChoice(s, [], ctx) === s])
      .toEqual([[['Grizzly Bears', "PLAYER's graveyard"], ['Craw Wurm', "AI's graveyard"], ['Hill Giant', "AI2's graveyard"]], true]);
    s = answerResolutionChoice(s, [s.pendingResolutionChoice.cards.find(c => c.name === 'Hill Giant').instanceId], ctx);
    const giant = s.playerBattlefield.find(c => c.name === 'Hill Giant');
    expect([names(s.playerBattlefield), giant.owner, giant.diesOwnerLoses.owner, s.stack, s.pendingResolutionChoice ?? null, fallback(s)]).toEqual([['The Deck of Many Things', 'Hill Giant'], 'ai2', 'ai2', [], null, false]);
    // Exiled: no death. Returned to its owner's hand and replayed: a new object, unwatched.
    const exiled = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: giant.instanceId, to: 'exile' }], 'player', ctx));
    expect([exiled.stack, SEATS.filter(seat => isEliminated(exiled, seat))]).toEqual([[], []]);
    const bounced = applyMutations(s, [{ type: 'MOVE_CARD', cardId: giant.instanceId, to: 'hand' }], 'player', ctx);
    const replayed = applyMutations(bounced, [{ type: 'MOVE_CARD', cardId: giant.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', ctx);
    expect(replayed.ai2Battlefield.map(c => [c.name, c.diesOwnerLoses ?? null])).toEqual([['Hill Giant', null]]);
    const died = dies(replayed, 'ai2', giant);
    expect([died.stack, SEATS.filter(seat => isEliminated(died, seat)), names(died.ai2Graveyard)]).toEqual([[], [], ['Lightning Bolt', 'Hill Giant']]);
    // The watched creature's death: AI2, its owner, loses — the human controlled it.
    const over = dies(s, 'player', giant);
    expect([SEATS.filter(seat => isEliminated(over, seat)), logged(over, /"Hill Giant" died — AI2, its owner, loses the game\./)]).toEqual([['ai2'], true]);
  });
});

describe('Treasure Chest (EDHREC cluster 529)', () => {
  // `who` holds the Chest and {4}, with a five-card library.
  const table = (who, library = ['Island', 'Sol Ring', 'Craw Wurm', 'Island', 'Forest'], asHuman = false) => {
    const chest = card('Treasure Chest', who);
    const s = board(who, { [who + 'Battlefield']: [chest], [who + 'ManaPool']: pool({ C: 4 }), [who + 'Library']: library.map(n => card(n, who)) });
    return { chest, s: asHuman ? human(s, who) : s };
  };
  const open = (s, who, chest) => drain(act(s, who, activation(chest)));

  it('reads the roll and four rows: the flavour word is no part of the 1, and the 20 is the search with an artifact\'s own destination', () => {
    const chest = card('Treasure Chest', 'ai'), rolled = diceTable(chest);
    expect([activated(chest).costs.map(c => c.kind), activated(chest).effects]).toMatchObject([['mana', 'sacrifice'], [{ kind: 'rollDice', count: 1, sides: 20 }]]);
    expect([rolled.staged, rolled.rows.map(r => [r.min, r.max, r.effects.map(e => e.kind)])])
      .toEqual([true, [[1, 1, ['life']], [2, 9, ['token']], [10, 19, ['life', 'draw']], [20, 20, ['rollSearch']]]]);
    expect([rolled.rows[0].effects[0], rolled.rows[3].effects[0]]).toMatchObject([{ kind: 'life', amount: -3, who: 'you' },
      { kind: 'rollSearch', filter: { any: true }, destination: 'hand', mayPut: { type: 'artifact', destination: 'battlefield' } }]);
    // A row nobody reads still refuses the whole table.
    expect(diceTable({ ...chest, rulesText: chest.rulesText.replace('2—9 | Create five Treasure tokens.', '2—9 | Dance a jig.') })).toBe(null);
  });

  it.each(ENGINE)('%s opens it with {4} to spare: a 1 costs 3 life, a 7 makes five Treasures, a 15 gains 3 life and draws three', who => {
    const { s: start, chest } = table(who);
    expect([plan(start, who)[0], plan({ ...start, [who + 'ManaPool']: pool({ C: 3 }) }, who)[0].type, validate(start, who, activation(chest)).ok])
      .toEqual([activation(chest), 'PASS_PHASE', true]);
    rolls(1);
    const trapped = open(start, who, chest);
    expect([trapped[who + 'Life'], names(trapped[who + 'Graveyard']), trapped[who + 'Battlefield'], logged(trapped, /\[Dice\] 1 — Trapped! — You lose 3 life\./)]).toEqual([37, ['Treasure Chest'], [], true]);
    rolls(7);
    const rich = open(start, who, chest);
    expect([names(rich[who + 'Battlefield']), rich[who + 'Life']]).toEqual([Array.from({ length: 5 }, () => 'Treasure Token'), 40]);
    rolls(15);
    const fed = open(start, who, chest);
    expect([fed[who + 'Life'], names(fed[who + 'Hand']), fed.stack, queue.length, fallback(fed)]).toEqual([43, ['Island', 'Sol Ring', 'Craw Wurm'], [], 0, false]);
  });

  it.each(ENGINE)('%s on a 20 finds by its policy: an artifact goes onto the battlefield, any other card into its hand unnamed, and its library is shuffled', who => {
    rolls(20);
    const { s: start, chest } = table(who, ['Island', 'Sol Ring', 'Forest']);
    const found = open(start, who, chest);
    expect([names(found[who + 'Battlefield']), found[who + 'Hand'], names(found[who + 'Library']).sort(), logged(found, /searches their library and puts "Sol Ring" onto the battlefield/)])
      .toEqual([['Sol Ring'], [], ['Forest', 'Island'], true]);
    rolls(20);
    const { s: other, chest: second } = table(who);
    const kept = open(other, who, second);
    expect([names(kept[who + 'Hand']), kept[who + 'Battlefield'], kept[who + 'Library'].length, logged(kept, /Craw Wurm/), logged(kept, /searches their library and puts a card into their hand \("Treasure Chest"\)\./), fallback(kept)])
      .toEqual([['Craw Wurm'], [], 4, false, true, false]);
  });

  it('the human on a 20 finds a card — one must be found — and is asked where an artifact goes; any other card goes to the hand unasked', () => {
    rolls(20, 20, 20);
    const { s: start, chest } = table('player', undefined, true);
    const find = s => s.pendingResolutionChoice.cards.find(c => c.name === s.wanted);
    let s = open(start, 'player', chest);
    expect(s.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', sourceCardName: 'Treasure Chest', resumeKey: 'rollTable', min: 1, max: 1, payload: { stage: 'find' } });
    expect([names(s.pendingResolutionChoice.cards), s.stack.length, answerResolutionChoice(s, [], ctx) === s]).toEqual([['Island', 'Sol Ring', 'Craw Wurm', 'Island', 'Forest'], 1, true]);
    s = answerResolutionChoice(s, [find({ ...s, wanted: 'Sol Ring' }).instanceId], ctx);
    expect(s.pendingResolutionChoice).toMatchObject({ kind: 'options', labels: ['Put "Sol Ring" onto the battlefield', 'Put "Sol Ring" into your hand'], choiceNote: '"Sol Ring" is an artifact card.', payload: { stage: 'put' } });
    const put = answerResolutionChoice(s, 0, ctx);
    expect([names(put.playerBattlefield), put.playerHand, put.playerLibrary.length, put.stack, put.pendingResolutionChoice ?? null, fallback(put)]).toEqual([['Sol Ring'], [], 4, [], null, false]);
    const held = answerResolutionChoice(s, 1, ctx);
    expect([held.playerBattlefield, names(held.playerHand), logged(held, /Sol Ring/), logged(held, /PLAYER searches their library and puts a card into their hand/)]).toEqual([[], ['Sol Ring'], false, true]);
    // A creature card: no second question.
    let again = open(start, 'player', chest);
    again = answerResolutionChoice(again, [find({ ...again, wanted: 'Craw Wurm' }).instanceId], ctx);
    expect([again.pendingResolutionChoice ?? null, names(again.playerHand), again.stack]).toEqual([null, ['Craw Wurm'], []]);
    // An empty library asks nothing.
    const bare = open({ ...start, playerLibrary: [] }, 'player', chest);
    expect([bare.pendingResolutionChoice ?? null, bare.stack, logged(bare, /finds nothing, then shuffles\./)]).toEqual([null, [], true]);
  });
});
