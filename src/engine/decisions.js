// The decision channel (0.4.3 Z1).
//
// A *request* is the engine saying "I cannot answer this by myself." The
// contract has existed since 0.2.x — `engine/effects.js` entries return
// `{ mutations?, requests? }` and `resolution.js` hands a request up to the
// component layer — and by v0.4.2 five request types were live: `search`,
// `fetchSearch`, `graveyardPick`, `modal` and `brainstorm`.
//
// Two things were missing from it, and 0.4.3 is scoped from them:
//
//   1. A request had no AUDIENCE. Every one was implicitly addressed to the
//      resolving spell's controller, because until now every one was. Path to
//      Exile says "ITS CONTROLLER may search THEIR library", which addresses
//      whoever controlled the creature that just got exiled — and that can be
//      either side, since Pathing your own creature to ramp is a real play.
//
//   2. The AI's answer was hardcoded per request type inside `resolution.js`.
//      `resolveAiSearch` is a good policy and the right idea; it is also a
//      bespoke function, so a sixth request type could not reuse any of it and
//      every new decision would need its own copy of the plumbing.
//
// This module owns both halves: who is being asked, and what the AI answers.
//
// ---------------------------------------------------------------------------
// The rule this channel is built on, stated before anything uses it
// ---------------------------------------------------------------------------
//
// **A request that cannot be addressed or cannot be answered must decline the
// WHOLE clause, and that must be distinguishable from "answered, and the
// answer was to do nothing."**
//
// This is 0.3.3 U4's known-false-conditional lesson in a new place. Zero
// mutations reads as "fall through to the enactor" at every rung in this
// engine — so a request that quietly produced nothing would hand the clause to
// the LLM, which does not know a decision was made and would cheerfully do the
// thing the player just declined. `declined()` and `unanswerable()` below are
// the two outcomes, and they are not the same outcome.

/**
 * The side a `who` tag addresses, or null when it cannot be determined.
 *
 * `targetController` is the only tag that needs to look anything up, and the
 * lookup is deliberately the same one `toMutations` has used since 0.3.4 V3 —
 * extracted here rather than reimplemented, because two functions that mean
 * the same thing drift and the drift is a bug (architecture rule 10's
 * corollary, learned on the priority loop).
 *
 * Returning null is a real answer: it means "there is no such player", and
 * every caller must treat it as a refusal rather than defaulting to the
 * controller. Creating Swan Song's Bird for the wrong side is the failure this
 * guards, and handing an opponent's search to the caster is the same shape.
 */
export const audienceFor = (who, { controller = 'player', state = null, targetId = null, sourceCard = null } = {}) => {
  const opponent = controller === 'player' ? 'ai' : 'player';
  if (!who || who === 'you' || who === 'each' || who === 'target') return controller;
  if (who === 'opponent') return opponent;
  if (who === 'player' || who === 'ai') return who;
  if (who !== 'targetController') return controller;

  if (!state) return null;
  const stack = state.stack || [];
  let target = targetId
    ? stack.find(s => s.instanceId === targetId || s.card?.instanceId === targetId)
    : null;

  // 0.4.2 Y9 — a REMOVAL spell's "its controller" is the controller of the
  // destroyed PERMANENT, which sits on a battlefield, not on the stack. Only
  // looking at the stack (0.3.4 V3's counter-rider case) dropped Pongify's Ape
  // and Stroke of Midnight's Human entirely.
  if (!target && targetId) {
    if ((state.playerBattlefield || []).some(c => c.instanceId === targetId)) return 'player';
    if ((state.aiBattlefield || []).some(c => c.instanceId === targetId)) return 'ai';
    // 0.4.3 Z1 — and by the time an exile RIDER has been applied, the
    // permanent is no longer on either battlefield. Exile and the graveyards
    // are checked last so a card that is still in play always wins.
    const gone = [
      ...(state.exile || []), ...(state.playerExile || []), ...(state.aiExile || []),
      ...(state.playerGraveyard || []), ...(state.aiGraveyard || [])
    ].find(c => c?.instanceId === targetId);
    if (gone) return gone.controller || gone.owner || null;
  }

  if (!target) {
    // No explicit target: the spell beneath this one, which is still on the
    // stack at this point because resolution pops after mutations are built.
    const beneath = stack.filter(s => s.card?.instanceId !== sourceCard?.instanceId);
    target = beneath[beneath.length - 1] || null;
  }
  return target ? target.controller : null;
};

// ---------------------------------------------------------------------------
// AI policies
// ---------------------------------------------------------------------------
//
// The AI has no modals, so when a request is addressed to it, it is answered
// here. Every policy is DETERMINISTIC and never calls a model: a decision that
// varies run to run makes a reported bug unreproducible, and this engine is
// verified by driving scripted games.
//
// A policy returns an ANSWER — a plain object the requesting rung knows how to
// apply — or `null`, meaning "I have no answer", which per the rule at the top
// of this file must decline the whole clause rather than produce nothing.

const POLICIES = new Map();

/** Register the AI's answer for a request type. One policy per type. */
export const registerAiPolicy = (type, fn) => {
  POLICIES.set(type, fn);
};

/** The AI's policy for a request type, or null if it has none. */
export const aiPolicyFor = (type) => POLICIES.get(type) || null;

/**
 * Ask the AI a request. Returns `{ answered: true, answer }` or
 * `{ answered: false }` — never a bare null, so a caller cannot mistake "the
 * AI has no policy for this" for "the AI answered with nothing", which are
 * the two outcomes this whole module exists to keep apart.
 */
export const askAi = (request, args) => {
  const policy = aiPolicyFor(request?.type);
  if (!policy) return { answered: false };
  const answer = policy(request, args);
  if (answer === null || answer === undefined) return { answered: false };
  return { answered: true, answer };
};
