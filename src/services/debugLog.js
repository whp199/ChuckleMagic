// Debug capture. 0.4.0.
//
// The reason this exists: two real bugs in 0.4.0 were reported from games
// against a live model that could not be reproduced in Practice Mode, and
// diagnosing them meant asking the player to read their own console. Priority
// in particular is invisible — a deliberate stop and a deadlock look
// identical from the board.
//
// When capture is on, this records a rolling window of everything needed to
// reconstruct a stuck game: state transitions, priority-loop decisions, AI
// requests and responses, and errors. `save()` writes it to disk through the
// Electron bridge (or downloads it in a browser).
//
// It NEVER records the API key. Config is recorded as provider + model only.
//
// SEATS (the four-seat series, step 1C). The `{player, ai}` maps below are the
// shape every capture ever saved has, and they stay exactly that. A table with
// more than two seats adds ONE block, `seats: { ai2: {…}, ai3: {…} }`, for the
// extra seats only — an old `latest.json` reads as before, and a two-seat
// capture never carries the key.

import { DEFAULT_ORDER, seatsOf, zoneKey, isEliminated } from '../engine/seats';

const MAX_ENTRIES = 4000;

let enabled = false;
let entries = [];
let startedAt = null;
let recordedGameLog = [];

export const isDebugCapture = () => enabled;

export const setDebugCapture = (on) => {
  enabled = !!on;
  localStorage.setItem('debug_capture', String(enabled));
  if (enabled) {
    entries = [];
    recordedGameLog = [];
    startedAt = new Date().toISOString();
    record('session', { message: 'capture started' });
  }
};

/** Restores the toggle across reloads — a bug you have to reproduce twice is worse. */
export const initDebugCapture = () => {
  enabled = localStorage.getItem('debug_capture') === 'true';
  if (enabled && !startedAt) {
    startedAt = new Date().toISOString();
    record('session', { message: 'capture resumed after reload' });
  }
  return enabled;
};

/**
 * Append one entry. Cheap and non-throwing: a recorder that can break the game
 * it is recording is worse than no recorder.
 */
export const record = (kind, payload) => {
  if (!enabled) return;
  try {
    entries.push({ t: Date.now(), kind, ...payload });
    if (entries.length > MAX_ENTRIES) entries.splice(0, entries.length - MAX_ENTRIES);
  } catch { /* never let logging break play */ }
};

// The recorder outlives a Tabletop remount. Keep its history cursor here too,
// so resuming the same match cannot flood the rolling window with old lines.
// A loaded/rewound history is explicitly marked before recording its new tail.
export const recordGameLogs = logs => {
  if(!enabled||!Array.isArray(logs))return;
  let common=0;
  while(common<logs.length&&common<recordedGameLog.length&&logs[common]===recordedGameLog[common])common++;
  if(common<recordedGameLog.length)record('session',{message:'game log history changed',previousLength:recordedGameLog.length,commonPrefix:common});
  for(let i=common;i<logs.length;i++)record('log',{line:logs[i],logIndex:i});
  recordedGameLog=logs.slice();
};

const names = (zone) => (zone || []).map(c => c?.name).filter(Boolean);

/** Only the non-zero pips, so an empty pool costs one character rather than six. */
const poolOf = (pool) => {
  if (!pool) return null;
  const out = {};
  Object.entries(pool).forEach(([k, v]) => { if (v) out[k] = v; });
  return out;
};

/** The seats beyond the default two, in turn order — empty at a two-seat table. */
const extraSeatsOf = (s) => seatsOf(s).filter(seat => !DEFAULT_ORDER.includes(seat));

const boardOf = (field) => (field || []).map(c => `${c.name}${c.tapped ? ' (T)' : ''}`);

