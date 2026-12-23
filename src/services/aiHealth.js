// 0.7.16 — WHAT WENT WRONG WITH THE AI BACKEND, AND WHAT TO TELL THE PLAYER.
//
// Reported: "my appimage tried to connect to an instance of LM-Studio that was
// not running. Rather than warn me, it simply did not play the game." The
// attached capture holds nine actor failures and one chat failure, every one
// `TypeError: Failed to fetch`, and the game log for each reads in full:
//
//     "AI entering MAIN1 Phase."
//     "AI passes priority."
//
// Four turns against an opponent with no brain, and nothing said so.
//
// THE CLASSES BELOW ARE MEASURED, NOT ASSUMED. Probed in the real Chromium the
// app runs in, against a closed port, a bad hostname and an aborted request:
//
//   closed port  -> TypeError "Failed to fetch", cause null
//   bad DNS      -> TypeError "Failed to fetch", cause null   <- IDENTICAL
//   CORS refusal -> TypeError "Failed to fetch"  (by spec; the fetch rejects
//                   opaquely so the page cannot tell why)
//   aborted      -> AbortError "signal is aborted without reason"
//
// So "the server is not running" is NOT distinguishable from "the hostname is
// wrong" or "the server refused the origin". Saying which one it is would be a
// confident guess, and this project has a rule about those. UNREACHABLE says
// what is true — the app could not reach the backend — and the copy leans on
// the CONFIG, which we do know, to name the likely cause.

import { readRefusal, REFUSAL } from './llmRequest';

export const AI_FAILURE = Object.freeze({
  UNREACHABLE: 'unreachable',
  TIMEOUT: 'timeout',
  AUTH: 'auth',
  NOT_FOUND: 'notFound',
  RATE_LIMIT: 'rateLimit',
  SERVER: 'server',
  // 0.101 — a 4xx is the provider saying no to what was SENT. Every one that
  // was not 401, 403, 404 or 429 used to be SERVER, whose copy told a player
  // with a refused request that the provider had failed and to try again.
  REJECTED: 'rejected',
  CREDIT: 'credit',
  TOO_LONG: 'tooLong',
  EMPTY: 'empty',
  // Faceoff 2026-09-17 — the model's own safety classifier declined the request.
  REFUSAL: 'refusal',
  MALFORMED: 'malformed',
  UNCONFIGURED: 'unconfigured',
  UNKNOWN: 'unknown',
});

/** The HTTP status a provider error message carries, or null. */
const statusOf = (message) => {
  const m = /returned status (\d{3})/i.exec(message);
  return m ? parseInt(m[1], 10) : null;
};

/** The class of a 4xx that its status alone does not settle, read from the body. */
const REJECTION = Object.freeze({
  [REFUSAL.KEY]: AI_FAILURE.AUTH,          // Google answers a bad key with a 400
  [REFUSAL.CREDIT]: AI_FAILURE.CREDIT,     // 402, or a 400 at Anthropic
  [REFUSAL.MODEL]: AI_FAILURE.NOT_FOUND,   // OpenRouter answers an unknown id with a 400
  [REFUSAL.TOO_LONG]: AI_FAILURE.TOO_LONG
});

/**
 * Which class of failure is this?
 *
 * Reads the ERROR, never the provider — an OpenAI-compatible 401 and a Gemini
 * 401 are the same problem with the same fix, and a per-provider table would
 * rot the moment a fourth backend is added.
 */
