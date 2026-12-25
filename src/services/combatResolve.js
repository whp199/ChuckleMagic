import {deathDestination,deathExileCard} from '../engine/deathDestination';
import {addPlayerCounter,playerCountersOf} from '../engine/playerCounters';
// The combat-damage step as one pure function (four-seat series, step 2C;
// plan §6.5, §0.4 M9, R8).
//
// Until 2C the damage step lived inline in Tabletop's
// `handleResolveCombatDamage`: two `resolveCombatSide` calls, the crosswise
// life arithmetic, the ledger lines, the dead sets, commander damage, walker
// damage, lifelink — a block the suite could not load. It was moved here
// VERBATIM first (the golden test reimplements that block as its oracle and
// the wave's deterministic two-player log diff proved the move in the
// browser), then generalised, in this file, to what follows.
//
// ONE CALL PER (ATTACKING SEAT, ATTACKED SEAT) PAIR. Each attacking creature
// attacks one player (CR 508.1b; `attackingPlayer`, read only through
// `defenderOf`), so a combat is a set of pairs: every seat with an attacking
// creature, paired with every seat at least one of its creatures is aimed at.
// Each pair is resolved by the UNCHANGED `resolveCombatSide` against the
// attacked seat's battlefield (only its creatures block — CR 509.1a), and the
// results are merged per seat: life through `withCombatLifeLost` /
// `withCombatDamageDealt`'s `bySeat`, `commanderDamage[defender][commander]`
// per pair, walker loyalty on the walker's controller's field, dead sets per
// controller, lifelink credited to the seat that gained it. At two seats the
// pairs are exactly (player → ai) and (ai → player) in that order and every
// number and every log line is what the inline block wrote — the golden test
// says so, combat by combat.
//
// ONE BATCH PER COMBAT-DAMAGE STEP (CR 510.4, 510.2; §0.4 R8). A first-strike
// step whose damage could take a seat OUT of the game must be followed by
// state-based actions (2D's elimination sweep among them) before regular
// damage: the departed seat's blockers are gone, an attacker they blocked
// stays blocked and deals nothing (509.1h), a trampler aimed at that seat
// assigns nothing, and combat damage to a departed player is not dealt at
// all. A pure function cannot run the caller's sweep, so the split is
// RE-ENTRANT: when the combat has a first-strike step AND more than two seats
// are live, this call resolves the first-strike step only and returns `next`
// — the arguments for the regular step — which the caller passes back after
// applying the batch and running state-based actions; the regular step is
// then computed against what survived. At two seats a departure ends the
// game, so nothing is split and the first-strike and regular steps resolve
// back to back inside `resolveCombatSide`, as they always have (one batch,
// one ledger line per side, byte-identical).
//
// Pure: reads `state`, returns a new one plus what the caller's trigger tail
// needs. The tail — "deals combat damage to a player" per attacker, the
// unblocked and batch triggers, the `dies` events, the state-based sweep —
// stays in Tabletop: it toasts, and it runs per batch.

import { computeStatics } from '../engine/statics';
import { getStats,hasKeywordWithStatics,normalizeCounters } from './rules';
import { collectReplacements,replaceCounterAmount } from '../engine/replacements';
import { isLifeLocked } from '../engine/playerProtection';
import { lifeGainBlockers, replaceLifeGain, replaceLifeLoss, floorDamageLoss } from '../engine/lifeGain';
import { ownerOf } from '../engine/ownership';
import { damagePlaneswalker, loyaltyOf } from '../engine/planeswalkers';
import { isBattle, damageBattle, defenseOf } from '../engine/battles';
import { isCombatStep, turnOrdinal } from '../engine/phases';
import { seatsOf, liveSeats, seatIsHuman, isEliminated, zoneKey, labelFor } from '../engine/seats';
import { defenderOf, defenderFallbackNote } from '../engine/attackers';
import { countedLines } from '../engine/countedLines';
import {
  resolveCombatSide, combatLifeLine, withCombatLifeLost, withCombatDamageDealt, combatHasFirstStrike
} from './combat';

