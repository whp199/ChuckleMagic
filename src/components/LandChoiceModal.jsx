import DialogCard from './DialogCard';
import { X } from 'lucide-react';
import ChoiceOverlay from './ChoiceOverlay';

// Generic choice modal for the simple request shapes:
//   shockChoice: two option buttons (pay 2 life / enter tapped)
//   karooBounce: pick one of your other lands to return to hand
//   taxChoice:   Rhystic-class intervention — pay {N} or accept the effect
export default function LandChoiceModal({
  isOpen,
  request = null,          // the pendingLandRequests entry
  playerLands = [],        // for karooBounce: candidate lands to return
  onHover,
  onResolve,               // (answer) => void
  onDismiss                // optional cancel (shockChoice always resolvable)
}) {
  if (!isOpen || !request) return null;

  return (
    <ChoiceOverlay label={request?.cardName} style={{
      position: 'fixed', inset: 0, zIndex: 2400,
      backgroundColor: 'rgba(7, 5, 12, 0.92)', backdropFilter: 'blur(12px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      <div className="glass-panel" style={{
        width: 'min(560px, 94vw)', maxHeight: '86vh', overflowY: 'auto',
        padding: '24px', borderRadius: '14px', border: '1px solid rgba(52, 211, 153, 0.35)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <span style={{ fontSize: '1.0rem', fontWeight: 800, color: '#34d399' }}>
            {request.cardName}
          </span>
          {onDismiss && (
            <button onClick={onDismiss} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <X size={18} />
            </button>
          )}
        </div>

        <div style={{ fontSize: '0.82rem', color: 'var(--text-soft)', marginBottom: '18px', lineHeight: 1.5 }}>
          {request.prompt}
        </div>

        {request.type === 'shockChoice' && (
          <div style={{ display: 'flex', gap: '10px' }}>
            {request.options.map(opt => (
              <button
                key={opt.id}
                disabled={opt.disabled}
                onClick={() => onResolve(opt.id)}
                style={{
                  flex: 1, padding: '12px 8px', borderRadius: '8px', cursor: 'pointer',
                  fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase',
                  background: opt.id === 'pay'
                    ? 'linear-gradient(135deg, #34d399, #10b981)'
                    : 'rgba(255,255,255,0.06)',
                  border: opt.id === 'pay' ? 'none' : '1px solid rgba(52,211,153,0.4)',
                  color: opt.id === 'pay' ? '#08130c' : '#34d399'
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {request.type === 'taxChoice' && (
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => onResolve('pay')}
              style={{
                flex: 1, padding: '12px 8px', borderRadius: '8px', cursor: 'pointer',
                fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase',
                background: 'linear-gradient(135deg, #34d399, #10b981)',
                border: 'none', color: '#08130c'
              }}
            >
              Pay {`{${request.cost?.generic ?? 1}}`}
            </button>
            <button
              onClick={() => onResolve('decline')}
              style={{
                flex: 1, padding: '12px 8px', borderRadius: '8px', cursor: 'pointer',
                fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(52,211,153,0.4)', color: '#34d399'
              }}
            >
              Decline
            </button>
          </div>
        )}

        {request.type === 'karooBounce' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center' }}>
            {playerLands.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.82rem' }}>
                No other lands to return.
              </div>
            ) : (
              playerLands.map(land => (
                <div key={land.instanceId} style={{ width: '130px', cursor: 'pointer' }}
                  onClick={() => onResolve(land.instanceId)}>
                  <div style={{
                    borderRadius: '8px', overflow: 'hidden',
                    border: '2px solid rgba(52, 211, 153, 0.4)',
                    transition: 'transform 0.15s ease, border-color 0.15s ease'
                  }}
                    onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.borderColor = '#34d399'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.borderColor = 'rgba(52, 211, 153, 0.4)'; }}>
                    {/* 0.51.0 — a tapped land drawn upright, with a TAPPED chip (DialogCard.jsx). */}
                    <DialogCard card={land} onHover={onHover} canInteract={false} showActionsMenu={false} />
                  </div>
                  <div style={{ textAlign: 'center', fontSize: '0.6rem', color: '#34d399', fontWeight: 700, marginTop: '4px', textTransform: 'uppercase' }}>
                    Return to hand
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </ChoiceOverlay>
  );
}
