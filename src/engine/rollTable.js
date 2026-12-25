// EDHREC cluster 529 — the rung of a STAGED d20 table (abilities.js
// `diceTable`): a roll line that chooses something first or reads an X its
// rows define, or an outcome row that is a decision or names what the roll
// line chose.
//
// The roll is made as the ability resolves and logged before anything reads
// it (a die roll is public; CR 706.2). What the roll line chose is checked
// first: with its target gone the ability doesn't resolve and no die is
// thrown (CR 608.2b). A human controller is asked what a row leaves open
// through the one parked resolution choice (`pendingResolutionChoice`, the
// stack item kept until the answer); an engine seat answers by policy. What
// the rows did is applied in one batch once the last roll is read, each
// roll's event ahead of its outcome.
//
// Delina, Wild Mage — "choose target creature you control, then roll a d20.
// 1—14 | Create a tapped and attacking token that's a copy of that creature,
// except it's not legendary and it has "At end of combat, exile this token."
// 15—20 | Create one of those tokens. You may roll again." Each roll makes
// one token; on 15—20 the human is asked whether to roll again and an engine
// seat always does. The tokens enter together, each attacking the player or
// planeswalker its controller chooses (an engine seat: the player Delina
// attacks), and are exiled at end of combat (the myriad departure). The
// target is announced as the trigger goes on the stack.
//
// Wand of Wonder — "Roll a d20. Each opponent exiles cards from the top of
// their library until they exile an instant or sorcery card, then shuffles
// the rest into their library. You may cast up to X instant and/or sorcery
// spells from among cards exiled this way without paying their mana costs.
// 1—9 | X is one. 10—19 | X is two. 20 | X is three." The casts are made
// while the ability resolves (CR 608.2g) through the free-cast window
// (`pendingResolutionCast`, engine/resolutionCast.js), which closes with the
// Xth cast; a card not cast stays exiled. An engine seat is offered the
// greatest mana values first (resolution.js answers its window).
//
// Lae'zel's Acrobatics — "Exile all nontoken creatures you control, then
// roll a d20. 1—9 | Return those cards to the battlefield under their
// owner's control at the beginning of the next end step. 10—20 | Return
// those cards to the battlefield under their owner's control, then exile
// them again. Return those cards … at the beginning of the next end step."
// The exile happens before the die is thrown; "those cards" are the ones
// that reached exile. On 10—20 they come back and are exiled again in the
// same resolution — two entries, no state-based check between — and each
// card returns by its own delayed trigger at the next end step (Ghostway's).
//
// The Deck of Many Things — "{2}, {T}: Roll a d20 and subtract the number of
// cards in your hand. If the result is 0 or less, discard your hand. 1—9 |
// Return a card at random from your graveyard to your hand. 10—19 | Draw two
// cards. 20 | Put a creature card from any graveyard onto the battlefield
// under your control. When that creature dies, its owner loses the game."
// The hand is counted as the ability resolves and comes off the roll before
// the table is read (CR 706.2); a result of 0 or less reads no row. The 20's
// creature card is chosen as it resolves (it is no target): a human picks, an
// engine seat takes the greatest mana value. The loss is a delayed trigger
// of the Deck's controller on that object (`diesOwnerLoses`).
//
// Treasure Chest — "{4}, Sacrifice this artifact: Roll a d20. 1 | Trapped! —
// You lose 3 life. 2—9 | Create five Treasure tokens. 10—19 | You gain 3 life
// and draw three cards. 20 | Search your library for a card. If it's an
// artifact card, you may put it onto the battlefield. Otherwise, put that
// card into your hand. Then shuffle." The plain rows emit as any table's do.
// On the 20 a human finds a card (one must be found: "a card" names no
// quality to miss, CR 701.19b) and, for an artifact, is asked where it goes;
// an engine seat finds by its search policy and puts an artifact onto the
// battlefield. A card put into a hand is never named in the log.