export const classifyAiFailure = (error) => {
  const message = String(error?.message || error || '');
  const name = String(error?.name || '');

  if (/No AI provider configured/i.test(message)) return AI_FAILURE.UNCONFIGURED;

  // STATUS FIRST, and the order is the fix. A message carrying an HTTP status
  // came from a server that ANSWERED, so it can never be "unreachable" — but
  // the status line is followed by up to 300 characters of provider BODY, and a
  // body is attacker-shaped text. Measured: a 502 whose body reads "Failed to
  // fetch upstream" classified as UNREACHABLE and would have told the player
  // their local server was probably not running. That is worse than saying
  // nothing, which is the thing this module exists to stop.
  const status = statusOf(message);
  if (status !== null) {
    if (status === 401 || status === 403) return AI_FAILURE.AUTH;
    if (status === 404) return AI_FAILURE.NOT_FOUND;
    // The body is read only now, when the status has said whose fault it is,
    // and only to choose between fixed sentences. It is never shown.
    const refusal = status < 500 ? readRefusal(status, error?.body ?? message).kind : null;
    // OpenAI answers an empty balance with a 429, and waiting does not fill it.
    if (status === 429) return refusal === REFUSAL.CREDIT ? AI_FAILURE.CREDIT : AI_FAILURE.RATE_LIMIT;
    if (status === 408) return AI_FAILURE.TIMEOUT;
    if (status >= 400 && status < 500) return REJECTION[refusal] || AI_FAILURE.REJECTED;
    return AI_FAILURE.SERVER;
  }

  // llmFetch converts an AbortError into this sentence; the bare AbortError can
  // still arrive from a caller that aborts its own request.
  if (/timed out after/i.test(message) || name === 'AbortError') return AI_FAILURE.TIMEOUT;
  // The one class the page cannot see inside. Chromium words it "Failed to
  // fetch"; other engines differ, so the name is matched too.
  if (/failed to fetch|networkerror|load failed/i.test(message) ||
      (name === 'TypeError' && /fetch/i.test(message))) return AI_FAILURE.UNREACHABLE;

  // Before EMPTY: a refusal also comes back without content.
  if (/declined the request|content filter/i.test(message)) return AI_FAILURE.REFUSAL;
  if (/empty response/i.test(message)) return AI_FAILURE.EMPTY;
  // V8 words a JSON failure at least five ways depending on where it gave up,
  // and `robustJsonParse` lets them through verbatim. Matching only
  // "unexpected token" sent the rest to UNKNOWN, whose copy tells the player to
  // go read the log — for a failure we can name precisely. A reply that was cut
  // off fails in more ways still ("Unterminated string", "Expected ':'"), and
  // every one of them is a SyntaxError.
  if (name === 'SyntaxError' || /missing a valid|missing a "|could not parse|unexpected token|unexpected end of json|expected property name|expected double-quoted|is not valid json|no json found|none of a known type/i.test(message)) {
    return AI_FAILURE.MALFORMED;
  }
  return AI_FAILURE.UNKNOWN;
};

/** Is the configured backend on this machine? Decides the likeliest cause. */
const isLocal = (config) => {
  const url = String(config?.baseUrl || '');
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)\b/i.test(url);
};

/**
 * The host of the configured endpoint, for a message that names WHERE we tried.
 * Origin only — a base URL can carry a query string, and some providers put a
 * key in one. Never returns a path, a query, or credentials.
 */
export const endpointLabel = (config) => {
  if (!config) return null;
  if (config.provider === 'gemini') return 'Google Gemini';
  const raw = String(config.baseUrl || '');
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.port ? `${u.hostname}:${u.port}` : u.hostname;
  } catch { return null; }
};

/**
 * Player-facing copy. ACTIONABLE and out of character, both deliberately.
 *
 * The old fallback said "My connection to the Aether seems to be flickering...
 * I shall pass my turn" IN THE OPPONENT'S VOICE, in the chat panel, de-duped
 * against the previous line. It was read as flavour, which is exactly what it
 * looks like. A failure notice must not be in the voice of a character.
 *
 * Never interpolates an error body, a URL path, a query string or a key.
 */
