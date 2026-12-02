// Keyword-aware combat damage resolution. Pure functions — the Tabletop feeds
// in attacker/defender arrays and applies the returned outcome to state.

import { canRegenerate, regenerateCard } from '../engine/regeneration';
import { assignedCombatDamage } from '../engine/toughnessDamage';
import { getStats, toNumber } from './rules';
import { hasKeywordWithStatics, staticsFor } from '../engine/statics';
import { protectionFrom, protectionBlocksSource } from '../engine/targeting';
import { cardColors } from '../engine/colors';
import { qualityLabel } from '../engine/protectionTypes';
import { replaceDamageAmount, effectiveTypeLine } from '../engine/replacements';
import { LANDWALK_KEYWORDS, selfBlockingRestriction, hasSelfBlockingRestriction, conditionalCombatRestriction, defenderAttackRestriction, blockedByRestriction, blockedByRestrictionsOf, blockPowerRestriction, blockPowerRestrictionsOf, opponentsBlockPowerLock } from '../engine/evasion';
import {validDamageAssignments,lethalAssignment} from '../engine/combatDistribution';
import { minBlockersOf, blocksOnlyFlyingOf, aloneRestrictionsOf } from '../engine/combatLimitShape';
import { protectiveDivision } from '../engine/banding';
import { toxicTotal } from '../engine/toxic';
import { creatureTypeNames } from '../engine/creatureTypeEffects';
import { commanderCardOf } from '../engine/mutate';

/**
 * Resolves combat for one attacking side.
 *
 * attackers: creatures with `attacking: true` (each may carry a blockedBy array
 *            of blocker instanceIds). defenders: the defending battlefield.
 *            A non-empty blockedBy is the attacker's BLOCKED status (CR 506.4):
 *            it holds even when every blocker named in it has since left the
 *            defending battlefield (bounced, exiled, phased out, stolen).
 * statics:   optional Map<instanceId, {powerDelta,toughnessDelta,grantedKeywords}>
 *            from engine/statics.computeStatics — lords/anthems/equipment
 *            deltas apply to every stat read below.
 *
 * Implements: first strike / double strike (two damage steps), deathtouch
 * (any damage is lethal; 1 damage per blocker satisfies trample assignment),
 * trample (excess to the defending player), lifelink (per controller),
 * indestructible (no death from damage), vigilance (handled at declare time).
 *
 * Returns {
 *   events: [log strings],
 *   damageToDefender: n,                      // actual damage, including infect
 *   poisonToDefender: n,                      // infect's poison instead of life loss
 *   attackerLifeGain: n, defenderLifeGain: n, // lifelink totals
 *   lifelinkBySource: [{ instanceId, name, amount, isAttacker }], // who gained it
 *   deadAttackers: [ids], deadDefenders: [ids],
 *   commanderDamage: [{ instanceId, name, amount }],
 *   walkerDamage: [{ instanceId, amount }]       // loyalty removed per walker
 * }
 *
 * An attacker carrying `attackingWalkerId` hits that planeswalker instead of
 * the defending player (0.3.0 R5).
 */
// ---------------------------------------------------------------------------
// Block legality
// ---------------------------------------------------------------------------
//
// Reported live against v0.4.2: a player blocked Harald, King of Skemfar with
// a single Yavimaya Elder and reported that the Elder neither died nor fired
// its dies-trigger. The engine was RIGHT — Harald has menace and cannot be
// blocked by one creature — and communicated it appallingly:
//
//   * the block was ACCEPTED at declaration, with a log line saying so;
//   * the refusal came minutes later, at "Resolve Damage & Clash";
//   * it came as an alert(), which is not in the game log, so it does not
//     appear in a debug capture at all — the reason the report was hard to
//     diagnose was that the one line explaining it was the one line not
//     recorded.
//
// These predicates exist so DECLARATION and RESOLUTION cannot disagree about
// what is legal. Two checks that mean the same thing drift, and the drift is
// a bug this project has paid for more than once.
//
// They read keywords through `hasKeyword` — Scryfall's `keywords` array first,
// then a WORD-BOUNDARY regex — rather than the raw `rulesText.includes(…)` the
// resolve-time checks used. That is a real but PARTIAL improvement, and worth
// stating exactly: it stops "menacing" matching menace, and it honours an
// explicit keyword list. It does NOT distinguish a creature that HAS a keyword
// from one that GRANTS it, because the fallback is still a text match. Fixing
// that means changing hasKeyword itself, which every combat path depends on;
// the limitation is pinned by an `it.fails` test rather than left implicit.

const isCreature = (c) => String(c?.typeLine || '').toLowerCase().includes('creature');

// 0.6.0 E6 — is this attacker unblockable RIGHT NOW? Three signals: a
// granted `unblockable` flag (GRANT_TEMP — Rogue's Passage), a statics grant
// (an attached Aqueous Form / Aether Tunnel), or the creature's own printed
// standalone sentence. The standalone match is deliberately exact: "can't be
// blocked except …", "… as long as …" (swampwalk reminder text) and every
// other qualified form must NOT read as plain unblockable — an evasion the
// engine invents is worse than one it misses.
export const isUnblockableAttacker = (attacker, staticsMap = null) => {
  if (!attacker) return false;
  if (hasKeywordWithStatics(attacker, 'unblockable', staticsMap)) return true;
  return !staticsFor(staticsMap,attacker).losesAbilities && hasSelfBlockingRestriction(attacker,'unblockable');
};

// 0.7.1 Q6 — the EVASION family, reported live: the AI blocked a 1/1 Wharf
// Infiltrator with a 3/3 Inquisitor Greyfax. Skulk says it cannot, and nothing
// in this file had ever heard of skulk — `blockPairError` checked unblockable,
// flying/reach and P6's blockExcept, and stopped. §3 of the snapshot has said
// so in words since 0.4.3 ("blocking restrictions generally are not checked at
// all"); this is that sentence coming due.
//
// Measured across the 710-card corpus cache before building, so the vocabulary
// is what the decks actually hold rather than what the CR lists:
//   skulk 2 (Wharf Infiltrator, Forgotten Creation) · shadow 1 (Dauthi Horror)
//   fear 2 (Nihilith, Guiltfeeder) · landwalk 1 (Sheoldred's swampwalk)
//   protection 4 · intimidate 0 · horsemanship 0
//
// Horsemanship is deliberately absent: no card in the corpus has it, and a
// restriction nobody can test is a restriction that will be wrong when someone
// finally does. EDHREC cluster 354 added intimidate, which the top 5,000 grants
// (Nim Deathmantle).

const colorsOf = cardColors;

const colorBlockLine = /(?:^|\n)this creature can't be blocked by (white|blue|black|red|green) creatures\.?(?:\n|$)/i;
export const combatRestrictionClauseServed = card =>
  !!selfBlockingRestriction(card?.rulesText, card?.name) || !!conditionalCombatRestriction(card?.rulesText, card?.name) || /^this creature can't be blocked by (?:white|blue|black|red|green) creatures\.?$/i.test((card?.rulesText || '').trim()) ||
  // EDHREC cluster 535 — the restrictions this cluster reads, each asked of
  // the one printed line the report hands in.
  !!defenderAttackRestriction(card?.rulesText, card?.name) || !!blockedByRestriction(card?.rulesText, card?.name) ||
  !!blockPowerRestriction(card?.rulesText, card?.name) || !!opponentsBlockPowerLock(card?.rulesText);

const isArtifactCreature = (c) => /\bartifact\b/i.test(String(c?.typeLine || ''));

/**
 * The landwalk types this attacker has, lowercased ("swamp", "island"…).
 *
 * The shared keyword reader includes printed and granted abilities and respects
 * ability loss; an Equipment's grant belongs to its host.
 */
const landwalkTypes = (attacker,staticsMap) => LANDWALK_KEYWORDS
  .filter(k => hasKeywordWithStatics(attacker,k,staticsMap))
  .map(k => k.replace(/walk$/i, ''));

/** Why `blocker` may not block `attacker` on its own merits, or null.
 *
 * `defendingField` is the BLOCKER's battlefield, and landwalk is why it is
 * here: "can't be blocked as long as defending player controls a Swamp" is not
 * a property of the two creatures alone. It is optional, and when it is absent
 * landwalk is simply not checked — an unwired call site under-enforces rather
 * than inventing an answer from a board it cannot see.
 */
