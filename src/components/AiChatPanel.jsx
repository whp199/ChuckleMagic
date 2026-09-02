import { useState, useRef, useEffect } from 'react';
import { Send, Megaphone, MegaphoneOff } from 'lucide-react';
import OpponentPortrait from './OpponentPortrait';

// Table Talk (0.2.2 Q6, rebuilt 0.6.1). The opponent's voice at the table:
// their replies to the player, the lines that come back with their plays, and
// the event taunts all land here. ZERO rules authority — every message renders
// as flavor text and never goes near the mutation pipeline.
//
// `isThinking` is the opponent composing a MESSAGE; `isPlaying` is the
// opponent taking their TURN. They read very differently to the player, so
// they show differently: one is a typing line, the other a quiet status.
// 0.8.0 S4 — `playerPersona` is the AI in the player's seat, when there is
// one: its lines post on the player's side under its own name, and the header
// says who is sitting there. A line's `speaker` wins over the role label.
export default function AiChatPanel({
  history = [], onSend, isThinking = false, isPlaying = false,
  opponent, playerPersona = null, tauntsEnabled = true, onToggleTaunts
}) {
  const [draft, setDraft] = useState('');
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [history, isThinking]);

  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    onSend(text);
  };

  const accent = opponent.accent;

  return (
    <div className="glass-panel" style={{
      display: 'flex', flexDirection: 'column', height: '100%', boxSizing: 'border-box',
      background: 'rgba(10, 7, 17, 0.72)', borderRadius: '14px',
      border: `1px solid ${accent}33`, overflow: 'hidden'
    }}>
      {/* Who you are talking to */}
      <div style={{
        padding: '9px 12px', borderBottom: `1px solid ${accent}26`,
        display: 'flex', alignItems: 'center', gap: '9px',
        background: `linear-gradient(100deg, ${accent}14, transparent 75%)`
      }}>
        <OpponentPortrait opponent={opponent} size={30} shape="circle" preview />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{
            fontSize: '0.8rem', fontWeight: 900, color: accent, fontFamily: 'Outfit',
            letterSpacing: '-0.01em', lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
          }}>
            {opponent.name}
          </div>
          <div style={{ fontSize: '0.57rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            {isPlaying ? 'taking their turn…' : (playerPersona ? `vs ${playerPersona.short}, who plays your seat` : 'Table Talk · flavor only')}
          </div>
        </div>
        {onToggleTaunts && (
          <button
            onClick={onToggleTaunts}
            title={tauntsEnabled ? 'Mute their unprompted remarks' : 'Unmute their unprompted remarks'}
            style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: 0,
              color: tauntsEnabled ? accent : '#475569', display: 'flex', alignItems: 'center'
            }}
          >
            {tauntsEnabled ? <Megaphone size={13} /> : <MegaphoneOff size={13} />}
          </button>
        )}
      </div>

      <div ref={scrollRef} style={{
        flex: 1, overflowY: 'auto', padding: '10px', display: 'flex',
        flexDirection: 'column', gap: '8px', minHeight: 0
      }}>
        {history.length === 0 && (
          <div style={{ color: '#475569', fontSize: '0.72rem', fontStyle: 'italic', textAlign: 'center', marginTop: '12px' }}>
            Say something to {opponent.short}…
          </div>
        )}
        {history.map((m, i) => (
          <div key={i} style={{
            alignSelf: m.role === 'player' ? 'flex-end' : 'flex-start',
            maxWidth: '88%',
            background: m.role === 'player' ? 'rgba(6, 182, 212, 0.14)' : `${accent}1f`,
            border: `1px solid ${m.role === 'player' ? 'rgba(6,182,212,0.28)' : `${accent}3d`}`,
            borderRadius: '10px', padding: '7px 11px',
            color: '#e2e8f0', fontSize: '0.76rem', lineHeight: 1.45
          }}>
            <span style={{
              display: 'block', fontSize: '0.56rem', fontWeight: 800,
              color: m.role === 'player' ? '#22d3ee' : accent,
              textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px'
            }}>
              {m.speaker || (m.role === 'player' ? (playerPersona ? playerPersona.short : 'You') : opponent.short)}
            </span>
            {m.text}
          </div>
        ))}
        {isThinking && (
          <div style={{ alignSelf: 'flex-start', color: '#64748b', fontSize: '0.7rem', fontStyle: 'italic' }}>
            {opponent.short} is typing…
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '6px', padding: '8px', borderTop: `1px solid ${accent}26` }}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
          placeholder={`Talk to ${opponent.short}…`}
          style={{
            flex: 1, minWidth: 0, background: 'rgba(255,255,255,0.05)', border: `1px solid ${accent}3d`,
            borderRadius: '7px', padding: '7px 10px', color: '#f8fafc',
            fontSize: '0.74rem', outline: 'none', fontFamily: 'Outfit'
          }}
        />
        <button
          onClick={submit}
          disabled={isThinking || !draft.trim()}
          style={{
            background: `linear-gradient(135deg, ${accent}, ${accent}bb)`, border: 'none',
            borderRadius: '7px', padding: '7px 12px', color: '#0c0a14',
            cursor: 'pointer', display: 'flex', alignItems: 'center',
            opacity: (isThinking || !draft.trim()) ? 0.45 : 1
          }}
        >
          <Send size={13} />
        </button>
      </div>
    </div>
  );
}
