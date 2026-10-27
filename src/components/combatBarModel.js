// The combat bar (0.51.0): the one row between the lanes in every combat
// step — whose attack it is, what is happening, and ONE primary action.
//
// Reported: the attack phase needed streamlining. It was a two-column
// dashboard about 120px tall ("Active Combat Arena" / "Combat Operations")
// that pushed the lanes down at every combat and offered every control in
// every step: "AI Declare Blockers" on the human's turn in all five steps
// (pressed before the declaration it stamped the AI's blocks as declared for
// the whole combat, so the AI never blocked), "Pass to Damage" while the
// human's marked attackers were still undeclared (a pass, so the marks were
// dropped and nobody attacked), and the sandbox's "AI Attack All" / "Clear AI
// Attackers" on every AI turn of a rules-enforced game, both hard-coded to
// the `ai` seat.
//
// The model answers one question per step: what can the human usefully do
// right now? With the rules on that is at most a handful of buttons, the
// primary one last (Space presses it — TableHotkeys.jsx). A control that
// would only be refused is not drawn. Sandbox keeps the whole toolbox.
//
// Pure: the state and a few presentation facts in, a description out.
// CombatBar.jsx draws it; Tabletop maps an action's `key` to its handler.
// The labels and ids the headless drivers press are kept exactly: 'Confirm
// Blocks', 'Pass to Damage', 'Resolve Damage & Clash', 'AI Declare
// Blockers', 'Band (n)', and the ids btn-confirm-attackers, btn-attack-all,
// btn-band-attackers and btn-attack-retarget.

import { zoneKey, seatIsHuman, seatIsAi, humanSeat, liveSeats, labelFor } from '../engine/seats';
import { normalizeStep, declarationPending, COMBAT_STEPS } from '../engine/phases';
import { viableAttackers, proposedAttackers, proposedBandCandidates, attackersAimedAt } from '../engine/attackers';
import { blockWindowOf } from '../services/tableSeats';
import { blockChooserFor } from '../engine/blockingControl';
import { CONFIRM_BLOCKS_FIRST } from '../engine/declarationWindow';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const BAND_TITLE = 'Any creatures with banding, and up to one without, attack as a band: blocked as a group, and you divide the blockers\' damage among them.';

/**
 * The bar for `state`, seen from `viewer` (the human's chair; null when
 * nobody human is playing — an AI in the chair, or the human eliminated).
 *
 * Options: `sandbox` (rules off), `armedBlockerId` (the creature waiting for
 * its attacker to be clicked), `retarget` ({ seat } while a pod declaration
 * is sending every mark at one remembered seat), `thinkingSeat` (the seat the
 * table is waiting on, for the hint), `walking` (this step will move on by
 * itself — Tabletop's automatic combat step, nothing stopping the human —
 * so no pass is offered to press), and `shortOf` / `possessiveOf` (how a
 * seat is named: Tabletop passes the persona names and "you" / "Your").
 *
 * Returns `{ step, stepKey, tone, title, hint, actions, primaryKey,
 * waitSeat, slim }`:
 *   tone      'attack' (the viewer's attack), 'defend' (aimed at the
 *             viewer), 'watch' (somebody else's fight) or 'sandbox'
 *   actions   [{ key, id?, label, kind: 'primary'|'secondary'|'quiet',
 *             seat?, title?, stallOnly? }] — `stallOnly` actions are drawn
 *             only once the automatic step they stand in for looks stuck
 *   primaryKey  the action Space presses, or null
 *   waitSeat  the AI seat whose blockers the table is waiting for
 *   stepKey   names this step of this combat (turn, combat number, step),
 *             so a stall timer restarts when any of them changes
 *   slim      nothing to press (styling only — the bar keeps its height)
 */
