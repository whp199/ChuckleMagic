// The combat-damage step as one pure function (four-seat series, step 2C;
// plan §6.5, §0.4 M9).
//
// Until now the damage step lived inline in Tabletop's
// `handleResolveCombatDamage`: two `resolveCombatSide` calls, the crosswise
// life arithmetic, the ledger lines, the dead sets, commander damage, walker
// damage, lifelink — a block the suite could not load (Tabletop is a React
// component with no DOM runner) and so could only be checked by driving a
// browser. It is MOVED here verbatim first, and Tabletop calls it, so the
// wave's deterministic two-player log diff proves the extraction reproduces
// the inline resolver line for line before anything is built on it. The
// trigger tail — "deals combat damage to a player", the unblocked and batch
// triggers, the `dies` events and the state-based sweep — stays in Tabletop:
// it toasts, and it is the caller's business.
//
// Pure: reads `state`, returns the resolved state and the per-side results
// the caller's trigger tail needs. Nothing here touches React.

import { computeStatics } from '../engine/statics';
import { collectReplacements } from '../engine/replacements';
import { isLifeLocked } from '../engine/playerProtection';
import { ownerOf } from '../engine/ownership';
import { damagePlaneswalker, loyaltyOf } from '../engine/planeswalkers';
import { isCombatStep } from '../engine/phases';
import { resolveCombatSide, combatLifeLine, withCombatLifeLost, withCombatDamageDealt } from './combat';

/**
 * Resolve combat damage for the combat in progress.
 *
 * @param state        the game state at the damage step, blocks declared
 * @param damageOrder  the attacking player's CR 510.1c answer, or null
 * @param staticsMap   an already-computed statics map, else computed here
 *
 * Returns `{ state, playerCombat, aiCombat, casualties, playerField, aiField }`:
 *   state        — life, fields (flags cleared, casualties removed),
 *                  graveyards, the two trackers, commander damage, walker
 *                  loyalty and the log, exactly as the inline block wrote them
 *   playerCombat — `resolveCombatSide`'s result for the player attacking
 *   aiCombat     — the same for the AI attacking
 *   casualties   — [{ card, side }] in burial order, for the `dies` events
 *   playerField / aiField — the fields as the resolver read them (flags
 *                  still set), for the per-attacker trigger lookups
 */
