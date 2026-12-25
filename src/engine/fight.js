// EDHREC cluster 54 — fight, bite and the target-power sweep.
//
// CR 701.12: "fights" means each creature deals damage equal to its power to
// the other, at the same time, and the damage is not combat damage. If either
// creature is no longer on the battlefield or is no longer a creature when
// the effect resolves, no damage is dealt at all (701.12b). Every hit here is
// dealt BY the creature — its lifelink, deathtouch, infect and wither travel
// with it through the applier's damage-source read — and both hits land in one
// batch with `simultaneousDamage`, so a 2/2 fighting a 2/2 kills both.
//
// Three shapes, one module:
//   · the activated fight ("{2}{R}, {T}: This creature fights another target
//     creature" — Brash Taunter), aimed at activation, resolved here;
//   · the fight SPELL ("Target creature you control gets +2/+2 until end of
//     turn. It fights up to one target creature you don't control" —
//     Bridgeworks Battle; Prey Upon's bare fight), two announced targets with
//     DIFFERENT specs, the second optional when printed "up to one". CR 608.2b:
//     an illegal first target gets neither the pump nor the fight; an illegal
//     second target leaves the pump; every target gone fizzles the spell
//     (allTargetsInvalid, before this rung);
//   · the target-power sweep ("Target creature you control deals damage equal
//     to its power to each other creature and each opponent" — Chandra's
//     Ignition): one own-side target whose LIVE power sizes one simultaneous
//     batch dealt BY that creature to every other creature on every live
//     battlefield and to each of its controller's opponents.
//
// The shapes themselves live in abilities.js (soleFight, fightSpellShape,
// targetPowerSweepShape, sequencedSpellTargetSpecs) because coverage-report
// asks them there; this module owns the resolution and the practice policies.

import { compiledSpellEffects, compiledSpellTargetSpec, fightSpellShape, sequencedSpellTargetSpecs,
  targetPowerSweepShape, triggerTargetSpec, soleFightPumpAbility, sequencedTargetSpecs, toMutations, predationShape,
  soleFight, collapsedModeAbility } from './abilities';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { creatureTypeNames } from './creatureTypeEffects';
import { canTarget } from './targeting';
import { findPermanent, liveSeats, opponentsOf, zoneKey, seatIsAi, seatIsHuman, labelFor } from './seats';
import { sequencedTargetLegal, legalSequencedTargets, aiFightTarget, aiFightPair, permanentValue } from './sequencedTargets';
import { hasKeywordWithStatics } from '../services/rules';
import { applyMutations } from './mutations';
import { setAnnouncedModePreference } from './zoneTargets';
import { isMainPhase } from './phases';

// EDHREC cluster 135 — a collapsed modal trigger with a fight mode (Kogla and
// Yidaro, Voracious Hydra): the engine seat takes the fight when there is a
// kill its creature survives, and its printed-order rule otherwise.
// The pick is returned with the mode and stamped on the item as it collapses:
// a mandatory fight is locked to its target when the mode is chosen.
setAnnouncedModePreference((state, item, legal) => {
  const original = item.card?.originalCard;
  const source = findPermanent(state, original?.instanceId)?.card || original;
  for (const index of legal) {
    const mode = collapsedModeAbility(item.card.ability, index);
    const targetCardId = mode && soleFight(mode) ? aiFightTarget(state, item.controller, mode, source) : null;
    if (targetCardId) return { index, targetCardId };
  }
  return null;
});

const isCreatureNow = (card, statics) => !!card && !card.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(card, statics));

/** The live battlefield object a stack item named, or null when it is gone or is a new object. */
const liveObject = (state, id, enteredAt) => {
  const found = findPermanent(state, id);
  if (!found || found.card.phasedOut) return null;
  if (enteredAt !== undefined && enteredAt !== null && (found.card.enteredAt ?? null) !== enteredAt) return null;
  return found;
};

