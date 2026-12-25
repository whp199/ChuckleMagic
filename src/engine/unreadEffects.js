// Which spells and abilities the engine cannot read (0.101).
//
// Practice Mode has no AI to ask, so an instant whose text no rung of
// resolution.js understands used to take its mana, go to the graveyard and do
// nothing. Every place that has to know that BEFORE the cost is paid (the
// player's cast and activation, the built-in opponent's plan) and the place
// that has to say so afterwards ask the same question here.
//
// The answer is the engine's own: the resolver is run on the very stack item,
// exactly as it will be when the item resolves. `handled: false` alone does
// not mean "unread", though. A wrath on an empty board and a removal spell
// whose target is gone also change nothing. So the question is asked on a
// stocked practice table (practiceBoard.js), aimed by the engine's own target
// readers, and a text that does nothing there is asked once more as the exact
// item on the live table. Only two noes mean the text is not read.
//
// Pure: nothing here changes the state it is given.

import { resolveScriptedItem } from './resolution';
import {
  compiledSpellEffects, overloadEffects, unservedGate, soleModalClause, spellDivisionShape, toMutations,
  sequencedSpellTargetSpecs, sequencedTargetSpecs, fixedSpellTargetSpec, compiledSpellTargetSpec, triggerTargetSpec, variableTargetSpec, graveyardVariableSpec
} from './abilities';
import { getEffectTargetSpec } from './effects';
import { graveyardVariableCandidates } from './graveyardVariable';
import { fixedTargetCandidates, onePerController } from './fixedTargets';
import { groupedTargetSpecs, chooseGroupedTargets } from './groupedTargets';
import { legalSequencedTargets } from './sequencedTargets';
import { zoneTargetCandidates, announcedTriggerSpec, rememberAbilityGraveyardTarget } from './zoneTargets';
import { isPermanentCard } from './mutations';
import { practiceBoard } from './practiceBoard';
import { strangersFor } from './practiceFit';
import { turnOrdinal } from './phases';
import { DEFAULT_ORDER } from './seats';

const TRIAL_ID = 'trial_item';
const isSpellItem = card => !!card && !card.isAbility && !card.isTrigger;
const hasUnreadPart = ability => ability?.confidence === 'unparsed' || (ability?.effects || []).some(e => e.kind === 'unparsed') || unservedGate(ability);

/** Does the resolver take this item on this table? A fizzle is not a reading. */
const resolverTakes = (state, item, ctx) => {
  const onStack = (state.stack || []).some(i => i.instanceId === item.instanceId);
  try {
    // An activation records which visit to the graveyard its source or target
    // is on (unearth, The Beamtown Bullies), and the resolver fizzles without it.
    const made = onStack || !item.isAbility ? { state, item } : rememberAbilityGraveyardTarget(state, item);
    const table = onStack ? state : { ...made.state, stack: [...(made.state.stack || []), made.item] };
    const result = resolveScriptedItem(table, made.item, { tokensData: ctx.tokensData || { availableTokens: [] }, skipTargeting: true });
    const said = (result.state?.logHistory || []).slice((table.logHistory || []).length);
    return !!result.handled && !said.some(line => /^\[Fizzle\]/.test(line));
  } catch {
    return false;
  }
};

// A target reader that throws on a card it was not written for has no target
// to offer; the trial then goes on without one.
const attempt = (read, otherwise) => { try { return read() ?? otherwise; } catch { return otherwise; } };
const aimedAt = cards => ({
  targetCardId: cards[0]?.instanceId ?? null,
  ...(cards.length > 1 ? { targetCardIds: cards.map(c => c.instanceId) } : {}),
  ...(cards[0]?.graveyardObjectId ? { targetGraveyardObjectId: cards[0].graveyardObjectId } : {}),
  ...(cards[0]?.enteredAt != null ? { targetEnteredAt: cards[0].enteredAt } : {})
});

/** The one target the item's own readers name for it, each as its description. */
const soleSpecsOf = item => {
  const { card } = item, source = card.originalCard || card;
  return (isSpellItem(card) ? [attempt(() => getEffectTargetSpec(card), null), attempt(() => compiledSpellTargetSpec(card), null)]
    : [attempt(() => announcedTriggerSpec(item) || (card.ability && triggerTargetSpec(card.ability, source)) || getEffectTargetSpec(card), null)]).filter(Boolean);
};
const candidatesOn = (board, spec, source) => attempt(() => spec.zone === 'stack' && !spec.counterFilter
  ? board.stack.filter(i => spec.legal(i.card)).map(i => ({ instanceId: i.instanceId }))
  : zoneTargetCandidates(board, { ...spec, zone: spec.zone || 'battlefield', sourceCard: spec.sourceCard || source }, 'player'), []);