export const resolveCombatDamage = (state, { damageOrder = null, staticsMap = null } = {}) => {
  const prev = state;
  let updatedPlayerLife;
  let updatedAiLife;
  let playerField = prev.playerBattlefield.map(c => ({ ...c, blockedBy: c.blockedBy || [] }));
  let aiField = prev.aiBattlefield.map(c => ({ ...c, blockedBy: c.blockedBy || [] }));

  const playerGrave = [...prev.playerGraveyard];
  const aiGrave = [...prev.aiGraveyard];

  const logs = [...prev.logHistory, "--- Resolving Combat Damage ---"];

  const playerCreaturesToDestroy = new Set();
  const aiCreaturesToDestroy = new Set();

  // Commander combat damage tracking (21+ from one commander = loss)
  const cmdDamage = {
    player: { ...(prev.commanderDamage?.player || {}) },
    ai: { ...(prev.commanderDamage?.ai || {}) }
  };
  const recordCommanderDamage = (attacker, defenderSide, amount) => {
    if (!attacker.isCommander || amount <= 0) return;
    cmdDamage[defenderSide][attacker.instanceId] =
      (cmdDamage[defenderSide][attacker.instanceId] || 0) + amount;
    logs.push(`Commander damage: "${attacker.name}" has dealt ${cmdDamage[defenderSide][attacker.instanceId]}/21 total to ${defenderSide.toUpperCase()}.`);
  };

  // Keyword-aware resolution (first/double strike, deathtouch, trample,
  // lifelink, indestructible) via the pure combat service. Statics (lords,
  // anthems, equipment) computed once per combat and shared both ways.
  const combatStatics = staticsMap || computeStatics(prev);
  // CR 614.6 — damage replacements (Gisela, Gratuitous Violence, Losheel)
  // collected once and passed BOTH ways, which is what makes either
  // side's Gisela symmetric. Combat damage never reaches applyMutations,
  // so this is combat's own ask of the replacement layer.
  const damageReplacements = collectReplacements(prev).filter(r => r.event === 'damage');
  const playerCombat = resolveCombatSide({
    attackers: playerField.filter(c => c.attacking),
    defenders: aiField,
    statics: combatStatics,
    attackerSide: 'player', defenderSide: 'ai', damageReplacements,
    // The player's CR 510.1c answer. Null on every combat with no
    // multi-blocked attacker, which is nearly all of them.
    damageOrder
  });
  const aiCombat = resolveCombatSide({
    attackers: aiField.filter(c => c.attacking),
    defenders: playerField,
    statics: combatStatics,
    attackerSide: 'ai', defenderSide: 'player', damageReplacements
  });

  playerCombat.events.forEach(e => logs.push(`Combat: ${e}`));
  aiCombat.events.forEach(e => logs.push(`Combat: ${e}`));

  updatedAiLife = Math.max(0, prev.aiLife + aiCombat.attackerLifeGain + playerCombat.defenderLifeGain - playerCombat.damageToDefender);
  updatedPlayerLife = Math.max(0, prev.playerLife + playerCombat.attackerLifeGain + aiCombat.defenderLifeGain - aiCombat.damageToDefender);
  // 0.8.4 S18 — "your life total can't change" (Teferi's Protection):
  // the damage half was already prevented by the replacement layer
  // (protection from everything rides the same stamp); lifelink gain is
  // the other half, and it lands as nothing too.
  if (isLifeLocked(prev, 'ai') && updatedAiLife !== prev.aiLife) {
    logs.push(`Combat: the AI's life total can't change — it stays at ${prev.aiLife}.`);
    updatedAiLife = prev.aiLife;
  }
  if (isLifeLocked(prev, 'player') && updatedPlayerLife !== prev.playerLife) {
    logs.push(`Combat: your life total can't change — it stays at ${prev.playerLife}.`);
    updatedPlayerLife = prev.playerLife;
  }
  // 0.7.17 — ONE ledger line per side: damage taken AND life gained, with
  // the single life total they add up to. Two separate lines each printed
  // the final total while naming one component, so neither closed.
  //
  // A side draws lifelink from BOTH halves — its own attackers, and its own
  // blockers sitting in the opponent's half — which is the same pairing the
  // life arithmetic directly above uses, kept next to it so the two cannot
  // drift. The formatter is in services/combat.js so the strings are
  // testable; nothing in this file is.
  [
    { label: 'AI', damage: playerCombat.damageToDefender, newLife: updatedAiLife,
      gain: aiCombat.attackerLifeGain + playerCombat.defenderLifeGain,
      sources: [...aiCombat.lifelinkBySource.filter(x => x.isAttacker),
        ...playerCombat.lifelinkBySource.filter(x => !x.isAttacker)] },
    { label: 'Player', damage: aiCombat.damageToDefender, newLife: updatedPlayerLife,
      gain: playerCombat.attackerLifeGain + aiCombat.defenderLifeGain,
      sources: [...playerCombat.lifelinkBySource.filter(x => x.isAttacker),
        ...aiCombat.lifelinkBySource.filter(x => !x.isAttacker)] }
  ].forEach(side => {
    const line = combatLifeLine(side);
    if (line) logs.push(line);
  });

  playerCombat.deadAttackers.forEach(id => playerCreaturesToDestroy.add(id));
  aiCombat.deadDefenders.forEach(id => playerCreaturesToDestroy.add(id));
  playerCombat.deadDefenders.forEach(id => aiCreaturesToDestroy.add(id));
  aiCombat.deadAttackers.forEach(id => aiCreaturesToDestroy.add(id));

  playerCombat.commanderDamage.forEach(entry =>
    recordCommanderDamage({ isCommander: true, instanceId: entry.instanceId, name: entry.name }, 'ai', entry.amount));
  aiCombat.commanderDamage.forEach(entry =>
    recordCommanderDamage({ isCommander: true, instanceId: entry.instanceId, name: entry.name }, 'player', entry.amount));

  // Move dead creatures to the graveyard; tokens cease to exist instead.
  // Casualties are collected so the 'dies' event fires for each one after
  // the combat state settles.
  //
  // 0.3.2 T2 / CR 400.3: the casualty's `side` is who CONTROLLED it (that
  // is what the `dies` event reports), but the card itself goes to its
  // OWNER's graveyard — a borrowed attacker that trades in combat goes
  // home rather than into the borrower's yard.
  const combatCasualties = [];
  const buryCasualty = (c, side) => {
    combatCasualties.push({ card: c, side });
    if (c.isToken) {
      logs.push(`System: token "${c.name}" dies and ceases to exist.`);
      return;
    }
    const owner = ownerOf(c, side);
    const grave = owner === 'player' ? playerGrave : aiGrave;
    grave.push({
      ...c,
      tapped: false,
      counters: 0,
      attacking: false,
      blocking: null,
      blockedBy: [],
      summoningSickness: true
    });
    logs.push(`System: "${c.name}" dies and is placed in ${owner === 'player' ? "Player's" : "AI's"} Graveyard.`);
  };
  const clearCombatFlags = (c) => ({ ...c, attacking: false, blocking: null, blockedBy: [] });

  const finalPlayerField = [];
  playerField.forEach(c => {
    if (playerCreaturesToDestroy.has(c.instanceId)) buryCasualty(c, 'player');
    else finalPlayerField.push(clearCombatFlags(c));
  });

  const finalAiField = [];
  aiField.forEach(c => {
    if (aiCreaturesToDestroy.has(c.instanceId)) buryCasualty(c, 'ai');
    else finalAiField.push(clearCombatFlags(c));
  });

  logs.push("Combat damage resolved. All combat flags cleared.");

  let next = {
    ...prev,
    // 0.4.0 W1: resolving damage IS the combat-damage step, so say so.
    // The button still costs one click and the player still clicks Next
    // to leave combat — W2 replaces that click with a priority pass, and
    // this is the seam it hangs off.
    currentPhase: isCombatStep(prev.currentPhase) ? 'combatDamage' : prev.currentPhase,
    playerLife: updatedPlayerLife,
    aiLife: updatedAiLife,
    // 0.7.17 — and the LOSS is tracked, which it never was. This block
    // writes life directly rather than emitting CHANGE_LIFE, so the tracker
    // that applier maintains sat at zero through any amount of combat and
    // every consumer read 0 after an alpha strike. Reproduced in a driven
    // game: Davros made no Dalek and offered no choice after a connecting
    // 3/3. `aiCombat` is the AI ATTACKING, so its damage is the player's
    // loss, and vice versa.
    lifeLostThisTurn: withCombatLifeLost(prev.lifeLostThisTurn, {
      playerDamage: aiCombat.damageToDefender,
      aiDamage: playerCombat.damageToDefender
    }),
    // 0.7.19 — and the DAMAGE tracker, from the identical figures. Combat
    // damage to a player is always damage; a life payment never is, which is
    // the whole reason this is a second tracker and not a second read of the
    // one above (Spinerock Knoll opens on damage, not on life loss).
    damageToPlayersThisTurn: withCombatDamageDealt(prev.damageToPlayersThisTurn, {
      playerDamage: aiCombat.damageToDefender,
      aiDamage: playerCombat.damageToDefender
    }),
    playerBattlefield: finalPlayerField,
    aiBattlefield: finalAiField,
    playerGraveyard: playerGrave,
    aiGraveyard: aiGrave,
    commanderDamage: cmdDamage,
    logHistory: logs
  };

  // Planeswalkers that were attacked lose that much loyalty (0.3.0 R5).
  // The caller's SBA sweep puts any walker at 0 into its graveyard.
  const applyWalkerDamage = (entries, defendingSide) => {
    if (!entries || entries.length === 0) return;
    const fieldKey = defendingSide === 'player' ? 'playerBattlefield' : 'aiBattlefield';
    entries.forEach(({ instanceId, amount }) => {
      const walker = (next[fieldKey] || []).find(c => c.instanceId === instanceId);
      if (!walker) return;
      next = {
        ...next,
        [fieldKey]: next[fieldKey].map(c =>
          c.instanceId === instanceId ? damagePlaneswalker(c, amount) : c)
      };
      const left = loyaltyOf(next[fieldKey].find(c => c.instanceId === instanceId));
      next.logHistory = [...next.logHistory,
        `Combat: "${walker.name}" loses ${amount} loyalty (${left} remaining).`];
    });
  };
  applyWalkerDamage(playerCombat.walkerDamage, 'ai');
  applyWalkerDamage(aiCombat.walkerDamage, 'player');

  return { state: next, playerCombat, aiCombat, casualties: combatCasualties, playerField, aiField };
};