export const combatBarModel = (state, {
  sandbox = false, viewer = humanSeat(state), armedBlockerId = null, retarget = null,
  thinkingSeat = null, walking = false, shortOf = labelFor, possessiveOf = (seat) => `${shortOf(seat)}'s`
} = {}) => {
  const step = normalizeStep(state?.currentPhase);
  if (!state || !COMBAT_STEPS.includes(step)) {
    return { step, stepKey: null, tone: 'watch', title: '', hint: '', actions: [], primaryKey: null, waitSeat: null, slim: true };
  }
  const active = state.activePlayer;
  const pod = liveSeats(state).length > 2;
  const win = blockWindowOf(state);
  const field = (seat) => state[zoneKey(seat, 'Battlefield')] || [];
  const attackers = field(active).filter(c => c.attacking);
  const stepKey = `${state.turnNumber}:${state.combatOrdinal || 0}:${step}`;
  // §0.4 M21 — the defenders are named only when a third seat makes "who is
  // being attacked" a question.
  const arrow = pod && win.attacked.length ? ` → ${win.attacked.map(shortOf).join(', ')}` : '';
  const title = `${active === viewer ? 'Your attack' : `${possessiveOf(active)} attack`}${arrow}`;
  const iHold = !!viewer && state.priorityPlayer === viewer;
  const actions = [];
  const push = (action) => actions.push(action);
  let hint;   // every branch below says something
  let tone = 'watch';
  let primaryKey = null;
  let waitSeat = null;

  if (sandbox) {
    // Sandbox: the whole toolbox, in any step and in any order — the
    // handlers skip their step checks there.
    tone = 'sandbox';
    hint = 'Sandbox — declare, block and resolve in any order.';
    if (viewer && active === viewer) {
      const marked = proposedAttackers(state, viewer).length;
      push({ key: 'confirmAttackers', id: 'btn-confirm-attackers', label: marked ? `Attack (${marked})` : 'No attacks', seat: viewer, kind: 'secondary',
        title: marked ? `Declare the ${plural(marked, 'marked creature')} as attackers.` : 'Declare no attackers.' });
      const band = proposedBandCandidates(state, viewer);
      if (band.ids.length > 1 && !band.problem) push({ key: 'band', id: 'btn-band-attackers', label: `Band (${band.ids.length})`, seat: viewer, kind: 'secondary', title: BAND_TITLE });
      push({ key: 'attackAll', id: 'btn-attack-all', label: 'Attack with all', seat: viewer, kind: 'secondary', title: 'Declare every creature that can attack, now.' });
      if (field(viewer).some(c => c.proposedAttack || c.attacking)) push({ key: 'clearMarks', label: 'Clear attackers', seat: viewer, kind: 'quiet', title: 'Unmark every marked creature, and take back any declared attacker (sandbox).' });
      if (retarget) push({ key: 'retarget', id: 'btn-attack-retarget', label: 'Change target', kind: 'quiet', title: `Marks are going at ${shortOf(retarget.seat)} — ask again for the next one.` });
      if (marked && step === 'declareAttackers') primaryKey = 'confirmAttackers';
    } else if (seatIsAi(state, active)) {
      // The ACTIVE seat — at a pod `ai2` or `ai3` just as well as `ai`.
      push({ key: 'aiAttackAll', label: 'AI Attack All', seat: active, kind: 'secondary', title: `Declare every creature ${shortOf(active)} can attack with (sandbox).` });
      push({ key: 'aiClearAttackers', label: 'Clear AI Attackers', seat: active, kind: 'quiet', title: `Take back ${possessiveOf(active)} attackers (sandbox).` });
    }
    if (active === viewer || (win.pendingSeat && seatIsAi(state, win.pendingSeat))) {
      push({ key: 'aiBlocks', label: 'AI Declare Blockers', kind: 'secondary', title: 'Let the defending AI declare its blockers now.' });
    }
    push({ key: 'resolveDamage', label: 'Resolve Damage & Clash', kind: 'secondary', title: 'Deal combat damage now (sandbox).' });
    // Space resolves damage only when there is a fight to resolve; in an
    // empty combat it moves the step on like the ribbon does.
    const anyAttacking = liveSeats(state).some(seat => field(seat).some(c => c.attacking));
    if (!primaryKey && anyAttacking) primaryKey = 'resolveDamage';
    if (primaryKey) actions.find(a => a.key === primaryKey).kind = 'primary';
    return { step, stepKey, tone, title, hint, actions, primaryKey, waitSeat: null, slim: false };
  }

  const pending = win.pendingSeat;
  // CR 509.1a — the defenders declare in APNAP order; while an AI seat's turn
  // to declare is open, the automatic declaration owns it and the human waits.
  if (step === 'declareBlockers' && pending && !seatIsHuman(state, pending)) waitSeat = pending;
  // 0.51.0 — a step that walks itself offers nothing to press: the beginning
  // of combat with no stop drew "To attackers [Space]" for the 350 ms before
  // the walk, then the primary became "No attacks", so a Space aimed at the
  // first label declared no attackers.
  const pass = (label, title) => {
    if (!iHold || walking) return;
    push({ key: 'pass', label, kind: 'primary', title: title || 'Pass priority — the step ends when everyone passes in succession.' });
    primaryKey = 'pass';
  };
  const passToDamage = () => {
    if (!iHold || walking) return;
    push({ key: 'passToDamage', label: 'Pass to Damage', kind: 'primary', title: 'Pass priority — when everyone passes, combat damage is dealt.' });
    primaryKey = 'passToDamage';
  };
  const holderHint = () => (state.priorityPlayer && !iHold
    ? `${shortOf(state.priorityPlayer)} ${thinkingSeat === state.priorityPlayer ? 'is considering a response…' : 'has priority.'}`
    : '');
  // The hint stays put (rather than naming the priority holder) while it is
  // about the viewer's own decision, or says more than "X has priority".
  let keepHint = false;

  if (!viewer) {
    hint = attackers.length ? `${possessiveOf(active)} attack is under way.` : 'Combat.';
  } else if (active === viewer) {
    tone = 'attack';
    if (step === 'beginCombat') {
      hint = 'Beginning of combat — the last moment to crew or animate before attackers are declared.';
      pass('To attackers', 'Move on to the declare attackers step.');
    } else if (step === 'declareAttackers' && declarationPending(state, viewer)) {
      // CR 508.1 — the declaration is ONE action: the marked set, confirmed.
      // With nothing marked it is "no attackers", which is also a declaration.
      keepHint = true;
      const marked = proposedAttackers(state, viewer).length;
      const viable = viableAttackers(state, viewer);
      hint = marked
        ? `${plural(marked, 'attacker')} marked — double-click a creature to add or remove it. Nothing taps until you attack.`
        : 'Double-click a creature (or click it → Attack) to mark it. Nothing taps until you attack.';
      push({ key: 'confirmAttackers', id: 'btn-confirm-attackers', label: marked ? `Attack (${marked})` : 'No attacks', seat: viewer, kind: 'primary',
        title: marked ? `Declare the ${plural(marked, 'marked creature')} as attackers — they tap and attack triggers fire.` : 'Declare no attackers this combat.' });
      primaryKey = 'confirmAttackers';
      // Declares at once (and asks one bulk target question at a pod).
      if (viable.some(c => !c.proposedAttack)) push({ key: 'attackAll', id: 'btn-attack-all', label: `Attack with all (${viable.length})`, seat: viewer, kind: 'secondary', title: 'Declare every creature that can attack, now.' });
      const band = proposedBandCandidates(state, viewer);
      if (band.ids.length > 1 && !band.problem) push({ key: 'band', id: 'btn-band-attackers', label: `Band (${band.ids.length})`, seat: viewer, kind: 'secondary', title: BAND_TITLE });
      // One mark is undone on the card itself; Clear is for many.
      if (marked >= 2) push({ key: 'clearMarks', label: `Clear (${marked})`, seat: viewer, kind: 'quiet', title: 'Unmark every marked creature.' });
      if (retarget) push({ key: 'retarget', id: 'btn-attack-retarget', label: 'Change target', kind: 'quiet', title: `Marks are going at ${shortOf(retarget.seat)} — ask again for the next one.` });
    } else if (step === 'declareAttackers') {
      hint = attackers.length
        ? `${plural(attackers.length, 'attacker')} declared — cast instants now, or move on to blocks.`
        : 'No attackers this combat.';
      pass(attackers.length ? 'To blocks' : 'End combat');
    } else if (step === 'declareBlockers') {
      if (waitSeat) hint = `Waiting for ${shortOf(waitSeat)} to declare blockers…`;
      else {
        const blocked = attackers.filter(c => (c.blockedBy || []).length).length;
        hint = `${blocked} of ${plural(attackers.length, 'attacker')} blocked — last chance for tricks before damage.`;
        passToDamage();
      }
    } else if (step === 'combatDamage') {
      if (state.pendingCombatDamage) { hint = 'First-strike damage dealt — regular damage next.'; passToDamage(); }
      else { hint = 'Combat damage dealt.'; pass('End combat'); }
    } else {
      hint = 'End of combat.';
      pass('To Main 2', 'Move on to your second main phase.');
    }
  } else {
    const aimedAtMe = attackersAimedAt(state, viewer);
    tone = aimedAtMe.length ? 'defend' : 'watch';
    if (!state.attackersDeclared && !attackers.length) {
      hint = `${shortOf(active)} is choosing attackers…`;
      keepHint = true;
      pass('Pass');
    } else if (step === 'declareBlockers' && pending === viewer) {
      // Your window: Confirm Blocks whoever chooses — when another player
      // chooses your blockers (Master Warcraft) the press hands them the pick.
      keepHint = true;
      const chooser = blockChooserFor(state, viewer);
      const assigned = field(viewer).filter(c => c.blocking).length;
      const armed = armedBlockerId ? field(viewer).find(c => c.instanceId === armedBlockerId) : null;
      hint = chooser !== viewer ? `${shortOf(chooser)} chooses your blockers.`
        : armed ? `"${armed.name}" is ready — click the attacker it blocks (Esc cancels).`
          : `Double-click a creature (or click it → Block…), then click the attacker. ${plural(assigned, 'blocker')} assigned.`;
      push({ key: 'confirmBlocks', label: 'Confirm Blocks', seat: viewer, kind: 'primary', title: 'Lock in your blocks so the rest of the table can declare.' });
      primaryKey = 'confirmBlocks';
    } else if (waitSeat) {
      hint = `Waiting for ${shortOf(waitSeat)} to declare blockers…`;
    } else if (!aimedAtMe.length) {
      // §6.3 — at a pod the attack may be aimed at somebody else entirely,
      // and telling you to block it would be telling you to break CR 509.1a.
      hint = win.attacked.length
        ? `${shortOf(active)} attacks ${win.attacked.map(shortOf).join(', ')} — nothing is aimed at you.`
        : `${shortOf(active)} attacks with nothing.`;
      keepHint = true;
      if (step === 'declareBlockers') passToDamage(); else pass('Pass');
    } else if (step === 'declareBlockers') {
      const blocked = aimedAtMe.filter(c => (c.blockedBy || []).length).length;
      hint = `You block ${blocked} of ${plural(aimedAtMe.length, 'attacker')} — last chance for tricks before damage.`;
      passToDamage();
    } else if (step === 'combatDamage' && state.pendingCombatDamage) {
      hint = 'First-strike damage dealt — regular damage next.';
      passToDamage();
    } else {
      // Play report 2026-10-27 — the declare attackers step is the last
      // window to answer an attacker before blocks (CR 508.2). The hint used
      // to name the attack and nothing else, and the reported game cast its
      // Swords to Plowshares one step later, before blocks, which the table
      // can only hold until the blocks are confirmed.
      hint = step === 'declareAttackers'
        ? `${shortOf(active)} attacks you with ${plural(aimedAtMe.length, 'creature')} — answer an attacker now, or pass to blocks.`
        : `${shortOf(active)} attacks you with ${plural(aimedAtMe.length, 'creature')}.`;
      pass('Pass');
    }
  }
  if (viewer && !iHold && !keepHint && !waitSeat) hint = holderHint() || hint;
  if (waitSeat) {
    // The automatic declaration's escape hatch: drawn only after a stall
    // (CombatBar's timer), never on screen in every step as it used to be.
    push({ key: 'aiBlocks', label: 'AI Declare Blockers', seat: waitSeat, kind: 'quiet', stallOnly: true,
      title: `Declare ${possessiveOf(waitSeat)} blockers now — only if the table looks stuck.` });
  }
  return { step, stepKey, tone, title, hint, actions, primaryKey, waitSeat, slim: !actions.some(a => !a.stallOnly) && !waitSeat };
};