export const blockPairError = (attacker, blocker, staticsMap = null, { defendingField = null, atDamage = false } = {}) => {
  if (!attacker || !blocker) return null;
  if (isUnblockableAttacker(attacker, staticsMap)) {
    return `"${attacker.name}" can't be blocked.`;
  }
  const restrictions=staticsFor(staticsMap,attacker);
  const attackerPower=getStats(attacker,restrictions).power;
  const blockerPower=getStats(blocker,staticsFor(staticsMap,blocker)).power;
  // A blocking restriction is checked as blockers are declared (CR 509.1b),
  // never again at damage: a block legal then stays.
  if(!atDamage&&Number.isFinite(restrictions.minBlockerPower)&&blockerPower<restrictions.minBlockerPower)
    return `"${blocker.name}" can't block "${attacker.name}" because its power is less than ${restrictions.minBlockerPower}.`;
  if(restrictions.powerBlockRestrictions?.some(r=>attackerPower<=r.attackerMax&&blockerPower>=r.blockerMin))
    return `"${blocker.name}" can't block "${attacker.name}" because of their power.`;
  // EDHREC cluster 330 — Azure Beastbinder's ceiling and Locke's "greater power".
  if(!atDamage&&Number.isFinite(restrictions.maxBlockerPower)&&blockerPower>restrictions.maxBlockerPower)
    return `"${blocker.name}" can't block "${attacker.name}" because its power is greater than ${restrictions.maxBlockerPower}.`;
  if(!atDamage&&restrictions.blockerPowerAtMostOwn&&blockerPower>attackerPower)
    return `"${blocker.name}" can't block "${attacker.name}" because its power is greater.`;
  // EDHREC cluster 330 — Gingerbrute's "except by creatures with haste" this turn.
  if(attacker.blockableOnlyByHaste===true&&!hasKeywordWithStatics(blocker,'haste',staticsMap))
    return `"${attacker.name}" can't be blocked this turn except by creatures with haste — "${blocker.name}" has none.`;
  // EDHREC cluster 333 — The Black Gate: "can't be blocked by creatures that
  // player controls this turn" — the defending player's, who blocks it.
  if(!atDamage&&Array.isArray(attacker.unblockableBySeats)&&attacker.unblockableBySeats.includes(attacker.attackingPlayer))
    return `"${attacker.name}" can't be blocked by creatures its defending player controls this turn.`;
  // EDHREC cluster 535 — "Target creature can't block this creature this
  // turn." (Kozilek's Pathfinder, Duct Crawler): the one attacker it was
  // barred from, as blocks are declared.
  if(!atDamage&&Array.isArray(blocker.cantBlockIdsThisTurn)&&blocker.cantBlockIdsThisTurn.includes(attacker.instanceId))
    return `"${blocker.name}" can't block "${attacker.name}" this turn.`;
  // EDHREC cluster 333 — Legion Loyalist: "can't be blocked by creature tokens this turn".
  if(!atDamage&&attacker.unblockableByTokens===true&&blocker.isToken)
    return `"${attacker.name}" can't be blocked by creature tokens this turn.`;
  // EDHREC cluster 558 — Skrelv, Defector Mite: "can't be blocked by creatures of that color this turn".
  if(!atDamage&&Array.isArray(attacker.unblockableByColors)&&attacker.unblockableByColors.some(color=>cardColors(blocker,staticsMap).has(color)))
    return `"${attacker.name}" can't be blocked by ${attacker.unblockableByColors.filter(color=>cardColors(blocker,staticsMap).has(color)).join(' or ')} creatures this turn.`;

  // 0.7.4 T6 — the BLOCKER's own printed restriction. Every branch below
  // reads what the ATTACKER forbids; nothing ever read the blocker's own
  // "This creature can't block." (reported live: Arco-Flagellant blocked
  // Laelia and died for it). Own-sentence anchored, like
  // isUnblockableAttacker — reminder text or a restriction printed ABOUT
  // another card must never mark this one. 'token' covers Cybernetica
  // Datasmith's Robots.
  // EDHREC cluster 187 — and a "can't block" held until its controller's next
  // turn (Taunt from the Rampart's nextTurnGrants, read by hasKeyword).
  // EDHREC cluster 284 — decayed: "This creature can't block" (CR 702.147a).
  if (hasKeywordWithStatics(blocker, 'decayed', staticsMap)) return `"${blocker.name}" can't block (decayed).`;
  if (blocker.cantBlock || staticsMap?.get(blocker.instanceId)?.cantBlock || blocker.nextTurnGrants?.some(g => String(g.keyword).toLowerCase() === 'cantblock') ||
      (!staticsFor(staticsMap,blocker).losesAbilities && hasSelfBlockingRestriction(blocker,'cantBlock'))) {
    return `"${blocker.name}" can't block.`;
  }
  // EDHREC cluster 535 — the blocker's own bound on what it may block: "can't
  // block creatures with power 2 or greater" (Zurgo Bellstriker), "… 2 or
  // less" (Sunweb), "… greater than this creature's power" (Spitfire
  // Handler), and Sidar Kondo's on his opponents' creatures without flying or
  // reach — powers as they are when blocks are declared (CR 509.1b).
  if (!atDamage) {
    const own = staticsFor(staticsMap, blocker).losesAbilities ? [] : blockPowerRestrictionsOf(blocker);
    for (const bound of own) {
      if (bound.min !== undefined && attackerPower >= bound.min) return `"${blocker.name}" can't block creatures with power ${bound.min} or greater — "${attacker.name}" has ${attackerPower}.`;
      if (bound.max !== undefined && attackerPower <= bound.max) return `"${blocker.name}" can't block creatures with power ${bound.max} or less — "${attacker.name}" has ${attackerPower}.`;
      if (bound.overOwn && attackerPower > blockerPower) return `"${blocker.name}" can't block creatures with power greater than its own — "${attacker.name}" has ${attackerPower}.`;
    }
    const lock = staticsFor(staticsMap, blocker);
    if (Number.isFinite(lock.cantBlockPowerAtMost) && attackerPower <= lock.cantBlockPowerAtMost)
      return `"${blocker.name}" can't block creatures with power ${lock.cantBlockPowerAtMost} or less ("${lock.cantBlockPowerBy}") — "${attacker.name}" has ${attackerPower}.`;
  }
  // EDHREC cluster 132 — Void Winnower: "Your opponents can't block with
  // creatures with even mana values." Checked as blocks are declared, not
  // again at damage (CR 509.1b): a block made before it arrived stands.
  {
    const winnower = staticsMap?.get?.(blocker.instanceId)?.evenBlockLockBy;
    if (winnower && !atDamage) return `"${blocker.name}" can't block: "${winnower}" — your opponents can't block with creatures with even mana values.`;
  }
  // EDHREC cluster 132 — Brazen Borrower: "This creature can block only
  // creatures with flying." A restriction on its own block.
  if (!staticsFor(staticsMap, blocker).losesAbilities && String(blocker.rulesText || '').split('\n').some(blocksOnlyFlyingOf) &&
      !hasKeywordWithStatics(attacker, 'flying', staticsMap)) {
    return `"${blocker.name}" can block only creatures with flying — "${attacker.name}" has none.`;
  }

  // SHADOW is the only restriction that cuts BOTH ways (CR 702.28): a creature
  // with shadow can block or be blocked by only creatures with shadow, so a
  // shadow blocker cannot block a normal attacker either.
  const attackerShadow = hasKeywordWithStatics(attacker, 'shadow', staticsMap);
  const blockerShadow = hasKeywordWithStatics(blocker, 'shadow', staticsMap);
  if (attackerShadow !== blockerShadow) {
    return attackerShadow
      ? `"${attacker.name}" has Shadow and can be blocked only by creatures with Shadow.`
      : `"${blocker.name}" has Shadow and can block only creatures with Shadow.`;
  }

  // SKULK (CR 702.72) — the reported bug. Power read THROUGH the statics
  // layer, so an anthem on the blocker counts and an Equipment on the attacker
  // counts: skulk is about current power, not printed power.
  // EDHREC cluster 131 — the Ring's first ability: a Ring-bearer can't be
  // blocked by creatures with greater power. A block restriction is checked as
  // blocks are declared (CR 509.1b); a pump afterwards does not undo a block,
  // so the damage-time re-check skips it.
  if (!atDamage && staticsFor(staticsMap, attacker).ringBearerLevel >= 1 && blockerPower > attackerPower) {
    return `"${attacker.name}" is a Ring-bearer and can't be blocked by "${blocker.name}" — power ${blockerPower} is greater than ${attackerPower}.`;
  }
  if (hasKeywordWithStatics(attacker, 'skulk', staticsMap)) {
    const attackerPower = getStats(attacker, staticsMap?.get?.(attacker.instanceId)).power;
    const blockerPower = getStats(blocker, staticsMap?.get?.(blocker.instanceId)).power;
    if (blockerPower > attackerPower) {
      return `"${attacker.name}" has Skulk and can't be blocked by "${blocker.name}" — power ${blockerPower} is greater than ${attackerPower}.`;
    }
  }

  // FEAR (CR 702.36) — artifact creatures and/or black creatures only.
  if (hasKeywordWithStatics(attacker, 'fear', staticsMap) &&
      !isArtifactCreature(blocker) && !colorsOf(blocker).has('black')) {
    return `"${attacker.name}" has Fear and can be blocked only by artifact creatures and/or black creatures.`;
  }

  // INTIMIDATE (CR 702.13) — EDHREC cluster 354: artifact creatures and/or
  // creatures that share a colour with it, colours read through the statics
  // (Nim Deathmantle makes its host black).
  if (hasKeywordWithStatics(attacker, 'intimidate', staticsMap) && !isArtifactCreature(blocker)) {
    const mine = colorsOf(attacker, staticsMap), theirs = colorsOf(blocker, staticsMap);
    if (![...mine].some(c => theirs.has(c))) return `"${attacker.name}" has Intimidate and can be blocked only by artifact creatures and/or creatures that share a color with it.`;
  }

  // LANDWALK (CR 702.14) — the 0.7.0 P6 follow-up, which needed exactly this
  // parameter. Unenforceable without the defending board, and silent without it.
  if (defendingField) {
    const walks = landwalkTypes(attacker,staticsMap);
    const hit = walks.find(type => defendingField.some(c => {
      if(c.phasedOut)return false;
      const line=effectiveTypeLine(c,staticsMap);
      return /\bland\b/i.test(line) && (type==='nonbasic land'
        ? !/\bbasic\b/i.test(line) : new RegExp(`\\b${type}\\b`, 'i').test(line));
    }));
    if (hit) {
      const pretty = hit[0].toUpperCase() + hit.slice(1);
      return `"${attacker.name}" has ${pretty}walk and can't be blocked — the defending player controls a ${pretty}.`;
    }
  }

  // PRINTED colour restriction (Dauthi Horror: "This creature can't be blocked
  // by white creatures"). Anchored on its own sentence so a reminder-text
  // mention cannot trip it.
  const colorBan = !(staticsMap && staticsFor(staticsMap,attacker).losesAbilities) && String(attacker.rulesText || '').match(colorBlockLine);
  if (colorBan && colorsOf(blocker).has(colorBan[1].toLowerCase())) {
    return `"${attacker.name}" can't be blocked by ${colorBan[1].toLowerCase()} creatures.`;
  }

  // EDHREC cluster 535 — "This creature can't be blocked by Walls." and its
  // kin (engine/evasion.js blockedByRestriction): the blocker as it is when
  // blocks are declared (CR 509.1b), its types and keywords through the statics.
  if (!atDamage && !(staticsMap && staticsFor(staticsMap, attacker).losesAbilities)) for (const ban of blockedByRestrictionsOf(attacker)) {
    const line = effectiveTypeLine(blocker, staticsMap);
    const hit = ban.artifactCreatures ? /\bartifact\b/i.test(line)
      : ban.tokens ? !!blocker.isToken
      : ban.keyword ? hasKeywordWithStatics(blocker, ban.keyword, staticsMap)
      : ban.types.some(all => { const mine = creatureTypeNames(blocker, staticsMap); return all.every(type => mine.includes(type)); });
    if (hit) return `"${attacker.name}" can't be blocked by ${ban.label} — "${blocker.name}" is one.`;
  }

  // PROTECTION (CR 702.16e) — a creature with protection from a quality can't
  // be blocked by creatures with that quality. `protectionFrom` is targeting.js's
  // answer, already used for the targeting half of the same keyword, so the two
  // cannot disagree about what a creature is protected from.
  const protectedQuality = protectionFrom(attacker, staticsMap)
    .find(quality => protectionBlocksSource([quality], blocker,{staticsMap}));
  if (protectedQuality) {
    return `"${attacker.name}" has protection from ${qualityLabel(protectedQuality)} and can't be blocked by "${blocker.name}".`;
  }
  // 0.6.3 — evasion and its answers both read the statics map. Every one of
  // these keywords is more often GRANTED than printed (an anthem's flying, an
  // Equipment's menace), and reading only the card meant a granted evasion
  // gated nothing at all.
  if (hasKeywordWithStatics(attacker, 'flying', staticsMap) &&
      !hasKeywordWithStatics(blocker, 'flying', staticsMap) &&
      !hasKeywordWithStatics(blocker, 'reach', staticsMap)) {
    return `"${attacker.name}" has Flying and cannot be blocked by "${blocker.name}" — it has neither Flying nor Reach.`;
  }
  // 0.7.0 P6 — "can't be blocked except by creatures with <keywords>" (Canopy
  // Cover). Exactly the shape the flying branch above already implements, one
  // level of indirection out: the statics layer supplies WHICH keywords, and a
  // restriction it could not read is not on the record at all.
  const rec = staticsMap && typeof staticsMap.get === 'function'
    ? staticsMap.get(attacker?.instanceId) : null;
  const except = rec?.blockExcept;
  // EDHREC cluster 305 — or by a creature type (Prowler's Helm's Walls).
  if (except?.subtypes?.length) {
    if (!creatureTypeNames(blocker, staticsMap).some(t => except.subtypes.includes(t)))
      return `"${attacker.name}" can't be blocked except by ${except.subtypes.map(t => `${t}s`).join(' or ')} — "${blocker.name}" isn't one.`;
  } else if (except && !except.keywords.some(kw => hasKeywordWithStatics(blocker, kw, staticsMap))) {
    const list = except.keywords.map(k => k[0].toUpperCase() + k.slice(1)).join(' or ');
    return `"${attacker.name}" can't be blocked except by creatures with ${list} — "${blocker.name}" has neither.`;
  }
  // EDHREC cluster 333 — a typed lord's "can't be blocked except by Slivers"
  // (Shifting Sliver, Serpent of Yawning Depths): one of each list's types.
  for (const types of rec?.blockExceptTypes || [])
    if (!creatureTypeNames(blocker, staticsMap).some(t => types.includes(t)))
      return `"${attacker.name}" can't be blocked except by ${types.join(', ')} creatures — "${blocker.name}" isn't one.`;
  return null;
};

