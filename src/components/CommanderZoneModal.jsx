import { Crown, Layers } from 'lucide-react';
import CardHover from './CardHover';
import ChoiceOverlay from './ChoiceOverlay';

/**
 * State-based choice when the player's commander hits the graveyard or
 * exile: return it to the command zone, or leave it where it went.
 */
export default function CommanderZoneModal({ card, fromZone, onReturn, onLeave }) {
  if (!card) return null;

  return (
    <ChoiceOverlay label={card.name} role="dialog" aria-modal="true" aria-label={`${card.name} commander recovery`} style={{
      position: 'fixed', inset: 0, zIndex: 350,
      backgroundColor: 'rgba(7, 5, 12, 0.88)', backdropFilter: 'blur(10px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center'
    }}>
      <div className="glass-panel" style={{
        width: 'min(460px, 92vw)', padding: '30px', borderRadius: '14px',
        textAlign: 'center', border: '1px solid rgba(192, 132, 252, 0.4)'
      }}>
        <div style={{
          display: 'inline-flex', padding: '12px', borderRadius: '50%',
          backgroundColor: 'rgba(139, 92, 246, 0.18)', border: '1.5px solid rgba(139, 92, 246, 0.35)',
          color: '#c084fc', marginBottom: '14px'
        }}>
          <Crown size={30} />
        </div>

        <h2 style={{ margin: '0 0 8px 0', fontSize: '1.25rem', fontWeight: 800, color: 'white' }}>
          Commander in the {fromZone === 'exile' ? 'Exile Zone' : 'Graveyard'}
        </h2>
        <p style={{ color: 'var(--text-soft)', fontSize: '0.88rem', lineHeight: 1.55, margin: '0 0 24px 0' }}>
          <strong><CardHover card={card} className="cm-hover-name" /></strong> {fromZone === 'exile' ? 'was exiled' : 'was put into your graveyard'}. You may return it
          to the command zone. Its commander tax applies when you cast it from there again.
        </p>

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          <button onClick={onReturn} className="btn-premium" style={{ padding: '10px 20px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Crown size={15} />
            Return to Command Zone
          </button>
          <button onClick={onLeave} className="btn-secondary" style={{ padding: '10px 20px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={15} />
            Leave It
          </button>
        </div>
      </div>
    </ChoiceOverlay>
  );
}