/**
 * The practice table with what the printed target asks for laid on it, when
 * it holds nothing of the kind ("creature with defender", "snow land").
 */
const fitted = ({ board, trial }) => {
  const source = trial.card.originalCard;
  for (const spec of soleSpecsOf(trial)) {
    const zone = spec.zone || 'battlefield';
    if (!['battlefield', 'graveyard'].includes(zone) || candidatesOn(board, spec, source || trial.card).length) continue;
    const lacks = attempt(() => strangersFor(spec.hint, source, turnOrdinal(board)), null);
    if (!lacks) continue;
    const changed = source && Object.keys(lacks.source).length ? { ...source, ...lacks.source } : source;
    const item = changed === source ? trial : { ...trial, card: { ...trial.card, originalCard: changed } };
    const table = { ...board, creatureDamageThisTurn: [...(board.creatureDamageThisTurn || []), ...lacks.damage] };
    for (const side of DEFAULT_ORDER) {
      const pile = `${side}${zone === 'graveyard' ? 'Graveyard' : 'Battlefield'}`, field = `${side}Battlefield`;
      table[pile] = [...table[pile], ...lacks.cards.filter(x => x.seat === side).map(x => zone === 'graveyard' ? { ...x.card, graveyardObjectId: `${x.card.instanceId}:object` } : x.card)];
      if (changed !== source) table[field] = table[field].map(c => (c.instanceId === source.instanceId ? changed : c));
    }
    const own = triggerSpecAgain(item, spec);
    if (candidatesOn(table, own, changed || item.card).length) return { board: table, trial: item };
  }
  return { board, trial };
};
// A target that depends on its source ("creature blocking this creature") is read with the source as it stands now.
const triggerSpecAgain = (item, spec) => soleSpecsOf(item).find(s => s.hint === spec.hint) || spec;

/**
 * The ways this item could be aimed on the practice table, by the same readers
 * the table asks when it is played, then the item with no target at all. A
 * text the engine cannot aim gets no guess: in play it would have no target.
 */
const trialAims = (board, item) => {
  const { card } = item;
  const source = card.originalCard || card;
  const spell = isSpellItem(card);
  const aims = [];
  if (spell && attempt(() => groupedTargetSpecs(card), null)) {
    const targetGroups = chooseGroupedTargets(board, card, 'player');
    aims.push({ targetGroups, targetCardIds: targetGroups.map(g => g.targetId), targetCardId: targetGroups[0]?.targetId ?? null });
  }
  const inOrder = attempt(() => spell ? sequencedSpellTargetSpecs(card) : sequencedTargetSpecs(card.ability), null);
  if (inOrder) {
    const ids = [];
    inOrder.forEach(spec => {
      const next = attempt(() => legalSequencedTargets(board, spec, source, 'player'), []).map(c => c.card.instanceId).find(id => !ids.includes(id));
      if (next) ids.push(next);
    });
    if (ids.length) aims.push({ targetCardId: ids[0], targetCardIds: ids });
  }
  const fixed = spell ? attempt(() => fixedSpellTargetSpec(card, board, 'player'), null) : null;
  if (fixed) {
    const all = attempt(() => fixedTargetCandidates(board, card, 'player'), []);
    const pool = fixed.perOpponent || fixed.distinctControllers ? onePerController(all) : all;
    const picked = pool.slice(0, fixed.max === 'X' ? 3 : fixed.max);
    if (picked.length) aims.push({ ...aimedAt(picked), targetCardIds: picked.map(c => c.instanceId) });
  }
  // Two sessions the table opens once X is paid.
  if (spell && attempt(() => variableTargetSpec(card), null)) aims.push(aimedAt(board.aiBattlefield.filter(c => /creature/i.test(c.typeLine)).slice(0, 3)));
  if (spell && attempt(() => graveyardVariableSpec(card), null)) aims.push({ targetCardIds: attempt(() => graveyardVariableCandidates(board, card, 'player', 3), []).slice(0, 1).map(c => c.instanceId) });
  // A counterspell with no target chosen takes the newest spell, as the table does.
  if (spell && /\bcounter target\b[^.]*\bspell\b/i.test(card.rulesText || '')) aims.push({ targetCardId: 'trial_stack_instant' });
  soleSpecsOf(item).forEach(spec => {
    const legal = candidatesOn(board, spec, source);
    // The activation marks "any target" as chosen from players and permanents alike.
    const any = !spell && spec.zone === 'damageTargets' ? { announcedDamageTarget: true } : {};
    // An ability's reader may offer more than its text takes: one of each kind a side has.
    const kinds = new Map(spell ? [] : legal.map(c => [`${c.controller}|${c.typeLine || c.instanceId}`, c]));
    [...new Set([legal[0], legal[1], legal.at(-1), ...kinds.values()])].filter(Boolean).forEach(c => aims.push({ ...aimedAt([c]), ...any }));
  });
  // Two readers often offer the same cards, and every aim is a whole resolution.
  return [...new Map([...aims, {}].map(aim => [JSON.stringify(aim), aim])).values()];
};

