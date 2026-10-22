// src/services/aiTurnSkip.js — which AI decision windows the table answers
// WITHOUT asking the seat's model (0.51.0, the AI pass-through).
//
// Measured on debug captures of real games, most model calls came back as a
// bare pass: 50 of 80 actor-purpose calls in one four-seat pod (349k of 556k
// input tokens), 249 of 269 in an earlier duel. Two shapes carried the waste,
// and this module states the rule for each as a pure function of the seat's
// VIEW (engine/mirror.js: the deciding seat is `ai`), so Tabletop only reads
// the answer:
//
//   its OWN turn — a main phase or a declare-attackers step in which the
//     seat has nothing to do (`idleWindowSkip`). The predicate is
//     engine/turnIdle.js; the practice actor runs behind it as a shadow,
//     and a window the predicate calls idle but the actor would act in is
//     a 'gap' — recorded, and asked as before;
//   a RESPONSE window that does not concern it (`responseWindowRelevant`,
//     the 'llm-relevant' response policy): nothing aims at it or would
//     sweep its board, it holds no answer to the stack, it is not attacked,
//     and the end step is not the one before its own turn. The practice
//     actor answers those windows, free.
//
// And the seat may say so itself: `{"type": "PASS_PHASE", "until":
// "endOfTurn"}` sits it out for the rest of the turn (`passThroughRecord` /
// `passThroughHonoured`) — re-armed when a card it did not hold reaches its
// hand, and overridden whenever the window threatens it
// (`windowThreatensSeat`).
//
// Nothing here reads a ref, a timer or the DOM; the component keeps the
// records (keyed by REAL seat, so no game-state field is added and the
// transposition never sees them) and passes in what it knows.
//
// 0.51.0 — the POKER FACE. A window answered here must not be told apart
// from one the model answered: not by the game log (a skipped pass and a
// model's pass write the same line), and — with the 'ai_poker_face' setting
// on, the default — not by how long the seat takes or whether it shows the
// thinking state. `publiclyCouldAct` says when there is anything to hide
// (a seat with no card in hand, no permanent and nothing it may cast
// elsewhere passes instantly in front of everyone, as a person would), and
// `pokerFaceDelay` draws the pause from the seat's own real decisions.
//
// 0.51.0 — fix pass 2: what a pause is drawn from is a real decision's MODEL
// part — the time the thinking state is up beyond the fixed beats both paths
// wait alike (the response pre-delay before it, the own-turn stagger inside
// it) — so a seat's own-turn and response decisions pool into one latency
// (`pokerFaceHistory`: its own kind, its other kind, then the seats running
// the same model), and no ceiling a real ask can exceed is put on a pause.

import { isSpellObject } from '../engine/stops';
import { stackTargetsOf } from '../engine/stackTargets';
import { attackersAimedAt } from '../engine/attackers';
import { normalizeStep, nextTurnOf, extraTurnTag, COMBAT_STEPS } from '../engine/phases';
import { respondableOptions } from '../engine/priority';
import { fixedSpellTargetSpec, triggerTargetSpec, graveyardCastOption } from '../engine/abilities';
import { zoneKey, allOf } from '../engine/seats';
import { commandersInZone } from '../engine/commandZone';
import { seatPlayAvailable } from '../engine/turnIdle';
import { generateDummyActions, sweepTakes } from './dummyAi';
import { MANA_COLORS } from './rules';

/** The seat's own turn-based windows — the three the phase automation asks the model in. */
const IDLE_STEPS = ['main1', 'declareAttackers', 'main2'];

/**
 * The turn a pass-through belongs to: the round, the extra turn if any, and
 * the active seat (a round's turns share `turnNumber`).
 */
export const turnKeyOf = (state) => `${state?.turnNumber ?? 0}${extraTurnTag(state)}:${state?.activePlayer ?? ''}`;

