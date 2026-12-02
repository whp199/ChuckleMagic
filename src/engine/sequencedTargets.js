import {counterMovementShape,counterUtility} from './counterMovementShape';
import {normalizeCounters} from '../services/rules';
import {canAttachEquipment} from './equipment';
import {canAttachFortification} from './fortify';
import { zoneTargetCandidates, graveyardTargetSpec, graveyardExileRiderShape } from './zoneTargets';
import { creatureTypeNames } from './creatureTypeEffects';
// 0.8.5 S19 — an ability whose targets have DIFFERENT specs, in printed
// order (Oko, Thief of Crowns' −5: "target artifact or creature you control"
// and then "target creature an opponent controls with power 3 or less"), and
// the AI's stated policy for Oko's two aimed abilities.
//
// The 0.8.1 X-target session (Curse of the Swine) collects N targets of ONE
// spec on the cast flow; this is its sibling for a fixed SEQUENCE of specs
// on an activated ability. The compiler says which abilities are shaped so
// (`sequencedTargetSpecs`), the stack item carries the ids as
// `targetCardIds` in spec order, and every surface — the player's click
// session, the AI validator, the compiled rung at resolution — asks the ONE
// legality question below, so they cannot drift. Each target is bound by the
// same rules a single target is: the spec's type and power, the side it
// names, shroud / hexproof / protection through canTarget. Ward is a TAX,
// not a legality question: the human's session charges it per target, so a
// warded creature stays a legal candidate here.
//
// THE POLICY (both AI seats, and the AI-played human chair through the
// mirror): the +1 turns the opponent's most valuable permanent into a 3/3 —
// a creature by power and mana value, a noncreature artifact by mana value
// and the abilities it loses — and never the AI's own, and never a permanent
// the Elk would improve (a vanilla 2/2, a Food). The −5 gives away the AI's
// least valuable artifact or creature (a Food token is the classic) and takes
// the most valuable creature with power 3 or less the opponents control, and
// only when the trade is a gain. A WARDED cross-side creature is WITHHELD
// from both aims (`aiMayAim`): the AI's activation flow has no channel that
// charges ward, and the engine's convention (resolution.js, the Demonic
// Junker rung) is under-powered, never cheaty — the practice AI aims
// elsewhere or holds. Own-side gives owe no ward (CR 702.21: it triggers on
// an opponent's spell or ability only).

import {effectiveTypeLine} from './replacements';
import { findPermanent, opponentsOf, zoneKey } from './seats';
import { computeStatics, staticsFor, effectiveStats } from './statics';
import { getStats, hasKeywordWithStatics } from '../services/rules';
import { canTarget, wardCost, wardCosts } from './targeting';
import { sequencedTargetSpecs, triggerTargetSpec, soleFight, resolveXAmount, sacrificePool, soleTargetPlayersEach } from './abilities';
// 0.9.2 fix pass — WHICH SIDE a single-target ability is aimed at, from the
// one classifier that already answers it for the modal cast path. Imports
// only `./seats`, so there is no cycle back into this module.
import { aimSeats, aimedPolarity, POLARITY } from './polarity';
import { protectionAim, doomOf } from './shieldAim';

const isCreature = (c) => /\bcreature\b/i.test(String(c?.typeLine || ''));
const isArtifact = (c) => /\bartifact\b/i.test(String(c?.typeLine || ''));
const hasAbilities = (c) => String(c?.rulesText || '').trim() !== '' || (Array.isArray(c?.keywords) && c.keywords.length > 0);
const isToken = (c) => !!c?.isToken || /^token\b/i.test(String(c?.typeLine || ''));

/**
 * Is `id` a legal choice for `spec` RIGHT NOW: on a battlefield, the spec's
 * type and power (read through the statics map), the side the spec names,
 * and targetable by `source` from `controller`'s seat?
 */
export const sequencedTargetLegal = (state, spec, id, source, controller, staticsMap = null) => {
  if (!spec || !id) return false;
  // EDHREC cluster 511 — and "any target" (Soul's Fire): what the damage zone offers.
  if(spec.zone==='players'||spec.zone==='damageTargets')return zoneTargetCandidates(state,{...spec,sourceCard:source},controller).some(c=>c.instanceId===id);
  const found = findPermanent(state, id);
  if (!found || found.card.phasedOut) return false;
  const statics = staticsMap || computeStatics(state);
  // EDHREC cluster 533 — with the state, for a filter that reads the board
  // (Yenna's enchantment with no namesake).
  if (!spec.legal(found.card, statics, state)) return false;
  if (spec.ownSideOnly && found.seat !== controller) return false;
  if (spec.opponentOnly && found.seat === controller) return false;
  return canTarget(source, controller, found.card, found.seat, statics);
};

/**
 * The legal candidates for ONE spec of a sequence, `{ card, seat }` in seat
 * order — what the activation flows count before a cost is paid (CR 601.2c)
 * and what the policy below chooses from.
 */