/**
 * Menace, checked against a FINAL blocker count. Null when satisfied.
 * 0.6.3 gave it the `staticsMap` its two siblings already took — it was the
 * one block-legality answer with no way to see a granted keyword.
 */
export const menaceError = (attacker, blockerCount, staticsMap = null) => {
  // EDHREC cluster 330 — and the cap: "can't be blocked by more than one
  // creature" (Hungering Hydra, Alpha Authority).
  const max = maxBlockersFor(attacker, staticsMap);
  if (blockerCount > max) return `"${attacker.name}" can't be blocked by more than ${max === 1 ? 'one creature' : `${max} creatures`}.`;
  const min = minBlockersFor(attacker, staticsMap);
  if (!(blockerCount > 0 && blockerCount < min)) return null;
  return min === 2 && hasKeywordWithStatics(attacker, 'menace', staticsMap)
    ? `"${attacker.name}" has Menace and cannot be blocked by only one creature.`
    : `"${attacker.name}" can't be blocked except by ${min} or more creatures.`;
};

/**
 * EDHREC cluster 132 — how many creatures a block of `attacker` needs: two
 * for menace, N for "This creature can't be blocked except by N or more
 * creatures." (Pathrazer of Ulamog, Troll of Khazad-dûm), 0 otherwise.
 */