/**
 * One response window, for the per-window ask cap: the seat, the turn (with
 * the active seat — a seat attacked in three combats of one round is asked in
 * three windows), the step and the stack's ids. The string the cap has keyed
 * on since the round-3 pods, moved here unchanged.
 */
export const responseWindowKey = (state, seat) =>
  `${seat}:${state?.turnNumber}${extraTurnTag(state)}:${state?.activePlayer}:${state?.currentPhase}:${(state?.stack || []).map(i => i.instanceId).join(',')}`;

/**
 * 0.51.0 fix pass — is a RESPONSE run still answering the window `state`
 * shows `seat`? `run` is the table's run token (`{ gen, responseSeat,
 * windowKey }`, taken when the run starts): it names this seat, belongs to
 * this board generation, and the window — turn, step, stack — is the one it
 * started in. The priority loop neither asks nor passes for the seat while
 * this holds; the moment the run's own cast changes the stack (and an
 * opponent's cast trigger can land on top of it in the same commit) the
 * window is a new one and the loop treats it as such.
 */
export const responseRunHolds = (run, state, seat, gen) =>
  !!run && !!seat && run.responseSeat === seat && run.gen === gen && run.windowKey === responseWindowKey(state, seat);

/**
 * Own-turn idle skip. `{ kind: 'idle', reason }` when the seat — `ai` in its
 * view, the active seat, an empty stack, in a main phase or its declare-
 * attackers step — has nothing to do; `{ kind: 'gap', practice }` when the
 * predicate says idle and the practice actor still acts (a hole in the
 * predicate: the caller asks as before and records it); null otherwise.
 */
export const idleWindowSkip = (view) => {
  const step = normalizeStep(view?.currentPhase);
  if (view?.activePlayer !== 'ai' || (view?.stack || []).length > 0 || !IDLE_STEPS.includes(step)) return null;
  if (seatPlayAvailable(view, 'ai')) return null;
  let acts;
  try {
    acts = ((generateDummyActions(view) || {}).actions || []).filter(Boolean);
  } catch {
    return null;   // a shadow that cannot run proves nothing: ask as before
  }
  if (acts.some(a => a.type !== 'PASS_PHASE')) return { kind: 'gap', practice: acts.map(a => a.type) };
  return { kind: 'idle', reason: step === 'declareAttackers' ? 'nothing can attack' : 'no land, spell or ability to use' };
};

/**
 * Does this window THREATEN `seat`? 'attacked' — a combat step, empty stack,
 * a creature aimed at it; 'targeted' — the top object (not its own) aims at
 * the seat, a permanent it controls, a card in one of its zones or one of its
 * stack objects; 'sweeper' — the top object is a spell whose wipe would take
 * one of its permanents (the practice actor's own planner, `sweepTakes`).
 * Null otherwise. An attack trigger on the stack while attacked is not a
 * threat of its own (its target, if any, is).
 *
 * 0.51.0 fix pass — 'attacked' also holds with an opponent's object on top
 * when that object is a SPELL (the combat trick, the removal on a blocker,
 * the flash blocker's answer — Giant Growth on the creature attacking it)
 * or aims at a creature attacking the seat. It used to need an empty stack,
 * so the most important combat window went to the practice actor the
 * moment anything was cast in it.
 */
export const windowThreatensSeat = (view, seat = 'ai') => {
  const stack = view?.stack || [];
  const top = stack[stack.length - 1];
  const attackers = COMBAT_STEPS.includes(normalizeStep(view?.currentPhase)) ? attackersAimedAt(view, seat) : [];
  if (!top) return attackers.length > 0 ? 'attacked' : null;
  if (top.controller === seat) return null;
  const targets = stackTargetsOf(top, view);
  if (targets.some(t => t.seat === seat || t.id === seat)) return 'targeted';
  if (isSpellObject(top)) {
    let takes;
    try {
      takes = sweepTakes(view, top.card.originalCard || top.card, top.controller);
    } catch {
      takes = null;   // a spell the planner cannot read is not evidence of a sweep
    }
    if ((takes || []).some(plan => (plan.takes || []).some(t => t.side === seat))) return 'sweeper';
  }
  if (attackers.length > 0 && (isSpellObject(top) || targets.some(t => attackers.some(a => a.instanceId === t.id)))) return 'attacked';
  return null;
};