/**
 * Play report 2026-10-27 — the declaration the table is waiting on while a
 * stack hides the bar: the viewer's own "Confirm Blocks" action, or null.
 *
 * CR 509.1 — the blocks are the declare blockers step's turn-based action,
 * and Tabletop's priority loop holds every pass until each defender has
 * declared ('waiting for blocker declarations'), so an object that reached
 * the stack first (an instant cast before blocks, a trigger from an earlier
 * defender's blocking cost, a save resumed there) resolves only AFTER this
 * press. The reported game: Swords to Plowshares on the attacker before
 * blocks, the stack panel drawn in place of the bar, and the one control
 * that closes the window nowhere on screen. Every pass was refused, the table
 * waited forever, and Undo could not get back past it. The stack panel draws
 * this in place of its two passes, and Space presses it (`tableSpaceOf`).
 *
 * Null in sandbox (its bar never offers confirmBlocks) and while an AI
 * seat's declaration is open (`waitSeat`: the automatic declaration owns it).
 */
export const owedDeclarationOf = (bar) =>
  (bar?.primaryKey === 'confirmBlocks' ? bar.actions.find(a => a.key === 'confirmBlocks') || null : null);

/**
 * Play report 2026-10-27 — the human seat that owes its OWN block
 * declaration right now (declare blockers, its window open in APNAP order,
 * and it chooses its own blockers), or null. The loop's gate holds on any
 * open window; this is the part of it only the human's press can end. A
 * window whose blockers another player chooses (Master Warcraft) is closed
 * by the automatic declaration, as an AI seat's is.
 */