/** The slim source a fight hit carries: the applier re-reads the live object and its damage keywords. */
const sourceSnapshot = (card) => ({ instanceId: card.instanceId, enteredAt: card.enteredAt ?? null, name: card.name,
  typeLine: card.typeLine || '', manaCost: card.manaCost || '', colors: card.colors || [] });

/**
 * Both fight hits, each dealt BY one creature TO the other, sized by the
 * dealer's power as it is NOW (`bonus` is a pump the same resolution applied
 * a moment earlier and which the pre-mutation stats cannot see yet). A power
 * of zero deals no damage, which is a real answer rather than a refusal.
 */
export const fightMutations = (state, a, b, { bonusA = 0 } = {}) => {
  const powerA = Math.max(0, effectiveStats(state, a.card).power + bonusA);
  const powerB = Math.max(0, effectiveStats(state, b.card).power);
  const hit = (from, to, amount) => ({ type: 'DAMAGE_CREATURE', cardId: to.card.instanceId, amount,
    sourceCard: sourceSnapshot(from.card), sourceSide: from.seat, sourceName: from.card.name });
  // One that fights itself deals itself twice its power (CR 701.14c).
  if (a.card.instanceId === b.card.instanceId) return powerB > 0 ? [hit(b, b, 2 * powerB)] : [];
  return [...(powerA > 0 ? [hit(a, b, powerA)] : []), ...(powerB > 0 ? [hit(b, a, powerB)] : [])];
};

/**
 * EDHREC cluster 320 — a fight shape's pump as it resolves: the spell's X
 * (Primal Might's +X/+X) and a pump only when cast in its controller's main
 * phase (Tail Swipe — cast then, it resolves in that same main phase, the
 * stack being empty before any phase ends).
 */
export const fightShapeAt = (state, shape, card, controller) => {
  if (!shape) return shape;
  const x = Math.max(0, Number(card?.xValue) || 0);
  let power = shape.power === 'X' ? x : (Number(shape.power) || 0), toughness = shape.toughness === 'X' ? x : (Number(shape.toughness) || 0);
  if (shape.mainPhasePump && state?.activePlayer === controller && isMainPhase(state?.currentPhase)) {
    power += shape.mainPhasePump.power; toughness += shape.mainPhasePump.toughness;
  }
  return { ...shape, power, toughness };
};

/** Damage beyond lethal a creature would be dealt (CR 120.4a): deathtouch makes one lethal. */
const excessOf = (state, statics, dealer, victim, amount) => {
  const marked = Number(victim.damageMarked) || 0;
  const lethal = hasKeywordWithStatics(dealer, 'deathtouch', statics) ? (marked > 0 ? 0 : 1)
    : Math.max(0, effectiveStats(state, victim).toughness - marked);
  return Math.max(0, amount - lethal);
};

const finish = (state, item, controller, ctx, card, mutations, lines) =>
  applyMutations({ ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId),
    logHistory: [...state.logHistory, ...lines] }, mutations, controller,
  { ...ctx, resolvingCard: card, ...(mutations.some(m => m.type === 'DAMAGE_CREATURE') ? { simultaneousDamage: true } : {}),
    // EDHREC cluster 129 — a fizzle files an Adventure in the graveyard.
    ...(lines.some(line => /^\[Fizzle\]/.test(line)) ? { fizzled: true } : {}) });

/**
 * The activated fight (Brash Taunter). The target was announced at activation
 * and re-checked by allTargetsInvalid with the ability's own spec ("another"
 * excludes the source); the SOURCE is re-read here: gone, phased out or no
 * longer a creature means no damage either way (CR 701.12b), the ability
 * still resolves.
 */