// A card or ability that answers an object ON THE STACK: a counter, a copy,
// a redirect, a "target … spell" of any kind. Read on the printed text, one
// sentence at a time.
const STACK_ANSWER_RE = /\b(?:counter|copy) target\b|\btarget [^.]*?\bspells?\b|\bchange the targets? of\b/i;

// Does `text` (or a stack target spec) answer `top`? A "counter target spell"
// cannot touch a triggered or an activated ability, so an ability on top
// needs an answer that names abilities (Stifle, Lithoform Engine).
const answersTop = (text, stackSpec, top) => {
  if (!stackSpec && !STACK_ANSWER_RE.test(text)) return false;
  return isSpellObject(top) || /\babilit(?:y|ies)\b/i.test(text);
};

/**
 * The 'llm-relevant' response policy's question: is this response window
 * worth the seat's model? True when it threatens the seat
 * (`windowThreatensSeat`); with an empty stack, at the end step only when
 * the NEXT turn is the seat's (always, at two seats; in a pod the one end
 * step the human's 'last' stop policy also waits at), and in any other
 * window the table opens (the seat attacked, its own ninjutsu window);
 * never on the seat's own object; otherwise only when it holds an answer to
 * the top object — a spell or an instant-speed ability that counters,
 * copies or redirects it. Everything else is answered by the practice actor
 * (`generateDummyResponse`), which still counters, redirects and kills
 * attackers in the shapes it knows.
 */
export const responseWindowRelevant = (view, seat = 'ai') => {
  if (windowThreatensSeat(view, seat)) return true;
  const stack = view?.stack || [];
  const top = stack[stack.length - 1];
  if (!top) {
    if (normalizeStep(view?.currentPhase) === 'end') return nextTurnOf(view)?.activePlayer === seat;
    return true;
  }
  if (top.controller === seat) return false;
  const { spells, abilities } = respondableOptions(view, seat);
  // EDHREC cluster 521 — Commit's spell-or-permanent target is a stack answer too.
  if (spells.some(({ card }) => { const fixed = fixedSpellTargetSpec(card, view, seat); return answersTop(String(card?.rulesText || ''), fixed?.zone === 'stack' || !!fixed?.spells, top); })) return true;
  return abilities.some(({ ability }) =>
    answersTop(String(ability?.raw || ability?.effectText || ''), triggerTargetSpec(ability)?.zone === 'stack', top));
};

/**
 * A model-chosen pass-through (`{"type": "PASS_PHASE", "until":
 * "endOfTurn"}`): the turn it was chosen in, the table generation (a dev
 * load retires it), and the seat's hand as it stood — read from the REAL
 * state with the real seat, so no id is transposed between views.
 */
export const passThroughRecord = (state, seat, gen) => ({
  turnKey: turnKeyOf(state), gen,
  handIds: (state?.[zoneKey(seat, 'Hand')] || []).map(c => c.instanceId)
});

/**
 * Does the record still stand? Same generation, same turn, and no card in
 * the seat's hand it did not hold when it chose to sit out — a card drawn
 * or returned since re-arms its decisions (a combat-damage draw trigger can
 * hand it a play for its second main phase).
 */
export const passThroughHonoured = (record, state, seat, gen) =>
  !!record && record.gen === gen && record.turnKey === turnKeyOf(state) &&
  (state?.[zoneKey(seat, 'Hand')] || []).every(c => record.handIds.includes(c.instanceId));

/** 0.51.0 — the poker face setting's localStorage key ('false' turns it off; anything else, or nothing, is on). */
export const POKER_FACE_KEY = 'ai_poker_face';