export const owedBlocksSeatOf = (state) => {
  if (!state || normalizeStep(state.currentPhase) !== 'declareBlockers') return null;
  const seat = blockWindowOf(state).pendingSeat;
  return seat && seatIsHuman(state, seat) && blockChooserFor(state, seat) === seat ? seat : null;
};

/**
 * Play report 2026-10-27 — what a pass pressed during an open block window
 * is told, or null when no window is open. The window holds every pass, the
 * human's too, and the press used to vanish without a word: the reported
 * game logged nine "passes until the stack resolves" with nothing resolving,
 * while the table waited on a Confirm Blocks the stack panel had hidden.
 * Null for the human's own window in sandbox, whose bar has no Confirm
 * Blocks to point at; an AI window in sandbox names the button that
 * declares it, because the automatic declaration is off there and a
 * "Waiting for…" would never end. The human's text is the cast refusal's
 * own first sentence (engine/declarationWindow.js `CONFIRM_BLOCKS_FIRST`).
 */
export const blockWaitNoticeOf = (state, { sandbox = false, shortOf = labelFor } = {}) => {
  if (!state || normalizeStep(state.currentPhase) !== 'declareBlockers') return null;
  const pending = blockWindowOf(state).pendingSeat;
  if (!pending) return null;
  if (!seatIsHuman(state, pending)) return sandbox
    ? `${shortOf(pending)} has not declared blockers — press AI Declare Blockers to declare them.`
    : `Waiting for ${shortOf(pending)} to declare blockers.`;
  const chooser = blockChooserFor(state, pending);
  if (chooser !== pending) return `Waiting for ${shortOf(chooser)} to choose your blockers.`;
  if (sandbox) return null;
  return (state.stack || []).length > 0
    ? `${CONFIRM_BLOCKS_FIRST} The stack resolves once every defender has declared.`
    : CONFIRM_BLOCKS_FIRST;
};