export const resolveFightAbility = ({ state, item: rawItem, card, controller, ctx }) => {
  const original = card.originalCard || card;
  const statics = computeStatics(state);
  const spec = triggerTargetSpec(card.ability, original);
  let item = rawItem;
  // EDHREC cluster 125 — a fight TRIGGER (Kogla, Apex Altisaur) has no target
  // yet as it resolves unless the human clicked one: an engine seat takes the
  // kill its creature survives (none: it declines), the human is asked by the
  // table's click-to-target flow (Esc declines "up to one").
  if (card.isTrigger && !item.targetCardId) {
    if (seatIsAi(state, controller)) {
      const liveSource = findPermanent(state, original.instanceId)?.card || original;
      let pick = aiFightTarget(state, controller, card.ability, liveSource);
      // EDHREC cluster 135 — a fight that is not "up to one" (a collapsed
      // mode: Voracious Hydra, Kogla and Yidaro) must fight a legal creature
      // when one exists (CR 603.3d): the one that hits back least.
      if (!pick && !card.ability?.effects?.[0]?.optional) {
        const forced = legalSequencedTargets(state, spec, original, controller, statics)
          .filter(t => t.seat !== controller && t.card.instanceId !== original.instanceId)
          .sort((a, b) => effectiveStats(state, a.card).power - effectiveStats(state, b.card).power)[0];
        pick = forced?.card.instanceId || null;
      }
      if (pick) item = { ...item, targetCardId: pick };
    } else if (seatIsHuman(state, controller) && !ctx.skipTargeting &&
        legalSequencedTargets(state, spec, original, controller, statics).some(t => t.card.instanceId !== original.instanceId)) {
      return { handled: false };
    }
  }
  // "Fights UP TO ONE target creature" declined: it resolves, nothing fights.
  if (!item.targetCardId && card.ability?.effects?.[0]?.optional) {
    return { handled: true, state: finish(state, item, controller, ctx, card, [],
      [`[Ability] "${original.name}": no creature was chosen to fight.`]) };
  }
  const target = liveObject(state, item.targetCardId, Object.hasOwn(item, 'targetEnteredAt') ? item.targetEnteredAt : undefined);
  const source = liveObject(state, original.instanceId, original.enteredAt ?? undefined);
  const sourceForTargeting = source?.card || original;
  if (!target || !isCreatureNow(target.card, statics) ||
      !spec?.legal(target.card, statics, state) || !canTarget(sourceForTargeting, controller, target.card, target.seat, statics)) {
    return { handled: true, state: finish(state, item, controller, ctx, card, [],
      [`[Fizzle] "${card.name}" has no legal creature to fight and does nothing.`]) };
  }
  // EDHREC cluster 547 — Golden Guardian's "When this creature dies this
  // turn, return it … transformed under your control": the delayed trigger
  // this resolution creates, a watch on that object for the turn.
  const watch = card.ability?.effects?.[0]?.diesReturnTransformed && source
    ? [{ type: 'WATCH_DEATH_RETURN_TRANSFORMED', cardId: source.card.instanceId, enteredAt: source.card.enteredAt ?? null, controller, sourceName: original.name }] : [];
  if (!source || !isCreatureNow(source.card, statics)) {
    return { handled: true, state: finish(state, item, controller, ctx, card, watch,
      [`[Ability] "${original.name}" is no longer a creature on the battlefield — no damage is dealt (CR 701.12b).`]) };
  }
  const mutations = [...watch, ...fightMutations(state, source, target)];
  return { handled: true, state: finish(state, item, controller, ctx, card, mutations,
    [`[Ability] "${original.name}" fights "${target.card.name}".`]) };
};

/**
 * The fight spell. Targets ride `targetCardIds` in spec order (the first
 * alone when the optional second was declined), each bound to the object it
 * named through `sequencedTargetEnteredAt` (castPayment.js). The pump lands
 * before the hits are sized, so the fighter swings with its bonus.
 */