/** The stored setting, read: ON by default — only the string 'false' turns it off. */
export const pokerFaceFrom = (stored) => stored !== 'false';

/** How many real decision durations a seat keeps per kind. */
export const POKER_FACE_HISTORY = 12;
/**
 * 0.51.0 — fix pass 2: the SANITY ceiling on a drawn pause, and nothing
 * lower. The old 8 s cap was itself the tell: a reasoning or local model's
 * real asks run 20–100 s (gemini.js: a 60 s first request, a 180 s roomy
 * retry, and a custom backend's 180 s window), so any think over the cap
 * could only have been a real one. A pause is drawn from the seat's real
 * latencies and capped at 1.1× the longest of them (`pokerFaceDelay`); this
 * is the longest a real ask can hold the table at all (the first request
 * plus the roomy retry), so it can never bind on a value a real ask reached.
 */
export const POKER_FACE_SANITY_MS = 240_000;
/** A drawn pause never exceeds the longest real latency it was drawn from by more than this. */
export const POKER_FACE_STRETCH = 1.1;

/**
 * 0.51.0 — could `seat` act in a priority window, as far as ANYONE at the
 * table can tell? True with a card in hand, a commander in the command zone,
 * a permanent, mana floating, or a card it may cast from a graveyard or from
 * exile (a graveyard route — flashback, escape, retrace, disturb, aftermath,
 * its own permission — or a cast permission stamped for the seat, a
 * foretold card included). Every read is public: hand SIZE, not contents;
 * the face-down card is counted by its stamp, never by its name. A seat
 * this calls false has visibly nothing, so its instant pass hides nothing;
 * anything this misses only costs the pause (the safe direction).
 * The REAL state and seat (no view needed: nothing here is the seat's own).
 *
 * 0.51.0 — fix pass 2: ANY permanent, tapped or not. A tapped-out seat with
 * an empty hand can still hold a play nobody else can see — a face-down
 * manifested Ornithopter it may turn up for {0}, a library-top permission
 * (Mystic Forge, Future Sight) over a top only it has looked at — so "every
 * permanent tapped" was an answer that depended on the hidden card: the seat
 * was asked (and paused) exactly when that card offered a play.
 */
export const publiclyCouldAct = (state, seat) => {
  if (!state || !seat) return false;
  if ((state[zoneKey(seat, 'Hand')] || []).length > 0) return true;
  if (commandersInZone(state[zoneKey(seat, 'CommandZone')]).length > 0) return true;
  if ((state[zoneKey(seat, 'Battlefield')] || []).some(Boolean)) return true;
  const pool = state[zoneKey(seat, 'ManaPool')] || {};
  if (MANA_COLORS.some(color => Number(pool[color]) > 0)) return true;
  const permitted = (c) => !!c?.castPermission && (c.castPermission.by === seat || !!c.castPermission.sharedSource);
  if (allOf(state, 'Exile').some(permitted)) return true;
  return (state[zoneKey(seat, 'Graveyard')] || []).some(c => {
    if (permitted(c)) return true;
    try { return !!graveyardCastOption(c, state, seat); } catch { return true; }   // unreadable: assume it could
  });
};

/** A seat's history of real decision durations for one kind, with `ms` added (the last POKER_FACE_HISTORY kept). */
export const withThinkTime = (history, ms) => (Number.isFinite(ms) && ms >= 0
  ? [...(history || []), Math.round(ms)].slice(-POKER_FACE_HISTORY)
  : (history || []));

const durationsOf = (list) => (Array.isArray(list) ? list : []).filter(ms => Number.isFinite(ms) && ms >= 0);

