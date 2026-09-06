// 2C — the golden test for the extracted combat resolver (plan §6.5, §0.4 M9).
//
// `services/combatResolve.js` is the damage step that used to live inline in
// Tabletop's `handleResolveCombatDamage`. The suite never loads Tabletop, so
// the ONLY way to pin that the extraction (and, after it, the per-pair
// generalisation) reproduces the old block is to reimplement the old block
// here, verbatim from the HEAD it was cut from, and compare: the merged life
// totals, the commander-damage rows, the dead sets and the ledger LINES — and,
// because it costs nothing, the whole log — over a dozen hand-built two-seat
// combats covering every keyword the resolver reads.
//
// `oldInlineResolve` below IS the inline code. Do not "improve" it: it is the
// oracle, and the day it disagrees with the resolver is the day a two-player
// combat changed.

import { describe, it, expect } from 'vitest';
import { resolveCombatDamage } from '../combatResolve';
import { resolveCombatSide, combatLifeLine, withCombatLifeLost, withCombatDamageDealt } from '../combat';
import { computeStatics } from '../../engine/statics';
import { collectReplacements } from '../../engine/replacements';
import { isLifeLocked } from '../../engine/playerProtection';
import { ownerOf } from '../../engine/ownership';
import { damagePlaneswalker, loyaltyOf } from '../../engine/planeswalkers';
import { isCombatStep } from '../../engine/phases';

// ---------------------------------------------------------------------------
// The OLD inline formula — Tabletop.jsx `handleResolveCombatDamage`, the
// `setGameState` updater body, as it stood before 2C (v0.8.5, lines 6409-6609).
// ---------------------------------------------------------------------------
const oldInlineResolve = (prev, damageOrder = null) => {
  let updatedPlayerLife;
  let updatedAiLife;
  let playerField = prev.playerBattlefield.map(c => ({ ...c, blockedBy: c.blockedBy || [] }));
  let aiField = prev.aiBattlefield.map(c => ({ ...c, blockedBy: c.blockedBy || [] }));
  const playerGrave = [...prev.playerGraveyard];
  const aiGrave = [...prev.aiGraveyard];
  const logs = [...prev.logHistory, "--- Resolving Combat Damage ---"];
  const playerCreaturesToDestroy = new Set();
  const aiCreaturesToDestroy = new Set();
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
  const combatStatics = computeStatics(prev);
  const damageReplacements = collectReplacements(prev).filter(r => r.event === 'damage');
  const playerCombat = resolveCombatSide({
    attackers: playerField.filter(c => c.attacking), defenders: aiField, statics: combatStatics,
    attackerSide: 'player', defenderSide: 'ai', damageReplacements, damageOrder
  });
  const aiCombat = resolveCombatSide({
    attackers: aiField.filter(c => c.attacking), defenders: playerField, statics: combatStatics,
    attackerSide: 'ai', defenderSide: 'player', damageReplacements
  });
  playerCombat.events.forEach(e => logs.push(`Combat: ${e}`));
  aiCombat.events.forEach(e => logs.push(`Combat: ${e}`));
  updatedAiLife = Math.max(0, prev.aiLife + aiCombat.attackerLifeGain + playerCombat.defenderLifeGain - playerCombat.damageToDefender);
  updatedPlayerLife = Math.max(0, prev.playerLife + playerCombat.attackerLifeGain + aiCombat.defenderLifeGain - aiCombat.damageToDefender);
  if (isLifeLocked(prev, 'ai') && updatedAiLife !== prev.aiLife) {
    logs.push(`Combat: the AI's life total can't change — it stays at ${prev.aiLife}.`);
    updatedAiLife = prev.aiLife;
  }
  if (isLifeLocked(prev, 'player') && updatedPlayerLife !== prev.playerLife) {
    logs.push(`Combat: your life total can't change — it stays at ${prev.playerLife}.`);
    updatedPlayerLife = prev.playerLife;
  }
  const ledgerLines = [];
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
    if (line) { logs.push(line); ledgerLines.push(line); }
  });
  playerCombat.deadAttackers.forEach(id => playerCreaturesToDestroy.add(id));
  aiCombat.deadDefenders.forEach(id => playerCreaturesToDestroy.add(id));
  playerCombat.deadDefenders.forEach(id => aiCreaturesToDestroy.add(id));
  aiCombat.deadAttackers.forEach(id => aiCreaturesToDestroy.add(id));
  playerCombat.commanderDamage.forEach(entry =>
    recordCommanderDamage({ isCommander: true, instanceId: entry.instanceId, name: entry.name }, 'ai', entry.amount));
  aiCombat.commanderDamage.forEach(entry =>
    recordCommanderDamage({ isCommander: true, instanceId: entry.instanceId, name: entry.name }, 'player', entry.amount));
  const buryCasualty = (c, side) => {
    if (c.isToken) { logs.push(`System: token "${c.name}" dies and ceases to exist.`); return; }
    const owner = ownerOf(c, side);
    const grave = owner === 'player' ? playerGrave : aiGrave;
    grave.push({ ...c, tapped: false, counters: 0, attacking: false, blocking: null, blockedBy: [], summoningSickness: true });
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
    currentPhase: isCombatStep(prev.currentPhase) ? 'combatDamage' : prev.currentPhase,
    playerLife: updatedPlayerLife,
    aiLife: updatedAiLife,
    lifeLostThisTurn: withCombatLifeLost(prev.lifeLostThisTurn, { playerDamage: aiCombat.damageToDefender, aiDamage: playerCombat.damageToDefender }),
    damageToPlayersThisTurn: withCombatDamageDealt(prev.damageToPlayersThisTurn, { playerDamage: aiCombat.damageToDefender, aiDamage: playerCombat.damageToDefender }),
    playerBattlefield: finalPlayerField,
    aiBattlefield: finalAiField,
    playerGraveyard: playerGrave,
    aiGraveyard: aiGrave,
    commanderDamage: cmdDamage,
    logHistory: logs
  };
  const applyWalkerDamage = (entries, defendingSide) => {
    if (!entries || entries.length === 0) return;
    const fieldKey = defendingSide === 'player' ? 'playerBattlefield' : 'aiBattlefield';
    entries.forEach(({ instanceId, amount }) => {
      const walker = (next[fieldKey] || []).find(c => c.instanceId === instanceId);
      if (!walker) return;
      next = { ...next, [fieldKey]: next[fieldKey].map(c => c.instanceId === instanceId ? damagePlaneswalker(c, amount) : c) };
      const left = loyaltyOf(next[fieldKey].find(c => c.instanceId === instanceId));
      next.logHistory = [...next.logHistory, `Combat: "${walker.name}" loses ${amount} loyalty (${left} remaining).`];
    });
  };
  applyWalkerDamage(playerCombat.walkerDamage, 'ai');
  applyWalkerDamage(aiCombat.walkerDamage, 'player');
  return {
    state: next, ledgerLines,
    deadPlayer: [...playerCreaturesToDestroy].sort(), deadAi: [...aiCreaturesToDestroy].sort()
  };
};