export const resolveFightSpell = ({ state, item, card, controller, ctx }) => {
  // EDHREC cluster 125 — the same two-target fight (or bite) on an activated
  // or loyalty ability (Domri, Anarch of Bolas's −2, Ulvenwald Tracker): the
  // shape and specs are the ability's, the source its permanent.
  const abilityShape = card.isAbility ? soleFightPumpAbility(card.ability) : null;
  const shape = fightShapeAt(state, abilityShape || fightSpellShape(compiledSpellEffects(card)), card, controller);
  const specs = (abilityShape ? sequencedTargetSpecs(card.ability) : sequencedSpellTargetSpecs(card)) || [];
  const source = card.originalCard || card;
  const label = card.isAbility ? `[Ability] "${source.name}"` : `[Spell] "${card.name}"`;
  const ids = Array.isArray(item.targetCardIds) && item.targetCardIds.length ? item.targetCardIds
    : (item.targetCardId ? [item.targetCardId] : []);
  const statics = computeStatics(state);
  const stamped = Array.isArray(item.sequencedTargetEnteredAt) ? item.sequencedTargetEnteredAt : [];
  // A bite's second target may be a planeswalker ("creature or planeswalker
  // you don't control"); everything else is a creature.
  const takesWalker = (i) => i === 1 && shape?.oneSided && /\bplaneswalker\b/i.test(String(shape?.targets?.[1] || ''));
  const legalAt = (i) => {
    if (!ids[i] || !specs[i]) return null;
    // EDHREC cluster 511 — "any target" (Soul's Fire): a player the zone still
    // offers, or the same creature or planeswalker.
    if (specs[i].zone === 'damageTargets') {
      if (!sequencedTargetLegal(state, specs[i], ids[i], source, controller, statics)) return null;
      return findPermanent(state, ids[i]) ? liveObject(state, ids[i], i < stamped.length ? stamped[i] : undefined) : { seat: ids[i], player: true };
    }
    const found = liveObject(state, ids[i], i < stamped.length ? stamped[i] : undefined);
    if (!found) return null;
    const walker = takesWalker(i) && /\bplaneswalker\b/i.test(effectiveTypeLine(found.card, statics));
    if (!walker && !isCreatureNow(found.card, statics)) return null;
    return sequencedTargetLegal(state, specs[i], ids[i], source, controller, statics) ? found : null;
  };
  const first = legalAt(0), second = legalAt(1);
  const verb = shape?.oneSided ? 'deals damage' : 'fights';
  // Infectious Bite's "Each opponent gets a poison counter" happens whatever
  // became of the bite's targets — and (EDHREC cluster 320) Prizefight's
  // Treasure, The Last Agni Kai's kept red mana.
  const after = shape?.after?.length ? toMutations({ effects: shape.after }, { controller, sourceCard: source, state }) : [];
  // EDHREC cluster 320 — what the spell does before its fight (Smell Fear's
  // proliferate, a human's choice included): the fight is then sized as it
  // applies (the FIGHT mutation), after whatever that grew.
  const before = shape?.before?.length ? toMutations({ effects: shape.before }, { controller, sourceCard: source, state }) : [];
  if (!first) {
    return { handled: true, state: finish(state, item, controller, ctx, card, [...before, ...after],
      [`${label}: its creature is no longer a legal target — no ${shape?.oneSided ? 'damage' : 'pump and no fight'}.`]) };
  }
  // EDHREC cluster 320 — Ancient Animus's +1/+1 counter, only on a legendary fighter.
  const legendaryCounter = shape?.counterIfLegendary && /\blegendary\b/i.test(effectiveTypeLine(first.card, statics));
  // EDHREC cluster 554 (review) — the bite's own first sentence: a +1/+1
  // counter (Felling Blow), the pump as a counter instead on a Mount (Throw
  // from the Saddle), keywords until end of turn (Nature's Way).
  const mount = !!shape?.mountCounter && creatureTypeNames(first.card, statics).includes('Mount');
  const pump = [...(shape && (shape.power || shape.toughness) && !mount
    ? [{ type: 'GRANT_TEMP', cardIds: [first.card.instanceId], tempPower: shape.power, tempToughness: shape.toughness }] : []),
  ...(shape?.keywords?.length ? [{ type: 'GRANT_TEMP', cardIds: [first.card.instanceId], flags: shape.keywords }] : []),
  ...(shape?.counterFirst || mount ? [{ type: 'ADD_COUNTER', cardId: first.card.instanceId, counterType: '+1/+1', amount: Number(shape.counterFirst) || 1 }] : []),
  ...(legendaryCounter ? [{ type: 'ADD_COUNTER', cardId: first.card.instanceId, counterType: shape.counterIfLegendary, amount: 1 }] : [])];
  const bonus = (shape?.power || 0) + (legendaryCounter ? 1 : 0);
  // EDHREC cluster 554 (review) — Self-Destruct: X damage to the other target
  // and X to itself at once, X its power; the other target gone (or the
  // creature itself), it still deals X to itself.
  if (shape?.selfDamage) {
    const power = Math.max(0, effectiveStats(state, first.card).power);
    const other = second && !(second.card && second.card.instanceId === first.card.instanceId) ? second : null;
    const from = { sourceCard: sourceSnapshot(first.card), sourceSide: first.seat, sourceName: first.card.name };
    const hits = power > 0 ? [...(other ? [other.player ? { type: 'CHANGE_LIFE', target: other.seat, amount: -power, isDamage: true, ...from }
      : { type: 'DAMAGE_CREATURE', cardId: other.card.instanceId, amount: power, ...from }] : []),
    { type: 'DAMAGE_CREATURE', cardId: first.card.instanceId, amount: power, ...from }] : [];
    return { handled: true, state: finish(state, item, controller, ctx, card, [...hits, ...after],
      [`${label}: "${first.card.name}" deals ${power} damage to ${other ? (other.player ? labelFor(other.seat) : `"${other.card.name}"`) + ' and' : 'no other target and'} ${power} to itself.`]) };
  }
  if (before.length && second && !second.player) {
    const fight = { type: 'FIGHT', firstId: first.card.instanceId, secondId: second.card.instanceId,
      firstEnteredAt: first.card.enteredAt ?? null, secondEnteredAt: second.card.enteredAt ?? null, oneSided: !!shape.oneSided, sourceName: card.name };
    return { handled: true, state: finish(state, item, controller, ctx, card, [...before, ...pump, fight, ...after],
      [`${label}: "${first.card.name}" ${verb} "${second.card.name}".`]) };
  }
  if (!second) {
    const why = ids[1] ? `its second target is no longer legal — no ${shape?.oneSided ? 'damage' : 'fight'}` : `no ${shape?.oneSided ? 'target' : 'creature'} was chosen`;
    return { handled: true, state: finish(state, item, controller, ctx, card, [...before, ...pump, ...after],
      [`${label}: ${why}${shape?.power || shape?.toughness ? `; "${first.card.name}" gets +${shape.power}/+${shape.toughness} until end of turn` : ''}.`]) };
  }
  // EDHREC cluster 554 (review) — the bite after its pump, keywords or
  // counter: the FIGHT mutation reads the creature's power as it applies,
  // after them (a doubled counter included).
  if ((shape?.oneSided || shape?.counterFirst) && (shape.liveBite || shape.counterFirst || shape.mountCounter || shape.keywords) && !second.player) {
    const fight = { type: 'FIGHT', firstId: first.card.instanceId, secondId: second.card.instanceId,
      firstEnteredAt: first.card.enteredAt ?? null, secondEnteredAt: second.card.enteredAt ?? null, oneSided: !!shape.oneSided, sourceName: card.name };
    return { handled: true, state: finish(state, item, controller, ctx, card, [...pump, fight, ...after],
      [`${label}: "${first.card.name}" ${shape.oneSided ? 'deals damage equal to its power to' : 'fights'} "${second.card.name}".`]) };
  }
  if (shape?.oneSided) {
    // EDHREC cluster 537 — "deals twice that much damage" (Chocobo Kick kicked).
    const power = Math.max(0, effectiveStats(state, first.card).power + bonus) * (shape.twice ? 2 : 1);
    const hit = (amount) => second.player ? { type: 'CHANGE_LIFE', target: second.seat, amount: -amount, isDamage: true,
      sourceCard: sourceSnapshot(first.card), sourceSide: first.seat, sourceName: first.card.name }
      : { type: 'DAMAGE_CREATURE', cardId: second.card.instanceId, amount,
        sourceCard: sourceSnapshot(first.card), sourceSide: first.seat, sourceName: first.card.name };
    const hits = [];
    let excess = 0;
    if (power > 0) {
      // Ram Through: with trample, only lethal damage to the creature and the
      // rest to its controller (CR 702.19's lethal, deathtouch counted).
      if (shape.trampleExcess && hasKeywordWithStatics(first.card, 'trample', statics) && isCreatureNow(second.card, statics)) {
        const marked = Number(second.card.damageMarked) || 0;
        const lethal = hasKeywordWithStatics(first.card, 'deathtouch', statics) ? (marked > 0 ? 0 : 1)
          : Math.max(0, effectiveStats(state, second.card).toughness - marked);
        const toCreature = Math.min(power, lethal);
        excess = power - toCreature;
        if (toCreature > 0) hits.push(hit(toCreature));
        if (excess > 0) hits.push({ type: 'CHANGE_LIFE', target: second.seat, amount: -excess, isDamage: true,
          sourceCard: sourceSnapshot(first.card), sourceSide: first.seat, sourceName: first.card.name });
      } else hits.push(hit(power));
      // EDHREC cluster 320 — Windswift Slice's tokens for the excess damage.
      if (shape.excessTokens && isCreatureNow(second.card, statics)) {
        excess = excessOf(state, statics, first.card, second.card, power);
        if (excess > 0) hits.push(...toMutations({ effects: [{ ...shape.excessTokens, amount: excess }] }, { controller, sourceCard: source, state }));
      }
    }
    return { handled: true, state: finish(state, item, controller, ctx, card, [...pump, ...hits, ...after],
      [`${label}: "${first.card.name}" deals ${power} damage to ${second.player ? labelFor(second.seat) : `"${second.card.name}"`}${excess > 0 ? (shape.excessTokens ? ` — ${excess} excess` : ` — ${excess} tramples over to its controller`) : ''}.`]) };
  }
  const hits = fightMutations(state, first, second, { bonusA: bonus });
  // EDHREC cluster 320 — The Last Agni Kai: the excess dealt to the
  // opponent's creature becomes that much red mana.
  const excessMana = shape?.excessMana ? excessOf(state, statics, first.card, second.card, Math.max(0, effectiveStats(state, first.card).power + bonus)) : 0;
  if (excessMana > 0) hits.push({ type: 'ADD_MANA', controller, mana: { [shape.excessMana]: excessMana } });
  return { handled: true, state: finish(state, item, controller, ctx, card, [...pump, ...hits, ...after],
    [`${label}: "${first.card.name}"${pump.length ? ` gets +${shape.power}/+${shape.toughness} and` : ''} ${verb} "${second.card.name}".`]) };
};