import { diceTable, diceRowFor, triggerTargetSpec, toMutations, matchesSearchFilter, parseEffectAtoms } from './abilities';
import { performRoll, rollLogLines } from './dice';
import { applyMutations } from './mutations';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { canTarget } from './targeting';
import { findPermanent, zoneKey, seatIsAi, seatIsHuman, labelFor, opponentsOf, seatsOf, liveSeats, isEliminated } from './seats';
import { ownerOf } from './ownership';
import { beginExiledResolutionCast } from './resolutionCast';
import { policySearchMutation } from './searchPolicy';
import { searchableCards, searchAgentOf } from './searchHosers';
import { spellManaValue } from './delayedMana';
import { tokenCopySpec } from './tokens';
import { turnOrdinal, endStepKeyOf } from './phases';
import { registerResumer } from './resumers';

const RESUME_KEY = 'rollTable';
const sourceOf = (item) => item.card.originalCard || item.card;
const isSpellItem = (item) => !item.card.isAbility && !item.card.isTrigger;

/**
 * The staged table this stack item rolls on, or null: an activated or
 * triggered ability that is the table's roll line, or an instant or sorcery
 * whose first paragraph is.
 */
export const stagedRollTable = (item) => {
  const card = item?.card;
  if (!card) return null;
  const spell = isSpellItem(item);
  if (spell ? !/\b(?:instant|sorcery)\b/i.test(card.typeLine || '') || !/\broll a d\d+/i.test(card.rulesText || '')
    : !(card.ability?.effects || []).some(e => e.kind === 'rollDice')) return null;
  const table = diceTable(sourceOf(item));
  return table?.staged && table.count === 1 && (spell ? table.ability.kind === 'spell' : table.ability.raw === card.ability.raw) ? table : null;
};

/**
 * The staged table an instant or sorcery card rolls on, or null — what an
 * engine seat asks of a card in its hand (services/dummyAi.js): such a spell
 * answers something on the stack and is never cast into an empty main phase.
 */
export const rollTableSpell = (card) => (card && !card.isAbility && !card.isTrigger ? stagedRollTable({ card }) : null);

/**
 * What activating a staged table is worth to an engine seat (services/
 * dummyAi.js `abilityValue`): 0 holds it, null is no opinion (not one of
 * these). Wand of Wonder is rolled whenever an opponent has a library to dig.
 */
export const rollTableWorth = (state, seat, source, ability) => {
  if (ability?.kind !== 'activated' || !(ability.effects || []).some(e => e.kind === 'rollDice')) return null;
  const table = diceTable(source);
  if (!table?.staged || table.ability.raw !== ability.raw) return null;
  if (table.roll.then?.kind === 'opponentsDigCast') return opponentsOf(state, seat).some(s => (state[zoneKey(s, 'Library')] || []).length > 0) ? 4 : 0;
  // The Deck of Many Things: only with at most one card in hand to lose to a low roll.
  if (table.roll.modifier?.of === 'cardsInHand') return (state[zoneKey(seat, 'Hand')] || []).length <= 1 ? 4 : 0;
  // A plain roll for its rows (Treasure Chest): worth its cost whenever it can be paid.
  if (!table.roll.target && !table.roll.first && !table.roll.then) return 3;
  return 0;
};

const finish = (state, item, mutations, lines, ctx, extra = {}) => applyMutations(
  { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId), logHistory: [...state.logHistory, ...lines] },
  mutations, item.controller, { ...ctx, resolvingCard: item.card, ...extra });

// The roll line's target, announced as the trigger went on the stack
// (engine/zoneTargets.js) and legal only while it is that same object. An
// item that reaches here unaimed is aimed now: an engine seat's creature of
// the greatest power, then mana value, or the human's click (`ask`).
const aimed = (state, item, table, ctx) => {
  const controller = item.controller, source = sourceOf(item), statics = computeStatics(state);
  const spec = triggerTargetSpec(table.ability, source);
  const legal = (card, seat) => !!card && !card.phasedOut && (!spec.ownSideOnly || seat === controller) &&
    spec.legal(card, statics, state) && canTarget(source, controller, card, seat, statics);
  const announced = item.targetCardIds?.[0] || item.targetCardId || null;
  if (announced) {
    const hit = findPermanent(state, announced);
    const same = !Object.hasOwn(item, 'targetEnteredAt') || (hit?.card.enteredAt ?? null) === item.targetEnteredAt;
    return hit && same && legal(hit.card, hit.seat) ? { id: announced }
      : { line: `[Fizzle] "${source.name}": its target is no longer legal — no die is rolled.`, fizzled: true };
  }
  const own = (state[zoneKey(controller, 'Battlefield')] || []).filter(c => legal(c, controller));
  if (own.length && seatIsHuman(state, controller) && !ctx.skipTargeting) return { ask: true };
  if (own.length && seatIsAi(state, controller)) {
    const power = c => Number(effectiveStats(state, c).power) || 0;
    return { id: [...own].sort((a, b) => power(b) - power(a) || (Number(b.cmc) || 0) - (Number(a.cmc) || 0))[0].instanceId };
  }
  return { line: `[Trigger] "${source.name}": no ${spec.hint} ${own.length ? 'chosen' : 'to choose'} — no die is rolled.` };
};