// ---------------------------------------------------------------------------
// Fixtures. `keywords` is Scryfall's array, which `hasKeyword` reads FIRST and
// which makes the oracle-text regex moot — so a keyword is exactly what the
// array says, no more.
// ---------------------------------------------------------------------------
const creature = (side, id, name, power, toughness, over = {}) => ({
  instanceId: `${side}_${id}`, owner: side, name, typeLine: 'Creature — Beast',
  rulesText: '', keywords: [], power: String(power), toughness: String(toughness),
  counters: 0, tapped: false, summoningSickness: false, ...over
});
const attacking = (card, over = {}) => ({ ...card, attacking: true, tapped: true, ...over });
const blocking = (card, attackerId) => ({ ...card, blocking: attackerId });

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  commanderDamage: { player: {}, ai: {} },
  lifeLostThisTurn: { player: 0, ai: 0 }, damageToPlayersThisTurn: { player: 0, ai: 0 },
  stack: [], logHistory: ['(before)'], turnNumber: 4, activePlayer: 'player', priorityPlayer: 'player',
  currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclared: true, passedInSuccession: 0,
  ...over
});

/** One combat: `{ name, state, damageOrder? }`. */
const COMBATS = [
  { name: 'unblocked', state: state({
    playerBattlefield: [attacking(creature('player', 'a', 'Bear', 2, 2))],
    aiBattlefield: [creature('ai', 'w', 'Wall', 0, 4)]
  }) },
  { name: 'single block', state: state({
    playerBattlefield: [attacking(creature('player', 'a', 'Ogre', 3, 3), { blockedBy: ['ai_b'] })],
    aiBattlefield: [blocking(creature('ai', 'b', 'Bear', 2, 2), 'player_a')]
  }) },
  { name: 'double block with a damage order', damageOrder: { player_a: ['ai_r', 'ai_w'] }, state: state({
    playerBattlefield: [attacking(creature('player', 'a', 'Ogre', 3, 3), { blockedBy: ['ai_w', 'ai_r'] })],
    aiBattlefield: [blocking(creature('ai', 'w', 'Wall', 0, 4), 'player_a'), blocking(creature('ai', 'r', 'Rat', 1, 1), 'player_a')]
  }) },
  { name: 'first strike', state: state({
    playerBattlefield: [attacking(creature('player', 'a', 'Knight', 2, 2, { keywords: ['First strike'] }), { blockedBy: ['ai_b'] })],
    aiBattlefield: [blocking(creature('ai', 'b', 'Bear', 2, 2), 'player_a')]
  }) },
  { name: 'double strike', state: state({
    playerBattlefield: [
      attacking(creature('player', 'a', 'Duelist', 2, 2, { keywords: ['Double strike'] }), { blockedBy: ['ai_b'] }),
      attacking(creature('player', 'c', 'Boros Swiftblade', 1, 2, { keywords: ['Double strike'] }))
    ],
    aiBattlefield: [blocking(creature('ai', 'b', 'Brute', 3, 3), 'player_a')]
  }) },
  { name: 'trample', state: state({
    playerBattlefield: [attacking(creature('player', 'a', 'Rhino', 5, 5, { keywords: ['Trample'] }), { blockedBy: ['ai_b'] })],
    aiBattlefield: [blocking(creature('ai', 'b', 'Bear', 2, 2), 'player_a')]
  }) },
  { name: 'lifelink both ways (the AI attacking)', state: state({
    activePlayer: 'ai', priorityPlayer: 'player',
    aiBattlefield: [attacking(creature('ai', 'a', 'Vampire', 3, 3, { keywords: ['Lifelink'] }), { blockedBy: ['player_b'] }),
      attacking(creature('ai', 'u', 'Bat', 1, 1, { keywords: ['Flying', 'Lifelink'] }))],
    playerBattlefield: [blocking(creature('player', 'b', 'Cleric', 2, 2, { keywords: ['Lifelink'] }), 'ai_a')]
  }) },
  { name: 'deathtouch', state: state({
    playerBattlefield: [attacking(creature('player', 'a', 'Asp', 1, 1, { keywords: ['Deathtouch'] }), { blockedBy: ['ai_b'] })],
    aiBattlefield: [blocking(creature('ai', 'b', 'Colossus', 5, 5), 'player_a')]
  }) },
  { name: 'a commander hit', state: state({
    commanderDamage: { player: {}, ai: { player_cmd_k: 17 } },
    playerBattlefield: [attacking(creature('player', 'cmd_k', 'Kefka', 4, 4, { isCommander: true }))],
    aiBattlefield: [creature('ai', 'w', 'Wall', 0, 4)]
  }) },
  { name: 'a walker hit', state: state({
    playerBattlefield: [attacking(creature('player', 'a', 'Ogre', 3, 3), { attackingWalkerId: 'ai_pw' })],
    aiBattlefield: [{ instanceId: 'ai_pw', owner: 'ai', name: 'Teferi', typeLine: 'Legendary Planeswalker — Teferi', rulesText: '', keywords: [], counters: { loyalty: 4 } }]
  }) },
  { name: 'indestructible', state: state({
    playerBattlefield: [attacking(creature('player', 'a', 'Ogre', 3, 3), { blockedBy: ['ai_b'] })],
    aiBattlefield: [blocking(creature('ai', 'b', 'Darksteel Myr', 2, 2, { keywords: ['Indestructible'] }), 'player_a')]
  }) },
  { name: 'menace, two blockers', state: state({
    playerBattlefield: [attacking(creature('player', 'a', 'Harald', 3, 3, { keywords: ['Menace'] }), { blockedBy: ['ai_r', 'ai_s'] })],
    aiBattlefield: [blocking(creature('ai', 'r', 'Rat', 1, 1), 'player_a'), blocking(creature('ai', 's', 'Squire', 1, 2), 'player_a')]
  }) }
];