/**
 * The target-power sweep (Chandra's Ignition). The target's LIVE power — its
 * counters, pumps and anthems as they stand — is dealt BY it to every other
 * creature on every live battlefield and to each of the controller's opponents,
 * all at once. Its own face and itself are untouched; a departed opponent's
 * objects left with it (CR 800.4a).
 */
export const resolveTargetPowerSweep = ({ state, item, card, controller, ctx }) => {
  const statics = computeStatics(state);
  const spec = compiledSpellTargetSpec(card);
  const target = liveObject(state, item.targetCardId, item.spellTargetEnteredAt);
  if (!target || !isCreatureNow(target.card, statics) || target.seat !== controller ||
      !spec?.legal(target.card, statics, state) || !canTarget(card, controller, target.card, target.seat, statics)) {
    return { handled: true, state: finish(state, item, controller, ctx, card, [],
      [`[Fizzle] "${card.name}" has no legal creature target and does nothing.`]) };
  }
  // EDHREC cluster 404 — Nibelheim Aflame: the creatures only, and cast from
  // a graveyard, its controller discards their hand and draws.
  const shape = targetPowerSweepShape(compiledSpellEffects(card)) || {};
  const wheel = shape.graveyardCastWheel && item.castFrom === 'graveyard'
    ? [{ type: 'DISCARD', controller, amount: (state[zoneKey(controller, 'Hand')] || []).length }, { type: 'DRAW_CARDS', controller, amount: shape.graveyardCastWheel }] : [];
  const power = Math.max(0, effectiveStats(state, target.card).power);
  if (power === 0) {
    return { handled: true, state: finish(state, item, controller, ctx, card, wheel,
      [`[Spell] "${card.name}": "${target.card.name}" has no power — no damage is dealt.`]) };
  }
  const source = sourceSnapshot(target.card);
  const creatures = liveSeats(state).flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || [])
    .filter(c => c.instanceId !== target.card.instanceId && isCreatureNow(c, statics)));
  const mutations = [
    ...creatures.map(c => ({ type: 'DAMAGE_CREATURE', cardId: c.instanceId, amount: power,
      sourceCard: source, sourceSide: target.seat, sourceName: target.card.name })),
    ...(shape.creaturesOnly ? [] : opponentsOf(state, controller).map(seat => ({ type: 'CHANGE_LIFE', target: seat, amount: -power,
      isDamage: true, sourceCard: source, sourceSide: target.seat, sourceName: target.card.name }))),
    ...wheel
  ];
  return { handled: true, state: finish(state, item, controller, ctx, card, mutations,
    [`[Spell] "${card.name}": "${target.card.name}" deals ${power} damage to each other creature${shape.creaturesOnly ? '' : ' and each opponent'}.`]) };
};

