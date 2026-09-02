import { RefreshCw, Eye } from 'lucide-react';
import khanThumbsUp from '../assets/khan_thumbs_up.jpg';
import khanFrowning from '../assets/khan_frowning.jpg';
import khanChuckling from '../assets/khan_chuckling.jpg';
import OpponentPortrait from './OpponentPortrait';

const REASON_TEXT = {
  life: 'life total reduced to 0',
  commander: '21+ combat damage from a single commander',
  decking: 'tried to draw from an empty library',
  concede: 'scooped the game',
  // 0.8.4 S18 — a card said so (Mechanized Production, Hellkite Tyrant,
  // Biovisionary); the detail names it.
  effect: 'a card decided the game'
};

export default function GameOverScreen({ gameOver, turnNumber, playerLife, aiLife, opponent, onNewGame, onDismiss }) {
  if (!gameOver) return null;

  const playerWon = gameOver.winner === 'player';
  const isDraw = gameOver.winner === 'draw';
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

        <p style={{ color: '#cbd5e1', fontSize: '0.95rem', lineHeight: 1.6, margin: '0 0 6px 0' }}>
          {isDraw
            ? gameOver.detail || 'Both players lost simultaneously.'
            : gameOver.reason === 'effect' && gameOver.detail
              ? gameOver.detail
              : `${gameOver.winner === 'player' ? (opponent?.short || 'The AI') : 'You'} lost: ${REASON_TEXT[gameOver.reason] || gameOver.reason}.`}
        </p>
        <p style={{ color: '#64748b', fontSize: '0.8rem', margin: '0 0 28px 0' }}>
          Turn {turnNumber} · Final life — You: {playerLife}, {opponent?.short || 'AI'}: {aiLife}
        </p>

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