export const legalSequencedTargets = (state, spec, source, controller, staticsMap = null) => {
  if (!spec) return [];
  if(spec.zone==='players')return zoneTargetCandidates(state,{...spec,sourceCard:source},controller).map(card=>({card,seat:card.instanceId}));
  // EDHREC cluster 511 — a face as the zone offers it, a permanent as it is on the battlefield.
  if(spec.zone==='damageTargets')return zoneTargetCandidates(state,{...spec,sourceCard:source},controller)
    .map(c=>c.isPlayerTarget?{card:c,seat:c.owner}:findPermanent(state,c.instanceId)).filter(Boolean);
  const statics = staticsMap || computeStatics(state);
  const out = [];
  const walk = spec.ownSideOnly ? [controller]
    : spec.opponentOnly ? opponentsOf(state, controller)
      : [controller, ...opponentsOf(state, controller)];
  for (const seat of walk) {
    for (const card of state[zoneKey(seat, 'Battlefield')] || []) {
      if (sequencedTargetLegal(state, spec, card.instanceId, source, controller, statics)) out.push({ card, seat });
    }
  }
  return out;
};

/**
 * May an AI seat aim at this candidate without a channel to pay ward? Its
 * own permanents always (ward never triggers on its controller's abilities);
 * an opponent's only when it has no ward, printed or granted. 0.8.5 S19
 * (verifier): the first cut aimed the +1 and the −5's take at a warded
 * creature and nothing charged it.
 */
export const aiMayAim = (card, seat, controller, staticsMap = null) =>
  // EDHREC cluster 126 — a ward paid with permanents or cards is withheld too.
  // EDHREC cluster 557 — and a waterbend, mana as ward {N} is.
  seat === controller || (wardCost(card, staticsMap) === 0 && !wardCosts(card, staticsMap).some(w => w?.sacrifice || w?.discard || w?.waterbend !== undefined));

/**
 * What a permanent is worth on its controller's side: a creature's power plus
 * its mana value, a noncreature's mana value, a bonus for having abilities,
 * a discount for being a token. The one scale both policies read.
 */
export const permanentValue = (card, staticsMap = null) => {
  const power = isCreature(card) ? Math.max(0, getStats(card, staticsMap ? staticsFor(staticsMap, card) : undefined).power) : 0;
  const mv = Math.max(0, Number(card?.cmc) || 0);
  return power + mv + (hasAbilities(card) ? 2 : 0) - (isToken(card) ? 2 : 0);
};

/**
 * Oko's +1 for an AI seat: the opponents' unwarded permanent that loses the
 * most by becoming a vanilla 3/3, or null when every legal choice would be a
 * gift (or is warded).
 * A creature loses (its value − 3); a noncreature artifact loses its whole
 * function and hands its owner a 3/3 body, so it loses (value − 1). An Elk
 * already is one.
 */
export const aiVanillaTarget = (state, seat, spec, source, staticsMap = null) => {
  if (!spec) return null;
  const statics = staticsMap || computeStatics(state);
  let best = null;
  let bestGain = 0;
  for (const opp of opponentsOf(state, seat)) {
    for (const card of state[zoneKey(opp, 'Battlefield')] || []) {
      if (card.vanillaOf) continue;
      if (!sequencedTargetLegal(state, spec, card.instanceId, source, seat, statics)) continue;
      if (!aiMayAim(card, opp, seat, statics)) continue;   // ward: withheld, not charged
      const gain = permanentValue(card, statics) - (isCreature(card) ? 3 : 1);
      if (gain > bestGain) { best = card; bestGain = gain; }
    }
  }
  return best ? best.instanceId : null;
};

/**
 * Oko's −5 for an AI seat: `[give, take]` — the AI's least valuable legal
 * artifact or creature and the opponents' most valuable legal UNWARDED
 * creature — or null when there is no such pair or the trade is not a gain.
 */
/**
 * EDHREC cluster 125 — a two-target fight or bite's pair for an AI seat:
 * [mine, theirs] where mine kills theirs and — a fight — survives, the most
 * valuable kill first; a planeswalker falls to damage equal to its loyalty.
 * Null when no such pair exists. Shared by the fight spell (fight.js) and the
 * fight ability (Domri, Anarch of Bolas's −2, Ulvenwald Tracker).
 */