/** EDHREC cluster 330 — how many creatures may block `attacker` at most. */
export const maxBlockersFor = (attacker, staticsMap = null) => {
  const rec = staticsFor(staticsMap, attacker);
  return Number.isFinite(rec?.maxBlockers) ? rec.maxBlockers : Infinity;
};

export const minBlockersFor = (attacker, staticsMap = null) => {
  const printed = staticsFor(staticsMap, attacker).losesAbilities ? 0
    : Math.max(0, ...String(attacker?.rulesText || '').split('\n').map(minBlockersOf).filter(Boolean));
  return Math.max(hasKeywordWithStatics(attacker, 'menace', staticsMap) ? 2 : 0, printed);
};

/**
 * Why this block must be refused AT DECLARATION, or null.
 *
 * Menace needs care: "can't be blocked except by two or more creatures" does
 * not make the FIRST blocker illegal — declaring one and then a second is the
 * legal path, so refusing blocker #1 outright would break the card. It is only
 * refusable up front when the block can never become legal, i.e. no other
 * creature on that side could join it. That is exactly the reported board:
 * the player held one creature, so blocking Harald was unwinnable from the
 * first click and the engine let them do it anyway.
 */
export const blockDeclarationError = (attacker, blocker, { currentBlockerIds = [], sideCreatures = [], staticsMap = null, defendingField = null } = {}) => {
  const pair = blockPairError(attacker, blocker, staticsMap, { defendingField });
  if (pair) return pair;
  // EDHREC cluster 330 — a blocker past the cap is refused as it is declared.
  const cap = maxBlockersFor(attacker, staticsMap);
  if (new Set([...currentBlockerIds, blocker.instanceId]).size > cap)
    return `"${attacker.name}" can't be blocked by more than ${cap === 1 ? 'one creature' : `${cap} creatures`}.`;

  const min = minBlockersFor(attacker, staticsMap);
  if (min >= 2) {
    const after = new Set([...currentBlockerIds, blocker.instanceId]).size;
    if (after < min) {
      const canJoin = sideCreatures.filter(c =>
        isCreature(c) &&
        !c.tapped &&
        c.instanceId !== blocker.instanceId &&
        !currentBlockerIds.includes(c.instanceId) &&
        // already committed elsewhere in this combat
        (!c.blocking || c.blocking === attacker.instanceId) &&
        !blockPairError(attacker, c, staticsMap, { defendingField }));
      if (canJoin.length < min - after) {
        return min === 2 && hasKeywordWithStatics(attacker, 'menace', staticsMap)
          ? `"${attacker.name}" has Menace — it cannot be blocked except by two or more creatures, and you have no other creature able to join the block.`
          : `"${attacker.name}" can't be blocked except by ${min} or more creatures, and you don't have enough other creatures able to join the block.`;
      }
    }
  }
  return null;
};

/**
 * The AI's blocker assignment (0.6.3 H5).
 *
 * Lifted out of Tabletop, where it decided legality with three raw substring
 * tests — `rulesText.includes('flying')`, `.includes('reach')`,
 * `.includes('menace')` — and never called one of the predicates above. That
 * was survivable while the damage step was wrong in the SAME direction. 0.6.3
 * H1 gave the damage step the statics map and left this behind, and the two
 * halves immediately disagreed:
 *
 *   Golgari Elves, Eldrazi Monument on the board ("Creatures you control get
 *   +1/+1 and have flying and indestructible"). The player attacks with two
 *   Elves. This heuristic saw no "flying" in a 1/1 mana dork's rules text and
 *   blocked both with ground Bears. The damage step, which now reads the
 *   statics layer, refused both blocks and alerted "Please correct the blocks
 *   before resolving combat damage" — blocks the PLAYER never made and could
 *   only undo one click at a time. Combat could not be resolved at all.
 *
 * So it lives here now, next to the predicates it must agree with, and it asks
 * them instead of guessing. `combat.js`'s header has said since 0.4.2 that
 * these exist so declaration and resolution cannot disagree; this is the last
 * caller to actually do it.
 *
 * Pure: takes the two fields and the statics map, returns the assignment and
 * the log lines. `blockers` must already be filtered to untapped, non-attacking,
 * unassigned creatures — the caller owns that, because it owns the field shape.
 *
 * Returns { assignments: { [attackerId]: [blockerId, …] }, logs: [string] }.
 */
export const assignAiBlocks = (args = {}) => {
  const { attackers = [], blockers = [], defenderLife = undefined, aiLife = 40, staticsMap = null, defendingField = null, maxBlockers = Infinity } = args;
  // 0.7.1 Q6 — the AI's blocker assignment reads the same legality answer the
  // player's declaration does, and now sees the same evasion. This call site is
  // the one the live report came from: it chose a 3/3 to block a 1/1 with skulk.
  //
  // 2C — the life read is the DEFENDING seat's (`defenderLife`), whichever
  // seat that is; `aiLife` stays as the name the h5 family and the two-seat
  // caller pass. No logic change: the chump/trade thresholds read one number.
  const life = Number.isFinite(defenderLife) ? defenderLife : aiLife;
  const assignments = {};
  const logs = [];
  let available = [...blockers];

  const eligibleFor = (attacker) =>
    available.filter(b => !blockPairError(attacker, b, staticsMap, { defendingField: defendingField || blockers }));

  // EDHREC cluster 132 — a block budget (Silent Arbiter, Mirri's attack).
  let used = 0;
  const take = (blocker) => {
    available = available.filter(b => b.instanceId !== blocker.instanceId);
    used += 1;
  };

  // Menace first: it needs two, so it must claim them before the one-blocker
  // pass spends them. `hasKeywordWithStatics` rather than a substring, so a
  // granted menace counts and a card that merely says "menacing" does not.
  // EDHREC cluster 132 — "can't be blocked except by three or more
  // creatures" (Pathrazer of Ulamog) joins it: the weakest N team up only
  // when together they kill it, or the life total is low.
  const isMenace = (a) => minBlockersFor(a, staticsMap) >= 2;

  attackers.filter(isMenace).forEach(attacker => {
    const min = minBlockersFor(attacker, staticsMap);
    const eligible = eligibleFor(attacker);
    // EDHREC cluster 330 — a team the cap forbids is no block at all.
    if (eligible.length < min || used + min > maxBlockers || min > maxBlockersFor(attacker, staticsMap)) return;
    const sorted = [...eligible].sort((a, b) => getStats(a).power - getStats(b).power);
    const team = sorted.slice(0, min);
    if (min > 2) {
      const { toughness } = getStats(attacker, staticsMap?.get?.(attacker.instanceId));
      const power = team.reduce((n, b) => n + getStats(b, staticsMap?.get?.(b.instanceId)).power, 0);
      if (power < toughness && !aLifeIsLow(life, 15)) return;
    }
    assignments[attacker.instanceId] = team.map(b => b.instanceId);
    team.forEach(take);
    logs.push(min === 2
      ? `AI: "${team[0].name}" and "${team[1].name}" team up to block menace attacker "${attacker.name}".`
      : `AI: ${team.map(b => `"${b.name}"`).join(', ')} team up to block "${attacker.name}".`);
  });

  // Under a block budget the biggest threats are answered first.
  const singles = attackers.filter(a => !isMenace(a));
  if (Number.isFinite(maxBlockers)) singles.sort((a, b) =>
    getStats(b, staticsMap?.get?.(b.instanceId)).power - getStats(a, staticsMap?.get?.(a.instanceId)).power);
  singles.forEach(attacker => {
    const eligible = eligibleFor(attacker);
    if (eligible.length === 0 || used >= maxBlockers) return;
    const { power: aPower, toughness: aToughness } = getStats(attacker, staticsMap?.get?.(attacker.instanceId));

    let best = null;
    let kind = null;
    const better = (rank) => !best || !RANK_ORDER.slice(0, rank).includes(kind);

    eligible.forEach(blocker => {
      const { power: bPower, toughness: bToughness } = getStats(blocker, staticsMap?.get?.(blocker.instanceId));
      if (bToughness > aPower && bPower >= aToughness) {
        if (better(1)) { best = blocker; kind = 'survival_kill'; }
      } else if (bToughness > aPower && bPower < aToughness) {
        if (better(2)) { best = blocker; kind = 'survival_stall'; }
      } else if (bToughness <= aPower && bPower >= aToughness) {
        if (better(3) && (aPower >= 3 || aLifeIsLow(life, 20))) { best = blocker; kind = 'trade'; }
      } else if (!best && aLifeIsLow(life, 15) && aPower >= 3) {
        best = blocker; kind = 'chump';
      }
    });

    if (!best) return;
    assignments[attacker.instanceId] = [best.instanceId];
    take(best);
    logs.push(`AI: "${best.name}" blocks "${attacker.name}" (${kind.replace('_', ' ')}).`);
  });

  // EDHREC cluster 535 — "This creature can't block alone." (Mogg Flunkies,
  // Craven Hulk): a plan whose only blocker is such a creature is made again
  // without it (CR 506.5).
  {
    const used = Object.values(assignments).flat();
    const lone = used.length === 1 ? blockers.find(b => b.instanceId === used[0]) : null;
    if (lone && !staticsFor(staticsMap, lone).losesAbilities && aloneRestrictionsOf(lone).some(r => r.block))
      return assignAiBlocks({ ...args, blockers: blockers.filter(b => b.instanceId !== lone.instanceId) });
  }
  if (Object.keys(assignments).length === 0) {
    logs.push('AI: Decided not to block any attackers (no legal or favorable blocks available).');
  }
  return { assignments, logs };
};