export const describeAiFailure = (kind, config) => {
  const where = endpointLabel(config);
  const local = isLocal(config);
  const custom = config?.provider === 'custom';
  switch (kind) {
    case AI_FAILURE.UNREACHABLE:
      return {
        title: `Can't reach the AI backend${where ? ` at ${where}` : ''}`,
        detail: local
          ? 'The local server is probably not running, or is not accepting requests from this app. Start it and check the port matches your setup.'
          : 'Check your internet connection and that the base URL in setup is correct.',
      };
    case AI_FAILURE.TIMEOUT:
      return {
        title: 'The AI backend timed out',
        detail: local
          ? 'The model took too long to answer. A large model on a cold start can exceed the limit — try a smaller one.'
          : 'The provider took too long to answer. It may be overloaded.',
      };
    case AI_FAILURE.AUTH:
      return { title: 'The AI backend rejected the API key', detail: 'Re-enter it in setup. The key may be wrong, expired, or out of credit.' };
    case AI_FAILURE.NOT_FOUND:
      return { title: 'The AI backend does not have that model', detail: `Check the model name${custom ? ' and the base URL' : ''} in setup${local ? ' — and that the model is actually loaded' : ''}.` };
    case AI_FAILURE.RATE_LIMIT:
      // 2026-09-19 — a free AI Studio key at a four-seat table: three AI
      // seats make ten-odd calls a round, a free key allows a handful a
      // minute, so the generic "wait a moment" was wrong about the fix.
      return {
        title: 'The AI backend is rate limiting',
        detail: config?.provider === 'gemini'
          ? 'Too many requests for this key. A free Gemini key allows only a few requests a minute, and three AI seats need more than that: enable billing on the key\'s project, or run Gemini through OpenRouter. Wait a moment, or switch provider.'
          : 'Too many requests. Wait a moment, or switch to a provider with more headroom.',
      };
    case AI_FAILURE.SERVER:
      return { title: 'The AI backend returned an error', detail: 'The provider failed on its side. Retrying may work.' };
    case AI_FAILURE.REJECTED:
      return {
        title: 'The AI provider refused the request',
        detail: `It answered, but it would not accept what the game sent, so trying again will not help. Check the model${custom ? ' and the base URL' : ''} in setup, then use Test Connection there.`
      };
    case AI_FAILURE.CREDIT:
      return { title: 'The AI provider refused the request over billing', detail: 'The account is out of credit or has reached its spending limit. Add credit or raise the limit with the provider, or choose another provider in setup.' };
    case AI_FAILURE.TOO_LONG:
      return {
        title: 'The game is too long for this model to read',
        detail: local
          ? 'The prompt did not fit the context length the model was loaded with. Raise it to 32,000 tokens or more in your local server, or load a model that allows it.'
          : 'The prompt did not fit the model\'s context window. Choose a model with a larger one in setup.'
      };
    case AI_FAILURE.EMPTY:
      return { title: 'The AI backend replied with nothing', detail: 'The model returned an empty completion. A reasoning-only reply does this; a different model usually fixes it.' };
    case AI_FAILURE.REFUSAL:
      return { title: 'The model declined to play the turn', detail: 'Its safety classifier refused the request outright (an answer, not an outage), so retrying will not help. The debug capture records the provider\'s reason. A different model for that seat fixes it.' };
    case AI_FAILURE.MALFORMED:
      return { title: "The AI's reply could not be read", detail: 'It was cut off, or it was not the JSON this game needs. A stronger model usually fixes it.' };
    case AI_FAILURE.UNCONFIGURED:
      return { title: 'No AI opponent is configured', detail: 'Open setup and connect a provider, or choose Practice Mode.' };
    default:
      return { title: 'The AI backend failed', detail: 'Test the connection in setup, or choose another model.' };
  }
};

/** One line for the GAME LOG — the surface a player scrolls back through. */
export const failureLogLine = (kind, config) => {
  const { title, detail } = describeAiFailure(kind, config);
  return `[AI OFFLINE] ${title}. ${detail}`;
};

// ---------------------------------------------------------------------------
// IS THE BACKEND DOWN, AND HAS THAT CHANGED?
//
// The failure is not one event. It is three actor calls per AI turn, for as
// long as the backend stays down — nine in the reported game. So the naive
// answers are both wrong: a notice per failure is spam, and a notice on the
// first failure only is missed if the player looked away.
//
// This is a pure reducer so it can be tested without the component. The suite
// never loads Tabletop.jsx and there is no DOM runner, so anything decided
// inside a React callback is untestable by construction — the decision lives
// here and the component only renders what it says.
//
// DOWN ON THE FIRST FAILURE, deliberately. Waiting for a second would keep the
// first turn silent, and the first turn is exactly what was reported. It is
// also not a hair trigger: `llmFetch` already retries once on a network
// failure, so a single transient blip never reaches this at all — by the time
// a failure arrives, two attempts have failed 2s apart.

export const freshAiHealth = () => ({ down: false, kind: null, announcedKind: null, failures: 0, strikes: 0, sinceTurn: null });