// Wand of Wonder: each opponent digs to an instant or sorcery card and
// shuffles the rest back, then the window over the cards found opens.
const digAndCast = (state, item, then, run, events, ctx) => {
  const controller = item.controller, name = sourceOf(item).name, opponents = opponentsOf(state, controller);
  const exiled = (from) => opponents.flatMap(seat => from[zoneKey(seat, 'Exile')] || []);
  const before = new Set(exiled(state).map(c => c.instanceId));
  const dug = applyMutations(state, [...events, ...opponents.map(seat => ({ type: 'EXILE_UNTIL', from: seat, matchTypes: then.matchTypes, shuffleRest: true }))],
    controller, { ...ctx, resolvingCard: null });
  const manaValue = c => spellManaValue({ ...c, xValue: 0 });
  const found = exiled(dug).filter(c => !before.has(c.instanceId)).sort((a, b) => manaValue(b) - manaValue(a));
  const told = { ...dug, logHistory: [...dug.logHistory, found.length
    ? `"${name}": ${labelFor(controller)} may cast up to ${run.x} of ${found.map(c => `"${c.name}"`).join(', ')} without paying ${found.length === 1 ? 'its mana cost' : 'their mana costs'}.`
    : `"${name}": no instant or sorcery card was exiled — nothing to cast.`] };
  return beginExiledResolutionCast(told, item, found, { multiple: true, castsLeft: run.x });
};

// What the rolls made, applied once the last one is read.
const settle = (state, item, table, run, ctx) => {
  const controller = item.controller, source = sourceOf(item);
  const mutations = Array.from({ length: run.rolls }, () => ({ type: 'DICE_ROLLED', controller }));
  if (table.roll.then?.kind === 'opponentsDigCast') return digAndCast(state, item, table.roll.then, run, mutations, ctx);
  if (run.those) {
    // Lae'zel's rows. Only the cards still in exile are "those cards".
    const those = run.those.filter(t => seatsOf(state).some(seat => (state[zoneKey(seat, 'Exile')] || []).some(c => c.instanceId === t.cardId)));
    const list = those.map(t => `"${t.name}"`).join(', '), steps = run.back || [], lines = [];
    let next = state;
    if (those.length && steps.some(b => b.exileAgain)) {
      mutations.push(...those.map(t => ({ type: 'MOVE_CARD', cardId: t.cardId, to: 'battlefield', controller: t.owner, summoningSickness: true })),
        ...those.map(t => ({ type: 'MOVE_CARD', cardId: t.cardId, to: 'exile', controller: t.owner })));
      lines.push(`"${source.name}": ${list} return${those.length === 1 ? 's' : ''} to the battlefield and ${those.length === 1 ? 'is' : 'are'} exiled again.`);
    }
    if (those.length && steps.some(b => b.atNextEndStep)) {
      next = { ...state, delayedDepartures: [...(state.delayedDepartures || []), ...those.map(t => ({ controller, cardId: t.cardId, owner: t.owner,
        action: 'returnFromExile', sourceName: source.name, after: endStepKeyOf(state, controller) }))] };
      lines.push(`"${source.name}": ${list} return${those.length === 1 ? 's' : ''} to the battlefield at the beginning of the next end step.`);
    }
    return finish(next, item, mutations, lines, ctx);
  }
  if (run.search) {
    // Treasure Chest's 20. The applier searches (by policy, or the card the
    // human found), places the find and shuffles.
    const { atom, chosenId, put } = run.search;
    mutations.push({ ...policySearchMutation(controller, { filter: atom.filter, destination: atom.destination, amount: 1 }, source.name), mustFind: true,
      ...(chosenId ? { chosenIds: [chosenId] } : {}), ...(atom.mayPut && put !== false ? { typeDestination: atom.mayPut } : {}) });
  }
  if (run.plain) mutations.push(...toMutations({ effects: run.plain }, { controller, sourceCard: source, state, targetId: item.targetCardId }));
  if (run.raise) {
    // The Deck's 20: the chosen card, while it is still in a graveyard.
    const card = run.raise.chosenId ? graveyardCreatures(state, run.raise.atom).find(c => c.instanceId === run.raise.chosenId) : null;
    if (card) mutations.push({ type: 'LOG_MESSAGE', message: `"${source.name}": ${labelFor(controller)} puts "${card.name}" onto the battlefield.` },
      { type: 'MOVE_CARD', cardId: card.instanceId, to: 'battlefield', controller },
      ...(run.raise.atom.diesOwnerLoses ? [{ type: 'WATCH_DEATH_LOSS', cardId: card.instanceId, controller, sourceName: source.name }] : []));
    else mutations.push({ type: 'LOG_MESSAGE', message: `"${source.name}": no creature card in any graveyard — nothing is put onto the battlefield.` });
  }
  if (run.tokens > 0) {
    const copied = findPermanent(state, run.target)?.card || null;
    const recipe = copied ? tokenCopySpec(copied, { controller, amount: run.tokens }) : null;
    const defender = item.triggerContext?.payload?.defender || null;
    if (recipe) mutations.push({ ...recipe, ...(run.token.nonLegendary ? { typeLine: String(recipe.typeLine || '').replace(/\bLegendary\s+/i, '') } : {}),
      ...(run.token.tappedAttacking ? { tapped: true, attacking: true, ...(defender ? { defaultDefender: defender } : {}) } : {}),
      ...(run.token.exileAtEndOfCombat ? { delayedDeparture: { action: 'exile', at: 'endCombat', turn: turnOrdinal(state), group: true, sourceName: source.name } } : {}) });
  }
  return finish(state, item, mutations, [], ctx);
};

