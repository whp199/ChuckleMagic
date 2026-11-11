import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChevronRight, Swords, Sparkles, AlertCircle, FastForward, Flag, CirclePause, MoreHorizontal, Settings, Palette, LogOut } from 'lucide-react';
import playerAvatar from '../assets/khan_chuckling.jpg';
import OpponentPortrait from './OpponentPortrait';
import { subscribeBoardPeek, boardPeekSnapshot } from './boardPeekStore';

import { RIBBON_GROUPS, groupOf, labelOf, isCombatStep, STOP_STEPS, stepGrantsPriority, normalizeStep } from '../engine/phases';
import { SPEED_LABELS } from '../services/pacing';

// 0.4.0 W1: combat is five steps now, but the ribbon stays SEVEN chips — the
// combat chip names whichever sub-step is current instead of splitting into
// five more. Eleven chips in a strip this size is noise, and it is how Arena
// presents the same model.
const PHASES = RIBBON_GROUPS;

// 5A (plan §10.7) — the three table speeds, slowest first, as the control
// offers them. The labels are the words the plan uses; the values are what
// `services/pacing.js` reads.
// Short labels, because the ribbon is already the widest strip on the screen
// and this control sits beside HOLD on every game: `1×` normal, `3×` brisk
// (a third of the wait), `⚡` instant. The titles say the words.
// 0.51.0 — the control lives in the ⋯ table menu now, unchanged.
// 0.51.0 — …and it says the multiplier AND the word (`1× normal`), the same
// labels Settings & Judge uses (services/pacing.js SPEED_LABELS): the menu
// read `1× / 3× / ⚡` where the settings read `normal / brisk / instant`. In
// the menu's room that means the buttons get their own row under the label.
const SPEED_TITLES = {
  normal: 'Table speed: normal — every AI transition at the pace a two-player game has always had.',
  brisk: 'Table speed: brisk — about a third of the wait between AI transitions (a round of three AI turns in 20–30 s).',
  instant: 'Table speed: instant — no waiting between AI transitions at all. The headless drivers run here.'
};

// 0.51.0 — the Stops panel's cell labels: ten steps in a row has to be
// short. Each cell's title is the full step name.
const STOP_SHORT = {
  upkeep: 'Upk', draw: 'Draw', main1: 'M1', beginCombat: 'Begin', declareAttackers: 'Atk',
  declareBlockers: 'Blk', combatDamage: 'Dmg', endCombat: 'EoC', main2: 'M2', end: 'End'
};

// 0.51.0 — anything that answers its own Escape and sits above the header.
const DIALOG_OPEN = '[role="dialog"], [aria-modal="true"], dialog[open], [data-cm-choice-overlay]';
// Whether a choice overlay (ChoiceOverlay.jsx) is open — a boolean, so the
// header re-renders only when one opens or the last one closes.
const choiceOverlayOpen = () => boardPeekSnapshot().open;

// 0.51.0 — a popover that closes on a mousedown outside `ref` or on Escape.
// The listener is on `document` in the capture phase so Escape closes the
// popover and goes no further: a table-wide Escape (the zone browser, the
// settings pop-out) must not fire underneath an open menu as well — unless a
// dialog is open, whose Escape it is: the popover closes and the key goes on.
// `setOpen` is a state setter, so the effect re-arms only when `open` moves.
function useDismiss(open, ref, setOpen) {
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (!document.querySelector(DIALOG_OPEN)) e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open, ref, setOpen]);
}