// 0.7.16 — the classes that need TWO consecutive strikes before the app calls
// the backend down.
//
// A TIMEOUT is not evidence of an outage on its own. `llmFetch` allows 60s, and
// a large local model on a COLD START can legitimately exceed that on its first
// request and be fine on the second — which is precisely the setup that
// reported this bug. Declaring "⚠ AI OFFLINE" against a working backend would
// be the same defect pointing the other way: a confident wrong answer.
//
// UNREACHABLE deliberately does NOT need two. A connection refused is already a
// second opinion: `llmFetch` retried it once, 2s apart, before this is reached.
const NEEDS_TWO_STRIKES = new Set([AI_FAILURE.TIMEOUT]);

/**
 * Fold a failure in. Returns the next health and what, if anything, changed —
 * `announce` is the only thing a caller should raise a toast for.
 *
 *   'wentDown'  first failure of an outage
 *   'changed'   still down, but for a DIFFERENT reason, so the fix is different
 *   null        still down for the same reason; log it, do not shout again
 */
export const aiFailed = (health, kind, turnNumber = null) => {
  const prev = health || freshAiHealth();
  // Consecutive failures OF THE SAME CLASS. A different class restarts the
  // count, because two unrelated one-off failures are not one problem.
  const strikes = prev.kind === kind ? (prev.strikes || 0) + 1 : 1;
  const enough = strikes >= (NEEDS_TWO_STRIKES.has(kind) ? 2 : 1);
  const down = prev.down || enough;
  const next = {
    down,
    kind,
    failures: prev.failures + 1,
    strikes,
    sinceTurn: down ? (prev.down ? prev.sinceTurn : turnNumber) : null,
  };
  // Still on its first strike of a two-strike class: counted, not announced.
  if (!down) return { health: { ...next, announcedKind: prev.announcedKind }, announce: null };
  if (!prev.down) return { health: { ...next, announcedKind: kind }, announce: 'wentDown' };
  // Already down for a DIFFERENT reason. Worth saying, because the fix changed.
  //
  // Compared against the last ANNOUNCED class, not the last SEEN one — a
  // two-strike class moves `kind` on its silent first strike, so comparing
  // against `prev.kind` swallowed the very change the second strike earns.
  // And `enough` must hold here too, or a booting server's one slow request
  // re-announces on top of a real outage.
  if (prev.announcedKind !== kind && enough) {
    return { health: { ...next, announcedKind: kind }, announce: 'changed' };
  }
  return { health: { ...next, announcedKind: prev.announcedKind }, announce: null };
};

/** Fold a success in. `announce: 'recovered'` only on the down -> up edge. */
export const aiSucceeded = (health) => {
  const prev = health || freshAiHealth();
  // ALWAYS clears, announces only on the edge. Returning `prev` untouched while
  // not-down looked harmless and was not: a first-strike TIMEOUT leaves
  // `strikes: 1` behind, so a single slow call an hour later would be strike 2
  // and declare an outage. Strikes are CONSECUTIVE failures; a success is what
  // makes them stop being consecutive.
  return { health: freshAiHealth(), announce: prev.down ? 'recovered' : null };
};

// ---------------------------------------------------------------------------
// The live holders. One per seat per session, so one model recovering cannot
// clear a different model’s outage. The two actor
// entry points (`queryGeminiAi` for the turn, `queryAiResponse` for a priority
// window) share the health for that seat.
//
// The REDUCER above is pure and separately tested; this is only the box it sits
// in, with an explicit reset so tests are not order-dependent.

const current = new Map();

export const getAiHealth = (seat = 'ai') => current.get(seat) || freshAiHealth();
export const resetAiHealth = () => { current.clear(); };

/** Classify, fold, and report. `announce` is non-null only on a transition. */
export const noteAiFailure = (error, turnNumber = null, seat = 'ai') => {
  const kind = classifyAiFailure(error);
  const { health, announce } = aiFailed(getAiHealth(seat), kind, turnNumber);
  current.set(seat, health);
  return { kind, health, announce };
};

/** Fold a success. `announce` is 'recovered' only on the down -> up edge. */
export const noteAiSuccess = (seat = 'ai') => {
  const { health, announce } = aiSucceeded(getAiHealth(seat));
  current.set(seat, health);
  return { health, announce };
};