const RANK_ORDER = ['survival_kill', 'survival_stall', 'trade', 'chump'];
const aLifeIsLow = (life, threshold) => life <= threshold;

/**
 * The attackers that need a damage assignment order, i.e. the ones with more
 * than one blocker (CR 510.1c). Pure, and separate from resolution, so the UI
 * can ask BEFORE any damage is computed.
 *
 * Returns [{ attacker, blockers }] in declaration order, or [] — and [] is the
 * overwhelmingly common case, which is what keeps the prompt out of the way.
 */
export const multiBlockedAttackers = (attackers = [], defenders = []) =>
  attackers
    .map(attacker => ({
      attacker,
      blockers: (attacker.blockedBy || [])
        .map(id => defenders.find(d => d.instanceId === id))
        .filter(Boolean)
    }))
    .filter(({ blockers }) => blockers.length > 1);

/**
 * @param damageAssignments explicit per-creature blocker/defender amounts.
 * @param damageOrder legacy blocker preferences for the default allocation.
 *   The default assigns lethal in ascending order, then the remaining damage
 *   to the last blocker or, with trample, the defender. Explicit amounts may
 *   divide damage freely; there is no mandatory blocker order.
 */
/**
 * 0.7.17 — COMBAT DAMAGE COUNTS TOWARD `lifeLostThisTurn`.
 *
 * It never did. `mutations.js`'s CHANGE_LIFE applier maintains that tracker and
 * its comment claimed to be "the one applier every life change goes through
 * (combat damage included — the damage step emits CHANGE_LIFE)". It does not:
 * the combat block writes `playerLife`/`aiLife` DIRECTLY, so the tracker sat at
 * zero through any amount of combat.
 *
 * REPRODUCED IN A DRIVEN GAME before this was written: a 3/3 connected, the AI
 * went 40 -> 37, `lifeLostThisTurn` read `{player: 0, ai: 0}`, and Davros,
 * Dalek Creator's end-step trigger — "create a 3/3 Dalek IF AN OPPONENT LOST 3
 * OR MORE LIFE THIS TURN, then each such opponent faces a villainous choice" —
 * was refused by the gate at resolution.js. No token, no choice. Every consumer
 * of the tracker read 0 after an alpha strike.
 *
 * ONLY LOSS COUNTS, and lifelink gain does not cancel it — the same rule
 * CHANGE_LIFE states: "the life they lost this turn" is a running total of
 * losses, not a net change. So this takes the DAMAGE, never the net life
 * change, which is why it cannot simply read the life delta.
 *
 * Damage redirected to a planeswalker is correctly absent: `damageToDefender`
 * excludes it, and a walker soaking damage is not a player losing life.
 */
export const withCombatLifeLost = (lifeLostThisTurn, { playerDamage = 0, aiDamage = 0, bySeat = null } = {}) => {
  const prev = { player: 0, ai: 0, ...(lifeLostThisTurn || {}) };
  return mergeBySeat({
    ...prev,
    player: (prev.player || 0) + Math.max(0, playerDamage),
    ai: (prev.ai || 0) + Math.max(0, aiDamage)
  }, bySeat);
};

// 2C — `bySeat: { [seatId]: damage }` is the N-seat form of the two named
// arguments, merged AFTER them: a caller may pass either or both, and a seat
// named in both is credited twice only if it was dealt damage twice. The two
// named arguments stay so every two-seat caller and pin is untouched.
const mergeBySeat = (tracker, bySeat) => {
  if (!bySeat || typeof bySeat !== 'object') return tracker;
  const out = { ...tracker };
  for (const [seat, amount] of Object.entries(bySeat)) {
    out[seat] = (out[seat] || 0) + Math.max(0, Number(amount) || 0);
  }
  return out;
};

/**
 * 0.7.19 — the same numbers into the DAMAGE tracker, which is a different
 * question from life loss and the one Spinerock Knoll asks: "an opponent was
 * dealt 7 or more damage this turn".
 *
 * Combat damage to a player is always damage, so this takes the identical
 * `damageToDefender` figures the life-loss writer above does — and it is a
 * separate function rather than a second field on that one because the two
 * trackers have different populations. Every combat hit is both; a Necropotence
 * payment is only a loss; and the mutation applier's arm for THIS tracker is
 * gated on `isDamage` for exactly that reason.
 *
 * Cross-referenced with `mutations.js`'s CHANGE_LIFE arm, the other writer.
 * Two writers, stated in both places, because routing combat through the
 * applier would emit a duplicate life line per side on top of the combat ledger
 * (the 0.7.17 finding this pair inherits).
 */
export const withCombatDamageDealt = (damageToPlayersThisTurn, { playerDamage = 0, aiDamage = 0, bySeat = null } = {}) => {
  const prev = { player: 0, ai: 0, ...(damageToPlayersThisTurn || {}) };
  return mergeBySeat({
    ...prev,
    player: (prev.player || 0) + Math.max(0, playerDamage),
    ai: (prev.ai || 0) + Math.max(0, aiDamage)
  }, bySeat);
};

/**
 * 2C — does any of these creatures strike in the first-strike step? The
 * same keyword read `resolveCombatSide` makes for itself (a granted keyword
 * in the statics record, else the card's own), lifted out so the damage
 * resolver can ask it ACROSS every attacking pair of a combat: the
 * first-strike step exists for the whole combat or not at all (CR 510.4).
 */
export const combatHasFirstStrike = (cards, statics = null) =>
  (cards || []).some(c => hasKeywordWithStatics(c, 'first strike', statics) || hasKeywordWithStatics(c, 'double strike', statics));

export const strikesInCombatStep = (card,step,statics=null,firstStrikeIds=null) => {
  const fs=hasKeywordWithStatics(card,'first strike',statics),ds=hasKeywordWithStatics(card,'double strike',statics);
  const hadFirstStrike=firstStrikeIds?firstStrikeIds.includes(card.instanceId):fs;
  return step==='first'?fs||ds:!hadFirstStrike||ds;
};

/**
 * 0.7.17 — ONE LEDGER LINE PER SIDE, because two lines cannot both close.
 *
 * The first cut of the lifelink fix pushed the gain as its own line beside the
 * existing damage line, and BOTH printed the post-everything life total while
 * naming only one of the two components:
 *
 *     Combat: AI takes 3 total damage (AI life: 33).
 *     Combat: AI gains 2 life from lifelink — "Angel of Vitality" (AI life: 33).
 *
 * 34 − 3 is 31 and 34 + 2 is 36; neither line closes, and the reader has to
 * work out that the two are halves of one event. That is the "no algebra"
 * requirement failing, and it was invisible in the reported capture because
 * there `damageToDefender` is 0 for that side so only one line ever fires.
 *
 * Lives HERE rather than in the component so the exact strings are testable:
 * the suite never loads Tabletop.jsx and has no DOM runner, so a string built
 * there can only be checked by driving a browser.
 *
 * `gain > 0` with no `sources` still prints, unnamed. The count and the
 * breakdown come from two different fields, and a future credit site that
 * updates one and not the other must produce a VISIBLY incomplete line rather
 * than silently printing nothing — which would restore the exact bug this
 * whole change exists to remove.
 */
