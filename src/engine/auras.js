// Aura attachment MVP (0.2.1 P4). No layers, no totem armor, no reattachment
// effects — just: pick a host at cast time, attach on resolution, follow the
// host to the graveyard when it leaves.
//
// Data model on the aura card:
//   attachedTo:        instanceId of the host permanent
//   attachedToName:    host display name (render badge)
//   attachedToPlayer:  a seat id — Curses ("Enchant player") attach to a
//                      player instead; the aura still sits on its caster's
//                      battlefield, per the real rule.
//
// Four-seat series, step 1D: every battlefield and graveyard is reached
// through the seat vocabulary (`seatsOf`, `zoneKey`, `allOf`, `findPermanent`),
// so an Aura on a third seat's field orphans into that seat's graveyard.

import { ownerOf } from './ownership';
import {deathDestination,deathExileCard} from './deathDestination';
import { readObjectWords } from './triggerReading';
import { objectWordsHold } from './triggerChecks';
import { isPlayerProtected, isPlayerProtectedFrom } from './playerProtection';
import { hasProtectionFromSource } from './targeting';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { emitPermanentLeft, orderSimultaneousTriggers } from './events';
import { endBestow } from './bestow';
import { seatsOf, zoneKey, allOf, findPermanent, opponentsOf, labelFor, isEliminated, liveSeats } from './seats';

/** EDHREC — where a graveyard card sits, or null (the reanimation Auras' target). */
export const graveyardCardOf = (state, id) => {
  if (!id) return null;
  for (const seat of seatsOf(state)) {
    const card = (state[zoneKey(seat, 'Graveyard')] || []).find(c => c.instanceId === id);
    if (card) return { card, seat };
  }
  return null;
};
/** Is a graveyard Aura still legally attached to the graveyard card it awaits? */
export const awaitingGraveyardCard = (state, aura) =>
  !!aura?.attachedToGraveyardCardId && !!graveyardCardOf(state, aura.attachedToGraveyardCardId);

const text = (card) => (card?.rulesText || '').toLowerCase();
const type = (card) => (card?.typeLine || '').toLowerCase();

// EDHREC — Necromancy "becomes an Aura with 'enchant creature put onto the
// battlefield with Necromancy'" as its entry trigger attaches it: while
// attached, the permanent IS an Aura (the CR 704.5p and 704.5m sweeps, every
// host-bound reader); in hand and on the stack it is the enchantment printed.
export const BECOMES_AURA = /\bit becomes an aura with ["“]enchant creature put onto the battlefield with\b/;
export const isAura = (card) => /\baura\b/.test(type(card)) || (!!card?.attachedTo && BECOMES_AURA.test(text(card)));

// Any other permanent the clause describes in known words: "Enchant Forest"
// (Utopia Sprawl), "basic land you control", "legendary creature", "red or
// green creature" (CR 303.4a, 702.5a). A word nobody knows leaves it unread.
const LAND_KIND=/^(?:plains|island|swamp|mountain|forest|cave|desert|gate|lair|locus|sphere|town)$/;
const kindOf=tests=>tests.find(t=>t.t==='type'&&!t.not)?.v||(tests.some(t=>t.t==='sub'&&!t.not)?tests.some(t=>t.t==='sub'&&LAND_KIND.test(t.v))?'land':'creature':'permanent');
const wordedEnchantSpec=clause=>{
  const [,words,whose]=clause.match(/^enchant (.+?)(?: (you control|an opponent controls))?$/)||[];
  const alts=words&&!/\b(?:card|spell|token)s?\b|\bcontrols?\b/.test(words)?readObjectWords(words):null;
  return alts&&{zone:'battlefield',types:[...new Set(alts.map(kindOf))],alts,said:words,controller:whose==='you control'?'own':whose?'opponent':null};
};

/** Read only supported enchant clauses. Graveyard Auras and richer printed
 * restrictions need their own rules before they become battlefield choices. */
export const enchantSpec = card => {
  if (!isAura(card)) return null;
  const clauses=text(card).replace(/\([^)]*\)/g,'').split('\n').map(line=>line.trim().replace(/\.$/,''))
    .filter(line=>/^enchant\b/.test(line));
  // EDHREC — the granted clause a reanimation enchantment carries in quotes
  // (Necromancy): once attached it enchants exactly the creature it returned.
  if (clauses.length===0 && BECOMES_AURA.test(text(card))) return {zone:'graveyard',types:['creature'],controller:null,granted:true};
  if (clauses.length!==1) return null;
  // "Enchant creature with another Aura attached to it" (Daybreak Coronet).
  const clause=clauses[0].replace(/ with another aura attached to it$/,''),besides=clause!==clauses[0];
  if (besides) return /^enchant creature$/.test(clause)?{zone:'battlefield',types:['creature'],said:'creature with another Aura attached to it',controller:null,anotherAura:true}:null;
  const player=clause.match(/^enchant (player|opponent)$/);
  if (player) return {zone:'players',audience:player[1]};
  // EDHREC — the reanimation Aura (Animate Dead): its target is a creature
  // card in ANY graveyard; engine/reanimationAura.js owns the cast and entry.
  if (/^enchant creature card in a graveyard$/.test(clause)) return {zone:'graveyard',types:['creature'],controller:null};
  const permanent=clause.match(/^enchant (nonland permanent|(?:creature|planeswalker|permanent|land|artifact|enchantment)(?: or (?:creature|planeswalker|permanent|land|artifact|enchantment))?)(?: (you control|an opponent controls))?$/);
  if (!permanent) return wordedEnchantSpec(clause);
  return {zone:'battlefield',types:permanent[1].replace(/^nonland /,'').split(' or '),
    nonland:permanent[1].startsWith('nonland '),
    controller:permanent[2]==='you control'?'own':permanent[2]?'opponent':null};
};