// What a paid cost leaves on record, for an effect sized by it.
const PAID = Object.freeze({ sacrificed: [{ instanceId: 'trial_paid', name: 'Trial Bear', manaValue: 2, cmc: 2, power: 2, toughness: 2, typeLine: 'Creature — Bear',
  legendary: false, isToken: false, controller: 'player', owner: 'player' }], tapped: ['trial_player_bear'], tappedPowers: { trial_player_bear: 2 },
exiled: [{ instanceId: 'trial_exiled', name: 'Trial Relic', typeLine: 'Artifact', manaCost: '{3}', cmc: 3, rulesText: '' }], discarded: [] });

// And what a spell remembers of its payment, for one sized by X, by the mana
// spent or by its colours (Arcane Omens' converge).
const paidCast = card => ({ xValue: Math.max(card.xValue || 0, 3), castManaSpent: Math.max(card.castManaSpent || 0, 5), castColorsSpent: Math.max(card.castColorsSpent || 0, 3) });

/** The item as it would be played on the practice table: its own text, none of its live targets. */
const onPracticeTable = (item) => {
  const base = practiceBoard();
  const { card } = item;
  // An Aura's or Equipment's own ability is about what it is attached to, and
  // a creature's may be about the attacker it blocks.
  const line = card.originalCard?.typeLine || '';
  const source = card.originalCard && { ...card.originalCard,
    ...(/\b(?:aura|equipment|fortification)\b/i.test(line) ? { attachedTo: 'trial_player_bear' } : /\bcreature\b/i.test(line) ? { blocking: 'trial_ai_giant' } : {}) };
  // What the text does is the question, so its printed condition holds here ("if it isn't that player's turn"):
  // a trigger set aside for its condition (CR 603.4) says nothing about who reads the rest.
  const ability = item.isTrigger && card.ability?.interveningIf ? { ability: { ...card.ability, interveningIf: null } } : {};
  const trial = { instanceId: TRIAL_ID, controller: 'player', countered: false, targetCardId: null, xValue: 3, costPaid: PAID,
    ...(item.isTrigger ? { isTrigger: true, triggerContext: item.triggerContext } : {}), ...(item.isAbility ? { isAbility: true } : {}),
    card: source ? { ...card, ...ability, originalCard: { ...source, tapped: false } } : { ...card, ...paidCast(card) } };
  if (!source) return { board: base, trial };
  // The source is where its ability is activated from.
  const zone = card.ability?.activationZone === 'graveyard' ? 'playerGraveyard' : 'playerBattlefield';
  // An ability about "the opponent whose turn it is" is only played in one.
  const board = { ...base, [zone]: [...base[zone], trial.card.originalCard],
    ...(/\bopponent whose turn it is\b/i.test(card.rulesText || '') ? { activePlayer: 'ai' } : {}) };
  return { board, trial };
};

const practiceAnswers = new Map();
const MOST_ANSWERS = 600;
// The question is about the text and how it was cast, not which copy asks.
const IDENTITY = new Set(['instanceId', 'owner', 'controller', 'enteredAt', 'imageUrl', 'backImageUrl', 'artUrl', 'tapped', 'summoningSickness', 'byHand', 'xValue', 'castManaSpent', 'castColorsSpent']);
const textKey = value => JSON.stringify(value, (key, part) => IDENTITY.has(key) ? undefined : part);

// The compiled text's own mutations: what the plain spell and ability rungs
// apply. Asked first because it costs nothing, where resolving a board wipe on
// the practice table costs a whole wipe.
const emits = (abilities, card, source, board, trial) => attempt(() => abilities.some(ability => toMutations(ability, {
  controller: 'player', sourceCard: source, state: board, costPaid: trial.costPaid, xValue: trial.xValue,
  targetId: trial.targetCardIds?.[0] || trial.targetCardId || null, targetIds: trial.targetCardIds || null
}).length > 0), false);