export const combatLifeLine = ({ label, damage = 0, gain = 0, sources = [], newLife }) => {
  if (damage <= 0 && gain <= 0) return null;
  const clauses = [];
  if (damage > 0) clauses.push(`takes ${damage} total damage`);
  if (gain > 0) {
    // Credit order, NOT sorted by amount: the itemization should correspond to
    // the per-creature damage lines above it, which are in declaration order.
    const named = sources.length > 0
      ? ` — ${sources.map(s => (sources.length === 1 ? `"${s.name}"` : `"${s.name}" ${s.amount}`)).join(', ')}`
      : '';
    clauses.push(`gains ${gain} life from lifelink${named}`);
  }
  return `Combat: ${label} ${clauses.join(' and ')} (${label} life: ${newLife}).`;
};

export const resolveCombatSide = ({ attackers, defenders, statics, damageOrder = null,damageAssignments=[],assignAsUnblocked=[],
  attackerSide = null, defenderSide = null, damageReplacements = null,
  // 2C (plan §6.5, §0.4 R8) — resolution ONE CR 510 damage step at a time,
  // for a combat whose steps are separated by state-based actions (a seat
  // eliminated by first-strike damage before regular damage). `stepFilter`
  // ('first' | 'normal') runs only that step; `priorMarked` carries the
  // first step's marked damage into the normal step's lethality reads, in
  // the shape `marked` is returned. Both absent: the two steps run back to
  // back exactly as they always have — every existing caller passes neither.
  stepFilter = null, priorMarked = null, firstStrikeIds = null, replacementChoiceContext = {},deferCasualties=false,
  // EDHREC cluster 544 — the permanent an attacker attacks when it is not on
  // the defending player's battlefield: a battle sits with its controller,
  // and its protector defends it. `(id) => ({ card, seat }) | null`.
  attackedPermanent = null,
  counterDamageAmount = (_target,_side,amount) => amount }) => {
  const events = [];
  const preventionRewards=[],replacementChoices=[];
  const regenerated = new Map();
  // CR 614.6 (0.7.19) — damage replacements (Gisela's doubling/halving,
  // Gratuitous Violence, Losheel) apply AT DEALING TIME: assignment (the
  // lethal-requirement loop below) stays on printed power per CR 510.1c-d,
  // and the replaced amount is what lands — so lifelink, commander damage,
  // marked damage and the combat triggers all read the replaced numbers for
  // free. Passing no replacements (or no sides) keeps today's behaviour
  // exactly; the function stays pure.
  const replaceAmt = (event) => {
    if (!damageReplacements || damageReplacements.length === 0 || !attackerSide || !defenderSide) {
      return { amount: event.amount, notes: [] };
    }
    // A source killed in the first-strike step stops replacing in the
    // normal step (SBAs run between the CR 510 damage steps, and this
    // function's own `dead` set already models that for striking). A
    // non-creature source (Gratuitous Violence) is never in `dead` and
    // correctly keeps applying.
    const live = damageReplacements.filter(r => !dead.has(r.sourceInstanceId));
    if (live.length === 0) return { amount: event.amount, notes: [] };
    const res = replaceDamageAmount(null, { ...event, isCombat: true, sourceDeathtouch: !!event.sourceCard && kwOf(event.sourceCard, 'deathtouch') }, live,{...replacementChoiceContext,step:stepFilter||'normal'});
    if(res.choice)replacementChoices.push(res.choice);
    if(res.preventionRewards)preventionRewards.push(...res.preventionRewards);
    res.notes.forEach(n => events.push(n));
    // EDHREC cluster 364 — damage dealt to a creature instead (Pariah) is
    // dealt by the redirect payoff's DAMAGE_CREATURE, whose hit carries the
    // source's lifelink (mutations.js) — nothing to credit here.
    return res;
  };
  let damageToDefender = 0;
  let poisonToDefender = 0;
  // EDHREC cluster 123 — toxic's poison, added beside the damage (never
  // instead of it), per source for the log.
  let toxicToDefender = 0;
  const toxicBySource = [];
  let attackerLifeGain = 0;
  let defenderLifeGain = 0;
  // 0.7.17 — WHO gained the life, so the log can say so.
  //
  // The totals above have been correct and tested since 0.4.x; what was missing
  // was any way to explain them. Reported: the AI went 34 -> 40 in one combat
  // with no log line at all — the only unexplained number in the capture. A
  // sweep of every saved log found FIVE more, in four other games, and most of
  // them went to the PLAYER: silent life is not a one-sided bug.
  //
  // Aggregated per SOURCE rather than per damage event, because one creature
  // can gain twice in one combat (it damages a blocker AND tramples through)
  // and two lines for one creature reads like two triggers.
  const lifelinkBySource = new Map();
  const creditLifelink = (source, amount, sourceIsAttacker) => {
    const prev = lifelinkBySource.get(source.instanceId);
    if (prev) { prev.amount += amount; return; }
    lifelinkBySource.set(source.instanceId, {
      instanceId: source.instanceId, name: source.name, amount, isAttacker: sourceIsAttacker
    });
  };
  const commanderDamage = [];
  // Per-attacker damage that reached the defending player (feeds
  // "deals combat damage to a player" triggers like Lathril's)
  // 0.6.0 E12b review — one entry PER DAMAGE STEP, not per attacker. A
  // double striker deals combat damage twice (CR 702.4b), which is two
  // separate "deals combat damage to a player" triggers. Collapsing them
  // was invisible while X only ever fed a COUNT (Lathril: 5+5 tokens and
  // 10 tokens are the same board) — Kotis is the first consumer where X
  // is a THRESHOLD, and one merged X=10 made mana-value-10 spells free
  // that should not have been. Mirrors commanderDamage, which already
  // pushes per step.
  const playerDamageHits = [];
  // Damage redirected to planeswalkers: walker instanceId -> total (0.3.0 R5)
  const walkerDamage = new Map();

  // Statics-aware stat/keyword reads (fall back to raw card when no map)
  const counterDamage = new Map(), appliedCounterDamage = new Map();
  const statsOf = (card) => {
    const stats = getStats(card, statics ? statics.get(card.instanceId) : undefined);
    const lost = appliedCounterDamage.get(card.instanceId) || 0;
    return {...stats,power:stats.power-lost,toughness:stats.toughness-lost};
  };
  const kwOf = (card, kw) => hasKeywordWithStatics(card,kw,statics);
  const dealtBy = (card) => assignedCombatDamage(card, statsOf(card), statics ? statics.get(card.instanceId) : null);

  // damage marked this combat: instanceId -> { total, deathtouch }
  const damageHits = [];
  let damageStep = null;
  const marked = new Map();
  (priorMarked || []).forEach(({ instanceId, total, deathtouch }) => {
    if (instanceId && (total > 0 || deathtouch)) marked.set(instanceId, { total, deathtouch: !!deathtouch });
  });
  const dead = new Set();

  // Both dealers return the FINAL dealt amount (post-replacement), so the
  // caller's log lines state the number that actually landed.
  const markDamage = (target, amount, source, sourceIsAttacker) => {
    if (amount <= 0) return 0;
    // The blocker being damaged belongs to the defender; a striking-back
    // blocker's target is the ATTACKER (which is what Losheel's
    // "attacking … you control" scope needs to know).
    const replaced = replaceAmt({
      amount, sourceCard: source,
      sourceSide: sourceIsAttacker ? attackerSide : defenderSide,
      targetKind: 'permanent',
      targetSide: sourceIsAttacker ? defenderSide : attackerSide,
      targetCard: target, targetAttacking: !sourceIsAttacker
    });
    amount = replaced.amount;
    if (amount <= 0) return 0;
    const entry = marked.get(target.instanceId) || { total: 0, deathtouch: false };
    damageHits.push({ source, sourceSide: sourceIsAttacker ? attackerSide : defenderSide,
      target: { ...target, lifelink: kwOf(target, 'lifelink'), deathtouch: kwOf(target, 'deathtouch') },
      targetPower: statsOf(target).power,
      targetSide: sourceIsAttacker ? defenderSide : attackerSide, targetKind: 'permanent', amount, step: damageStep });
    if (kwOf(source,'infect') || kwOf(source,'wither')) {
      const counters = counterDamageAmount(target,sourceIsAttacker ? defenderSide : attackerSide,amount,replaced.notes.length>0);
      counterDamage.set(target.instanceId,(counterDamage.get(target.instanceId)||0)+counters);
      events.push(`"${target.name}" gets ${counters} -1/-1 counter(s) from damage.`);
    } else entry.total += amount;
    if (kwOf(source, 'deathtouch')) entry.deathtouch = true;
    marked.set(target.instanceId, entry);
    if (kwOf(source, 'lifelink')) {
      if (sourceIsAttacker) attackerLifeGain += amount;
      else defenderLifeGain += amount;
      creditLifelink(source, amount, sourceIsAttacker);
    }
    return amount;
  };

  const dealToDefendingPlayer = (attacker, amount) => {
    if (amount <= 0) return 0;

    // 0.3.0 R5: an attacker that declared a planeswalker hits it instead of
    // the player. Lifelink still applies; commander damage and "deals combat
    // damage to a PLAYER" triggers do not, because no player was damaged.
    if (attacker.attackingWalkerId) {
      const elsewhere=defenders.some(c=>c.instanceId===attacker.attackingWalkerId)?null:attackedPermanent?.(attacker.attackingWalkerId)||null;
      const walker=elsewhere?elsewhere.card:defenders.find(c=>c.instanceId===attacker.attackingWalkerId);
      const walkerSide=elsewhere?elsewhere.seat:defenderSide;
      amount = replaceAmt({
        amount, sourceCard: attacker, sourceSide: attackerSide,
        targetKind: 'permanent', targetSide: walkerSide,
        targetCard: walker, targetAttacking: false
      }).amount;
      if (amount <= 0) return 0;
      walkerDamage.set(attacker.attackingWalkerId,
        (walkerDamage.get(attacker.attackingWalkerId) || 0) + amount);
      damageHits.push({ source: attacker, sourceSide: attackerSide, targetSide: walkerSide, targetKind: 'permanent', target:walker, amount, step: damageStep });
      if (kwOf(attacker, 'lifelink')) {
        attackerLifeGain += amount;
        creditLifelink(attacker, amount, true);
      }
      return amount;
    }

    amount = replaceAmt({
      amount, sourceCard: attacker, sourceSide: attackerSide,
      targetKind: 'player', targetSide: defenderSide,
      targetCard: null, targetAttacking: false
    }).amount;
    if (amount <= 0) return 0;
    damageToDefender += amount;
    if (kwOf(attacker,'infect')) poisonToDefender += amount;
    const toxic = statics?.get?.(attacker.instanceId)?.losesAbilities ? 0 : toxicTotal(attacker, statics);
    if (toxic > 0) { toxicToDefender += toxic; toxicBySource.push({ instanceId: attacker.instanceId, name: attacker.name, amount: toxic }); }
    damageHits.push({ source: attacker, sourceSide: attackerSide, targetSide: defenderSide, targetKind: 'player', amount, step: damageStep });
    playerDamageHits.push({ instanceId: attacker.instanceId, name: attacker.name, amount });
    if (kwOf(attacker, 'lifelink')) {
      attackerLifeGain += amount;
      creditLifelink(attacker, amount, true);
    }
    if (attacker.isCommander) {
      // EDHREC cluster 551 — a merged permanent's damage is its commander card's (engine/mutate.js).
      const commander = commanderCardOf(attacker);
      commanderDamage.push({ instanceId: commander.instanceId, name: commander.name, amount });
    }
    return amount;
  };

  const isLethallyMarked = (card) => {
    const entry = marked.get(card.instanceId);
    if (!entry) return false;
    if (statsOf(card).toughness <= 0) return true;
    if (kwOf(card, 'indestructible')) return false;
    return entry.deathtouch || entry.total >= statsOf(card).toughness;
  };

  const strikesInStep = (card, step) => strikesInCombatStep(card,step,statics,firstStrikeIds);

  const sweepDeaths = (stepName) => {
    if(deferCasualties)return;
    [...attackers, ...defenders].forEach(card => {
      if (!dead.has(card.instanceId) && isLethallyMarked(card)) {
        if (statsOf(card).toughness > 0 && canRegenerate(card)) {
          regenerated.set(card.instanceId,regenerateCard(card));
          marked.set(card.instanceId,{total:0,deathtouch:false});
          events.push(`"${card.name}" regenerates instead of being destroyed by ${stepName} damage.`);
        } else {
          dead.add(card.instanceId);
          events.push(statsOf(card).toughness <= 0 ? `"${card.name}" has zero or less toughness and dies.` : `"${card.name}" takes lethal ${stepName} damage and will be destroyed.`);
        }
      }
    });
  };

  const blockingIds = new Set(attackers.flatMap(a => a.blockedBy || []));
  // EDHREC cluster 121 — banding. A blocker listed on two or more attackers
  // blocks a BAND (CR 702.22g): it deals its damage once per step, divided
  // among the members by the band's controller, after the attackers below.
  const blockCounts = new Map();
  attackers.forEach(a => (a.blockedBy || []).forEach(id => blockCounts.set(id, (blockCounts.get(id) || 0) + 1)));
  const bandBlockerIds = [...blockCounts].filter(([, n]) => n > 1).map(([id]) => id);
  // What a creature is worth keeping, for the division that loses the least.
  const valueOf = (card) => Math.max(0, statsOf(card).power) + Math.max(0, statsOf(card).toughness) + (Number(card.cmc) || 0) + (card.isCommander ? 20 : 0);
  const anyFirstStrike = [...attackers, ...defenders.filter(c => blockingIds.has(c.instanceId))].some(c =>
    kwOf(c, 'first strike') || kwOf(c, 'double strike'));
  const steps = (anyFirstStrike ? ['first', 'normal'] : ['normal'])
    .filter(step => !stepFilter || step === stepFilter);

  for (const step of steps) {
    damageStep = step;
    for (const attacker of attackers) {
      if (dead.has(attacker.instanceId) || regenerated.has(attacker.instanceId)) continue;

      // 0.8.4 S18 fix — BLOCKED is the declared status, not the roll call.
      // CR 506.4: a blocked creature remains blocked even if every creature
      // blocking it leaves combat, and CR 510.1c has it assign no combat
      // damage unless it has trample (702.19e: all of it to the player).
      // `blockedBy` is written at declare-blockers and reset only at the end
      // of combat, so a blocker that left the defending battlefield BEFORE
      // damage (Slip Out the Back phasing it out; a bounce, an exile, a
      // control swap) is simply missing from `defenders` — and until this
      // fix a missing roll call read as "unblocked" and the attacker hit the
      // defending player for its full power.
      const blockedBy = attacker.blockedBy || [];
      const blockers = blockedBy
        .map(id => defenders.find(d => d.instanceId === id))
        .filter(Boolean);
      const livingBlockers = blockers.filter(b => !dead.has(b.instanceId) && !regenerated.has(b.instanceId) && !(b.regeneratedThisTurn && !b.blocking));

      // Attacker deals damage this step?
      if (strikesInStep(attacker, step)) {
        // EDHREC cluster 360 — or its toughness (Assault Formation, Bedrock Tortoise).
        let remaining = dealtBy(attacker);
        const hasTrample = kwOf(attacker, 'trample') || attacker.hasTrampleStatus === true;
        const lethalPer = (blocker) => lethalAssignment(statsOf(blocker).toughness,
          marked.get(blocker.instanceId)?.total||0,kwOf(attacker,'deathtouch'));
        const distribution=damageAssignments.find(a=>a.cardId===attacker.instanceId);
        const explicit=distribution&&validDamageAssignments([{attacker,power:Math.max(0,remaining),trample:hasTrample,
          blockers:livingBlockers.map(card=>({card,lethal:lethalPer(card)}))}],[distribution]);

        const throughBlockers=assignAsUnblocked.includes(attacker.instanceId)&&statics?.get(attacker.instanceId)?.assignAsUnblocked;
        // EDHREC cluster 121 — blocked by a creature with banding: the
        // DEFENDING player divides this attacker's damage among its blockers,
        // and keeps it off themselves (trample or not).
        const bandingBlocked = !explicit && !throughBlockers && livingBlockers.some(b => kwOf(b, 'banding'));
        if (bandingBlocked) {
          const division = protectiveDivision(Math.max(0, remaining), livingBlockers.map(b => ({ cardId: b.instanceId, lethal: lethalPer(b),
            value: valueOf(b), indestructible: kwOf(b, 'indestructible') })));
          events.push(`[Banding] The defending player divides "${attacker.name}"'s ${Math.max(0, remaining)} damage among its blockers.`);
          for (const { cardId, amount } of division) {
            const blocker = livingBlockers.find(b => b.instanceId === cardId);
            if (!blocker || amount <= 0) continue;
            const dealt = markDamage(blocker, amount, attacker, true);
            if (dealt > 0) events.push(`"${attacker.name}" deals ${dealt} damage to blocker "${blocker.name}".`);
          }
        } else if (blockedBy.length === 0 || throughBlockers) {
          if (remaining > 0) {
            const dealt = dealToDefendingPlayer(attacker, remaining);
            if (dealt > 0) {
              events.push(throughBlockers?`"${attacker.name}" assigns ${dealt} combat damage as though it weren't blocked.`:
                `Unblocked "${attacker.name}" deals ${dealt} damage to the defending player.`);
            }
          }
        } else if (blockers.length === 0 && !hasTrample) {
          // Blocked, and every blocker has left the battlefield: no creature
          // to assign damage to, no trample to carry it past — CR 510.1c.
          if (remaining > 0) {
            events.push(`Blocked "${attacker.name}" has no blockers left in combat and deals no combat damage.`);
          }
        } else if(explicit){
          for(const blocker of livingBlockers){
            const amount=distribution.blockers.find(b=>b.cardId===blocker.instanceId).amount;
            if(amount>0){const dealt=markDamage(blocker,amount,attacker,true);
              if(dealt>0)events.push(`"${attacker.name}" deals ${dealt} damage to blocker "${blocker.name}".`);}
          }
          if(distribution.defenderDamage>0){const dealt=dealToDefendingPlayer(attacker,distribution.defenderDamage);
            if(dealt>0)events.push(`"${attacker.name}" tramples over for ${dealt} damage to the defending player.`);}
        } else {
          // A legacy order is a preference for the default allocation, not a
          // rules restriction. New choices supply explicit damage amounts.
          const chosen = damageOrder?.[attacker.instanceId] || null;
          const ordered = chosen
            // Complete any partial legacy preference with the default order.
            ? [
              ...chosen.map(id => livingBlockers.find(b => b.instanceId === id)).filter(Boolean),
              ...livingBlockers.filter(b => !chosen.includes(b.instanceId))
                .sort((a, b) => lethalPer(a) - lethalPer(b))
            ]
            : [...livingBlockers].sort((a, b) => lethalPer(a) - lethalPer(b));
          for (let i = 0; i < ordered.length && remaining > 0; i++) {
            const blocker = ordered[i];
            const isLast = i === ordered.length - 1;
            let assigned = Math.min(remaining, lethalPer(blocker));
            if (isLast && !hasTrample) assigned = remaining;
            if (assigned > 0) {
              // Assignment consumes printed power; the DEALT amount may be
              // replaced (doubled/halved) on the way in.
              const dealt = markDamage(blocker, assigned, attacker, true);
              if (dealt > 0) {
                events.push(`"${attacker.name}" deals ${dealt} damage to blocker "${blocker.name}".`);
              }
              remaining -= assigned;
            }
          }
          if (remaining > 0 && hasTrample) {
            const dealt = dealToDefendingPlayer(attacker, remaining);
            if (dealt > 0) {
              events.push(`"${attacker.name}" tramples ${dealt} damage through to the defending player.`);
            }
          }
        }
      }

      // Blockers strike back this step (a band's blocker below, once).
      for (const blocker of livingBlockers) {
        if (bandBlockerIds.includes(blocker.instanceId)) continue;
        if (strikesInStep(blocker, step)) {
          const power = dealtBy(blocker);
          if (power > 0) {
            const dealt = markDamage(attacker, power, blocker, false);
            if (dealt > 0) {
              events.push(`Blocker "${blocker.name}" deals ${dealt} damage to "${attacker.name}".`);
            }
          }
        }
      }
    }
    // EDHREC cluster 121 — each blocker of a band: its damage once, divided
    // among the living members by the band's controller (their answer when
    // they gave one, else the division that loses the least).
    for (const blockerId of bandBlockerIds) {
      const blocker = defenders.find(d => d.instanceId === blockerId);
      if (!blocker || dead.has(blocker.instanceId) || regenerated.has(blocker.instanceId) || (blocker.regeneratedThisTurn && !blocker.blocking)) continue;
      if (!strikesInStep(blocker, step)) continue;
      const power = dealtBy(blocker);
      const band = attackers.filter(a => (a.blockedBy || []).includes(blockerId) && !dead.has(a.instanceId) && !regenerated.has(a.instanceId));
      if (power <= 0 || !band.length) continue;
      const lethalFor = (a) => lethalAssignment(statsOf(a).toughness, marked.get(a.instanceId)?.total || 0, kwOf(blocker, 'deathtouch'));
      const given = damageAssignments.find(x => x.cardId === blockerId);
      const explicitBand = given && validDamageAssignments([{ attacker: blocker, power, trample: false,
        blockers: band.map(card => ({ card, lethal: lethalFor(card) })) }], [given]);
      const division = explicitBand ? given.blockers.map(b => ({ cardId: b.cardId, amount: b.amount }))
        : protectiveDivision(power, band.map(a => ({ cardId: a.instanceId, lethal: lethalFor(a), value: valueOf(a), indestructible: kwOf(a, 'indestructible') })));
      events.push(`[Banding] The band's controller divides blocker "${blocker.name}"'s ${power} damage among ${band.map(a => `"${a.name}"`).join(', ')}.`);
      for (const { cardId, amount } of division) {
        const target = band.find(a => a.instanceId === cardId);
        if (!target || amount <= 0) continue;
        const dealt = markDamage(target, amount, blocker, false);
        if (dealt > 0) events.push(`Blocker "${blocker.name}" deals ${dealt} damage to "${target.name}".`);
      }
    }
    // All creatures assign this step's damage before its counters change P/T.
    // The next damage step uses the reduced stats of the surviving creatures.
    for(const [id,amount] of counterDamage)appliedCounterDamage.set(id,amount);
    sweepDeaths(step === 'first' ? 'first-strike' : 'combat');
  }

  return {
    events,
    ...(preventionRewards.length?{preventionRewards}:{}),...(replacementChoices.length?{replacementChoices}:{}),
    ...(regenerated.size ? {regenerated:[...regenerated.values()]} : {}),
    damageHits,
    damageToDefender: toNumber(damageToDefender),
    ...(poisonToDefender?{poisonToDefender}:{}),
    ...(toxicToDefender?{toxicToDefender,toxicBySource}:{}),
    ...(counterDamage.size?{counterDamage:[...counterDamage].map(([instanceId,amount])=>({instanceId,amount}))}:{}),
    attackerLifeGain,
    defenderLifeGain,
    lifelinkBySource: [...lifelinkBySource.values()],
    deadAttackers: attackers.filter(a => dead.has(a.instanceId)).map(a => a.instanceId),
    deadDefenders: defenders.filter(d => dead.has(d.instanceId)).map(d => d.instanceId),
    commanderDamage,
    walkerDamage: [...walkerDamage.entries()].map(([instanceId, amount]) => ({ instanceId, amount })),
    playerDamageByAttacker: playerDamageHits,
    // 2C — what this call marked (prior marks included), for a normal step
    // computed after the first step's state-based actions.
    marked: [...marked.entries()].map(([instanceId, e]) => ({ instanceId, total: e.total, deathtouch: e.deathtouch }))
  };
};