// The creature cards the Deck's 20 may take: every live seat's graveyard.
const graveyardCreatures = (state, atom) => liveSeats(state).flatMap(seat => (state[zoneKey(seat, 'Graveyard')] || [])
  .filter(c => atom.types.some(type => new RegExp(`\\b${type}\\b`, 'i').test(c.typeLine || ''))).map(c => ({ ...c, targetZoneLabel: `${labelFor(seat)}'s graveyard` })));
// What changes the result before the table is read (CR 706.2).
const modifierOf = (state, controller, modifier) => {
  const count = modifier.of === 'cardsInHand' ? (state[zoneKey(controller, 'Hand')] || []).length : 0;
  return { amount: modifier.sign * count, words: `${modifier.sign < 0 ? 'subtracts' : 'adds'} ${count} (cards in hand)` };
};

const ask = (item, fields, stage, run) => ({ type: 'resolutionChoice', controller: item.controller, who: item.controller, audience: item.controller,
  sourceCardName: sourceOf(item).name, resumeKey: RESUME_KEY, remainingSeats: [], answers: [], ...fields, payload: { itemId: item.instanceId, stage, run } });

// The human's search: the card found, then where an artifact goes. Under an
// opponent's Opposition Agent, or with nothing to find, the applier answers.
const askFind = (state, item, run) => {
  const controller = item.controller, { atom } = run.search, statics = computeStatics(state);
  if (searchAgentOf(state, controller)) return null;
  const legal = searchableCards(state, controller, controller, controller).filter(c => matchesSearchFilter(c, atom.filter, statics));
  if (!legal.length) return null;
  return { ...state, logHistory: [...state.logHistory, `${labelFor(controller)} looks through their library ("${sourceOf(item).name}").`],
    pendingResolutionChoice: ask(item, { kind: 'cards', cards: legal, min: 1, max: 1, choiceLabel: 'Find a card',
      prompt: `"${sourceOf(item).name}": search your library for a card${atom.mayPut ? ` — ${/^[aeiou]/.test(atom.mayPut.type) ? 'an' : 'a'} ${atom.mayPut.type} may go onto the battlefield, anything else into your hand` : ''}.` }, 'find', run) };
};
const askPut = (state, item, run, found) => ({ ...state, pendingResolutionChoice: ask(item, { kind: 'options', choiceLabel: 'option',
  labels: [`Put "${found.name}" onto the battlefield`, `Put "${found.name}" into your hand`],
  choiceNote: `"${found.name}" is ${/^[aeiou]/.test(run.search.atom.mayPut.type) ? 'an' : 'a'} ${run.search.atom.mayPut.type} card.` }, 'put', run) });

