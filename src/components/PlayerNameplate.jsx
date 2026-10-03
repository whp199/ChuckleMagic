import { useState } from 'react';
import PortraitPreview from './PortraitPreview';
import { PLAYER_COUNTER_NOTES, otherPlayerCounters } from './playerCounterChips';

// Arena-style nameplate pinned to a battlefield row corner: avatar, life orb,
// and the status chips (commander tax, commander damage, floating mana) that
// used to live only in the sidebar. Purely presentational.
//
// 0.6.1: the AI side wears the face of the planeswalker the player chose to
// duel — larger than the player's badge, tinted with that walker's accent, and
// ringed while they are taking their turn. The player's own badge is the Khan.
//
// 0.6.4: pass `previewOpponent` and that badge pops a full-size portrait on
// hover, the same gesture cards and the home-screen roster have. This wires it
// by hand rather than switching to <OpponentPortrait> because the badge carries
// its own `avatar-badge` CSS — the is-opponent size step and the is-thinking
// pulse — which that component knows nothing about.
//
// 5A (the four-seat series, plan §10.2) — the plate is ONE seat's HUD at any
// table size. What it gained, every one of them opt-in so a two-seat table
// renders byte-for-byte what it did:
//   `hasPriority`  — a steady ring on the avatar (`.avatar-badge.is-priority`),
//                    distinct from the `is-thinking` pulse: priority used to be
//                    invisible in the DOM, and with three AIs the human must see
//                    whom the table waits on.
//   `handCount`    — the `hand N` chip, for the pod lane whose header has no
//                    hand column (the two-seat column layout keeps its own).
//   `cmdRows`      — the rows behind `Cmdr N/21`: one per attacking commander,
//                    shown as a popover on hover (eliminated attackers' rows
//                    are filtered by the caller before they arrive).
//   `prompt`       — `{ hotkey, onPick, label }` while a "choose a player"
//                    question names this seat: the plate lights with an accent
//                    ring and a `choose · N` label, and a click answers it.
export default function PlayerNameplate({
  side,           // 'player' | 'ai' | 'ai2' | …
  name,
  life,
  isActive,
  tax = 0,
  cmdDamage = 0,
  poison = 0,
  // EDHREC cluster 297 — the player's other counters (energy, experience, rad).
  counters = null,
  floating = [],  // [{ color, count }]
  onLifeChange,   // optional (amt) => void
  avatarUrl = null,
  accent,         // CSS colour; defaults to the per-side arena tint
  subtitle = '',
  modelLabel = '',
  thinking = false,
  previewOpponent = null,  // the roster entry behind this badge, when it has one
  // 0.7.16 — { title, detail } while the AI backend is unreachable, else null.
  // A PERSISTENT surface, because the failure is persistent: the toast that
  // announces the outage is gone in 4.2s and the game log scrolls. This chip
  // sits beside the opponent's own name for as long as the problem lasts,
  // which is the fix for "rather than warn me, it simply did not play".
  offline = null,
  // 0.7.16 — true while this match is running on the built-in opponent because
  // the configured backend was unreachable. The one thing worse than a silent
  // outage is a silent SUBSTITUTION, so this says so for as long as it lasts.
  fallbackOpponent = false,
  // 0.8.4 S18 — { everything, lifeLocked, source } while this player has
  // protection from everything / a locked life total (The One Ring,
  // Teferi's Protection), else null; and how many permanents they hold
  // phased out. Both are "until this player's next turn" facts the
  // battlefield itself cannot show — the phased-out permanents are gone
  // from it by design.
  protection = null,
  phasedOut = 0,
  // 5A — see the header.
  hasPriority = false,
  handCount = null,
  cmdRows = null,
  prompt = null
}) {
  const otherCounters = otherPlayerCounters(counters);
  const [hover, setHover] = useState(null);   // the mouseenter position, or null
  const [cmdHover, setCmdHover] = useState(false);
  const isAI = side !== 'player';
  const tint = accent || (isAI ? '#c084fc' : '#38bdf8');
  const vars = {
    '--plate-accent': `${tint}99`,
    '--plate-glow': `${tint}4d`,
    '--plate-tint': `${tint}38`,
    '--plate-edge': `${tint}2e`
  };
  const lowLife = life <= 10;
  const avatarHover = previewOpponent
    ? {
        onMouseEnter: (e) => setHover({ x: e.clientX, y: e.clientY }),
        onMouseLeave: () => setHover(null)
      }
    : {};
  const badgeClass = `avatar-badge${isAI ? ' is-opponent' : ''}${thinking ? ' is-thinking' : ''}${previewOpponent ? ' is-previewable' : ''}${hasPriority ? ' is-priority' : ''}`;

  return (
    <div
      className={`player-nameplate${isActive ? ' is-active' : ''}${prompt ? ' is-choosable' : ''}`}
      style={vars}
      onClick={prompt ? (e) => { e.stopPropagation(); prompt.onPick?.(); } : undefined}
      title={prompt ? (prompt.label || 'Choose this player') : undefined}
    >
      {avatarUrl ? (
        <img
          className={badgeClass}
          src={avatarUrl}
          alt={name}
          {...avatarHover}
        />
      ) : (
        <div
          className={badgeClass}
          style={{ background: `radial-gradient(circle at 50% 30%, ${tint}66, rgba(6, 4, 11, 0.95) 72%)`, color: tint }}
          {...avatarHover}
        >
          {(name || '?').slice(0, 1)}
        </div>
      )}
      {previewOpponent && hover && (
        <PortraitPreview opponent={previewOpponent} url={avatarUrl} initialPos={hover} />
      )}

      <div className={`life-orb${lowLife ? ' is-low' : ''}`} style={vars}>
        {life}
      </div>

      {onLifeChange && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <button className="life-step-btn" style={{ color: '#34d399' }}
            onClick={() => onLifeChange(1)} title="Gain 1 life">+</button>
          <button className="life-step-btn" style={{ color: '#fb7185' }}
            onClick={() => onLifeChange(-1)} title="Lose 1 life">−</button>
        </div>
      )}

      {/* 0.51.0 (fix pass) — the column lane holds the plate to its 300px
          side column, so a long name or title shortens with an ellipsis; the
          tooltip keeps the whole of it. */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0, maxWidth: '230px' }}>
        <span title={name} style={{
          fontSize: isAI ? '0.86rem' : '0.74rem', fontWeight: 900, fontFamily: 'Outfit', color: tint,
          letterSpacing: '0.01em', lineHeight: 1, whiteSpace: 'nowrap', overflow:'hidden', textOverflow:'ellipsis'
        }}>
          {name}
        </span>
        {subtitle && (
          <span title={thinking ? undefined : subtitle} style={{
            fontSize: '0.58rem', fontWeight: 700, color: 'var(--text-muted)',
            textTransform: 'uppercase', letterSpacing: '0.07em', lineHeight: 1.2, whiteSpace: 'nowrap', overflow:'hidden', textOverflow:'ellipsis'
          }}>
            {thinking ? 'thinking…' : subtitle}
          </span>
        )}
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
          {fallbackOpponent && (
            <span
              className="nameplate-chip"
              data-cm-ai-fallback="1"
              title="The configured AI backend was unreachable, so this match is being played by the built-in practice opponent. Your saved provider settings are unchanged."
              style={{
                color: '#6ee7b7',
                border: '1px solid rgba(52, 211, 153, 0.5)',
                background: 'rgba(52, 211, 153, 0.12)',
                fontWeight: 900
              }}
            >
              BUILT-IN OPPONENT
            </span>
          )}
          {offline && !fallbackOpponent && (
            <span
              className="nameplate-chip"
              data-cm-ai-offline="1"
              title={`${offline.title}. ${offline.detail}`}
              style={{
                color: '#fb7185',
                border: '1px solid rgba(244, 63, 94, 0.55)',
                background: 'rgba(244, 63, 94, 0.12)',
                fontWeight: 900
              }}
            >
              ⚠ AI OFFLINE
            </span>
          )}
          {protection && (protection.everything || protection.lifeLocked) && (
            <span className="nameplate-chip"
              title={`${protection.everything ? "Protection from everything: can't be targeted, all damage prevented, can't be enchanted. " : ''}${protection.lifeLocked ? "Life total can't change. " : ''}Until this player's next turn${protection.source ? ` (${protection.source})` : ''}.`}
              style={{ color: '#fde68a', border: '1px solid rgba(253, 230, 138, 0.45)', fontWeight: 800 }}>
              {protection.everything ? 'PROTECTED' : 'LIFE LOCKED'}
            </span>
          )}
          {protection?.types?.length > 0 && (
            <span className="nameplate-chip"
              title={`Protection from ${protection.types.join(' and from ')}: can't be targeted or enchanted by them, and damage they would deal is prevented.`}
              style={{ color: '#fde68a', border: '1px solid rgba(253, 230, 138, 0.45)', fontWeight: 800 }}>
              PROT: {protection.types.join(', ').toUpperCase()}
            </span>
          )}
          {phasedOut > 0 && (
            <span className="nameplate-chip" title="Permanents phased out — treated as though they don't exist until this player's next untap step"
              style={{ color: '#c4b5fd', border: '1px solid rgba(196, 181, 253, 0.4)' }}>
              {phasedOut} phased out
            </span>
          )}
          {tax > 0 && (
            <span className="nameplate-chip" title={`Commander tax: next cast costs +${tax * 2} generic`}
              style={{ color: '#fbbf24', border: '1px solid rgba(251, 191, 36, 0.35)' }}>
              Tax +{tax * 2}
            </span>
          )}
          {poison > 0 && (
            <span className="nameplate-chip" data-cm-poison={side}
              title="Ten or more poison counters loses the game"
              style={{color:'#bef264',border:'1px solid rgba(163,230,53,0.5)',fontWeight:800}}>
              Poison {poison}/10
            </span>
          )}
          {otherCounters.map(([kind, n]) => (
            <span key={kind} className="nameplate-chip" data-cm-player-counter={`${side}:${kind}`}
              title={PLAYER_COUNTER_NOTES[kind] || `${n} ${kind} counter${n === 1 ? '' : 's'}`}
              style={{ color: kind === 'rad' ? '#fde047' : '#e2e8f0', border: `1px solid ${kind === 'rad' ? 'rgba(253, 224, 71, 0.45)' : 'rgba(226, 232, 240, 0.35)'}` }}>
              {kind[0].toUpperCase() + kind.slice(1)} {n}
            </span>
          ))}
          {cmdDamage > 0 && (
            <span className="nameplate-chip" title="Highest combat damage from a single commander (21 loses the game)"
              onMouseEnter={cmdRows && cmdRows.length > 0 ? () => setCmdHover(true) : undefined}
              onMouseLeave={cmdRows && cmdRows.length > 0 ? () => setCmdHover(false) : undefined}
              style={{
                color: cmdDamage >= 15 ? '#fb7185' : 'var(--text-secondary)',
                border: `1px solid ${cmdDamage >= 15 ? 'rgba(244, 63, 94, 0.45)' : 'rgba(255,255,255,0.15)'}`,
                ...(cmdRows && cmdRows.length > 0 ? { position: 'relative', cursor: 'help' } : {})
              }}>
              Cmdr {cmdDamage}/21
              {cmdHover && cmdRows && cmdRows.length > 0 && (
                <span
                  data-cm-cmd-popover="1"
                  style={{
                    position: 'absolute', top: '110%', left: 0, zIndex: 80,
                    display: 'flex', flexDirection: 'column', gap: '3px',
                    background: 'rgba(8, 5, 14, 0.96)', border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: '8px', padding: '6px 9px', whiteSpace: 'nowrap',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.6)', fontWeight: 700, textTransform: 'none', letterSpacing: 0
                  }}>
                  {cmdRows.map(row => (
                    <span key={row.commanderId} style={{ color: row.amount >= 15 ? '#fb7185' : 'var(--text-soft)', fontSize: '0.6rem' }}>
                      {row.name || 'a commander'}{row.ownerShort ? ` (${row.ownerShort})` : ''} · {row.amount}/21
                    </span>
                  ))}
                </span>
              )}
            </span>
          )}
          {floating.map(({ color, count }) => (
            <span key={color} className="nameplate-chip" title="Floating mana"
              style={{ color: '#a7f3d0', border: '1px solid rgba(52, 211, 153, 0.35)' }}>
              {`{${color}}`}×{count}
            </span>
          ))}
          {modelLabel && <span className="nameplate-chip" data-cm-playing-model={side} title={modelLabel}
            style={{color:'var(--text-secondary)',border:'1px solid var(--ui-border-strong)',maxWidth:180,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',textTransform:'none'}}>{modelLabel}</span>}
          {Number.isFinite(handCount) && (
            <span className="nameplate-chip" data-cm-hand-count={handCount} title={`${handCount} card${handCount === 1 ? '' : 's'} in hand`}
              style={{ color: '#c084fc', border: '1px solid rgba(192, 132, 252, 0.35)' }}>
              hand {handCount}
            </span>
          )}
          {prompt && (
            <span className="nameplate-chip" data-cm-choose-seat={side}
              style={{ color: '#fde68a', border: '1px solid rgba(253, 230, 138, 0.7)', background: 'rgba(253, 230, 138, 0.12)', fontWeight: 900 }}>
              choose{prompt.hotkey ? ` · ${prompt.hotkey}` : ''}
            </span>
          )}
          {!subtitle && tax === 0 && cmdDamage === 0 && poison === 0 && otherCounters.length === 0 && floating.length === 0 && (
            <span style={{ fontSize: '0.58rem', color: 'var(--text-subtle)', fontWeight: 600 }}>
              {isActive ? 'Active turn' : 'Waiting'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
