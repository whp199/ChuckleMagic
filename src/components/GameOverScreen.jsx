import { RefreshCw, Eye } from 'lucide-react';
import khanThumbsUp from '../assets/khan_thumbs_up.jpg';
import khanFrowning from '../assets/khan_frowning.jpg';
import khanChuckling from '../assets/khan_chuckling.jpg';
import OpponentPortrait from './OpponentPortrait';

const REASON_TEXT = {
  life: 'life total reduced to 0',
  commander: '21+ combat damage from a single commander',
  decking: 'tried to draw from an empty library',
  poison: 'ten or more poison counters',
  concede: 'scooped the game',
  // 0.8.4 S18 — a card said so (Mechanized Production, Hellkite Tyrant,
  // Biovisionary); the detail names it.
  effect: 'a card decided the game'
};

// A pod is at most four seats, so the suffixes stop where the table does.
const ORDINAL = { 1: 'st', 2: 'nd', 3: 'rd', 4: 'th' };

// The short form for the standings table (four-seat series, step 4A).
const SHORT_REASON = {
  life: 'life',
  commander: 'commander damage',
  decking: 'decked',
  poison: 'poison',
  concede: 'scooped',
  effect: 'a card'
};

/**
 * The finishing table (plan §7). `gameOver.standings` is 2D's array — winner
 * first, then the departed seats by descending sweep, seats that left in the
 * SAME sweep sharing a place — and it is present on every `gameOver` this
 * engine writes. It is drawn only from three seats up: at two the screen
 * below is the one this release always showed, to the character, and the
 * wave's DOM gate says so. An old `gameOver` from a capture or a scenario
 * carries no `standings` at all, which is the fallback this keeps.
 */
function Standings({ rows, seatLabel, mySeat }) {
  // A place shared by more than one seat is a tie (CR 104.4a's simultaneous
  // loss, and the four-way Earthquake §0.4 R6 names).
  const shared = new Set(
    rows.map(r => r.place).filter((p, i, all) => all.indexOf(p) !== i)
  );
  // A row counts the turns of every seat; the table and its players count rounds.
  const roundOf = turn => Math.floor(turn / rows.length);
  return (
    <div style={{ margin: '0 0 22px 0', display: 'flex', flexDirection: 'column', gap: '6px', textAlign: 'left' }}>
      {rows.map(r => (
        <div
          key={r.seat}
          data-cm-standing={r.seat}
          style={{
            display: 'grid', gridTemplateColumns: '34px 1fr auto',
            alignItems: 'center', gap: '10px',
            padding: '7px 10px', borderRadius: '8px',
            background: r.seat === mySeat ? 'rgba(148, 163, 184, 0.12)' : 'rgba(255, 255, 255, 0.04)',
            border: `1px solid ${r.place === 1 ? 'rgba(52, 211, 153, 0.4)' : 'rgba(255, 255, 255, 0.07)'}`
          }}
        >
          <span style={{ fontWeight: 800, fontSize: '0.85rem', color: r.place === 1 ? '#34d399' : 'var(--text-secondary)' }}>
            {shared.has(r.place) ? 'T' : ''}{r.place}
          </span>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontWeight: 700 }}>
            {seatLabel(r.seat)}
            <span style={{ color: 'var(--text-muted)', fontWeight: 500, marginLeft: '8px', fontSize: '0.74rem' }}>
              {r.reason
                ? `${SHORT_REASON[r.reason] || r.reason}${r.turn != null ? ` · turn ${roundOf(r.turn)}` : ''}`
                : 'still standing'}
              {r.detail?.name ? ` · "${r.detail.name}"` : ''}
            </span>
          </span>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
            {r.life == null ? '—' : `${r.life} life`}
          </span>
        </div>
      ))}
    </div>
  );
}