const MOST_ROLLS = 50;
// Roll, read the row, and either ask what it leaves open or roll on.
const rollOn = (state, item, table, run, ctx) => {
  const controller = item.controller, label = sourceOf(item).name;
  let next = state, tally = run;
  for (;;) {
    const roll = performRoll(next, controller, table.sides, 1), changed = table.roll.modifier ? modifierOf(next, controller, table.roll.modifier) : null;
    const result = roll.kept[0] + (changed ? changed.amount : 0), floor = table.roll.floor && result <= table.roll.floor.max ? table.roll.floor : null;
    const row = floor ? null : diceRowFor(table, result);
    next = { ...next, logHistory: [...next.logHistory, ...rollLogLines(roll, { controller, sides: table.sides, label }),
      ...(changed ? [`[Dice] ${labelFor(controller)} ${changed.words}: ${result}.`] : []),
      floor ? `[Dice] ${result} — the result is ${floor.max} or less: ${floor.text}` : `[Dice] ${result} — ${row ? row.text : 'no outcome for that result'}`] };
    tally = { ...tally, rolls: tally.rolls + 1, ...(floor ? { plain: parseEffectAtoms(floor.text) } : {}) };
    const token = (row?.effects || []).find(e => e.kind === 'rollTokenCopy'), x = (row?.effects || []).find(e => e.kind === 'rollX');
    if (token) tally = { ...tally, tokens: tally.tokens + 1, token };
    if (x) tally = { ...tally, x: x.amount };
    if (tally.those) tally = { ...tally, back: (row?.effects || []).filter(e => e.kind === 'rollReturnThose') };
    if (row && !row.staged) tally = { ...tally, plain: row.effects };
    const search = (row?.effects || []).find(e => e.kind === 'rollSearch');
    if (search) {
      tally = { ...tally, search: { atom: search } };
      const asked = seatIsHuman(next, controller) ? askFind(next, item, tally) : null;
      if (asked) return asked;
    }
    const raise = (row?.effects || []).find(e => e.kind === 'rollReanimate');
    if (raise) {
      const cards = graveyardCreatures(next, raise);
      if (cards.length && seatIsHuman(next, controller)) return { ...next, pendingResolutionChoice: ask(item, { kind: 'cards', cards, min: 1, max: 1,
        choiceLabel: 'Choose a creature card', prompt: `"${label}": put a creature card from any graveyard onto the battlefield under your control. When it dies, its owner loses the game.` },
      'raise', { ...tally, raise: { atom: raise } }) };
      const best = [...cards].sort((a, b) => spellManaValue({ ...b, xValue: 0 }) - spellManaValue({ ...a, xValue: 0 }))[0];
      tally = { ...tally, raise: { atom: raise, chosenId: best?.instanceId || null } };
    }
    if (!(row?.effects || []).some(e => e.kind === 'rollAgain')) return settle(next, item, table, tally, ctx);
    // "You may": an engine seat has had enough at some point, whatever the dice say.
    if (tally.rolls >= MOST_ROLLS && !seatIsHuman(next, controller)) return settle(next, item, table, tally, ctx);
    if (seatIsHuman(next, controller)) return { ...next, pendingResolutionChoice: ask(item, { kind: 'options', choiceLabel: 'option',
      labels: ['Roll again', 'Stop rolling'], choiceNote: `You rolled ${result}. ${tally.tokens} token${tally.tokens === 1 ? '' : 's'} so far.` }, `again${tally.rolls}`, tally) };
    next = { ...next, logHistory: [...next.logHistory, `[Dice] "${label}": ${labelFor(controller)} rolls again.`] };
  }
};

