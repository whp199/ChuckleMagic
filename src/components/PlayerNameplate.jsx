import { useState } from 'react';
import PortraitPreview from './PortraitPreview';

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
export default function PlayerNameplate({
  side,           // 'player' | 'ai'
  name,
  life,
  isActive,
  tax = 0,
  cmdDamage = 0,
  floating = [],  // [{ color, count }]
  onLifeChange,   // optional (amt) => void
  avatarUrl = null,
  accent,         // CSS colour; defaults to the per-side arena tint
  subtitle = '',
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
  phasedOut = 0
}) {
  const [hover, setHover] = useState(null);   // the mouseenter position, or null
  const isAI = side === 'ai';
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

  return (
    <div className={`player-nameplate${isActive ? ' is-active' : ''}`} style={vars}>
      {avatarUrl ? (
        <img
          className={`avatar-badge${isAI ? ' is-opponent' : ''}${thinking ? ' is-thinking' : ''}${previewOpponent ? ' is-previewable' : ''}`}
          src={avatarUrl}
          alt={name}
          {...avatarHover}
        />
      ) : (
        <div
          className={`avatar-badge${isAI ? ' is-opponent' : ''}${thinking ? ' is-thinking' : ''}${previewOpponent ? ' is-previewable' : ''}`}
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

      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0 }}>
        <span style={{
          fontSize: isAI ? '0.86rem' : '0.74rem', fontWeight: 900, fontFamily: 'Outfit', color: tint,
          letterSpacing: '0.01em', lineHeight: 1, whiteSpace: 'nowrap'
        }}>
          {name}
        </span>
        {subtitle && (
          <span style={{
            fontSize: '0.58rem', fontWeight: 700, color: '#64748b',
            textTransform: 'uppercase', letterSpacing: '0.07em', lineHeight: 1.2, whiteSpace: 'nowrap'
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
          {cmdDamage > 0 && (
            <span className="nameplate-chip" title="Highest combat damage from a single commander (21 loses the game)"
              style={{
                color: cmdDamage >= 15 ? '#fb7185' : '#94a3b8',
                border: `1px solid ${cmdDamage >= 15 ? 'rgba(244, 63, 94, 0.45)' : 'rgba(255,255,255,0.15)'}`
              }}>
              Cmdr {cmdDamage}/21
            </span>
          )}
          {floating.map(({ color, count }) => (
            <span key={color} className="nameplate-chip" title="Floating mana"
              style={{ color: '#a7f3d0', border: '1px solid rgba(52, 211, 153, 0.35)' }}>
              {`{${color}}`}×{count}
            </span>
          ))}
          {!subtitle && tax === 0 && cmdDamage === 0 && floating.length === 0 && (
            <span style={{ fontSize: '0.58rem', color: '#475569', fontWeight: 600 }}>
              {isActive ? 'Active turn' : 'Waiting'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