// The two seats' strings, verbatim — the log is the regression instrument —
// and the seat label for every seat beyond them.
/** The ledger's label: `AI` / `Player` / `AI2`. */
const LEDGER_LABELS = { ai: 'AI', player: 'Player' };
const ledgerLabel = (seat) => LEDGER_LABELS[seat] || labelFor(seat);
/** `Player's` / `AI's` / `AI2's` — the graveyard a casualty is placed in. */
const POSSESSIVES = { ai: "AI's", player: "Player's" };
const possessive = (seat) => POSSESSIVES[seat] || `${labelFor(seat)}'s`;
/** "your" / "the AI's" / "AI2's" — the life-lock line. */
const LIFE_OWNERS = { ai: "the AI's", player: 'your' };
const lifeOwner = (seat) => LIFE_OWNERS[seat] || `${labelFor(seat)}'s`;

/**
 * Resolve one combat-damage step of the combat in progress.
 *
 * @param state        the game state at the damage step, blocks declared
 * @param damageAssignments explicit combat damage amounts for this step
 * @param damageOrder  legacy preferences for default allocation, or null
 * @param staticsMap   an already-computed statics map, else computed here
 * @param step         'auto' (the default — the whole combat, or its
 *                     first-strike step when the split applies), or the
 *                     'normal' step of a split combat, passed back by the
 *                     caller from the previous call's `next`
 * @param priorMarked  the split's first-step marks, from `next`
 *
 * Returns `{ steps: [batch], next }`:
 *   steps  — the ONE batch this call computed (a batch after a state-based
 *            boundary cannot be computed in the same call — see the header):
 *     {
 *       kind: 'normal' | 'first' | 'both',   // 'both': both CR 510 steps in one batch
 *       final: boolean,                      // combat flags cleared in `state`
 *       pairs: [{ attackerSeat, defenderSeat, attackers: [id…], skipped, combat }],
 *       state,                               // life, fields, graveyards, the two
 *                                            // trackers, commander damage, walker
 *                                            // loyalty and the log after this batch
 *       events: [line…],                     // the log lines this batch added
 *       deadBySeat: { [seat]: [id…] },       // by CONTROLLER, the `dies` side
 *       casualties: [{ card, seat }],        // burial order, for the `dies` events
 *       walkerDamage: [{ defenderSeat, instanceId, amount }],
 *       playerDamageByAttacker: [{ attackerSeat, defenderSeat, attacker, instanceId, name, amount }],
 *       unblockedAttackers: [{ attackerSeat, defenderSeat, attacker }],
 *       batches: [{ attackerSeat, defenderSeat }],   // the pairs that connected
 *       commanderDamage: [{ attackerSeat, defenderSeat, instanceId, name, amount }],
 *       lifelinkBySource: [{ seat, instanceId, name, amount, isAttacker }]
 *     }
 *   next   — null, or `{ step: 'normal', priorMarked }` when the regular step
 *            is still to be computed after the caller's state-based actions.
 */