registerResumer(RESUME_KEY, (request, ctx) => ({ decide: () => null, settle: (state, answers) => {
  const item = (state.stack || []).find(i => i.instanceId === request.payload.itemId);
  const table = item ? stagedRollTable(item) : null;
  if (!table) return state;
  const answer = answers.at(-1)?.answer, { run, stage } = request.payload, label = sourceOf(item).name;
  if (stage === 'find') {
    // The card found; an artifact's destination is the next question.
    const found = Array.isArray(answer) && answer.length === 1 ? request.cards.find(c => c.instanceId === answer[0]) : null;
    if (!found) return { ...state, pendingResolutionChoice: request };
    const chosen = { ...run, search: { ...run.search, chosenId: found.instanceId } }, may = run.search.atom.mayPut;
    return may && new RegExp(`\\b${may.type}\\b`, 'i').test(found.typeLine || '') ? askPut(state, item, chosen, found) : settle(state, item, table, chosen, ctx);
  }
  if (stage === 'raise') {
    const chosen = Array.isArray(answer) && answer.length === 1 && request.cards.some(c => c.instanceId === answer[0]) ? answer[0] : null;
    return chosen ? settle(state, item, table, { ...run, raise: { ...run.raise, chosenId: chosen } }, ctx) : { ...state, pendingResolutionChoice: request };
  }
  if (answer !== 0 && answer !== 1) return { ...state, pendingResolutionChoice: request };
  if (stage === 'put') return settle(state, item, table, { ...run, search: { ...run.search, put: answer === 0 } }, ctx);
  const told = { ...state, logHistory: [...state.logHistory, `[Dice] "${label}": ${labelFor(item.controller)} ${answer === 0 ? 'rolls again' : 'stops rolling'}.`] };
  return answer === 0 ? rollOn(told, item, table, run, ctx) : settle(told, item, table, run, ctx);
} }));

// "Exile all nontoken creatures you control" — before the roll. The cards
// that reached exile are the row's "those cards".
const exileFirst = (state, item, first, ctx) => {
  const controller = item.controller, name = sourceOf(item).name, statics = computeStatics(state);
  const mine = (state[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut && (!first.nontoken || !c.isToken) &&
    /\bcreature\b/i.test(effectiveTypeLine(c, statics))).map(c => ({ cardId: c.instanceId, name: c.name, owner: ownerOf(c, controller) }));
  const exiled = applyMutations({ ...state, logHistory: [...state.logHistory, mine.length
    ? `"${name}" exiles ${mine.map(t => `"${t.name}"`).join(', ')}.` : `"${name}": ${labelFor(controller)} controls no ${first.nontoken ? 'nontoken ' : ''}creature to exile.`] },
  mine.map(t => ({ type: 'MOVE_CARD', cardId: t.cardId, to: 'exile', controller: t.owner })), controller, { ...ctx, resolvingCard: null, deferStateBasedActions: true });
  return { state: exiled, those: mine };
};

export const resolveRollTable = (state, item, table, ctx = {}) => {
  let target = null;
  if (table.roll.target) {
    const aim = aimed(state, item, table, ctx);
    if (aim.ask) return { handled: false };
    if (aim.line) return { handled: true, state: finish(state, item, [], [aim.line], ctx, aim.fizzled ? { fizzled: true } : {}) };
    target = aim.id;
  }
  const first = table.roll.first?.kind === 'exileOwnCreatures' ? exileFirst(state, item, table.roll.first, ctx) : null;
  return { handled: true, state: rollOn(first ? first.state : state, item, table, { target, rolls: 0, tokens: 0, ...(first ? { those: first.those } : {}) }, ctx) };
};

/**
 * The Deck of Many Things' delayed trigger (engine/delayedDepartures.js
 * `deathLossTriggersFor`): "its owner loses the game" — the owner of the
 * creature that died, while that player is still in the game.
 */
export const resolveDeathLoss = (state, item, ctx = {}) => {
  const { owner, cardName, sourceName } = item.card.deathLoss, gone = !seatsOf(state).includes(owner) || isEliminated(state, owner);
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId), logHistory: [...state.logHistory, gone
    ? `[Trigger] "${sourceName}": "${cardName}" died, and its owner has already left the game.`
    : `[Trigger] "${sourceName}": "${cardName}" died — ${labelFor(owner)}, its owner, loses the game.`] };
  return { handled: true, state: applyMutations(popped, gone ? [] : [{ type: 'LOSE_GAME', loser: owner, sourceName }], item.controller, { ...ctx, resolvingCard: null }) };
};