/**
 * 0.51.0 — fix pass 2: the real latencies a pause of `kind` for `seat` is
 * drawn from. `thinkTimes` is `{ [seat]: { turn: [ms…], response: [ms…] } }`,
 * each entry a real decision's MODEL part (the fixed beats excluded — the
 * caller adds them back), so the two kinds are one unit. The first that is
 * not empty: the seat's own `kind`; its other kind; then every seat in
 * `peers` (the seats running the same provider and model) for `kind`, then
 * for the other kind. Empty when nothing real has been seen at the table:
 * the caller then falls back (`pokerFaceFallback`). Before this a seat's
 * first response windows drew 1.5–4.5 s while its own-turn asks already
 * took twenty, and the first real response stood out at once.
 */
export const pokerFaceHistory = (thinkTimes, seat, kind, peers = []) => {
  const other = kind === 'turn' ? 'response' : 'turn';
  const of = (s, k) => durationsOf((thinkTimes || {})[s]?.[k]);
  const others = (Array.isArray(peers) ? peers : []).filter(p => p && p !== seat);
  for (const list of [of(seat, kind), of(seat, other), others.flatMap(p => of(p, kind)), others.flatMap(p => of(p, other))]) {
    if (list.length > 0) return list;
  }
  return [];
};

/**
 * 0.51.0 — the model latencies a seat's first pauses of a match draw from.
 * Within a match the table's own real decisions are the history; before the
 * first of them, a guessed range would stand out against the model's real
 * pace, so the real latencies are also kept across matches, per provider,
 * model and endpoint, in this browser's storage (nothing leaves the machine).
 */
export const LATENCY_BANK_KEY = 'ai_model_latency_v1';
export const LATENCY_BANK_SIZE = 24;
const bankOf = (storage) => {
  try { const all = JSON.parse(storage?.getItem?.(LATENCY_BANK_KEY) || '{}'); return all && typeof all === 'object' && !Array.isArray(all) ? all : {}; } catch { return {}; }
};
export const readLatencyBank = (storage, modelKey) => durationsOf(bankOf(storage)[modelKey]);
export const writeLatencyBank = (storage, modelKey, ms) => {
  if (!modelKey || !Number.isFinite(ms) || ms < 0) return;
  const all = bankOf(storage);
  all[modelKey] = [...durationsOf(all[modelKey]), Math.round(ms)].slice(-LATENCY_BANK_SIZE);
  try { storage?.setItem?.(LATENCY_BANK_KEY, JSON.stringify(all)); } catch { /* storage blocked: the match's own history still serves */ }
};

/**
 * The pause when no real decision has been seen yet: what the seat's real
 * path waits with the thinking state up (`realWait` — the decision stagger
 * on its own turn; nothing in a response window, whose pre-delay the caller
 * already waits as an asked window does), plus, for a seat whose decisions a
 * MODEL makes, a model's latency drawn uniformly from 1.5–4.5 s.
 */
export const pokerFaceFallback = ({ model = false, realWait = 0 } = {}, rand = Math.random) =>
  Math.max(0, realWait) + (model ? 1500 + rand() * 3000 : 0);

/**
 * How long a skipped window holds the thinking state: a random entry of the
 * real latencies (`pokerFaceHistory`), jittered ±15%, or `fallback` with
 * none yet. `rand` is injected for tests.
 *
 * 0.51.0 — fix pass 2: no low ceiling. A draw is capped only at 1.1× the
 * longest entry it was drawn from (a pause is never longer than anything the
 * seat was seen to take, give or take its own jitter) and at the sanity
 * ceiling (`POKER_FACE_SANITY_MS`), so the whole real distribution — its
 * slow tail and its retries included — is what the fakes reproduce.
 */
export const pokerFaceDelay = (history, fallback, rand = Math.random) => {
  const real = durationsOf(history);
  if (real.length === 0) return Math.round(Math.min(POKER_FACE_SANITY_MS, Math.max(0, Number(fallback) || 0)));
  const ms = real[Math.min(real.length - 1, Math.floor(rand() * real.length))] * (0.85 + rand() * 0.3);
  const cap = Math.min(POKER_FACE_SANITY_MS, Math.max(...real) * POKER_FACE_STRETCH);
  return Math.round(Math.min(cap, Math.max(0, ms)));
};