const deadOn = (before, after, key) =>
  before[key].map(c => c.instanceId).filter(id => !after[key].some(c => c.instanceId === id)).sort();
const ledgerOf = (logs) => logs.filter(l => /^Combat: (AI|Player) (takes|gains) /.test(l));

describe('2C — the extracted resolver reproduces the inline damage step', () => {
  it('covers twelve combats', () => {
    expect(COMBATS).toHaveLength(12);
  });

  COMBATS.forEach(({ name, state: before, damageOrder = null }) => {
    it(`${name}: life, commander damage, the dead and the ledger deep-equal the old formula`, () => {
      const old = oldInlineResolve(before, damageOrder);
      const res = resolveCombatDamage(before, { damageOrder });
      // At two seats the combat is ONE batch — first strike and regular
      // damage back to back inside resolveCombatSide, as the inline block ran
      // them — and nothing is left to compute after state-based actions.
      expect(res.steps).toHaveLength(1);
      expect(res.next).toBeNull();
      expect(res.steps[0].final).toBe(true);
      const after = res.steps[0].state;

      expect(after.playerLife).toBe(old.state.playerLife);
      expect(after.aiLife).toBe(old.state.aiLife);
      expect(after.commanderDamage).toEqual(old.state.commanderDamage);
      expect(deadOn(before, after, 'playerBattlefield')).toEqual(old.deadPlayer);
      expect(deadOn(before, after, 'aiBattlefield')).toEqual(old.deadAi);
      expect(ledgerOf(after.logHistory)).toEqual(old.ledgerLines);
      // The whole log, and the whole state: the extraction is verbatim.
      expect(after.logHistory).toEqual(old.state.logHistory);
      const { lifeGainedThisTurn, ...legacyAfter } = after;
      expect(legacyAfter).toEqual(old.state);
      expect(lifeGainedThisTurn).toEqual(Object.fromEntries(['player', 'ai'].map(seat => [seat,
        after[`${seat}Life`] - before[`${seat}Life`] + after.lifeLostThisTurn[seat] - before.lifeLostThisTurn[seat]
      ])));
    });
  });

  it('the combats exercise what they say they do', () => {
    const by = Object.fromEntries(COMBATS.map(c => [c.name, resolveCombatDamage(c.state, { damageOrder: c.damageOrder || null }).steps[0].state]));
    expect(by['unblocked'].aiLife).toBe(38);
    expect(by['single block'].aiGraveyard.map(c => c.name)).toEqual(['Bear']);
    // The order named the Rat first: it dies, the Wall soaks the rest.
    expect(by['double block with a damage order'].aiGraveyard.map(c => c.name)).toEqual(['Rat']);
    // First strike kills the Bear before it strikes back.
    expect(by['first strike'].playerBattlefield.map(c => c.name)).toEqual(['Knight']);
    expect(by['first strike'].aiGraveyard.map(c => c.name)).toEqual(['Bear']);
    // Double strike: 2 + 2 kills the 3/3, which strikes back once for 3 — a trade; the unblocked one connects twice.
    expect(by['double strike'].playerGraveyard.map(c => c.name)).toEqual(['Duelist']);
    expect(by['double strike'].aiGraveyard.map(c => c.name)).toEqual(['Brute']);
    expect(by['double strike'].aiLife).toBe(38);
    expect(by['trample'].aiLife).toBe(37);
    // The AI's Vampire gains 3 from the Cleric, the Bat 1 from the face; the Cleric's 2 goes to the player.
    expect(by['lifelink both ways (the AI attacking)'].aiLife).toBe(44);
    expect(by['lifelink both ways (the AI attacking)'].playerLife).toBe(41);
    expect(by['deathtouch'].aiGraveyard.map(c => c.name)).toEqual(['Colossus']);
    expect(by['a commander hit'].commanderDamage.ai).toEqual({ player_cmd_k: 21 });
    expect(by['a walker hit'].aiLife).toBe(40);
    expect(by['a walker hit'].aiBattlefield[0].counters.loyalty).toBe(1);
    expect(by['indestructible'].aiBattlefield.map(c => c.name)).toEqual(['Darksteel Myr']);
    expect(by['menace, two blockers'].aiGraveyard.map(c => c.name).sort()).toEqual(['Rat', 'Squire']);
  });
});