const readsInPractice = (item, ctx) => {
  const { card } = item;
  const spell = isSpellItem(card);
  // Two rungs ask the table something first, and the shape is their own test:
  // a modal spell's modes (refused whole when one mode is not read) and the
  // split of a spell's damage.
  if (spell && (attempt(() => soleModalClause(card), null) || attempt(() => spellDivisionShape(card), null))) return true;
  const { board, trial } = fitted(onPracticeTable(item));
  const aims = trialAims(board, trial).map(aim => ({ ...trial, ...aim }));
  const compiled = spell ? attempt(() => card.isOverloaded ? overloadEffects(trial.card) : compiledSpellEffects(trial.card), [])
    : card.ability && !hasUnreadPart(card.ability) ? [card.ability] : [];
  if (compiled.length && aims.some(aimed => emits(compiled, trial.card, trial.card.originalCard || trial.card, board, aimed))) return true;
  return aims.some(aimed => resolverTakes(board, aimed, ctx));
};

/** Unread on a table that has everything? Remembered per text. */
const unreadInPractice = (item, ctx) => {
  const key = textKey({ card: item.card, event: item.triggerContext?.eventType });
  if (!practiceAnswers.has(key)) {
    if (practiceAnswers.size >= MOST_ANSWERS) practiceAnswers.clear();
    practiceAnswers.set(key, !readsInPractice(item, ctx));
  }
  return practiceAnswers.get(key);
};

/**
 * Whether the engine cannot read what `item` does. `item` is a stack item, or
 * the one a cast or activation is about to make; `state` the live table.
 */
export const isUnreadItem = (state, item, ctx = {}) => {
  const card = item?.card;
  if (!card || item.countered) return false;
  if (isSpellItem(card) && isPermanentCard(card)) return false;
  // Whether it triggered at all is what nobody could read.
  if (card.ability?.unreadTrigger) return true;
  // A trigger the compiler read whole does nothing because of the board.
  if (card.isTrigger && card.ability && !hasUnreadPart(card.ability)) return false;
  return unreadInPractice(item, ctx) && !resolverTakes(state, item, ctx);
};

/**
 * Whether an AI that gave no usable answer cost `item` its effect: the engine
 * cannot read it, or could have but was told to leave everything to the AI.
 * What is left is an effect that had nothing to do.
 */
export const isLostItem = (state, item, ctx = {}) => isUnreadItem(state, item, ctx) || (!!item?.card && !item.countered && resolverTakes(state, item, ctx));

/** `isUnreadItem` for a card not yet played: the built-in opponent plans with it. */
export const isUnreadSpell = (card, ctx = {}) => /\b(?:instant|sorcery)\b/i.test(card?.typeLine || '') && !isPermanentCard(card) &&
  unreadInPractice({ card }, ctx);

/** The stack item a cast is about to make, for asking about it before it is paid for: its form, its modes and the targets already chosen. */
export const spellItem = (card, { isKicked = false, isOverloaded = false, xValue = 0, targetCardId = null } = {}) => {
  const ids = card.multiTargets || (card.modeTargets || card.targetGroups)?.map(t => t.targetId).filter(Boolean) || null;
  return { instanceId: TRIAL_ID, controller: 'player', countered: false, targetCardId: ids?.[0] ?? targetCardId, ...(ids ? { targetCardIds: ids } : {}),
    ...(card.chosenModes ? { chosenModes: card.chosenModes, modeTargets: card.modeTargets || [] } : {}), ...(card.targetGroups ? { targetGroups: card.targetGroups } : {}),
    card: { ...card, xValue, ...(isKicked ? { isKicked: true } : {}), ...(isOverloaded ? { isOverloaded: true } : {}) } };
};

/**
 * The same for an activation. Field for field the item the table and the
 * action executor put on the stack: some rungs read the ability's text, not
 * its compiled form, and a missing `rulesText` would make them look absent.
 */
export const abilityItem = (source, ability, more = {}) => ({ instanceId: TRIAL_ID, controller: 'player', targetCardId: null, countered: false, isAbility: true, ...more,
  card: { name: `${source.name} Ability`, typeLine: 'Activated Ability', manaCost: '', cmc: 0, rulesText: ability.effectText || ability.raw || source.rulesText || '',
    instanceId: `${source.instanceId}_ability_${ability.id}`, isAbility: true, originalCard: source, ability } });

export const isUnreadAbility = (source, ability, ctx = {}) => unreadInPractice(abilityItem(source, ability), ctx);
export const __forTests = { resolverTakes, trialAims, onPracticeTable, practiceAnswers, fitted };