export const aiFightPair = (state, seat, source, shape, specs, staticsMap = null) => {
  if (!shape || !specs || specs.length < 2) return null;
  const statics = staticsMap || computeStatics(state);
  const isCreature = c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics));
  const mine = legalSequencedTargets(state, specs[0], source, seat, statics).filter(({ seat: at }) => at === seat);
  const theirs = legalSequencedTargets(state, specs[1], source, seat, statics).filter(({ card: c, seat: at }) => at !== seat && aiMayAim(c, at, seat, statics));
  const selfSurvives = c => effectiveStats(state, c).toughness - (Number(c.damageMarked) || 0) > Math.max(0, effectiveStats(state, c).power);
  let best = null;
  for (const m of mine) for (const t of theirs) {
    if (m.card.instanceId === t.card.instanceId || t.card.isPlayerTarget) continue;
    const walker = /\bplaneswalker\b/i.test(effectiveTypeLine(t.card, statics)) && !isCreature(t.card);
    // EDHREC cluster 320 — a pump already resolved to a number (fight.js
    // fightShapeAt), and Ancient Animus's counter on a legendary fighter.
    // EDHREC cluster 554 (review) — and a bite's own +1/+1 counter first (Felling Blow).
    const bonus = (Number(shape.power) || 0) + (shape.counterFirst ? 1 : 0) + (shape.counterIfLegendary && /\blegendary\b/i.test(effectiveTypeLine(m.card, statics)) ? 1 : 0);
    const power = effectiveStats(state, m.card).power + bonus;
    const r = walker ? { kills: power > 0 && power >= (Number(t.card.counters?.loyalty) || 0), survives: true }
      : shape.oneSided ? { ...killsAndSurvives(state, statics, m.card, t.card, bonus), survives: !shape.selfDamage || selfSurvives(m.card) }
        : killsAndSurvives(state, statics, m.card, t.card, bonus);
    if (!r.kills || !r.survives) continue;
    const value = permanentValue(t.card, statics);
    if (!best || value > best.value) best = { value, ids: [m.card.instanceId, t.card.instanceId] };
  }
  // EDHREC cluster 511 — "any target" (Soul's Fire) with no kill: the first
  // opponent's face in seat order, dealt by its biggest creature.
  const face = !best && shape.oneSided && theirs.find(t => t.card.isPlayerTarget);
  // EDHREC cluster 554 (review) — Self-Destruct's damage to itself: only a creature that survives it.
  const biggest = face && mine.filter(m => !shape.selfDamage || selfSurvives(m.card)).map(m => ({ id: m.card.instanceId, power: effectiveStats(state, m.card).power + (Number(shape.power) || 0) }))
    .filter(m => m.power > 0).sort((a, b) => b.power - a.power)[0];
  if (biggest) return [biggest.id, face.card.instanceId];
  return best ? best.ids : null;
};

export const aiSequencedTargets = (state, seat, ability, source, staticsMap = null) => {
  const specs = sequencedTargetSpecs(ability);
  if (!specs || specs.length !== 2) return null;
  // EDHREC cluster 125 — a fight or bite ability is aimed by the fight policy,
  // never the exchange policy below (which gives up the weakest and takes the best).
  const fightShape = ['activated', 'loyalty'].includes(ability?.kind) && ability.effects?.length === 1 && ability.effects[0].kind === 'fightPump'
    ? ability.effects[0] : null;
  if (fightShape) return aiFightPair(state, seat, source, fightShape, specs, staticsMap);
  if(specs.every(s=>s.zone==='players')){
    const eligible=zoneTargetCandidates(state,specs[0],seat).map(c=>c.instanceId);
    const first=eligible.includes(seat)?seat:eligible[0];
    const second=eligible.find(id=>id!==first);
    return first && second && (state[zoneKey(first,'Library')]||[]).length ? [first,second] : null;
  }
  const statics = staticsMap || computeStatics(state);
  if(counterMovementShape(ability)){
    let best=null,gain=0;
    for(const from of legalSequencedTargets(state,specs[0],source,seat,statics)){
      for(const to of legalSequencedTargets(state,specs[1],source,seat,statics)){
        if(from.card.instanceId===to.card.instanceId||!aiMayAim(to.card,to.seat,seat,statics))continue;
        for(const kind of Object.keys(normalizeCounters(from.card))){
          const score=(to.seat===seat?1:-1)*counterUtility(kind,to.card,effectiveTypeLine(to.card,statics))-
            counterUtility(kind,from.card,effectiveTypeLine(from.card,statics));
          if(score>gain){gain=score;best=[from.card.instanceId,to.card.instanceId];}
        }
      }
    }
    return best;
  }
  // EDHREC cluster 533 — Saheeli, Sublime Artificer's −2: its least valuable
  // untapped artifact that could attack this turn becomes, until end of
  // turn, a copy of its hardest-hitting creature — when that is a gain.
  if ((ability?.effects || []).some(e => e.kind === 'targetBecomesCopy')) {
    const power = c => (/\bcreature\b/i.test(effectiveTypeLine(c, statics)) ? effectiveStats(state, c).power : 0);
    const ready = c => !c.tapped && (!c.summoningSickness || hasKeywordWithStatics(c, 'haste', statics));
    const becomes = legalSequencedTargets(state, specs[0], source, seat, statics).filter(({ card }) => ready(card) && !card.isCommander)
      .sort((a, b) => permanentValue(a.card, statics) - permanentValue(b.card, statics))[0];
    if (!becomes) return null;
    const copied = legalSequencedTargets(state, specs[1], source, seat, statics)
      .filter(({ card }) => card.instanceId !== becomes.card.instanceId && /\bcreature\b/i.test(effectiveTypeLine(card, statics)))
      .sort((a, b) => power(b.card) - power(a.card) || permanentValue(b.card, statics) - permanentValue(a.card, statics))[0];
    return copied && power(copied.card) > power(becomes.card) ? [becomes.card.instanceId, copied.card.instanceId] : null;
  }
  const [giveSpec, takeSpec] = specs;
  const gives = legalSequencedTargets(state, giveSpec, source, seat, statics)
    .filter(({ card }) => card.instanceId !== source?.instanceId && !card.isCommander && (isArtifact(card) || isCreature(card)));
  const takes = legalSequencedTargets(state, takeSpec, source, seat, statics)
    .filter(({ card, seat: at }) => aiMayAim(card, at, seat, statics));   // ward: withheld, not charged
  if (gives.length === 0 || takes.length === 0) return null;
  const give = gives.reduce((lo, x) => (permanentValue(x.card, statics) < permanentValue(lo.card, statics) ? x : lo));
  const take = takes.reduce((hi, x) => (permanentValue(x.card, statics) > permanentValue(hi.card, statics) ? x : hi));
  if (take.card.instanceId === give.card.instanceId) return null;
  if (permanentValue(take.card, statics) <= permanentValue(give.card, statics)) return null;
  return [give.card.instanceId, take.card.instanceId];
};