/** Display category; unions use 'permanent', while canEnchant tests each type.
 * Unknown clauses have no scope, rather than a guessed creature restriction. */
export const enchantScope = card => {
  const spec=enchantSpec(card);
  return !spec?null:spec.zone==='players'?'player':spec.zone==='graveyard'?'graveyard':spec.types.length>1?'permanent':spec.types[0];
};
/** The words a player is shown for what this Aura enchants ("Forest"), or its scope. */
export const enchantWords = card => enchantSpec(card)?.said||enchantScope(card);
export const enchantAudience = card => enchantSpec(card)?.audience||null;
export const enchantControllerRestriction = card => enchantSpec(card)?.controller||null;

/** "an artifact" / "a creature" — the scope word with its article, for a log line. */
const anOf = (scope) => `${/^[aeiou]/.test(String(scope)) ? 'an' : 'a'} ${scope}`;

/**
 * The card an "Enchant player" Aura becomes when it enchants NOBODY: the
 * refusal reason, and no attachment stamp of any kind.
 *
 * Wave-4 fix pass 2 (verifier P1) — the three refusal arms of
 * `attachAuraOnResolve` used to spread the card and add `attachRefused`,
 * which left whatever `attachedToPlayer`/`attachedToName` the CARD OBJECT
 * already carried in place. That is not a hypothetical shape: the entry
 * scrub in `mutations.js` deliberately excludes both fields (they are the
 * attachment an entry is MAKING, handed in by the caller, not residue), so a
 * Curse that was attached, left the battlefield and was recast still carries
 * its old stamps on the card in hand. `resolution.js` then prints the
 * enters-line off `attachedToName` and the log said
 *   `… enters the Battlefield attached to "AI2".`
 *   `[Aura] …: PLAYER has left the game — it enchants no one …`
 * back to back — the exact self-contradiction the refusal exists to remove —
 * and the permanent sat on the battlefield stamped onto a live seat nobody
 * chose until the same SBA pass swept it. `attachedTo` goes with them: one
 * shape for "attached to nothing", whichever arm produced it.
 */
const enchantsNobody = (card, why) => {
  const out = { ...card, attachRefused: why };
  delete out.attachedTo;
  delete out.attachedToPlayer;
  delete out.attachedToName;
  return out;
};