/** A compact, serialisable view of the game state — not the whole board. */
export const summarizeState = (s) => {
  if (!s) return null;
  const extra = extraSeatsOf(s);
  return {
    turn: s.turnNumber,
    phase: s.currentPhase,
    active: s.activePlayer,
    priority: s.priorityPlayer,
    passed: s.passedInSuccession,
    holding: !!s.holdingPriority,
    searching: !!s.isSearchingLibrary,
    brainstorming: !!s.isBrainstorming,
    mulligan: !!s.mulliganPhase,
    gameOver: s.gameOver || null,
    life: { player: s.playerLife, ai: s.aiLife },
    counts: {
      pHand: (s.playerHand || []).length, aiHand: (s.aiHand || []).length,
      pField: (s.playerBattlefield || []).length, aiField: (s.aiBattlefield || []).length,
      pGrave: (s.playerGraveyard || []).length, aiGrave: (s.aiGraveyard || []).length,
      pLib: (s.playerLibrary || []).length, aiLib: (s.aiLibrary || []).length
    },
    // 0.4.4 — hand, graveyard and mana by NAME. Counts alone were not enough
    // to diagnose two real reports: Emry was blocked on cost and the log could
    // only show the battlefield, so the floating mana had to be inferred from
    // a "taps X and floats" line; and Cemetery Tampering's "twenty or more
    // cards in your graveyard" condition was uncheckable against `pGrave: 0`.
    // Still names only, and still not the library — see `recordDecks`.
    mana: { player: poolOf(s.playerManaPool), ai: poolOf(s.aiManaPool) },
    hand: { player: names(s.playerHand), ai: names(s.aiHand) },
    graveyard: { player: names(s.playerGraveyard), ai: names(s.aiGraveyard) },
    stack: (s.stack || []).map(i => ({
      ...(i.instanceId ? { instanceId: i.instanceId } : {}),
      ...(i.card?.instanceId ? { cardId: i.card.instanceId } : {}),
      name: i.card?.name, controller: i.controller,
      isAbility: !!(i.isAbility || i.card?.isAbility),
      isTrigger: !!(i.isTrigger || i.card?.isTrigger),
      countered: !!i.countered, target: i.targetCardId || null,
      ...(i.targetCardIds?.length ? { targets: i.targetCardIds } : {})
    })),
    ...(s.delayedMana?.length ? { delayedMana: s.delayedMana.map(r => ({ ...r })) } : {}),
    ...(s.delayedRebound?.length ? { delayedRebound: s.delayedRebound.map(r => ({ ...r })) } : {}),
    // The board, by name only — enough to see a card vanish without dumping
    // every field of every card.
    board: {
      player: boardOf(s.playerBattlefield),
      ai: boardOf(s.aiBattlefield)
    },
    // The extra seats of a pod, the same names-only view per seat. Absent at
    // a two-seat table, so every existing capture and reader is untouched.
    ...(extra.length > 0 ? {
      seats: Object.fromEntries(extra.map(seat => [seat, {
        life: s[zoneKey(seat, 'Life')],
        hand: names(s[zoneKey(seat, 'Hand')]),
        board: boardOf(s[zoneKey(seat, 'Battlefield')]),
        graveyard: names(s[zoneKey(seat, 'Graveyard')]),
        mana: poolOf(s[zoneKey(seat, 'ManaPool')]),
        eliminated: isEliminated(s, seat)
      }]))
    } : {})
  };
};

/**
 * The decklists, recorded ONCE rather than per entry (0.4.4).
 *
 * A capture is a rolling window of up to 4000 entries; putting 100-card lists
 * in each state summary would swamp the file for information that does not
 * change. Called when capture starts and when a game begins, so a log saved
 * mid-game still says what was in the decks.
 */
export const recordDecks = (s) => {
  if (!enabled || !s) return;
  record('decks', {
    player: {
      library: names(s.playerLibrary),
      commander: s.playerCommandZone?.commander?.name || null
    },
    ai: {
      library: names(s.aiLibrary),
      commander: s.aiCommandZone?.commander?.name || null
    },
    ...(extraSeatsOf(s).length > 0 ? {
      seats: Object.fromEntries(extraSeatsOf(s).map(seat => [seat, {
        library: names(s[zoneKey(seat, 'Library')]),
        commander: s[zoneKey(seat, 'CommandZone')]?.commander?.name || null
      }]))
    } : {})
  });
};

export const snapshot = (extra = {}) => ({
  app: 'ChuckleMagic',
  version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'unknown',
  startedAt,
  savedAt: new Date().toISOString(),
  userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
  ...extra,
  entries
});

/**
 * Write the capture out. Electron writes to disk and returns the path;
 * a browser falls back to a download. Returns { ok, path }.
 */
export const save = async (extra = {}) => {
  const blobText = JSON.stringify(snapshot(extra), null, 2);

  if (typeof window !== 'undefined' && window.chuckleNative?.writeDebugLog) {
    const res = await window.chuckleNative.writeDebugLog(blobText);
    if (res?.ok) record('session', { message: `saved to ${res.path}` });
    return res;
  }

  try {
    const blob = new Blob([blobText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chucklemagic-debug-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    return { ok: true, path: `your Downloads folder (${a.download})` };
  } catch (err) {
    return { ok: false, error: err.message };
  }
};