/**
 * EDHREC — would `mine` fighting `theirs` (with `bonus` power and toughness
 * from a pump the same spell grants) kill it and live? Deathtouch kills at
 * any power; indestructible survives anything and is never killed; a
 * deathtouch opponent with power kills back. Read with the board's statics.
 */
export const killsAndSurvives = (state, statics, mine, theirs, bonus = 0) => {
  const my = effectiveStats(state, mine), their = effectiveStats(state, theirs);
  // EDHREC cluster 125 — damage already marked this turn counts: Apex
  // Altisaur's enrage fights again after each fight, and a creature that has
  // taken 8 is not a 10/10 any more.
  const myPower = my.power + bonus, myToughness = my.toughness + bonus - (Number(mine?.damageMarked) || 0);
  const theirToughness = their.toughness - (Number(theirs?.damageMarked) || 0);
  const kills = (hasKeywordWithStatics(mine, 'deathtouch', statics) ? myPower > 0 : myPower >= theirToughness) &&
    !hasKeywordWithStatics(theirs, 'indestructible', statics);
  const survives = hasKeywordWithStatics(mine, 'indestructible', statics) ||
    (their.power < myToughness && !(hasKeywordWithStatics(theirs, 'deathtouch', statics) && their.power > 0));
  return { kills, survives };
};

/**
 * EDHREC — the activated fight's target for an AI seat: an opponent's unwarded
 * creature the source kills while surviving (the most valuable such), or, for
 * an indestructible source, the opponents' highest-power creature (Brash
 * Taunter reflects every point it takes). Null holds the ability.
 */
export const aiFightTarget = (state, seat, ability, source) => {
  const spec = triggerTargetSpec(ability, source);
  if (!spec || !source) return null;
  const statics = computeStatics(state);
  const pool = legalSequencedTargets(state, spec, source, seat, statics)
    .filter(({ card, seat: at }) => at !== seat && card.instanceId !== source.instanceId && aiMayAim(card, at, seat, statics));
  if (!pool.length) return null;
  if (hasKeywordWithStatics(source, 'indestructible', statics)) {
    return pool.reduce((hi, x) => effectiveStats(state, x.card).power > effectiveStats(state, hi.card).power ? x : hi).card.instanceId;
  }
  const good = pool.filter(({ card }) => { const r = killsAndSurvives(state, statics, source, card); return r.kills && r.survives; });
  if (!good.length) return null;
  return good.reduce((hi, x) => permanentValue(x.card, statics) > permanentValue(hi.card, statics) ? x : hi).card.instanceId;
};

/**
 * The AI's targets for an activated ability, by policy: `{ targetCardIds }`
 * for a sequenced ability, `{ targetCardId }` for the +1 shape, `{}` for an
 * ability this policy has no opinion on (the caller keeps its own answer),
 * and NULL when a policy exists and finds nothing worth aiming at — the
 * practice opponent then holds the ability rather than proposing an
 * activation the validator refuses.
 */
