// The mirror — a game state seen from the other chair (0.8.0 S2).
//
// Everything that decides FOR the AI reads the `ai*` half of the state and
// writes `ai` into controllers, owners and stamps: the practice actor
// (`generateDummyActions`), the prompt builder, the validator, the executor.
// Two seats' worth of that code exists only for one side. Rather than teach
// it a side parameter (~800 lines in the executor alone, and a validator that
// says "the AI's hand" in every refusal), an AI in the PLAYER's seat is served
// by swapping the state: mirror, let the AI machinery act as "ai", mirror
// back. The swap is total — every per-side key, every side-valued field on
// every card and stack item, the id prefixes ownership falls back on — and it
// is its own inverse, which is what the test pins: mirror(mirror(s)) equals s.
//
// What is deliberately NOT swapped: `logHistory` (text; the prompt builder is
// handed a swapped view separately), `opponentId` (a persona name), and any
// field whose value is not exactly one of the side tokens.

const SIDE_PREFIXES = [
  'Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library', 'Life', 'ManaPool',
  'CommandZone', 'MulliganState', 'MulliganCount', 'DeckedOut', 'StartLife',
  'DeckList', 'CmdInstance', 'CommanderCard', 'Lib',
  // 0.8.4 S18 — phasing's holding zones.
  'PhasedOut'
];
const TOP_KEY_MAP = (() => {
  const m = {};
  SIDE_PREFIXES.forEach(p => { m[`player${p}`] = `ai${p}`; m[`ai${p}`] = `player${p}`; });
  return m;
})();

// Top-level maps keyed by side: { player: …, ai: … }.
const SIDE_KEYED_MAPS = new Set([
  'commanderDamage', 'lifeLostThisTurn', 'damageToPlayersThisTurn', 'spellsCastThisTurn',
  'extraLandDrops', 'seats', 'startingLife',
  // 0.8.4 S18 — a player's protection from everything / locked life total.
  'playerProtection'
]);

// Fields whose VALUE names a side, anywhere in the tree.
const SIDE_VALUE_KEYS = new Set([
  'owner', 'controller', 'side', 'by', 'subjectController', 'attachedToPlayer', 'sourceSide',
  'activePlayer', 'priorityPlayer', 'target', 'tokensFor', 'from', 'duringTurnOf', 'who',
  'thenController', 'affected', 'castBy', 'enchantedPlayer', 'defender', 'attacker',
  // 0.8.4 S18 — which battlefield a phased-out permanent returns to; who won.
  'phasedOutFrom', 'winner', 'loser', 'all'
]);

const SWAP_VALUE = { player: 'ai', ai: 'player', Player: 'AI', AI: 'Player', PLAYER: 'AI' };

const swapId = (id) => {
  if (typeof id !== 'string') return id;
  if (id.startsWith('player_')) return `ai_${id.slice(7)}`;
  if (id.startsWith('ai_')) return `player_${id.slice(3)}`;
  return id;
};

// Every string anywhere in the tree passes through `swapId`: only strings that
// BEGIN with a side prefix change, and nothing but an instance id does (card
// names, rules text and log lines never start with `player_` or `ai_`). That
// covers id-valued fields (`attachedTo`, `blocking`, an action's `cardId`),
// id lists (`blockedBy`, `cardIds`) and id-KEYED maps (commander damage per
// commander, once-per-turn stamps) without a list of field names to forget.
const swapNode = (node, key = null, depth = 0) => {
  if (typeof node === 'string') {
    if (SIDE_VALUE_KEYS.has(key) && SWAP_VALUE[node]) return SWAP_VALUE[node];
    return swapId(node);
  }
  if (Array.isArray(node)) return node.map(v => swapNode(v, key, depth + 1));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (depth === 0 && TOP_KEY_MAP[k]) { out[TOP_KEY_MAP[k]] = swapNode(v, k, depth + 1); continue; }
      if (depth === 0 && SIDE_KEYED_MAPS.has(k) && v && typeof v === 'object' && !Array.isArray(v)) {
        const m = {};
        for (const [side, val] of Object.entries(v)) m[SWAP_VALUE[side] || side] = swapNode(val, side, depth + 1);
        out[k] = m;
        continue;
      }
      out[swapId(k)] = swapNode(v, k, depth + 1);
    }
    return out;
  }
  return node;
};

/** The same game, seen from the other seat. Its own inverse. */
export const mirrorState = (state) => (state ? swapNode(state, null, 0) : state);

/** An AI action decided on the mirror, translated back for the real state. */
export const mirrorAction = (action) => swapNode(action, null, 1);

/**
 * A log line as the other seat would read it — PLAYER and AI swapped — for a
 * prompt built on the mirror. Text only; never written back to the state.
 */
export const mirrorLogLine = (line) => String(line || '')
  .replace(/\bPLAYER\b/g, '@@A@@').replace(/\bAI\b/g, 'PLAYER').replace(/@@A@@/g, 'AI')
  .replace(/\bthe player\b/gi, '@@B@@').replace(/\bthe AI\b/g, 'the player').replace(/@@B@@/g, 'the AI');