/**
 * EDHREC cluster 125 — Ezuri's Predation. One token per creature the
 * opponents control as it resolves, then each token fights a different one of
 * those creatures, all the fights at once. Tokens a replacement added beyond
 * the creatures fight nothing; a creature gone before its token arrived is
 * not fought.
 */
export const resolvePredation = ({ state, item, card, controller, ctx }) => {
  const shape = predationShape(compiledSpellEffects(card));
  const statics = computeStatics(state);
  const prey = opponentsOf(state, controller).flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || [])
    .filter(c => isCreatureNow(c, statics)).map(c => ({ card: c, seat })));
  const popped = { ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId) };
  if (!prey.length) {
    return { handled: true, state: applyMutations({ ...popped, logHistory: [...popped.logHistory, `[Spell] "${card.name}": the opponents control no creatures — no tokens.`] },
      [], controller, { ...ctx, resolvingCard: card }) };
  }
  const fieldKey = zoneKey(controller, 'Battlefield');
  const before = new Set((state[fieldKey] || []).map(c => c.instanceId));
  const token = shape.token;
  const minted = applyMutations(popped, [{ type: 'CREATE_TOKEN', controller, amount: prey.length, name: `${token.subtype} Token`,
    typeLine: token.typeLine || `Token Creature — ${token.subtype}`, power: token.power, toughness: token.toughness, color: token.color,
    rulesText: `${token.power}/${token.toughness} ${token.color || ''} ${token.subtype} creature token.`.replace(/\s+/g, ' ') }], controller, { ...ctx });
  const tokens = (minted[fieldKey] || []).filter(c => !before.has(c.instanceId) && c.isToken && isCreatureNow(c, computeStatics(minted)));
  const pairs = [];
  prey.forEach((p, i) => {
    const t = tokens[i];
    const live = findPermanent(minted, p.card.instanceId);
    if (t && live && isCreatureNow(live.card, computeStatics(minted))) pairs.push([{ card: t, seat: controller }, live]);
  });
  const hits = pairs.flatMap(([a, b]) => fightMutations(minted, a, b));
  return { handled: true, state: finish(minted, { instanceId: '__predation_done__' }, controller, ctx, card, hits,
    [`[Spell] "${card.name}": ${tokens.length} ${token.subtype} token(s) — each fights a different creature (${pairs.map(([, b]) => `"${b.card.name}"`).join(', ') || 'none left'}).`]) };
};