// Arena-style phase ribbon: compact horizontal step strip with a glowing
// current step, click-a-future-step to auto-pass to it, and a skip-to-end
// shortcut. Accent tints follow whoever holds the turn.
//
// 5A (plan §10.2) — the ribbon serves a pod: `opponent` is the ACTIVE seat's
// persona (Tabletop passes the record behind whichever AI seat holds the
// turn; at two seats that is the one opponent, as before), `passOrder` is the
// PASS-ORDER strip (one dot per live seat from the active seat, filled as each
// passes in succession — CR 117.4 made visible — the priority holder ringed,
// a thinking dot pulsing), `thinkingLine` the sentence under it, and
// `tableSpeed`/`onTableSpeed` the TABLE SPEED control. The strip and the
// sentence render only when the caller sends them (a pod).
//
// 0.51.0 — two additions, and one rule for the strip as a whole.
//   STOPS (Arena's two rows): on an opponent's turn a chip toggles the stop
//   for that step on every opponent's turn (the combat chip opens the Stops
//   panel, which holds both rows and is how an opponent's upkeep stop is set
//   during your own turn); an amber pip marks a step with a stop set, and the
//   "Your stop" pill under the turn counter says why the table is waiting
//   when one fires. The policy is engine/stops.js; the ribbon only shows it.
//   IT ALWAYS FITS: the strip used to overflow the board column — at 1366px
//   every turn control was off-screen, at 1600 "Next Step" was cut off under
//   the sidebar. The identity block and the turn controls keep their size,
//   the chips give way (container queries in index.css compact them), and the
//   rarely used controls — table speed, settings, appearance, leaving and
//   conceding — moved into the ⋯ table menu.
export default function PhaseTracker({
  currentPhase,
  activePlayer,
  playerProfile,
  turnNumber,
  // EDHREC cluster 122 — the turn in progress is an extra turn.
  extraTurn = false,
  // EDHREC cluster 542 — 'beginning' in an additional beginning phase's
  // steps, 'upkeep' in an additional upkeep step, else null; and the ribbon
  // groups the turn still holds ahead of the step in progress (null: the
  // printed order), which an additional phase or combat rearranges.
  additionalPhase = null,
  aheadGroups = null,
  // EDHREC cluster 534 — 'day' or 'night' once the game has one (CR 730).
  dayNight = null,
  onNextPhase,
  onJumpToPhase,
  onSkipToEnd,
  // 0.4.0 W3 — hold priority. Armed BEFORE casting, which is why it lives in
  // the always-visible ribbon rather than in the stack panel: by the time the
  // stack panel appears, the window you wanted to hold is already closing.
  holdingPriority = false,
  onToggleHoldPriority,
  // 0.4.0 — whether the PLAYER holds priority right now. On the opponent's
  // turn this button used to be flatly disabled, which meant a stop during
  // the AI's turn left the player holding priority with no way to pass it and
  // no other control on screen (the stack panel's Pass button only renders
  // with a non-empty stack). That deadlocked a real game. Whoever holds
  // priority must always be able to give it up.
  playerHasPriority = false,
  // 0.6.1 — whose face and colour the ribbon wears on the opponent's turn.
  opponent,
  // 0.6.2 — conceding. It lived at the bottom of the settings pop-out, three
  // clicks deep, which is the wrong place for the one control a player reaches
  // for when they have decided the game is over.
  // 0.51.0 — it is the last item of the ⋯ table menu: one click deeper than
  // the strip, never three, and no longer beside the buttons pressed every
  // turn. Tabletop's confirm still guards it.
  onScoop,
  // 0.51.0 — the rest of the ⋯ table menu: the judge & settings pop-out,
  // the appearance & profile dialog, and leaving the table (the match is
  // autosaved and offered as "Resume match" on the home screen).
  onOpenSettings = null,
  onOpenPreferences = null,
  onExitGame = null,
  // 5A — see the header.
  passOrder = null,
  thinkingLine = null,
  tableSpeed = null,
  onTableSpeed = null,
  speeds = ['normal', 'brisk', 'instant'],
  // 6A (PROJECT_STATE §3 item 32) — what the disabled button says while the
  // table waits on someone who is not the priority holder: Tabletop passes
  // 'Waiting for your blocks' while the human's blockers window is the open
  // one in a pod (`blockConfirmSeat`); null keeps 'AI Deciding...', the
  // duel's text, so the two-seat DOM is untouched.
  waitingLabel = null,
  // 0.51.0 — the stop rows: `{ mine, theirs }` (engine/stops.js `steps` and
  // `opponentSteps`), or null when they are not consulted (full control, or
  // auto-pass everything — `stopMode` says which). `onToggleStop(step, row)`
  // flips one, row 'mine' or 'theirs'. `stoppedAt` is `{ step, reason, hint }`
  // while one of the human's stops holds the table on an opponent's turn.
  stopRows = null,
  stopMode = 'auto',
  onToggleStop = null,
  stoppedAt = null
}) {
  // 5A — "the AI's turn" is any seat but the camera's: at two seats that is
  // exactly `activePlayer === 'ai'`, as it was; in a pod `ai2`/`ai3` used to
  // fall through to "Your Turn".
  const isAI = activePlayer !== 'player';
  const currentGroup = groupOf(currentPhase);
  const currentIndex = PHASES.findIndex(p => p.key === currentGroup);

  // 0.51.0 — the two popovers; at most one is open, and neither while a
  // choice overlay is: the question comes first. A choice that opens (an
  // AI's edict, a may-trigger, a mana payment) CLOSES them — left open, a
  // popover drew over the low dialogs, could not be dismissed during a board
  // peek (the click shield and the peek's Escape come first) and ate the
  // dialog's first Escape afterwards — and none opens while one is up.
  const [menuOpen, setMenuOpen] = useState(false);
  const [stopsOpen, setStopsOpen] = useState(false);
  const choiceOpen = useSyncExternalStore(subscribeBoardPeek, choiceOverlayOpen, choiceOverlayOpen);
  const showMenu = menuOpen && !choiceOpen;
  const showStops = stopsOpen && !choiceOpen;
  useEffect(() => subscribeBoardPeek(() => {
    if (choiceOverlayOpen()) { setMenuOpen(false); setStopsOpen(false); }
  }), []);
  const menuRef = useRef(null);
  const rootRef = useRef(null);
  useDismiss(showMenu, menuRef, setMenuOpen);
  // The Stops panel closes only on a click outside the WHOLE strip, so the
  // chips stay clickable beside it.
  useDismiss(showStops, rootRef, setStopsOpen);
  // Opened only while no choice is open, so one never pops up after it.
  const toggleMenu = () => { if (choiceOpen) return; setStopsOpen(false); setMenuOpen(v => !v); };
  const toggleStops = () => { if (choiceOpen) return; setMenuOpen(false); setStopsOpen(v => !v); };
  const openStops = () => { if (choiceOpen) return; setMenuOpen(false); setStopsOpen(true); };

  // Per-side accent, injected into the ribbon's CSS custom properties
  const ribbonVars = isAI
    ? {
        '--ribbon-accent': opponent.accent,
        '--ribbon-tint': `${opponent.accent}26`,
        '--ribbon-edge': `${opponent.accent}59`,
        '--ribbon-glow': `${opponent.accent}59`
      }
    : {
        '--ribbon-accent': '#38bdf8',
        '--ribbon-tint': 'rgba(56, 189, 248, 0.15)',
        '--ribbon-edge': 'rgba(56, 189, 248, 0.35)',
        '--ribbon-glow': 'rgba(56, 189, 248, 0.35)'
      };

  const canControl = !isAI; // player only steers their own turn
  const atEnd = currentPhase === 'end' || currentPhase === 'cleanup';
  const showPassOrder = Array.isArray(passOrder) && passOrder.length > 2;
  const stopRow = isAI ? 'theirs' : 'mine';
  const theirStopsSet = !!stopRows && STOP_STEPS.some(s => stopRows.theirs?.[s]);
  const stopsOffLine = stopMode === 'full'
    ? 'Full control is on — every window stops. Switch it off in Settings & Judge to pick steps.'
    : 'Auto-pass everything is on — no step stops.';
  const nowStep = normalizeStep(currentPhase);

  // The turn controls' quiet icon buttons (⋯ and Stops).
  const iconButton = (on) => ({
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    width: '30px', height: '30px', padding: 0, borderRadius: '8px', cursor: 'pointer', flexShrink: 0,
    background: on ? 'rgba(167, 139, 250, 0.18)' : 'rgba(255,255,255,0.04)',
    border: on ? '1px solid rgba(167, 139, 250, 0.5)' : '1px solid rgba(255,255,255,0.1)',
    color: on ? '#c4b5fd' : 'var(--text-secondary)'
  });
  const menuItem = {
    display: 'flex', alignItems: 'center', gap: '8px', width: '100%', textAlign: 'left',
    padding: '7px 10px', borderRadius: '7px', cursor: 'pointer', background: 'transparent',
    border: '1px solid transparent', color: 'var(--text-soft)',
    fontSize: '0.72rem', fontWeight: 700, fontFamily: 'Outfit', whiteSpace: 'nowrap'
  };

  return (
    <div ref={rootRef} className="glass-panel phase-tracker" style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '12px',
      padding: '8px 16px',
      borderRadius: '14px',
      margin: '0 0 12px 0',
      border: '1px solid rgba(255, 255, 255, 0.05)',
      // 0.51.0 — never wider than the board column; an open popover lifts
      // the strip above the lanes it drops over. Never while a choice is
      // open (no popover is then), so it never sits over a low dialog.
      minWidth: 0,
      position: 'relative',
      zIndex: showMenu || showStops ? 1500 : 'auto'
    }}>
      {/* Active player identity */}
      <div className="pt-identity" style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '150px', flexShrink: 0 }}>
        {isAI ? (
          <OpponentPortrait opponent={opponent} size={34} shape="circle" preview />
        ) : (
          <img src={playerProfile?.portrait || playerAvatar} alt={playerProfile?.name || 'You'} style={{
            width: '34px', height: '34px', borderRadius: '50%', objectFit: 'cover',
            border: '2px solid rgba(56, 189, 248, 0.7)', boxShadow: '0 0 12px rgba(56, 189, 248, 0.35)'
          }} />
        )}
        <div style={{ lineHeight: 1.25 }}>
          <div className={isAI ? 'glow-purple' : 'glow-blue'} style={{
            fontSize: '0.92rem', fontWeight: 800, fontFamily: 'Outfit',
            color: isAI ? opponent.accent : '#38bdf8', display: 'flex', alignItems: 'center', gap: '5px',
            whiteSpace: 'nowrap'
          }}>
            {isAI ? <Sparkles size={14} /> : <Swords size={14} />}
            {isAI ? `${opponent.short}'s Turn` : 'Your Turn'}
          </div>
          {/* 0.51.0 — the turn line also carries the stopped pill, so the
              header never changes height: the pill had a row of its own and
              grew the header by 20px each time priority reached you on an
              opponent's turn (every step under Full control), re-fitting
              every lane under the pointer. */}
          <div data-cm-turn-line="1" style={{ whiteSpace: 'nowrap' }}>
            <span style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>
              Turn {turnNumber}{extraTurn ? ' · Extra turn' : ''}{additionalPhase === 'beginning' ? ' · Extra beginning phase' : additionalPhase === 'upkeep' ? ' · Extra upkeep' : ''}
            </span>
            {/* EDHREC cluster 534 — day or night: public information, shown
                from the moment the game has one (it starts with neither). */}
            {dayNight && (
              <span
                data-cm-day-night={dayNight}
                title={dayNight === 'day'
                  ? 'It is day. It becomes night as a turn begins if the previous turn\u2019s player cast no spells during it.'
                  : 'It is night. It becomes day as a turn begins if the previous turn\u2019s player cast two or more spells during it.'}
                style={{ marginLeft: '6px', fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', whiteSpace: 'nowrap', cursor: 'help', color: dayNight === 'day' ? '#fbbf24' : '#a5b4fc' }}
              >
                {dayNight === 'day' ? '\u2600 Day' : '\u263E Night'}
              </span>
            )}
            {/* 0.51.0 — the "Your stop" pill: the table is waiting on an
                opponent's turn because one of YOUR stops fired, and here is
                what you could do. Without it a stop looked like the AI
                thinking; the reason reached only the trace. The step's name
                is the optional part (the stopped chip is ringed anyway): a
                narrow header drops it rather than squeeze the chips. */}
            {stoppedAt && (
              <span
                data-cm-stopped-at={stoppedAt.step}
                className="stopped-pill"
                title={`${labelOf(stoppedAt.step)}: ${stoppedAt.reason}${stoppedAt.hint ? ` — you can ${stoppedAt.hint.kind === 'spell' ? 'cast' : 'activate'} ${stoppedAt.hint.name}` : ''}. Pass Priority to continue.`}
              >
                {/* Full control and a held priority wait everywhere by the
                    player's own choice; the pill names which, not a stop. */}
                ⏸ {stoppedAt.reason === 'full control' ? 'Full control' : stoppedAt.reason === 'holding priority' ? 'Holding' : 'Your stop'}<span className="pt-optional-label"> · {labelOf(stoppedAt.step)}</span>
              </span>
            )}
          </div>
          {/* 5A — the PASS-ORDER strip (§10.2): who has passed, who holds
              priority, who is thinking. Under the turn counter, where it
              takes no room from the ribbon. Pod-only: at two seats the answer
              is always "the other one" and the strip would be two dots. */}
          {showPassOrder && (
            <div data-cm-pass-order="1" style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {passOrder.map(seat => (
                  <span
                    key={seat.id}
                    data-cm-pass-seat={seat.id}
                    title={`${seat.short}${seat.eliminated ? ' — out' : seat.hasPriority ? ' — holds priority' : seat.passed ? ' — passed' : seat.thinking ? ' — thinking' : ''}`}
                    className={`pass-order-dot${seat.passed ? ' is-passed' : ''}${seat.hasPriority ? ' is-holder' : ''}${seat.thinking ? ' is-thinking' : ''}${seat.eliminated ? ' is-out' : ''}`}
                    style={{ '--dot-accent': seat.accent }}
                  >
                    {seat.portraitUrl
                      ? <img src={seat.portraitUrl} alt="" aria-hidden="true" />
                      : <span>{(seat.short || '?').slice(0, 1)}</span>}
                  </span>
                ))}
              </div>
              {thinkingLine && (
                <span data-cm-thinking-line="1" style={{ fontSize: '0.56rem', fontWeight: 700, color: 'var(--text-secondary)', fontStyle: 'italic', whiteSpace: 'nowrap', maxWidth: '190px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {thinkingLine}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Step strip — 0.51.0: the one part of the header that gives way. The
          slot takes whatever the identity block and the turn controls leave
          and is itself the size container the chips compact against, so they
          answer to the room they actually have — a pod's longer names, the
          End Step button coming and going, "Waiting for your blocks". */}
      <div className="pt-ribbon-slot" style={{ flex: '1 1 0', minWidth: 0, display: 'flex', justifyContent: 'center' }}>
        <div className="phase-ribbon" style={ribbonVars}>
          {PHASES.map((p, idx) => {
            const isActive = idx === currentIndex;
            // EDHREC cluster 542 — a chip is ahead when the turn still holds
            // one of its steps: after an additional phase is granted, that
            // can be a chip the ribbon prints before the one in progress.
            const isFuture = !isActive && (aheadGroups ? aheadGroups.includes(p.key) : idx > currentIndex);
            const isDone = !isActive && !isFuture && (aheadGroups ? true : idx < currentIndex);
            const clickable = canControl && isFuture && onJumpToPhase;
            // 0.51.0 — the steps under this chip a stop can be set on, and
            // which of them are set in the row for THIS turn: yours on your
            // turn (shown only — a click still jumps), the opponents' row on
            // theirs, where a click toggles it.
            const chipSteps = p.steps.filter(stepGrantsPriority);
            const marked = stopRows ? chipSteps.filter(s => stopRows[stopRow]?.[s]) : [];
            const toggleable = isAI && !!onToggleStop && !!stopRows && chipSteps.length > 0;
            const onChip = clickable
              ? () => onJumpToPhase(p.key)
              : toggleable
                ? (chipSteps.length > 1 ? openStops : () => onToggleStop(chipSteps[0], 'theirs'))
                : undefined;
            const isStopped = !!stoppedAt && groupOf(stoppedAt.step) === p.key;
            const cls = ['phase-step', isActive && 'active', isDone && 'done', clickable && 'clickable',
              !clickable && toggleable && 'stop-toggle', isStopped && 'is-stopped']
              .filter(Boolean).join(' ');
            // The combat chip reports which of its five steps we're in, so the
            // strip still says where you are without growing four more chips.
            const label = isActive && (p.key === 'combat' && isCombatStep(currentPhase) || currentPhase === 'cleanup')
              ? labelOf(currentPhase)
              : p.label;
            // Play report 2026-10-27 — an attack aimed at you waits in its
            // declare attackers step (once declared) and after your blocks
            // whatever the row says (engine/stops.js `attackedStop`), so the
            // combat chip's title no longer lets the row sound like the last word.
            const title = clickable
              ? `Pass priority to ${p.label}${marked.length ? ' · a stop of yours is set here' : ''}`
              : toggleable
                ? (chipSteps.length > 1
                  ? "Choose the combat steps to stop at on opponents' turns. An opponent attacking you always waits, set or not, while you have a spell or a battlefield ability you could use — in declare attackers and again after your blocks; only auto-pass everything turns that off."
                  : `${marked.length ? 'Stop set' : 'Stop'} at ${p.label} on opponents' turns (only when you could act) — click to ${marked.length ? 'remove' : 'set'}`)
                : undefined;
            return (
              <Fragment key={p.key}>
                <button
                  type="button"
                  className={cls}
                  disabled={!onChip}
                  data-cm-phase-chip={p.key}
                  onClick={onChip}
                  title={title}
                >
                  {label}
                  {marked.length > 0 && (
                    <span
                      className={`phase-stop-pip${marked.length < chipSteps.length ? ' is-partial' : ''}${isAI ? '' : ' is-mine'}`}
                      data-cm-stop-pip={p.key}
                      data-cm-stop-on={marked.length < chipSteps.length ? 'some' : 'all'}
                      aria-hidden="true"
                    />
                  )}
                </button>
                {idx < PHASES.length - 1 && <ChevronRight size={11} className="phase-step-sep" />}
              </Fragment>
            );
          })}
        </div>
      </div>

      {/* Turn controls — 0.51.0: never shrink, never wrap */}
      <div className="pt-controls" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, whiteSpace: 'nowrap' }}>
        {/* 0.51.0 — the ⋯ TABLE MENU: table speed, settings, appearance,
            leaving and conceding. Every item closes the menu first. */}
        <div ref={menuRef} style={{ position: 'relative' }}>
          <button
            type="button"
            data-cm-table-menu-button="1"
            aria-label="Table menu"
            aria-haspopup="menu"
            aria-expanded={showMenu}
            onClick={toggleMenu}
            title="Table menu — speed, settings, appearance, leave or concede"
            style={iconButton(showMenu)}
          >
            <MoreHorizontal size={16} />
          </button>
          {showMenu && (
            <div data-cm-table-menu="1" role="menu" aria-label="Table menu" className="pt-popover" style={{
              position: 'absolute', right: 0, top: 'calc(100% + 8px)', zIndex: 20,
              width: '232px', padding: '6px', display: 'flex', flexDirection: 'column', gap: '2px'
            }}>
              {/* 5A — TABLE SPEED (§10.7). Three speeds, one setting, every
                  AI delay in the game reads it; a transition between two AI
                  seats in a pod already runs brisk on its own (pacing.js), so
                  this is the human's own pace — normal by default, as it has
                  always been. */}
              {onTableSpeed && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '6px', padding: '6px 10px 8px' }}>
                  <span style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--text-secondary)', fontFamily: 'Outfit', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                    Table speed
                  </span>
                  <div data-cm-speed={tableSpeed || 'normal'} title="Table speed — how long the table waits between AI transitions." style={{
                    display: 'flex', alignItems: 'center', gap: '2px', padding: '2px',
                    borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.03)'
                  }}>
                    {speeds.map(speed => {
                      const on = (tableSpeed || 'normal') === speed;
                      return (
                        <button
                          key={speed}
                          type="button"
                          data-cm-speed-option={speed}
                          onClick={() => onTableSpeed(speed)}
                          title={SPEED_TITLES[speed] || speed}
                          aria-pressed={on}
                          style={{
                            flex: '1 1 0', whiteSpace: 'nowrap',
                            padding: '4px 6px', fontSize: '0.62rem', fontWeight: 800, fontFamily: 'Outfit',
                            borderRadius: '6px', cursor: 'pointer', letterSpacing: '0.02em',
                            background: on ? 'rgba(167, 139, 250, 0.22)' : 'transparent',
                            border: on ? '1px solid rgba(167, 139, 250, 0.55)' : '1px solid transparent',
                            color: on ? '#c4b5fd' : 'var(--text-muted)'
                          }}
                        >
                          {SPEED_LABELS[speed] || speed}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {onOpenSettings && (
                <button type="button" role="menuitem" className="pt-menu-item" style={menuItem}
                  onClick={() => { setMenuOpen(false); onOpenSettings(); }}
                  title="Stops, full control, table speed, response windows, undo and the judge">
                  <Settings size={13} />
                  Settings &amp; Judge…
                </button>
              )}
              {onOpenPreferences && (
                <button type="button" role="menuitem" className="pt-menu-item" style={menuItem}
                  onClick={() => { setMenuOpen(false); onOpenPreferences(); }}>
                  <Palette size={13} />
                  Appearance &amp; profile
                </button>
              )}
              {onExitGame && (
                <button type="button" role="menuitem" className="pt-menu-item" style={menuItem}
                  onClick={() => { setMenuOpen(false); onExitGame(); }}
                  title="Back to the home screen — the match is saved and offered as Resume match">
                  <LogOut size={13} />
                  Leave table (progress is saved)
                </button>
              )}
              {onScoop && (
                <>
                  <div aria-hidden="true" style={{ height: '1px', background: 'rgba(255,255,255,0.08)', margin: '4px 6px' }} />
                  <button type="button" role="menuitem" className="pt-menu-item is-danger" style={{ ...menuItem, color: '#fb7185' }}
                    onClick={() => { setMenuOpen(false); onScoop(); }}
                    title="Scoop — concede this game">
                    <Flag size={13} />
                    Concede (Scoop)
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        {/* 0.51.0 — STOPS: both rows, every step. The one place to set a
            stop for an opponent's upkeep during your own turn. Amber while
            any opponents'-turn stop is set. */}
        {onToggleStop && (
          <button
            type="button"
            data-cm-stops-button="1"
            aria-label="Stops"
            aria-expanded={showStops}
            onClick={toggleStops}
            title="Stops — the steps the game waits for you at"
            style={{ ...iconButton(showStops), ...(theirStopsSet && !showStops ? { color: '#fbbf24', borderColor: 'rgba(251, 191, 36, 0.4)' } : {}) }}
          >
            <CirclePause size={15} />
          </button>
        )}
        {onToggleHoldPriority && (
          <button
            onClick={onToggleHoldPriority}
            title={holdingPriority
              ? 'Holding priority — the game will wait for you at the next window instead of passing. Click to release.'
              : 'Hold priority: keep the window open after your next spell so you can add another on top of it.'}
            style={{
              padding: '7px 11px', fontSize: '0.72rem', fontWeight: 800, fontFamily: 'Outfit',
              borderRadius: '8px', cursor: 'pointer', letterSpacing: '0.02em', whiteSpace: 'nowrap',
              background: holdingPriority ? 'rgba(251, 191, 36, 0.16)' : 'rgba(255,255,255,0.04)',
              border: holdingPriority ? '1px solid rgba(251, 191, 36, 0.55)' : '1px solid rgba(255,255,255,0.1)',
              color: holdingPriority ? '#fbbf24' : 'var(--text-secondary)'
            }}
          >
            {holdingPriority ? '⏸ Holding' : 'Hold'}
          </button>
        )}
        {canControl && !atEnd && onSkipToEnd && (
          <button onClick={onSkipToEnd} className="btn-secondary" title="Skip ahead to your end step" style={{
            padding: '7px 12px', fontSize: '0.74rem', gap: '6px', whiteSpace: 'nowrap'
          }}>
            <FastForward size={13} />
            <span className="pt-optional-label">End Step</span>
          </button>
        )}
        <button
          onClick={onNextPhase}
          className="btn-premium"
          disabled={isAI && !playerHasPriority}
          title={isAI && playerHasPriority
            ? (stoppedAt
              ? `Your stop at ${labelOf(stoppedAt.step)} — pass priority to let the turn continue.`
              : 'You hold priority during the AI\'s turn — pass it to let the game continue.')
            : undefined}
          style={{
            padding: '8px 16px', fontSize: '0.82rem', whiteSpace: 'nowrap',
            // 0.51.0 — the theme's own button fill (Obsidian's is the same
            // violet): the inline violet overrode Midnight's sky and High
            // Contrast's yellow but not their dark button text, so "Next
            // Step" read dark on violet. The waiting state keeps its dark
            // violet in every theme, with light text at full strength — it
            // says who the table is waiting for.
            background: (isAI && !playerHasPriority)
              ? 'linear-gradient(135deg, #4c1d95 0%, #1e1b4b 100%)'
              : 'var(--button-fill)',
            ...((isAI && !playerHasPriority) ? { color: '#ddd6fe', opacity: 1 } : {}),
            boxShadow: (isAI && !playerHasPriority) ? 'none' : '0 4px 12px rgba(139, 92, 246, 0.3)',
            gap: '8px'
          }}
        >
          {isAI && !playerHasPriority ? (
            <>
              <AlertCircle size={14} style={{ animation: 'pulse 1.5s infinite' }} />
              {waitingLabel || 'AI Deciding...'}
            </>
          ) : isAI ? (
            <>
              Pass Priority
              <ChevronRight size={14} />
            </>
          ) : (
            <>
              Next Step
              <ChevronRight size={14} />
            </>
          )}
        </button>
      </div>

      {/* 0.51.0 — the STOPS PANEL: both rows, all ten steps. A marked step
          waits only when you could act there (engine/stops.js gates every
          step stop on a legal play), so a mark never produces an empty
          prompt. Disabled outside AUTO, where the rows are not consulted. */}
      {showStops && onToggleStop && (
        <div data-cm-stops-panel="1" role="group" aria-label="Stops" className="pt-popover pt-stops-panel" style={{
          ...ribbonVars,
          position: 'absolute', top: 'calc(100% + 6px)', left: '50%', transform: 'translateX(-50%)', zIndex: 20,
          padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px'
        }}>
          <div style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--text-secondary)', fontFamily: 'Outfit', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            Stops
          </div>
          {[
            { row: 'mine', label: 'Your turn' },
            { row: 'theirs', label: "Opponents' turns" }
          ].map(({ row, label }) => (
            <div key={row} data-cm-stop-row={row} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '104px', flexShrink: 0, fontSize: '0.64rem', fontWeight: 700, color: 'var(--text-soft)', fontFamily: 'Outfit' }}>{label}</span>
              {STOP_STEPS.map(step => {
                const on = !!stopRows?.[row]?.[step];
                const now = row === stopRow && step === nowStep;
                return (
                  <button
                    key={step}
                    type="button"
                    data-cm-stop-cell={`${row}:${step}`}
                    aria-pressed={on}
                    disabled={!stopRows}
                    onClick={() => onToggleStop(step, row)}
                    title={`${labelOf(step)} — ${row === 'mine' ? 'your turn' : "every opponent's turn"}${now ? ' (now)' : ''}`}
                    className={`pt-stop-cell${on ? ' is-on' : ''}${now ? ' is-now' : ''}`}
                  >
                    {STOP_SHORT[step]}
                  </button>
                );
              })}
            </div>
          ))}
          <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)', fontFamily: 'Outfit', maxWidth: '520px' }}>
            {stopRows ? 'The game stops at a marked step only when you could act there. An opponent attacking you always waits, marked or not, in declare attackers and again after your blocks, when you have a spell or a battlefield ability you could use (hand abilities like cycling or channel do not count).' : stopsOffLine}
          </div>
        </div>
      )}
    </div>
  );
}