export const aiPolicyTargetsFor = (state, seat, ability, source) => {
  const specs = sequencedTargetSpecs(ability);
  if (specs) {
    const ids = aiSequencedTargets(state, seat, ability, source);
    return ids ? { targetCardIds: ids } : null;
  }
  // EDHREC — the activated fight (Brash Taunter): a kill the source survives,
  // or, indestructible, the opponents' hardest hitter; nothing worth it holds.
  if (soleFight(ability)) {
    const id = aiFightTarget(state, seat, ability, source);
    return id ? { targetCardId: id } : null;
  }
  // EDHREC cluster 60 — the typed graveyard exile (Deathrite Shaman,
  // Scavenging Ooze): the card the conditional wants first (a creature card
  // for the Ooze's counter), an opponent's card before its own (graveyard
  // hate is the point), the costliest of those; nothing legal holds it.
  const exileShape = graveyardExileRiderShape(ability);
  // EDHREC cluster 533 — Abyssal Harvester's copy replaces its other
  // Nightmare tokens: the costliest card put into a graveyard this turn, and
  // only one that costs more than the Nightmare token it would give up.
  const replaced = exileShape?.riders.find(r => r.kind === 'exileOtherTokens');
  if (replaced) {
    const statics = computeStatics(state), type = new RegExp(`\\b${replaced.subtype}\\b`);
    const kept = (state[zoneKey(seat, 'Battlefield')] || []).filter(c => c.isToken && !c.phasedOut && type.test(String(effectiveTypeLine(c, statics)).split('—')[1] || ''))
      .reduce((most, c) => Math.max(most, Number(c.cmc) || 0), -1);
    const best = [...zoneTargetCandidates(state, graveyardTargetSpec(ability), seat)].sort((a, b) => ((b.cmc || 0) - (a.cmc || 0)) || (Number(b.owner !== seat) - Number(a.owner !== seat)))[0];
    return best && (Number(best.cmc) || 0) > kept ? { targetCardId: best.instanceId } : null;
  }
  if (exileShape) {
    const wanted = exileShape.riders.find(r => r.kind === 'conditional')?.condition?.type;
    const wants = c => wanted ? Number(new RegExp(`\\b${wanted}\\b`, 'i').test(c.typeLine || '')) : 0;
    const ranked = [...zoneTargetCandidates(state, graveyardTargetSpec(ability), seat)].sort((a, b) =>
      (wants(b) - wants(a)) || (Number(b.owner !== seat) - Number(a.owner !== seat)) || ((b.cmc || 0) - (a.cmc || 0)));
    return ranked[0] ? { targetCardId: ranked[0].instanceId } : null;
  }
  // EDHREC cluster 474 — Vraska's −2 is aimed as Oko's +1 is.
  if (!(ability?.effects || []).some(e => ['becomeVanillaCreature', 'becomeTreasure'].includes(e.kind))) return {};
  const spec = triggerTargetSpec(ability);
  if (!spec) return {};
  const id = aiVanillaTarget(state, seat, spec, source);
  return id ? { targetCardId: id } : null;
};

/**
 * 0.9.2 fix pass — THE ONE TARGET OF AN ABILITY NO NAMED POLICY ABOVE COVERS.
 *
 * `aiPolicyTargetsFor` answers `{}` for those, meaning "the caller keeps its
 * own answer" — and the practice actor had no answer, so it proposed
 * `ACTIVATE_ABILITY` with no target for every ability the compiler serves a
 * single target spec for. `aiValidation` is GUARANTEED to refuse that
 * (`… ability targets <spec>, and no target was named.`, CR 601.2c), which is
 * the refusal `scripts/drive-aivai.mjs` had to allowlist and the one the
 * four-seat gate broke on when the log labelled it with a seat other than
 * `AI`. It is the same "the actor proposes what the validator must refuse"
 * class the Aura sweep closed one commit earlier (dummyAi's `bestAuraHost`),
 * for activations rather than casts. Measured: `Chittering Witch`
 * ("{1}{B}, Sacrifice a creature: Target creature gets -2/-2") in the
 * `prosper` preset, the only card in the corpus decks that reached it.
 *
 * WHICH SIDE, and why it is not simply `aimSeats`' first entry: this caller
 * has NO VETO behind it (the modal path has `modeVeto`; this one activates
 * what it picks), so a side the polarity did not name is not a fallback here
 * — it is the self-harm the veto would have refused. A HARM or UNKNOWN
 * ability therefore reads the OPPONENTS only and a GIFT its own side only,
 * unless the spec's PRINTED restriction says otherwise, which outranks the
 * preference as it always does. UNKNOWN sits with HARM because that is the
 * side `aimSeats` already puts first for it and because aiming a gift at an
 * opponent is under-powered, never cheaty — the convention this module opens
 * with. Ward is WITHHELD, not charged (`aiMayAim`), for the same reason the
 * two policies above withhold it: the activation flow has no channel to pay it.
 *
 * The choice within the side is the biggest `permanentValue` — kill or shrink
 * their best, buff its own best. Deliberately NOT "the best one this actually
 * finishes off": the practice actor is a heuristic, and a -2/-2 pointed at a
 * 6/6 is a wasted activation, not an illegal one.
 *
 * Returns `{ targetCardId }`, `{}` when the ability targets nothing (the
 * caller emits it bare, as before), or NULL when it targets something and
 * nothing on the named side is legal — HOLD it, exactly as the Aura branch
 * holds an Aura with no legal host.
 */
/**
 * EDHREC cluster 343 — several target players: a gift (Gleaming Splendor's
 * draws) to the seat itself first, then the opponent holding the fewest
 * cards; a harm (Court of Cunning, Priest of Forgotten Gods) to every
 * opponent it may target.
 * EDHREC cluster 346 — a tutor is a gift too (Scheming Symmetry); Communal
 * Brewing's draws go to every opponent (each card an ingredient counter);
 * Call the Coppercoats aims at the opponents with creatures, the most first.
 * The seats in `cands` it would aim at, or null when fewer than it must.
 */