/**
 * Is `ids` a complete, distinct, legal selection for a fight spell's specs?
 * True for a card that is not a fight spell (nothing to check), the same
 * contract fixedTargetSelection has. The optional second target may be absent.
 */
export const sequencedSpellSelection = (state, card, controller, ids) => {
  const specs = sequencedSpellTargetSpecs(card);
  if (!specs) return true;
  const chosen = Array.isArray(ids) ? ids : [];
  const required = specs.filter(s => s.min !== 0).length;
  if (chosen.length < required || chosen.length > specs.length) return false;
  // EDHREC cluster 511 — CR 601.2c: one object may answer each "target";
  // Soul's Fire's creature may deal its damage to itself.
  // EDHREC cluster 554 (review) — Self-Destruct's "any other target" may not be it.
  if (new Set(chosen).size !== chosen.length && (!specs.some(s => s.zone === 'damageTargets') || specs.some(s => s.other))) return false;
  const statics = computeStatics(state);
  return chosen.every((id, i) => sequencedTargetLegal(state, specs[i], id, card, controller, statics));
};

// ---------------------------------------------------------------------------
// The practice opponent's policies. Deterministic; under-powered, never cheaty:
// a warded cross-side creature is withheld (aiMayAim), and nothing is proposed
// that the validators would refuse.
// ---------------------------------------------------------------------------