// `opponent` is the persona whose face gets the last word when you lose: the
// duel's one opponent, as always — and, since 6A (PROJECT_STATE §3 item 31),
// in a POD the seat that took the table (or the one whose commander took you
// out), which Tabletop picks; null when nobody did, so your own face reacts.
export default function GameOverScreen({
  gameOver, turnNumber, playerLife, aiLife, opponent, onNewGame, onDismiss,
  seatLabel = (seat) => String(seat || '').toUpperCase(),
  // The seat the camera sits at — whose row is highlighted and whose
  // `place` decides Victory / Defeat.
  mySeat = 'player'
}) {
  if (!gameOver) return null;

  const standings = Array.isArray(gameOver.standings) ? gameOver.standings : null;
  const pod = !!standings && standings.length > 2;
  const humanRow = standings ? standings.find(r => r.seat === mySeat) : null;

  const isDraw = gameOver.winner === 'draw';
  // §7 — keyed off the human's PLACE when there is a standings row for it
  // (a pod's winner is some AI seat and "did I win" is not `winner ===
  // 'player'` any more), with the draw carved out by `winner`, which is the
  // only thing that can tell a shared first place from a real win (CR
  // 104.4a). At two seats the two answers are the same by construction:
  // the human is place 1 exactly when it is the winner.
  const playerWon = !isDraw && (humanRow ? humanRow.place === 1 : gameOver.winner === 'player');
  const accent = playerWon ? '#34d399' : isDraw ? '#fbbf24' : '#f43f5e';

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 400,
      backgroundColor: 'rgba(7, 5, 12, 0.92)', backdropFilter: 'blur(14px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center'
    }}>
      <div className="glass-panel" style={{
        width: 'min(520px, 92vw)', padding: '40px', borderRadius: '16px',
        textAlign: 'center', border: `1.5px solid ${accent}55`,
        boxShadow: `0 24px 70px rgba(0,0,0,0.8), 0 0 60px ${accent}22`
      }}>
        {/* You win or draw: your own face reacts. You lose: theirs does — the
            planeswalker who beat you gets the last word (0.6.1). */}
        {playerWon || isDraw || !opponent ? (
          <img
            src={playerWon ? khanThumbsUp : isDraw ? khanChuckling : khanFrowning}
            alt={playerWon ? 'Victory' : 'Draw'}
            style={{
              width: '120px', height: '120px', borderRadius: '50%',
              border: `2px solid ${accent}66`,
              boxShadow: `0 0 35px ${accent}33`,
              marginBottom: '18px'
            }}
          />
        ) : (
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '18px' }}>
            <OpponentPortrait opponent={opponent} size={120} shape="circle" preview />
          </div>
        )}

        <h1 style={{
          fontSize: '2.2rem', fontWeight: 800, letterSpacing: '-0.03em', margin: '0 0 10px 0',
          background: `linear-gradient(to right, #ffffff, ${accent})`,
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
        }}>
          {isDraw ? 'Draw!' : playerWon ? 'Victory!' : 'Defeat'}
        </h1>

        {pod ? (
          <>
            <p style={{ color: 'var(--text-soft)', fontSize: '0.95rem', lineHeight: 1.6, margin: '0 0 16px 0' }}>
              {isDraw
                ? gameOver.detail || 'The last players left together.'
                /* No winner: the game is still going and you walked away from
                   it (4A's "Leave the table"). Say the place you finished in
                   rather than crowning somebody who has not won yet. */
                : !gameOver.winner
                  ? `You left the table${humanRow ? ` in ${humanRow.place}${ORDINAL[humanRow.place] || 'th'} place` : ''}.`
                  : `${gameOver.winner === mySeat ? 'You take' : `${seatLabel(gameOver.winner)} takes`} the table${humanRow && humanRow.place > 1 ? ` — you finished ${humanRow.place}${ORDINAL[humanRow.place] || 'th'}` : ''}.`}
            </p>
            <Standings rows={standings} seatLabel={seatLabel} mySeat={mySeat} />
          </>
        ) : (
          <>
            <p style={{ color: 'var(--text-soft)', fontSize: '0.95rem', lineHeight: 1.6, margin: '0 0 6px 0' }}>
              {isDraw
                ? gameOver.detail || 'Both players lost simultaneously.'
                : gameOver.reason === 'effect' && gameOver.detail
                  ? gameOver.detail
                  : `${gameOver.winner === 'player' ? (opponent?.short || 'The AI') : 'You'} lost: ${REASON_TEXT[gameOver.reason] || gameOver.reason}.`}
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', margin: '0 0 28px 0' }}>
              Turn {turnNumber} · Final life — You: {playerLife}, {opponent?.short || 'AI'}: {aiLife}
            </p>
          </>
        )}

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          <button onClick={onNewGame} className="btn-premium" style={{ padding: '11px 22px', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <RefreshCw size={16} />
            New Game
          </button>
          <button onClick={onDismiss} className="btn-secondary" style={{ padding: '11px 22px', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Eye size={16} />
            Inspect Board
          </button>
        </div>
      </div>
    </div>
  );
}