/**
 * 0.51.0 — the "Attack with all" declaration: every creature `side` could
 * declare (`viable`, by default `viableAttackers`), each mark keeping what it
 * was aimed at and the band it was put in. The bar draws "Band (n)" and
 * "Attack with all (n)" side by side, and the bulk declaration built its
 * entries without `band`, so a band formed with the Band button was dropped
 * without a word — the engine reads bands only from the entries
 * (`proposedDeclarationEntries` has the same rule for the confirm paths).
 */
export const attackAllEntries = (state, side, viable = viableAttackers(state, side)) =>
  viable.map(c => ({
    cardId: c.instanceId, walkerId: c.proposedWalkerId, defender: c.proposedDefender,
    ...(c.proposedBandId ? { band: c.proposedBandId } : {})
  }));

/**
 * 0.51.0 — what Space does at the table (TableHotkeys.jsx), for the live
 * HUMAN seat and nobody else: the bar's primary while the bar is on screen
 * with an empty stack; under a stack (the stack panel replaces the bar), the
 * declaration the stack waits on (`owedDeclarationOf`), which the stack
 * panel draws in place of its passes; else the ribbon's main button — Next
 * Step / Pass Priority, which passes for the `player` chair — on that seat's
 * turn or while it holds priority, else nothing. An AI in the chair (the
 * AI-vs-AI mirror) is never passed for, nor declared for. `bar` is this
 * state's combatBarModel, null outside combat.
 *
 * Returns `{ key, action }` or null: `action` is the bar's action, null for
 * the ribbon's pass; `key` names what Space does right now (this combat's
 * step and the action), so the keyboard holds a press that lands just after
 * it changed, and the press checks that the live state still agrees with
 * what was drawn.
 *
 * 0.51.0 — with a stack, the pass's key also names the TOP OF THE STACK and
 * whether the human holds priority (`next:<top id>:1`). It was the bare
 * `next` whatever had just landed, so an opponent's Giant Growth or
 * counterspell arriving — or priority coming back to you over it after the
 * AI's think — never armed the hold, and a Space pressed that instant passed
 * on a spell nobody had seen, while a stack arriving in combat did arm it
 * ('pass' → 'next'). Now each of those is a new key, held for SETTLE_MS like
 * any other change. An empty stack keeps the plain `next`, so walking your
 * own turn's steps with Space is as quick as it was.
 *
 * Play report 2026-10-27 — the owed Confirm Blocks under a stack names the
 * top of the stack too (`confirmBlocks:<top id>`). It is the same action as
 * the bar's, so a spell landing over the open window would otherwise move
 * the press from the bar to the stack panel without arming the hold, and a
 * Space meant as "pass, let my spell resolve" would lock in the blocks.
 */