const statsOf = (state, card) => effectiveStats(state, card);

/**
 * A fight spell's targets for an AI seat: [mine, theirs] where mine kills
 * theirs and survives with the printed pump, the most valuable kill first;
 * null when no such pair exists (a pump alone is not worth the card).
 */
export const aiFightSpellTargets = (state, seat, card, ability = null) => {
  // EDHREC cluster 125 — the shared pair policy (sequencedTargets.js), the
  // bite's one-sided survival and a planeswalker's loyalty included.
  const shape = fightShapeAt(state, ability ? soleFightPumpAbility(ability) : fightSpellShape(compiledSpellEffects(card)), card, seat);
  const specs = ability ? sequencedTargetSpecs(ability) : sequencedSpellTargetSpecs(card);
  return aiFightPair(state, seat, card, shape, specs);
};

/**
 * The sweep's target for an AI seat: its own creature whose power kills the
 * most opposing creature value while costing it less of its own, and only
 * when at least one opposing creature dies. Null holds the spell.
 */
export const aiPowerSweepTarget = (state, seat, card) => {
  if (!targetPowerSweepShape(compiledSpellEffects(card))) return null;
  const spec = compiledSpellTargetSpec(card);
  if (!spec) return null;
  const statics = computeStatics(state);
  const own = (state[zoneKey(seat, 'Battlefield')] || []).filter(c => isCreatureNow(c, statics) &&
    spec.legal(c, statics, state) && canTarget(card, seat, c, seat, statics));
  let best = null;
  for (const c of own) {
    const power = statsOf(state, c).power;
    if (power <= 0) continue;
    const dies = (victim) => !hasKeywordWithStatics(victim, 'indestructible', statics) && statsOf(state, victim).toughness <= power;
    let gain = 0, loss = 0, kills = 0;
    for (const s of liveSeats(state)) for (const v of state[zoneKey(s, 'Battlefield')] || []) {
      if (v.instanceId === c.instanceId || !isCreatureNow(v, statics) || !dies(v)) continue;
      if (s === seat) loss += permanentValue(v, statics); else { gain += permanentValue(v, statics); kills += 1; }
    }
    if (!kills || gain <= loss) continue;
    const score = gain - loss + power;
    if (!best || score > best.score) best = { score, id: c.instanceId };
  }
  return best ? best.id : null;
};
