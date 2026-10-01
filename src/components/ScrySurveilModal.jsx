import CardWidget from './CardWidget';
import { Eye, ArrowDownToLine, ArrowUpToLine, Trash2 } from 'lucide-react';
import ChoiceOverlay from './ChoiceOverlay';

// Scry / Surveil modal (N5): shows the top card of the player's library and
// offers the appropriate choice.
//   scry:    Keep on top  |  Put on bottom
//   surveil: Keep on top  |  Put into graveyard
export default function ScrySurveilModal({
  isOpen,
  mode = 'scry',        // 'scry' | 'surveil'
  topCard = null,
  sourceCardName = '',
  onHover,
  onChoose             // (answer) => void ; 'keep' | 'bottom' | 'graveyard'
}) {
  if (!isOpen || !topCard) return null;

  const isScry = mode === 'scry';
  const accent = isScry ? '#38bdf8' : '#c084fc';

  return (
    <ChoiceOverlay label={sourceCardName} style={{
      position: 'fixed', inset: 0, zIndex: 2400,
      backgroundColor: 'rgba(7, 5, 12, 0.92)', backdropFilter: 'blur(12px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      <div className="glass-panel" style={{
        width: 'min(420px, 92vw)', padding: '26px', borderRadius: '14px',
        border: `1px solid ${accent}55`, textAlign: 'center'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '6px' }}>
          <Eye size={18} style={{ color: accent }} />
          <span style={{ fontSize: '1.05rem', fontWeight: 800, color: 'white', textTransform: 'capitalize' }}>
            {mode} 1
          </span>
        </div>
        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
          {sourceCardName ? `from ${sourceCardName} — ` : ''}top card of your library
        </div>

        <div style={{ width: '190px', margin: '0 auto 18px', borderRadius: '10px', overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,0.6)' }}>
          <CardWidget card={topCard} onHover={onHover} canInteract={false} showActionsMenu={false} />
        </div>

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
          <button
            onClick={() => onChoose('keep')}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
              background: `linear-gradient(135deg, ${accent}, ${accent}99)`, border: 'none',
              color: '#081018', borderRadius: '8px', padding: '10px 8px',
              fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', textTransform: 'uppercase'
            }}
          >
            <ArrowUpToLine size={13} /> Keep on top
          </button>
          <button
            onClick={() => onChoose(isScry ? 'bottom' : 'graveyard')}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
              background: 'rgba(255,255,255,0.06)', border: `1px solid ${accent}66`,
              color: accent, borderRadius: '8px', padding: '10px 8px',
              fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', textTransform: 'uppercase'
            }}
          >
            {isScry ? <><ArrowDownToLine size={13} /> Bottom</> : <><Trash2 size={13} /> Graveyard</>}
          </button>
        </div>
      </div>
    </ChoiceOverlay>
  );
}