export const resolveCombatDamage = (state, { damageOrder = null, damageAssignments = [], staticsMap = null, step = 'auto', priorMarked = null, separateSteps = false, firstStrikeIds = null, preserveCombat = false,assignAsUnblocked=[],damageReplacementChoices=[],deferCasualties=false } = {}) => {
  const prev = state;
  const seats = seatsOf(prev);
  const fieldKey = (seat) => zoneKey(seat, 'Battlefield');
  const graveKey = (seat) => zoneKey(seat, 'Graveyard');
  const lifeKey = (seat) => zoneKey(seat, 'Life');

  const fields = {};
  const graves = {};
  const exiles = {};
  seats.forEach(seat => {
    fields[seat] = (prev[fieldKey(seat)] || []).map(c => ({ ...c, blockedBy: c.blockedBy || [] }));
    graves[seat] = [...(prev[graveKey(seat)] || [])];
    exiles[seat] = [...(prev[zoneKey(seat,'Exile')] || [])];
  });

  const logs = [...prev.logHistory,
    step === 'normal' ? '--- Regular combat damage ---' : '--- Resolving Combat Damage ---'];

  // Keyword-aware resolution (first/double strike, deathtouch, trample,
  // lifelink, indestructible) via the pure combat service. Statics (lords,
  // anthems, equipment) computed once per combat and shared every way.
  const combatStatics = staticsMap || computeStatics(prev);
  // CR 614.6 — damage replacements (Gisela, Gratuitous Violence, Losheel)
  // collected once and passed to every pair, which is what makes either
  // side's Gisela symmetric. Combat damage never reaches applyMutations,
  // so this is combat's own ask of the replacement layer.
  const damageReplacements = collectReplacements(prev).filter(r => r.event === 'damage');

  // THE PAIRS — attacking seats in seat order, each with its attacked seats
  // in seat order: (player → ai), (ai → player) at two seats, the order the
  // inline block resolved them in.
  const pairs = [];
  seats.forEach(attackerSeat => {
    if (isEliminated(prev, attackerSeat)) return;
    const attackers = fields[attackerSeat].filter(c => c.attacking);
    if (attackers.length === 0) return;
    const byDefender = new Map();
    attackers.forEach(c => {
      const note = defenderFallbackNote(prev, c, attackerSeat);
      if (note) logs.push(note);
      const defender = defenderOf(prev, c, attackerSeat);
      if (!defender) return;
      // EDHREC cluster 149 — "This creature assigns no combat damage this
      // combat" (Master of Cruelties, stamped when its unblocked trigger
      // resolves): an unblocked creature stamped for THIS combat deals none.
      const quiet = c.noCombatDamage;
      if (quiet && !(c.blockedBy || []).length && quiet.turn === turnOrdinal(prev) && quiet.combat === (prev.combatOrdinal || 1)) {
        logs.push(`Combat: "${c.name}" assigns no combat damage this combat.`);
        return;
      }
      if (!byDefender.has(defender)) byDefender.set(defender, []);
      byDefender.get(defender).push(c);
    });
    seats.filter(d => byDefender.has(d)).forEach(defenderSeat => {
      pairs.push({ attackerSeat, defenderSeat, attackers: byDefender.get(defenderSeat) });
    });
  });

  // CR 510.4 checks attacking and blocking creatures only. A spectator
  // with first strike must not insert a damage step into someone else's combat.
  const participants = pairs.flatMap(p => {
    const blockers = new Set(p.attackers.flatMap(a => a.blockedBy || []));
    return [...p.attackers, ...fields[p.defenderSeat].filter(c => blockers.has(c.instanceId))];
  });
  const anyFirstStrike = combatHasFirstStrike(participants, combatStatics);
  const split = step === 'auto' && anyFirstStrike && (separateSteps || liveSeats(prev).length > 2);
  const stepFilter = step === 'normal' ? 'normal' : (step === 'first' || split) ? 'first' : null;
  const kind = stepFilter || (anyFirstStrike ? 'both' : 'normal');
  const final = stepFilter !== 'first';

  const results = pairs.map(pair => {
    // Combat damage to a player who has left the game is not dealt (the CR
    // 800.4 sub-rule): the pair is not resolved at all — no damage, no
    // lifelink, no walker loyalty; the attackers stay attacking and, when
    // this is the final batch, have their flags cleared with everyone else.
    if (isEliminated(prev, pair.defenderSeat)) {
      logs.push(`Combat: ${labelFor(pair.defenderSeat)} has left the game — ${pair.attackers.map(c => `"${c.name}"`).join(', ')} deal${pair.attackers.length === 1 ? 's' : ''} no combat damage.`);
      return { ...pair, skipped: true, combat: EMPTY_COMBAT };
    }
    const combat = resolveCombatSide({
      attackers: pair.attackers,
      defenders: fields[pair.defenderSeat],
      statics: combatStatics,
      attackerSide: pair.attackerSeat, defenderSide: pair.defenderSeat, damageReplacements,
      // EDHREC cluster 544 — a battle is on its controller's battlefield, defended by its protector.
      attackedPermanent: id => { for (const seat of seats) { const card = fields[seat].find(c => c.instanceId === id); if (card) return isBattle(card) ? { card, seat } : null; } return null; },
      replacementChoiceContext:{choices:damageReplacementChoices,humanSeats:liveSeats(prev).filter(side=>seatIsHuman(prev,side))},
      deferCasualties,
      counterDamageAmount:(target,side,amount,damageReplaced)=>{
        // CR 614.16: bare combat is not an effect. Damage replacements make
        // the resulting counters eligible for an "if an effect" multiplier.
        const effects=collectReplacements(prev).filter(r=>damageReplaced||!r.effectOnly);
        const placed=replaceCounterAmount(prev,side,target,'-1/-1',amount,effects);
        logs.push(...placed.notes);return placed.amount;
      },
      // Each creature's answer follows it into its defending seat's batch.
      damageOrder,
      damageAssignments,
      assignAsUnblocked,
      stepFilter, priorMarked, firstStrikeIds
    });
    logs.push(...countedLines(combat.events).map(e => `Combat: ${e}`));
    return { ...pair, skipped: false, combat };
  });

  // LIFE, per seat: what it was dealt, what its own attackers and its own
  // blockers gained through lifelink — the same pairing the inline block's
  // crosswise arithmetic used, kept as one merge so the two cannot drift.
  const damageTaken = {};
  const poisonTaken = {};
  // EDHREC cluster 123 — toxic's poison per seat, with its sources.
  const toxicTaken = {};
  const toxicSources = {};
  const gains = {};
  const attackerSources = {};
  const defenderSources = {};
  seats.forEach(seat => { damageTaken[seat] = 0; poisonTaken[seat]=0; toxicTaken[seat]=0; toxicSources[seat]=[]; gains[seat] = 0; attackerSources[seat] = []; defenderSources[seat] = []; });
  results.forEach(({ attackerSeat, defenderSeat, combat }) => {
    damageTaken[defenderSeat] += combat.damageToDefender;
    poisonTaken[defenderSeat] += combat.poisonToDefender || 0;
    toxicTaken[defenderSeat] += combat.toxicToDefender || 0;
    toxicSources[defenderSeat].push(...(combat.toxicBySource || []));
    gains[attackerSeat] += combat.attackerLifeGain;
    gains[defenderSeat] += combat.defenderLifeGain;
    attackerSources[attackerSeat].push(...combat.lifelinkBySource.filter(x => x.isAttacker));
    defenderSources[defenderSeat].push(...combat.lifelinkBySource.filter(x => !x.isAttacker));
  });
  // The ledger names the AI seats first and the human last — 'AI' then
  // 'Player' at two seats, as it always has.
  const ledgerOrder = [...seats.filter(s => s !== 'player'), ...seats.filter(s => s === 'player')];
  const updatedLife = {};
  // EDHREC — the lifelink gain that actually LANDED per seat (nothing for a
  // forbidden or locked seat), for the gain's event beside the loss's.
  const lifeGainBySeat = {};
  // EDHREC — the life each seat actually LOSES to this step's damage, after
  // Bloodletter of Aclazotz's doubling (the damage dealt is unchanged: the
  // triggers, the damage tracker and the commander tally read the hit).
  const lifeLossBySeat = {};
  ledgerOrder.forEach(seat => {
    const before = prev[lifeKey(seat)];
    // Deck D — "can't gain life" (Archfiend of Despair): the lifelink half
    // of this seat's ledger lands as nothing, before the arithmetic and the
    // turn trackers read it; the damage half is untouched.
    if (gains[seat] > 0) {
      const blockers = lifeGainBlockers(prev, seat);
      if (blockers.length > 0) {
        logs.push(`Combat: ${ledgerLabel(seat)} can't gain life ("${blockers[0].name}") — ${gains[seat]} life from lifelink does not happen.`);
        gains[seat] = 0;
      } else {
        // Deck D — Phial's doubling, read against the life total before this
        // combat's simultaneous damage and gain.
        const doubled = replaceLifeGain(prev, seat, gains[seat]);
        if (doubled.amount !== gains[seat]) { logs.push(...doubled.lines.map(l => `Combat: ${l}`)); gains[seat] = doubled.amount; }
      }
    }
    const lifeDamage=damageTaken[seat]-poisonTaken[seat];
    const doubled = replaceLifeLoss(prev, seat, lifeDamage);
    if (doubled.amount !== lifeDamage) logs.push(...doubled.lines.map(l => `Combat: ${l}`));
    // EDHREC cluster 527 — and stops at 1 (Angel's Grace), the damage dealt unchanged.
    const loss = floorDamageLoss(prev, seat, doubled.amount);
    logs.push(...loss.lines.map(l => `Combat: ${l}`));
    lifeLossBySeat[seat] = isLifeLocked(prev, seat) ? 0 : loss.amount;
    let after = Math.max(0, before + gains[seat] - loss.amount);
    // 0.8.4 S18 — "your life total can't change" (Teferi's Protection):
    // the damage half was already prevented by the replacement layer
    // (protection from everything rides the same stamp); lifelink gain is
    // the other half, and it lands as nothing too.
    if (isLifeLocked(prev, seat) && after !== before) {
      logs.push(`Combat: ${lifeOwner(seat)} life total can't change — it stays at ${before}.`);
      after = before;
    }
    updatedLife[seat] = after;
    lifeGainBySeat[seat] = isLifeLocked(prev, seat) ? 0 : gains[seat];
  });
  // 0.7.17 — ONE ledger line per seat: damage taken AND life gained, with
  // the single life total they add up to. Two separate lines each printed
  // the final total while naming one component, so neither closed. The
  // formatter is in services/combat.js so the strings are testable.
  ledgerOrder.forEach(seat => {
    const line = combatLifeLine({
      label: ledgerLabel(seat), damage: damageTaken[seat], newLife: updatedLife[seat],
      gain: gains[seat], sources: [...attackerSources[seat], ...defenderSources[seat]]
    });
    if (line) logs.push(line);
  });

  // THE DEAD, by controller (that is what the `dies` event reports).
  const dead = {};
  seats.forEach(seat => { dead[seat] = new Set(); });
  results.forEach(({ attackerSeat, defenderSeat, combat }) => {
    combat.deadAttackers.forEach(id => dead[attackerSeat].add(id));
    combat.deadDefenders.forEach(id => dead[defenderSeat].add(id));
  });
  // Damage and the life it gives or takes come together (CR 510.2, 120.3f), and
  // only then is it looked at what dies (CR 704.3): one sized by a life total
  // (Elenda, Saint of Dusk) is as large as that total now makes it.
  const moved = seats.filter(seat => Number.isFinite(prev[lifeKey(seat)]) && updatedLife[seat] !== prev[lifeKey(seat)]);
  if (moved.length && seats.some(seat => dead[seat].size)) {
    const now = computeStatics({ ...prev, ...Object.fromEntries(moved.map(seat => [lifeKey(seat), updatedLife[seat]])) });
    const marks = new Map(results.flatMap(r => r.combat.marked || []).map(mark => [mark.instanceId, mark]));
    // The -1/-1 counters of this same damage (wither, infect) are on it already.
    const withered = id => results.flatMap(r => r.combat.counterDamage || []).reduce((n, d) => n + (d.instanceId === id ? d.amount : 0), 0);
    seats.forEach(seat => fields[seat].filter(c => dead[seat].has(c.instanceId)).forEach(c => {
      const mark = marks.get(c.instanceId), stats = getStats(c, now.get(c.instanceId)), lost = withered(c.instanceId);
      if (!mark || mark.deathtouch || stats.toughness - lost <= mark.total) return;
      dead[seat].delete(c.instanceId);
      logs.push(`Combat: "${c.name}" is now ${stats.power - lost}/${stats.toughness - lost} and survives.`);
    }));
  }

  // Commander combat damage tracking (21+ from one commander = loss), a row
  // per seat, credited per pair to the seat that was hit.
  const cmdDamage = {};
  seats.forEach(seat => { cmdDamage[seat] = { ...(prev.commanderDamage?.[seat] || {}) }; });
  const commanderDamage = [];
  results.forEach(({ attackerSeat, defenderSeat, combat }) => {
    combat.commanderDamage.forEach(entry => {
      if (entry.amount <= 0) return;
      cmdDamage[defenderSeat][entry.instanceId] = (cmdDamage[defenderSeat][entry.instanceId] || 0) + entry.amount;
      logs.push(`Commander damage: "${entry.name}" has dealt ${cmdDamage[defenderSeat][entry.instanceId]}/21 total to ${labelFor(defenderSeat)}.`);
      commanderDamage.push({ attackerSeat, defenderSeat, instanceId: entry.instanceId, name: entry.name, amount: entry.amount });
    });
  });

  // Move dead creatures to the graveyard; tokens cease to exist instead.
  // Casualties are collected so the 'dies' event fires for each one after
  // the combat state settles.
  //
  // 0.3.2 T2 / CR 400.3: the casualty's `side` is who CONTROLLED it (that
  // is what the `dies` event reports), but the card itself goes to its
  // OWNER's graveyard — a borrowed attacker that trades in combat goes
  // home rather than into the borrower's yard.
  const casualties = [];
  const buryCasualty = (c, side) => {
    const exiling=deathDestination(prev,c,side)==='Exile';
    casualties.push({ card: c, seat: side,...(exiling?{toGraveyard:false}:{}) });
    if (c.isToken) {
      logs.push(`System: token "${c.name}" dies and ceases to exist.`);
      return;
    }
    const owner = ownerOf(c, side);
    const grave = exiling?(exiles[owner]||exiles[side]):(graves[owner] || graves[side]);
    const moved = {
      ...c,
      tapped: false,
      counters: 0,
      attacking: false,
      blocking: null,
      blockedBy: [],
      summoningSickness: true
    };
    // EDHREC cluster 127 — a replaced death's marks (a void counter, the exiled-with link).
    grave.push(exiling ? deathExileCard(prev, moved, side) : moved);
    logs.push(exiling?`[Replacement] "${c.name}" is exiled instead of dying.`:`System: "${c.name}" dies and is placed in ${possessive(graves[owner] ? owner : side)} Graveyard.`);
  };
  // The legacy standalone service can clear declarations after damage.
  // The step engine preserves them until end of combat ends (CR 511.3).
  const clearCombatFlags = (c) => {
    const out = { ...c, attacking: false, blocking: null, blockedBy: [] };
    delete out.attackingPlayer;
    return out;
  };

  const regenerated = new Map(results.flatMap(r=>r.combat.regenerated||[]).map(c=>[c.instanceId,c]));
  const damageCounters = new Map();
  for(const r of results)for(const {instanceId,amount} of r.combat.counterDamage||[])
    damageCounters.set(instanceId,(damageCounters.get(instanceId)||0)+amount);
  const finalFields = {};
  seats.forEach(seat => {
    finalFields[seat] = [];
    fields[seat].forEach(c => {
      const amount=damageCounters.get(c.instanceId)||0;
      if(amount)c={...c,counters:{...normalizeCounters(c),'-1/-1':(normalizeCounters(c)['-1/-1']||0)+amount}};
      if (!deferCasualties&&dead[seat].has(c.instanceId)) buryCasualty(c, seat);
      else {const reg=regenerated.get(c.instanceId),survivor=reg?{...reg,counters:c.counters}:c;finalFields[seat].push(final && !preserveCombat ? clearCombatFlags(survivor) : survivor);}
    });
  });

  logs.push(final
    ? (preserveCombat ? 'Combat damage resolved.' : 'Combat damage resolved. All combat flags cleared.')
    : 'First-strike combat damage resolved.');

  let next = {
    ...prev,
    // 0.4.0 W1: resolving damage IS the combat-damage step, so say so.
    currentPhase: isCombatStep(prev.currentPhase) ? 'combatDamage' : prev.currentPhase,
    // 0.7.17 — and the LOSS is tracked, which it never was. This block
    // writes life directly rather than emitting CHANGE_LIFE, so the tracker
    // that applier maintains sat at zero through any amount of combat and
    // every consumer read 0 after an alpha strike.
    lifeLostThisTurn: withCombatLifeLost(prev.lifeLostThisTurn, { bySeat:Object.fromEntries(seats.map(seat=>[seat,lifeLossBySeat[seat] ?? (isLifeLocked(prev,seat)?0:damageTaken[seat])])) }),
    lifeGainedThisTurn: Object.fromEntries(seats.map(seat => [seat,
      (prev.lifeGainedThisTurn?.[seat] || 0) + (isLifeLocked(prev, seat) ? 0 : gains[seat])])),
    // 0.7.19 — and the DAMAGE tracker, from the identical figures. Combat
    // damage to a player is always damage; a life payment never is, which is
    // the whole reason this is a second tracker and not a second read of the
    // one above (Spinerock Knoll opens on damage, not on life loss).
    damageToPlayersThisTurn: withCombatDamageDealt(prev.damageToPlayersThisTurn, { bySeat: damageTaken }),
    commanderDamage: cmdDamage,
    logHistory: logs
  };
  seats.forEach(seat => {
    if(poisonTaken[seat]>0){
      next=addPlayerCounter(next,seat,'poison',poisonTaken[seat]);
      next.logHistory.push(`Combat: ${labelFor(seat)} gets ${poisonTaken[seat]} poison counter(s) instead of life loss (${playerCountersOf(next,seat).poison} total).`);
    }
    if(toxicTaken[seat]>0){
      next=addPlayerCounter(next,seat,'poison',toxicTaken[seat]);
      next.logHistory.push(`Combat: ${labelFor(seat)} gets ${toxicTaken[seat]} poison counter(s) from toxic (${toxicSources[seat].map(t=>`"${t.name}" ${t.amount}`).join(', ')}; ${playerCountersOf(next,seat).poison} total).`);
    }
    if (Number.isFinite(prev[lifeKey(seat)])) next[lifeKey(seat)] = updatedLife[seat];
    next[fieldKey(seat)] = finalFields[seat];
    next[graveKey(seat)] = graves[seat];
    if(exiles[seat].length>(prev[zoneKey(seat,'Exile')]||[]).length)next[zoneKey(seat,'Exile')]=exiles[seat];
  });

  // Planeswalkers that were attacked lose that much loyalty (0.3.0 R5).
  // The caller's SBA sweep puts any walker at 0 into its graveyard.
  const walkerDamage = [];
  results.forEach(({ defenderSeat, combat }) => {
    const key = fieldKey(defenderSeat);
    combat.walkerDamage.forEach(({ instanceId, amount }) => {
      // EDHREC cluster 544 — a battle that was attacked loses that many defense
      // counters (CR 310.6), on whichever battlefield it is; the state-based
      // actions raise a Siege's defeat.
      const battleSeat = seats.find(seat => (next[fieldKey(seat)] || []).some(c => c.instanceId === instanceId && isBattle(c)));
      if (battleSeat) {
        const bKey = fieldKey(battleSeat), battle = next[bKey].find(c => c.instanceId === instanceId);
        next = { ...next, [bKey]: next[bKey].map(c => c.instanceId === instanceId ? damageBattle(c, amount) : c) };
        next.logHistory = [...next.logHistory,
          `Combat: "${battle.name}" loses ${Math.min(amount, defenseOf(battle))} defense (${defenseOf(next[bKey].find(c => c.instanceId === instanceId))} remaining).`];
        walkerDamage.push({ defenderSeat, instanceId, amount });
        return;
      }
      const walker = (next[key] || []).find(c => c.instanceId === instanceId);
      if (!walker) return;
      next = {
        ...next,
        [key]: next[key].map(c => c.instanceId === instanceId ? damagePlaneswalker(c, amount) : c)
      };
      const left = loyaltyOf(next[key].find(c => c.instanceId === instanceId));
      next.logHistory = [...next.logHistory,
        `Combat: "${walker.name}" loses ${amount} loyalty (${left} remaining).`];
      walkerDamage.push({ defenderSeat, instanceId, amount });
    });
  });

  // What the caller's trigger tail fires, per pair in pair order.
  const playerDamageByAttacker = [];
  const unblockedAttackers = [];
  const batches = [];
  const lifelinkBySource = [];
  results.forEach(({ attackerSeat, defenderSeat, attackers, skipped, combat }) => {
    combat.playerDamageByAttacker.forEach(({ instanceId, name, amount }) => {
      const attacker = attackers.find(c => c.instanceId === instanceId);
      if (!attacker) return;
      playerDamageByAttacker.push({ attackerSeat, defenderSeat, attacker, instanceId, name, amount });
    });
    // "Attacks and isn't blocked" (0.7.19, Guiltfeeder) — every declared
    // attacker nobody blocked, once, at the damage step; not one whose
    // defending player has left (there is nobody for it to drain).
    if (!skipped && final) {
      attackers.filter(c => c.attacking && (c.blockedBy || []).length === 0)
        .forEach(attacker => unblockedAttackers.push({ attackerSeat, defenderSeat, attacker }));
    }
    if (combat.playerDamageByAttacker.length > 0) batches.push({ attackerSeat, defenderSeat });
    combat.lifelinkBySource.forEach(x => lifelinkBySource.push({ seat: x.isAttacker ? attackerSeat : defenderSeat, ...x }));
  });

  const marked = results.flatMap(r => r.combat.marked || []);
  const batch = {
    kind, final,
    pairs: results.map(({ attackerSeat, defenderSeat, attackers, skipped, combat }) =>
      ({ attackerSeat, defenderSeat, attackers: attackers.map(c => c.instanceId), skipped, combat })),
    state: next,
    beforeBattlefieldState: prev,
    events: next.logHistory.slice(prev.logHistory.length),
    deadBySeat: Object.fromEntries(seats.map(seat => [seat, [...dead[seat]]])),
    casualties,
    walkerDamage,
    playerDamageByAttacker,
    damageHits: results.flatMap(r => r.combat.damageHits || []),
    preventionRewards:results.flatMap(r=>r.combat.preventionRewards||[]),
    replacementChoices:results.flatMap(r=>r.combat.replacementChoices||[]),
    unblockedAttackers,
    batches,
    commanderDamage,
    lifelinkBySource,
    lifeGainBySeat,
    lifeLossBySeat
  };
  const initialFirstStrikeIds = split ? participants
    .filter(c => hasKeywordWithStatics(c, 'first strike', combatStatics) || hasKeywordWithStatics(c, 'double strike', combatStatics))
    .map(c => c.instanceId) : null;
  return { steps: [batch], next: split ? { step: 'normal', priorMarked: marked, firstStrikeIds: initialFirstStrikeIds } : null };
};

/** A pair that is not resolved: the shape of `resolveCombatSide`'s result with nothing in it. */
const EMPTY_COMBAT = Object.freeze({
  events: [], damageToDefender: 0, attackerLifeGain: 0, defenderLifeGain: 0, lifelinkBySource: [],
  deadAttackers: [], deadDefenders: [], commanderDamage: [], walkerDamage: [], playerDamageByAttacker: [], marked: []
});
