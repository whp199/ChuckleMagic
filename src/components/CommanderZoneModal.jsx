import { Crown, Layers } from 'lucide-react';
import CardHover from './CardHover';
import ChoiceOverlay from './ChoiceOverlay';

const PLACES = {
  graveyard: { title: 'Commander in the Graveyard', came: 'was put into your graveyard', leave: 'Leave It' },
  exile: { title: 'Commander in the Exile Zone', came: 'was exiled', leave: 'Leave It' },
  hand: { title: 'Commander in Your Hand', came: 'came to your hand', leave: 'Keep It in Hand' },
  library: { title: 'Commander in Your Library', came: 'was put into your library', leave: 'Leave It in the Library' }
};

/**
 * The choice about a commander of the player's that came to the graveyard,
 * exile, their hand or their library: put it into the command zone, or leave
 * it where it went.
 */
export default function CommanderZoneModal({ card, fromZone, onReturn, onLeave }) {
  if (!card) return null;
  const place = PLACES[fromZone] || PLACES.graveyard;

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
          {place.title}
        </h2>
        <p style={{ color: 'var(--text-soft)', fontSize: '0.88rem', lineHeight: 1.55, margin: '0 0 24px 0' }}>
          <strong><CardHover card={card} className="cm-hover-name" /></strong> {place.came}. You may return it
          to the command zone. Its commander tax applies when you cast it from there again.
        </p>

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          <button onClick={onReturn} className="btn-premium" style={{ padding: '10px 20px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Crown size={15} />
            Return to Command Zone
          </button>
          <button onClick={onLeave} className="btn-secondary" style={{ padding: '10px 20px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={15} />
            {place.leave}
          </button>
        </div>
      </div>
    </ChoiceOverlay>
  );
}
