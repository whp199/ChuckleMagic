import { Fragment } from 'react';
import { ChevronRight, Swords, Sparkles, AlertCircle, FastForward, Flag } from 'lucide-react';
import playerAvatar from '../assets/khan_chuckling.jpg';
import OpponentPortrait from './OpponentPortrait';

import { RIBBON_GROUPS, groupOf, labelOf, isCombatStep } from '../engine/phases';

// 0.4.0 W1: combat is five steps now, but the ribbon stays SEVEN chips — the
// combat chip names whichever sub-step is current instead of splitting into
// five more. Eleven chips in a strip this size is noise, and it is how Arena
// presents the same model.
const PHASES = RIBBON_GROUPS;

// Arena-style phase ribbon: compact horizontal step strip with a glowing
// current step, click-a-future-step to auto-pass to it, and a skip-to-end
// shortcut. Accent tints follow whoever holds the turn.
export default function PhaseTracker({
  currentPhase,
  activePlayer,
  turnNumber,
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
  onScoop
}) {
  const isAI = activePlayer === 'ai';
  const currentGroup = groupOf(currentPhase);
  const currentIndex = PHASES.findIndex(p => p.key === currentGroup);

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
  const atEnd = currentPhase === 'end';

  return (
    <div className="glass-panel" style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '16px',
      padding: '8px 16px',
      borderRadius: '14px',
      margin: '0 0 12px 0',
      border: '1px solid rgba(255, 255, 255, 0.05)'
    }}>
      {/* Active player identity */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '190px' }}>
        {isAI ? (
          <OpponentPortrait opponent={opponent} size={34} shape="circle" preview />
        ) : (
          <img src={playerAvatar} alt="You" style={{
            width: '34px', height: '34px', borderRadius: '50%', objectFit: 'cover',
            border: '2px solid rgba(56, 189, 248, 0.7)', boxShadow: '0 0 12px rgba(56, 189, 248, 0.35)'
          }} />
        )}
        <div style={{ lineHeight: 1.25 }}>
          <div className={isAI ? 'glow-purple' : 'glow-blue'} style={{
            fontSize: '0.92rem', fontWeight: 800, fontFamily: 'Outfit',
            color: isAI ? opponent.accent : '#38bdf8', display: 'flex', alignItems: 'center', gap: '5px'
          }}>
            {isAI ? <Sparkles size={14} /> : <Swords size={14} />}
            {isAI ? `${opponent.short}'s Turn` : 'Your Turn'}
          </div>
          <span style={{ fontSize: '0.62rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Turn {turnNumber}
          </span>
        </div>
      </div>

      {/* Step strip */}
      <div className="phase-ribbon" style={ribbonVars}>
        {PHASES.map((p, idx) => {
          const isActive = idx === currentIndex;
          const isDone = idx < currentIndex;
          const isFuture = idx > currentIndex;
          const clickable = canControl && isFuture && onJumpToPhase;
          const cls = ['phase-step', isActive && 'active', isDone && 'done', clickable && 'clickable']
            .filter(Boolean).join(' ');
          // The combat chip reports which of its five steps we're in, so the
          // strip still says where you are without growing four more chips.
          const label = isActive && p.key === 'combat' && isCombatStep(currentPhase)
            ? labelOf(currentPhase)
            : p.label;
          return (
            <Fragment key={p.key}>
              <button
                type="button"
                className={cls}
                disabled={!clickable}
                onClick={clickable ? () => onJumpToPhase(p.key) : undefined}
                title={clickable ? `Pass priority to ${p.label}` : undefined}
              >
                {label}
              </button>
              {idx < PHASES.length - 1 && <ChevronRight size={11} className="phase-step-sep" />}
            </Fragment>
          );
        })}
      </div>

      {/* Turn controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {onScoop && (
          <button
            onClick={onScoop}
            title="Scoop — concede this game"
            style={{
              display: 'flex', alignItems: 'center', gap: '5px',
              padding: '7px 11px', fontSize: '0.72rem', fontWeight: 800, fontFamily: 'Outfit',
              borderRadius: '8px', cursor: 'pointer', letterSpacing: '0.02em',
              // Quiet until hovered: it sits beside the buttons a player presses
              // every turn, and it is the one that cannot be taken back.
              background: 'transparent',
              border: '1px solid rgba(244, 63, 94, 0.22)',
              color: '#64748b'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#fb7185';
              e.currentTarget.style.borderColor = 'rgba(244, 63, 94, 0.55)';
              e.currentTarget.style.background = 'rgba(244, 63, 94, 0.08)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#64748b';
              e.currentTarget.style.borderColor = 'rgba(244, 63, 94, 0.22)';
              e.currentTarget.style.background = 'transparent';
            }}
          >
            <Flag size={12} />
            Scoop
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
              borderRadius: '8px', cursor: 'pointer', letterSpacing: '0.02em',
              background: holdingPriority ? 'rgba(251, 191, 36, 0.16)' : 'rgba(255,255,255,0.04)',
              border: holdingPriority ? '1px solid rgba(251, 191, 36, 0.55)' : '1px solid rgba(255,255,255,0.1)',
              color: holdingPriority ? '#fbbf24' : '#94a3b8'
            }}
          >
            {holdingPriority ? '⏸ Holding' : 'Hold'}
          </button>
        )}
        {canControl && !atEnd && onSkipToEnd && (
          <button onClick={onSkipToEnd} className="btn-secondary" title="Skip ahead to your end step" style={{
            padding: '7px 12px', fontSize: '0.74rem', gap: '6px'
          }}>
            <FastForward size={13} />
            End Step
          </button>
        )}
        <button
          onClick={onNextPhase}
          className="btn-premium"
          disabled={isAI && !playerHasPriority}
          title={isAI && playerHasPriority
            ? 'You hold priority during the AI\'s turn — pass it to let the game continue.'
            : undefined}
          style={{
            padding: '8px 16px', fontSize: '0.82rem',
            background: (isAI && !playerHasPriority)
              ? 'linear-gradient(135deg, #4c1d95 0%, #1e1b4b 100%)'
              : 'linear-gradient(135deg, var(--accent-purple) 0%, #7c3aed 100%)',
            boxShadow: (isAI && !playerHasPriority) ? 'none' : '0 4px 12px rgba(139, 92, 246, 0.3)',
            gap: '8px'
          }}
        >
          {isAI && !playerHasPriority ? (
            <>
              <AlertCircle size={14} style={{ animation: 'pulse 1.5s infinite' }} />
              AI Deciding...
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
    </div>
  );
}
