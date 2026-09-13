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
  targetPowerSweepShape, triggerTargetSpec } from './abilities';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { canTarget } from './targeting';
import { findPermanent, liveSeats, opponentsOf, zoneKey } from './seats';
import { sequencedTargetLegal, legalSequencedTargets, aiMayAim, permanentValue, killsAndSurvives } from './sequencedTargets';
import { hasKeywordWithStatics } from '../services/rules';
import { applyMutations } from './mutations';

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
  return [...(powerA > 0 ? [hit(a, b, powerA)] : []), ...(powerB > 0 ? [hit(b, a, powerB)] : [])];
};

const finish = (state, item, controller, ctx, card, mutations, lines) =>
  applyMutations({ ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId),
    logHistory: [...state.logHistory, ...lines] }, mutations, controller,
  { ...ctx, resolvingCard: card, ...(mutations.some(m => m.type === 'DAMAGE_CREATURE') ? { simultaneousDamage: true } : {}) });

/**
 * The activated fight (Brash Taunter). The target was announced at activation
 * and re-checked by allTargetsInvalid with the ability's own spec ("another"
 * excludes the source); the SOURCE is re-read here: gone, phased out or no
 * longer a creature means no damage either way (CR 701.12b), the ability
 * still resolves.
 */
export const resolveFightAbility = ({ state, item, card, controller, ctx }) => {
  const original = card.originalCard || card;
  const statics = computeStatics(state);
  const spec = triggerTargetSpec(card.ability, original);
  const target = liveObject(state, item.targetCardId, Object.hasOwn(item, 'targetEnteredAt') ? item.targetEnteredAt : undefined);
  const source = liveObject(state, original.instanceId, original.enteredAt ?? undefined);
  const sourceForTargeting = source?.card || original;
  if (!target || !isCreatureNow(target.card, statics) || target.card.instanceId === original.instanceId ||
      !spec?.legal(target.card, statics, state) || !canTarget(sourceForTargeting, controller, target.card, target.seat, statics)) {
    return { handled: true, state: finish(state, item, controller, ctx, card, [],
      [`[Fizzle] "${card.name}" has no legal creature to fight and does nothing.`]) };
  }
  if (!source || !isCreatureNow(source.card, statics)) {
    return { handled: true, state: finish(state, item, controller, ctx, card, [],
      [`[Ability] "${original.name}" is no longer a creature on the battlefield — no damage is dealt (CR 701.12b).`]) };
  }
  const mutations = fightMutations(state, source, target);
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
  const shape = fightSpellShape(compiledSpellEffects(card));
  const specs = sequencedSpellTargetSpecs(card) || [];
  const ids = Array.isArray(item.targetCardIds) && item.targetCardIds.length ? item.targetCardIds
    : (item.targetCardId ? [item.targetCardId] : []);
  const statics = computeStatics(state);
  const stamped = Array.isArray(item.sequencedTargetEnteredAt) ? item.sequencedTargetEnteredAt : [];
  const legalAt = (i) => {
    if (!ids[i] || !specs[i]) return null;
    const found = liveObject(state, ids[i], i < stamped.length ? stamped[i] : undefined);
    if (!found || !isCreatureNow(found.card, statics)) return null;
    return sequencedTargetLegal(state, specs[i], ids[i], card, controller, statics) ? found : null;
  };
  const first = legalAt(0), second = legalAt(1);
  if (!first) {
    return { handled: true, state: finish(state, item, controller, ctx, card, [],
      [`[Spell] "${card.name}": its creature is no longer a legal target — no pump and no fight.`]) };
  }
  const pump = shape && (shape.power || shape.toughness)
    ? [{ type: 'GRANT_TEMP', cardIds: [first.card.instanceId], tempPower: shape.power, tempToughness: shape.toughness }] : [];
  if (!second) {
    const why = ids[1] ? 'its second target is no longer legal — no fight' : 'no creature was chosen to fight';
    return { handled: true, state: finish(state, item, controller, ctx, card, pump,
      [`[Spell] "${card.name}": ${why}${pump.length ? `; "${first.card.name}" gets +${shape.power}/+${shape.toughness} until end of turn` : ''}.`]) };
  }
  const hits = fightMutations(state, first, second, { bonusA: shape?.power || 0 });
  return { handled: true, state: finish(state, item, controller, ctx, card, [...pump, ...hits],
    [`[Spell] "${card.name}": "${first.card.name}"${pump.length ? ` gets +${shape.power}/+${shape.toughness} and` : ''} fights "${second.card.name}".`]) };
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
  const power = Math.max(0, effectiveStats(state, target.card).power);
  if (power === 0) {
    return { handled: true, state: finish(state, item, controller, ctx, card, [],
      [`[Spell] "${card.name}": "${target.card.name}" has no power — no damage is dealt.`]) };
  }
  const source = sourceSnapshot(target.card);
  const creatures = liveSeats(state).flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || [])
    .filter(c => c.instanceId !== target.card.instanceId && isCreatureNow(c, statics)));
  const mutations = [
    ...creatures.map(c => ({ type: 'DAMAGE_CREATURE', cardId: c.instanceId, amount: power,
      sourceCard: source, sourceSide: target.seat, sourceName: target.card.name })),
    ...opponentsOf(state, controller).map(seat => ({ type: 'CHANGE_LIFE', target: seat, amount: -power,
      isDamage: true, sourceCard: source, sourceSide: target.seat, sourceName: target.card.name }))
  ];
  return { handled: true, state: finish(state, item, controller, ctx, card, mutations,
    [`[Spell] "${card.name}": "${target.card.name}" deals ${power} damage to each other creature and each opponent.`]) };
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
  if (new Set(chosen).size !== chosen.length) return false;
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
export const aiFightSpellTargets = (state, seat, card) => {
  const shape = fightSpellShape(compiledSpellEffects(card));
  const specs = sequencedSpellTargetSpecs(card);
  if (!shape || !specs) return null;
  const statics = computeStatics(state);
  const mine = legalSequencedTargets(state, specs[0], card, seat, statics).filter(({ seat: at }) => at === seat);
  const theirs = legalSequencedTargets(state, specs[1], card, seat, statics).filter(({ card: c, seat: at }) => at !== seat && aiMayAim(c, at, seat, statics));
  let best = null;
  for (const m of mine) for (const t of theirs) {
    const r = killsAndSurvives(state, statics, m.card, t.card, shape.power || 0);
    if (!r.kills || !r.survives) continue;
    const value = permanentValue(t.card, statics);
    if (!best || value > best.value) best = { value, ids: [m.card.instanceId, t.card.instanceId] };
  }
  return best ? best.ids : null;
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