// "…has protection from white. This effect doesn't remove this Aura." (the
// Wards): the protection this very Aura gives does not count against it, any
// other does (CR 702.16n).
const staticsKeepingAura = (state, aura, statics) => {
  if (!/\bthis effect doesn['’]t remove this aura\b/i.test(aura.rulesText || '')) return statics;
  const seat = findPermanent(state, aura.instanceId)?.seat;
  return seat ? computeStatics({ ...state, [`${seat}Battlefield`]: state[`${seat}Battlefield`].filter(c => c.instanceId !== aura.instanceId) }) : statics;
};

/** Attachment legality uses the host's current type and controller. Casting
 *  also checks targetability and phasing; those do not break an attachment. */
export const canEnchant = (aura, host, statics = null, {state=null,auraController=null,hostController=null} = {}) => {
  if(!host||aura?.instanceId&&aura.instanceId===host.instanceId||/\bcreature\b/i.test(effectiveTypeLine(aura,statics)))return false;
  if (hasProtectionFromSource(host, aura, state && aura?.attachedTo === host.instanceId ? staticsKeepingAura(state, aura, statics) : statics)) return false;
  const spec = enchantSpec(aura);
  // EDHREC — a reanimation Aura's enchant ability becomes "enchant creature
  // put onto the battlefield with this Aura": legal only on the creature it
  // attached to, while that creature is one.
  if (spec?.zone === 'graveyard') return !!aura?.attachedTo && aura.attachedTo === host.instanceId &&
    /\bcreature\b/i.test(String(effectiveTypeLine(host,statics)));
  if (!spec || spec.zone !== 'battlefield') return false;
  const restriction=spec.controller;
  if(restriction){
    const auraSide=auraController??(state&&findPermanent(state,aura?.instanceId)?.seat);
    const hostSide=hostController??(state&&findPermanent(state,host.instanceId)?.seat);
    // Ownership cannot establish who currently controls either permanent.
    if(!auraSide||!hostSide)return false;
    if(restriction==='own'&&auraSide!==hostSide)return false;
    if(restriction==='opponent'&&(state?!opponentsOf(state,auraSide).includes(hostSide):auraSide===hostSide))return false;
  }
  if(spec.alts)return objectWordsHold(spec.alts,host,{state,statics});
  if(spec.anotherAura&&!(state&&allOf(state,'Battlefield').some(c=>c.attachedTo===host.instanceId&&c.instanceId!==aura.instanceId&&!c.phasedOut&&isAura(c))))return false;
  const hostType=String(effectiveTypeLine(host,statics)).toLowerCase().split('—')[0];
  if(spec.nonland&&/\bland\b/.test(hostType))return false;
  return spec.types.some(t=>t==='permanent'||new RegExp(`\\b${t}\\b`).test(hostType));
};

/** Enchanting a player is not targeting: protection and the printed audience
 * still apply, while shroud and hexproof do not. */
export const canEnchantPlayer = (aura, player, state, auraController, statics=null) => {
  const spec=enchantSpec(aura);
  return spec?.zone==='players'&&!/\bcreature\b/i.test(effectiveTypeLine(aura,statics))&&
    liveSeats(state).includes(player)&&!isPlayerProtected(state,player)&&!isPlayerProtectedFrom(state,player,aura)&&
    (spec.audience!=='opponent'||opponentsOf(state,auraController).includes(player));
};

/**
 * Stamp attachment data onto an aura card as its stack item resolves.
 * For "Enchant player" auras with no explicit choice, attach to the opponent
 * of the caster (the only sensible 1v1 default).
 *
 * Wave-3 3E — this is a pure card transformer and only READS
 * `item.attachedToPlayer`: the resolution rung stamps it (the human's
 * `choosePlayer`, an AI seat's `chooseOpponent`, 3B's cast-time stamp) and
 * the default is the FIRST live opponent — the sole opponent at two players.
 */
export const attachAuraOnResolve = (card, item, state) => {
  if (!isAura(card)) return card;
  const scope = enchantScope(card);
  if (scope === 'player') {
    // Wave-4 fix pass (verifier P1) — a refusal the RESOLUTION RUNG already
    // decided rides on the stack item and is honoured here, before any stamp
    // or default is read. The rung asks `chosenSeatFor` (whose answer knows
    // about a departed CONTROLLER, an open human choice and an empty
    // candidate list — none of which this pure transformer can see); when
    // that answer is "nobody", the Aura must enter attached to nothing.
    // Without this the rung's refusal set only its LOG LINE and the fall-
    // through below attached the Curse to the controller's first live
    // opponent — a seat nobody chose, on a player the sweep then had no
    // reason to bin, under a log line that said it enchanted no one.
    if (item?.attachRefused) return enchantsNobody(card, item.attachRefused);
    const enchanted = item.attachedToPlayer || opponentsOf(state, item.controller)[0];
    // Wave-4 fix (§0.4 R14) — a stamped seat that has LEFT the game is not
    // honoured. 3B stamps `attachedToPlayer` at cast time, so the seat can
    // leave while the Aura is still on the stack; the stamp was read
    // unconditionally and the Curse entered attached to a corpse — a
    // permanent no trigger can ever see (`events.js` compares
    // `attachedToPlayer` to a LIVE controller) and that the CR 704.5m sweep
    // below refused to bin. It enters attached to nothing instead, exactly as
    // the protection arm does, and the sweep puts it into the graveyard.
    // `isEliminated`, not `liveSeats`, so a seat the state does not seat at
    // all (a hand-built fixture naming `ai2` on a two-key state) reads as it
    // always has.
    if (enchanted && isEliminated(state, enchanted)) return enchantsNobody(card, 'departed');
    // 0.8.4 S18 — a player with protection from everything can't be
    // enchanted (CR 702.16h): the Curse enters attached to nothing, and the
    // CR 704.5m sweep bins it — the same end an Aura whose target vanished
    // meets, which is what the rules say happens to a spell whose only
    // target became illegal.
    if (isPlayerProtected(state, enchanted) || isPlayerProtectedFrom(state, enchanted, card)) return enchantsNobody(card, 'protection');
    // The badge names the seat by its log token (`PLAYER`, `AI`, `AI2`) — the
    // same token every log line uses, so the transposition can relabel it.
    return { ...card, attachedToPlayer: enchanted, attachedToName: labelFor(enchanted) };
  }
  if (item.targetCardId) {
    const host = findPermanent(state, item.targetCardId);
    if (host && !host.card.phasedOut && canEnchant(card, host.card, computeStatics(state),
      {state,auraController:item.controller,hostController:host.seat})) {
      const attached={...card,attachedTo:host.card.instanceId,attachedToName:host.card.name};
      delete attached.attachedToPlayer;delete attached.attachRefused;
      return attached;
    }
  }
  return enchantsNobody(card,'illegal host');
};

/**
 * State-based cleanup (CR 704.5m): an aura attached to nothing, to something
 * that is gone, or to a permanent it can no longer legally enchant goes to
 * its OWNER's graveyard. A player-attached aura orphans only when that player
 * has LEFT the game (wave-4, §0.4 R14). Returns the same state object when
 * nothing changed.
 *
 * 0.8.5 S19 (verifier) — the ILLEGAL-object arm is new. Oko's +1 turns an
 * enchanted Sol Ring into a Creature — Elk that is no longer an artifact, and
 * the Relic Bind on it ("Enchant artifact") stayed attached: this sweep asked
 * only whether the host was still on a battlefield, never `canEnchant`. It
 * asks now through the same predicate as cast-time targeting. Current types
 * include changes derived from static effects, such as an animated land or
 * a creature made into a land by Song of the Dryads.
 * Controller restrictions are rechecked against the battlefields that hold
 * the Aura and host now, independently of either card's owner.
 *
 * 0.7.0 P3 — "attached to nothing" is new here, and the omission was load-
 * bearing in the wrong direction. The filter required `c.attachedTo` to be SET,
 * so an aura that was never attached AT ALL was not orphaned by this test and
 * was never swept. `attachAuraOnResolve` produces exactly that card when its
 * stack item carries no target (`return card; // no/vanished target: enters
 * unattached`), which until P3 was every aura the practice AI cast — and each
 * one sat on the battlefield for the rest of the game, enchanting nothing,
 * granting nothing, and impossible to remove.
 *
 * It also catches an aura that reaches the battlefield by a route with no
 * attachment step at all: reanimation, a scenario load, an enactor mutation.
 */
export const sweepOrphanedAuras = (state,ctx={}) => {
  const hosts = new Map(allOf(state, 'Battlefield').map(c => [c.instanceId, c]));
  const statics = computeStatics(state);
  // Why an Aura goes, or null while it is legally attached — the one question
  // the filter and the log line below both ask.
  const orphanReason = (c,auraController) => {
    if (c.phasedOut) return null;
    if (!isAura(c)) return null;
    // 0.8.4 S18 — a Curse whose player had protection from everything
    // when it resolved never attached (attachAuraOnResolve says so on the
    // card): it is attached to nothing, and goes.
    if (c.attachRefused === 'protection') return 'the player it would enchant has protection from everything';
    // Wave-4 fix (§0.4 R14) — the seat it would have enchanted had left the
    // game when it resolved (`attachAuraOnResolve`).
    if (c.attachRefused === 'departed') return 'the player it would enchant has left the game';
    if (c.attachRefused) return 'it is not attached to anything';
    // An "Enchant player" aura is attached to a player and never orphans —
    // unless that player has LEFT the game (wave-4, CR 704.5m: an Aura
    // attached to an illegal player is put into its owner's graveyard).
    // `elimination.js` clause 4 already bins the Curses on a seat as it
    // departs; this is the same rule for an Aura that reached the battlefield
    // by another route (a scenario load, reanimation, an enactor mutation).
    // `isEliminated`, never `liveSeats`, so an unseated id is left alone.
    if (c.attachedToPlayer) return isEliminated(state, c.attachedToPlayer) ? 'the player it enchanted has left the game' : null;
    if (enchantScope(c) === 'player') return null;
    // EDHREC — a reanimation Aura waiting on its entry trigger is attached to
    // the graveyard card it named (CR 303.4); gone from the graveyard, it orphans.
    if (!c.attachedTo && enchantScope(c) === 'graveyard' && c.attachedToGraveyardCardId) return awaitingGraveyardCard(state, c) ? null : 'the creature card it enchanted has left the graveyard';
    if (!c.attachedTo) return 'it is not attached to anything';   // CR 704.5m
    const host = hosts.get(c.attachedTo);
    if (!host) return 'the permanent it enchanted left the battlefield';
    // CR 704.5m, the illegal-object arm (header): the host is on a
    // battlefield but is no longer what this Aura can enchant.
    if (!canEnchant(c, host, statics,{state,auraController,hostController:findPermanent(state,host.instanceId)?.seat}))
      return `"${host.name}" is no longer ${anOf(enchantScope(c))} it can enchant (CR 704.5m)`;
    return null;
  };
  let changed = false;
  let updated = { ...state };
  const casualties = [];

  for (const side of seatsOf(state)) {
    const key = zoneKey(side, 'Battlefield');
    updated[key] = (updated[key] || []).map(c => {
      if (!c.bestowed || !orphanReason(c,side)) return c;
      changed = true;
      const creature = endBestow(c); hosts.set(c.instanceId, creature);
      updated.logHistory = [...(updated.logHistory || []), `[Bestow] "${c.name}" is no longer attached and becomes a creature.`];
      return creature;
    });
  }

  seatsOf(state).forEach(side => {
    const fKey = zoneKey(side, 'Battlefield');
    const whys = new Map();
    const orphans = (updated[fKey] || []).filter(c => {
      const why = orphanReason(c,side);
      if (why) whys.set(c, why);
      return !!why;
    });
    if (orphans.length > 0) {
      changed = true;
      updated[fKey] = updated[fKey].filter(c => !orphans.includes(c));
      // 0.3.2 T2 / CR 400.3: an orphaned aura goes to ITS OWNER's graveyard.
      // 0.8.4 S16 (verifier) — unless it is a TOKEN: a token in any zone but
      // the battlefield ceases to exist (CR 704.5d), so it reaches no pile.
      // A copied Aura spell resolves as a token attached to its host, and
      // the host leaving is the normal end of every Aura — this sweep was
      // pushing a phantom token card into the graveyard, countable,
      // previewable and reanimatable. Same rule the SBA death sweep and the
      // vanishing sweep apply to their tokens.
      orphans.forEach(o => {
        const destination=deathDestination(state,o,side);
        casualties.push({ card: o, side, destination });
        if (o.isToken) return;
        const clean = { ...o };
        delete clean.attachedTo;
        delete clean.attachedToName;
        delete clean.attachRefused;
        const gKey = zoneKey(ownerOf(o, side), destination);
        updated[gKey] = [...(updated[gKey] || []), destination==='Exile'?deathExileCard(state,clean,side):clean];
      });
      updated.logHistory = [
        ...updated.logHistory,
        ...orphans.map(o => {
          const why = whys.get(o);
          return o.isToken
            ? `[Aura] Token "${o.name}" ceases to exist — ${why}.`
            : `[Aura] "${o.name}" is put into the graveyard — ${why}.`;
        })
      ];
    }
  });

  for (const { card, side, destination } of casualties) {
    updated = emitPermanentLeft(updated, card, side, { ...ctx,beforeBattlefieldState: state },{toGraveyard:destination==='Graveyard'}).state;
  }
  return changed ? orderSimultaneousTriggers(updated, state.stack) : state;
};