export const tableSpaceOf = (state, bar = null) => {
  const human = humanSeat(state);
  if (!state || !human) return null;
  const where = bar?.stepKey ? `${bar.stepKey}:` : '';
  const stack = state.stack || [];
  const topId = stack.length ? stack[stack.length - 1]?.instanceId ?? stack.length : null;
  const owed = stack.length ? owedDeclarationOf(bar) : null;
  if (owed) return { key: `${where}${owed.key}:${topId}`, action: owed };
  const primary = bar && !stack.length ? bar.actions.find(a => a.key === bar.primaryKey) || null : null;
  if (primary) return { key: `${where}${primary.key}`, action: primary };
  if (human === 'player' && (state.activePlayer === 'player' || state.priorityPlayer === 'player')) {
    const top = stack.length ? `:${topId}:${state.priorityPlayer === 'player' ? 1 : 0}` : '';
    return { key: `${where}next${top}`, action: null };
  }
  return null;
};

/**
 * 0.51.0 — the combat bar's box (CombatBar.jsx, `[data-cm-combat-bar]`) in
 * viewport px, or null when no bar is up. The board's line layers
 * (BlockAssignmentLines, AttackLines) sit above the board and cut it out of
 * themselves (`BarHoleMask`), so no arrow strikes through the bar's text.
 * Reads the DOM: call it from a measurement, never during render.
 */
export const combatBarHole = () => {
  const bar = typeof document === 'undefined' ? null : document.querySelector('[data-cm-combat-bar]');
  if (!bar) return null;
  const r = bar.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
};