export const playersEachPicks=(state,seat,many,cands,staticsMap=null)=>{
  const hand=s=>(state[zoneKey(s,'Hand')]||[]).length;
  const statics=many.creatureTokens?staticsMap||computeStatics(state):null;
  const creatures=s=>(state[zoneKey(s,'Battlefield')]||[]).filter(c=>!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,statics))).length;
  const gift=!many.opponentOnly&&many.each.length>0&&many.each.every(e=>e.kind==='draw'||e.kind==='tutorTop');
  const ids=gift?[...(cands.includes(seat)?[seat]:[]),...cands.filter(s=>s!==seat).sort((a,b)=>hand(a)-hand(b))].slice(0,many.max)
    :many.creatureTokens?cands.filter(s=>s!==seat&&creatures(s)>0).sort((a,b)=>creatures(b)-creatures(a)).slice(0,many.max)
    :cands.filter(s=>s!==seat).slice(0,many.max);
  return ids.length<many.min?null:ids;
};
export const aiSingleTargetFor = (state, seat, ability, source, staticsMap = null) => {
  if(ability.keyword==='equip' && source?.attachedTo)return null;
  // EDHREC cluster 219 — with the source, so "another target creature"
  // (reconfigure) never names the source itself.
  const baseSpec=triggerTargetSpec(ability,source);
  const zoneSpec=baseSpec?{...baseSpec,sourceCard:source}:null;
  // EDHREC cluster 108 — several targets of one spec on its own side (The
  // Earth Crystal's distribution): the seat's most valuable creature takes
  // every counter — a list of one, which the printed range allows.
  // EDHREC cluster 334 — an untap of several targets (Tezzeret the Seeker,
  // Teferi, Temporal Archmage): the seat's own tapped permanents, the most
  // valuable first; with none tapped there is nothing to activate it for.
  if(zoneSpec?.untapping){
    const statics=staticsMap||computeStatics(state);
    const pool=legalSequencedTargets(state,zoneSpec,source,seat,statics).filter(x=>x.seat===seat&&x.card.tapped);
    if(!pool.length)return null;
    const ids=pool.sort((a,b)=>permanentValue(b.card,statics)-permanentValue(a.card,statics)).slice(0,zoneSpec.max).map(x=>x.card.instanceId);
    return {targetCardIds:ids,targetCardId:ids[0]};
  }
  // EDHREC cluster 454 — a tap of several targets (Tamiyo, Field
  // Researcher's −2): the opponents' untapped permanents, the most valuable
  // first; with none to tap there is nothing to activate it for.
  if(zoneSpec?.tapping){
    const statics=staticsMap||computeStatics(state);
    const pool=legalSequencedTargets(state,zoneSpec,source,seat,statics).filter(x=>x.seat!==seat&&!x.card.tapped);
    if(!pool.length)return null;
    const ids=pool.sort((a,b)=>permanentValue(b.card,statics)-permanentValue(a.card,statics)).slice(0,zoneSpec.max).map(x=>x.card.instanceId);
    return {targetCardIds:ids,targetCardId:ids[0]};
  }
  // EDHREC cluster 543 — an artifact made a creature for good (Tezzeret,
  // Betrayer of Flesh's −2): one of the seat's own — a noncreature artifact
  // that is not attached (an Equipment would fall off), the cheapest first,
  // for a new 4/4; else a creature the 4/4 makes bigger; with neither there
  // is nothing to activate it for.
  if(zoneSpec&&(ability?.effects||[]).some(e=>e.kind==='animateArtifact'&&e.target)){
    const statics=staticsMap||computeStatics(state),stats=(ability.effects.find(e=>e.kind==='animateArtifact').stats||[0,0]);
    const mine=legalSequencedTargets(state,zoneSpec,source,seat,statics).filter(x=>x.seat===seat);
    const creature=x=>/\bcreature\b/i.test(effectiveTypeLine(x.card,statics)),mv=x=>Number(x.card.cmc)||0;
    const fresh=mine.filter(x=>!creature(x)&&!x.card.attachedTo).sort((a,b)=>mv(a)-mv(b))[0];
    const grown=mine.filter(x=>creature(x)&&!/\bvehicle\b/i.test(effectiveTypeLine(x.card,statics))&&(Number(effectiveStats(state,x.card).power)||0)<stats[0])
      .sort((a,b)=>(Number(effectiveStats(state,a.card).power)||0)-(Number(effectiveStats(state,b.card).power)||0))[0];
    const pick=fresh||grown;
    return pick?{targetCardId:pick.card.instanceId}:null;
  }
  // EDHREC cluster 543 — a watch on creatures' combat damage (Tamiyo, Field
  // Researcher's +1): the seat's own creatures first, the ones that can
  // attack before the rest and the strongest first, then an opponent's
  // strongest — its damage draws the card too; with no creature anywhere
  // there is nothing to activate it for.
  if(zoneSpec?.watching){
    const statics=staticsMap||computeStatics(state);
    const pool=legalSequencedTargets(state,zoneSpec,source,seat,statics);
    if(!pool.length)return null;
    const power=x=>Number(effectiveStats(state,x.card).power)||0;
    const rank=x=>(x.seat===seat?0:2)+(x.card.tapped||x.card.summoningSickness?1:0);
    const ids=pool.sort((a,b)=>rank(a)-rank(b)||power(b)-power(a)).slice(0,zoneSpec.max).map(x=>x.card.instanceId);
    return {targetCardIds:ids,targetCardId:ids[0]};
  }
  // EDHREC cluster 512 — two of its creatures that share a creature type
  // (Secret Tunnel): the pair that could attack, then the pair worth the
  // most; with no such pair there is nothing to activate it for.
  if(zoneSpec?.sharedCreatureType){
    const statics=staticsMap||computeStatics(state);
    const pool=zoneTargetCandidates(state,zoneSpec,seat).map(card=>({card,types:new Set(creatureTypeNames(card,statics)),
      ready:!card.tapped&&(!card.summoningSickness||hasKeywordWithStatics(card,'haste',statics)),value:permanentValue(card,statics)}));
    let best=null;
    pool.forEach((a,i)=>pool.slice(i+1).forEach(b=>{
      if(![...a.types].some(type=>b.types.has(type)))return;
      const score=[Number(a.ready)+Number(b.ready),a.value+b.value];
      if(!best||score[0]>best.score[0]||(score[0]===best.score[0]&&score[1]>best.score[1]))best={score,ids:[a.card.instanceId,b.card.instanceId]};
    }));
    return best?{targetCardIds:best.ids,targetCardId:best.ids[0]}:null;
  }
  if(zoneSpec?.max>1&&zoneSpec.ownSideOnly){
    const statics=staticsMap||computeStatics(state);
    const pool=legalSequencedTargets(state,zoneSpec,source,seat,statics);
    if(!pool.length)return null;
    const best=pool.reduce((hi,x)=>(permanentValue(x.card,statics)>permanentValue(hi.card,statics)?x:hi));
    return {targetCardIds:[best.card.instanceId],targetCardId:best.card.instanceId};
  }
  // EDHREC cluster 343 — several target players (playersEachPicks).
  const many=soleTargetPlayersEach(ability);
  if(many&&zoneSpec?.zone==='players'){
    const ids=playersEachPicks(state,seat,many,zoneTargetCandidates(state,zoneSpec,seat).map(c=>c.instanceId),staticsMap);
    return ids?{targetCardIds:ids,targetCardId:ids[0]??null}:null;
  }
  // EDHREC cluster 128 — Emrakul, the World Anew's "gain control of all
  // creatures target player controls": the opponent whose creatures are worth
  // the most, never the seat itself.
  if(zoneSpec?.zone==='players'&&(ability?.effects||[]).some(e=>e.kind==='gainControlAllOfPlayer')){
    const statics=staticsMap||computeStatics(state);
    const worth=side=>(state[zoneKey(side,'Battlefield')]||[]).filter(c=>!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,statics)))
      .reduce((n,c)=>n+permanentValue(c,statics),0);
    const pick=zoneTargetCandidates(state,zoneSpec,seat).filter(c=>c.instanceId!==seat).sort((a,b)=>worth(b.instanceId)-worth(a.instanceId))[0];
    return pick?{targetCardId:pick.instanceId}:null;
  }
  // EDHREC cluster 543 — Liliana of the Veil's piles: the opponent whose
  // permanents are worth the most, who loses half of them; one with none is
  // no target worth the loyalty.
  // And Teferi, Temporal Pilgrim's return and shuffle: the opponent whose
  // nonland permanents are worth the most.
  if(zoneSpec?.zone==='players'&&(ability?.effects||[]).some(e=>e.kind==='permanentPiles'||e.kind==='returnShuffle')){
    const statics=staticsMap||computeStatics(state),nonland=(ability.effects||[]).some(e=>e.kind==='returnShuffle');
    const worth=side=>(state[zoneKey(side,'Battlefield')]||[]).filter(c=>!c.phasedOut&&!(nonland&&/\bland\b/i.test(effectiveTypeLine(c,statics)))).reduce((n,c)=>n+permanentValue(c,statics),0);
    const pick=zoneTargetCandidates(state,zoneSpec,seat).filter(c=>c.instanceId!==seat&&worth(c.instanceId)>0).sort((a,b)=>worth(b.instanceId)-worth(a.instanceId))[0];
    return pick?{targetCardId:pick.instanceId}:null;
  }
  // EDHREC cluster 549 — an opponent's creature card of their choice (Visions
  // of Dread, Tasha's −2): the opponent whose least creature card is worth the
  // most, since they give the least; one with none is no target.
  if(zoneSpec?.zone==='players'&&(ability?.effects||[]).some(e=>e.kind==='graveyardGift')){
    const least=side=>{const cards=(state[zoneKey(side,'Graveyard')]||[]).filter(c=>/\bcreature\b/i.test(c.typeLine||''));return cards.length?Math.min(...cards.map(c=>permanentValue(c))):-1;};
    const pick=zoneTargetCandidates(state,zoneSpec,seat).filter(c=>c.instanceId!==seat&&least(c.instanceId)>=0).sort((a,b)=>least(b.instanceId)-least(a.instanceId))[0];
    return pick?{targetCardId:pick.instanceId}:null;
  }
  // EDHREC cluster 147 — a punisher at a target player (Tergrid's Lantern):
  // the opponent with the least life, who pays the most for it.
  if(zoneSpec?.zone==='players'&&(ability?.effects||[]).some(e=>e.kind==='punisher')){
    const pick=zoneTargetCandidates(state,zoneSpec,seat).filter(c=>c.instanceId!==seat)
      .sort((a,b)=>(Number(state[a.instanceId+'Life'])||0)-(Number(state[b.instanceId+'Life'])||0))[0];
    return pick?{targetCardId:pick.instanceId}:null;
  }
  // EDHREC cluster 155 — a targeted edict (Liliana of the Veil's −2): the
  // opponent with the fewest candidates, so the one they lose hurts most.
  const edict=(ability?.effects||[]).find(e=>e.kind==='keepSacrifice'&&e.targetPlayer);
  if(zoneSpec?.zone==='players'&&edict){
    const statics=staticsMap||computeStatics(state);
    const pools=zoneTargetCandidates(state,zoneSpec,seat).filter(c=>c.instanceId!==seat)
      .map(c=>({seat:c.instanceId,n:sacrificePool(state[c.instanceId+'Battlefield']||[],edict.filter||'creature',{nontoken:!!edict.nontoken,staticsMap:statics}).length}))
      .filter(p=>p.n>0).sort((a,b)=>a.n-b.n);
    return pools.length?{targetCardId:pools[0].seat}:null;
  }
  if(zoneSpec?.zone==='players') {
    const pick=zoneTargetCandidates(state,zoneSpec,seat).filter(c=>c.instanceId!==seat && (state[c.instanceId+'Library']||[]).length>0)
      .sort((a,b)=>state[a.instanceId+'Library'].length-state[b.instanceId+'Library'].length)[0];
    return pick?{targetCardId:pick.instanceId}:null;
  }
  if(zoneSpec?.zone==='damageTargets'){
    const candidates=zoneTargetCandidates(state,{...zoneSpec,sourceCard:source},seat);
    // EDHREC cluster 536 — a shield on any target: what is about to die, else the seat's own face.
    if(zoneSpec.shieldTarget){const kept=protectionAim(state,seat,candidates);return kept?{targetCardId:kept.instanceId}:null;}
    const pick=candidates.find(c=>c.isPlayerTarget&&c.instanceId!==seat)||candidates.find(c=>c.owner!==seat)||candidates[0];
    return pick?{targetCardId:pick.instanceId}:null;
  }
  if(zoneSpec?.zone==='graveyard'){const pick=zoneTargetCandidates(state,zoneSpec,seat).sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0];return pick?{targetCardId:pick.instanceId}:null;}
  const spec = triggerTargetSpec(ability, source);
  if (!spec) return {};
  const statics = staticsMap || computeStatics(state);
  const sides = aimSeats(spec, ability?.effects, seat, state);
  const eligible = (spec.ownSideOnly || spec.opponentOnly) ? sides
    : aimedPolarity(ability?.effects) === POLARITY.GIFT ? [seat] : sides.filter(s => s !== seat);
  const animation=ability.effects?.find(e=>e.kind==='targetAnimation');
  const animationPower=animation&&(animation.power==='X'?resolveXAmount(animation.xFrom,{state,controller:seat,sourceCard:source}):animation.power);
  const pool = legalSequencedTargets(state, spec, source, seat, statics)
    .filter(({card}) => !animation || animationPower>0&&!card.tapped&&!/\bcreature\b/i.test(effectiveTypeLine(card,statics)))
    .filter(({card}) => !['equip','reconfigure'].includes(ability.keyword) || canAttachEquipment(source,card,statics))
    .filter(({card}) => ability.keyword !== 'fortify' || canAttachFortification(source,card,statics))
    .filter(({ card, seat: at }) => eligible.includes(at) && aiMayAim(card, at, seat, statics));
  if (pool.length === 0) return null;
  // EDHREC cluster 536 — protection (a regeneration, a shield on damage dealt
  // to its target) goes on the seat's creature that is about to die, when one is.
  { const guard = (ability?.effects || []).find(e => e.target && (e.kind === 'regenerateTarget' || (e.kind === 'combatShield' && (e.scope === 'toObject' || e.aim === 'to'))));
    const doomed = guard ? protectionAim(state, seat, pool.filter(x => x.seat === seat).map(x => ({ ...x.card, owner: seat })), { regenerating: guard.kind === 'regenerateTarget' }) : null;
    if (doomed && doomOf(state, seat, doomed, statics)) return { targetCardId: doomed.instanceId }; }
  // EDHREC cluster 146 — an ability that may double its target's +1/+1
  // counters (Scythecat Cub's second landfall) grows the creature carrying the most.
  const doubles = [...(ability?.nthResolution || []), ...(ability?.nthBranches || [])].some(b => (b.effects || []).some(e => e.kind === 'doubleCounters' && e.scope === 'thatTarget'));
  const plus = card => normalizeCounters(card)['+1/+1'] || 0;
  const best = pool.reduce((hi, x) => (doubles && plus(x.card) !== plus(hi.card) ? (plus(x.card) > plus(hi.card) ? x : hi)
    : permanentValue(x.card, statics) > permanentValue(hi.card, statics) ? x : hi));
  return { targetCardId: best.card.instanceId };
};
