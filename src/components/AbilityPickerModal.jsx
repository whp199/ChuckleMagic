import { Zap, X } from 'lucide-react';
import { describeCost } from '../engine/abilities';
import CardHover from './CardHover';
import ChoiceOverlay from './ChoiceOverlay';

// Pick which of a permanent's activated abilities to use (0.3.0 R2). Cards
// with a single ability skip this and activate directly; this only appears
// when the compiler found more than one.
export default function AbilityPickerModal({ card, abilities = [], onChoose, onCancel }) {
  if (!card || abilities.length === 0) return null;

  return (
    <ChoiceOverlay label={card?.name} style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(7, 5, 12, 0.9)', backdropFilter: 'blur(12px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 2400, color: 'var(--text-heading)', fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      <div role="dialog" aria-modal="true" aria-label={`${card.name}: choose an ability`} style={{
        width: 'min(560px, 92vw)', maxHeight: '80vh', overflowY: 'auto',
        background: 'rgba(15, 12, 24, 0.96)', border: '1px solid rgba(167, 139, 250, 0.3)',
        borderRadius: '14px', padding: '22px 24px',
        boxShadow: '0 24px 60px rgba(0,0,0,0.6)'
      }}>
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
          borderBottom: '1px solid rgba(167,139,250,0.2)', paddingBottom: '12px', marginBottom: '16px'
        }}>
          <span style={{
            fontSize: '1rem', fontWeight: 800, letterSpacing: '0.05em',
            textTransform: 'uppercase', color: '#a78bfa'
          }}>
            <CardHover card={card} className="cm-hover-name" />
          </span>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            choose an ability
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {abilities.map((ability) => (
            <button
              key={ability.id}
              id={`btn-ability-${ability.id}`}
              onClick={() => onChoose(ability)}
              style={{
                display: 'flex', alignItems: 'flex-start', gap: '12px', textAlign: 'left',
                background: 'rgba(167, 139, 250, 0.08)', border: '1px solid rgba(167, 139, 250, 0.28)',
                borderRadius: '10px', padding: '12px 14px', cursor: 'pointer', color: 'var(--text-primary)'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(167, 139, 250, 0.18)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(167, 139, 250, 0.08)'; }}
            >
              <Zap size={15} style={{ color: '#a78bfa', flexShrink: 0, marginTop: '2px' }} />
              <span style={{ flex: 1 }}>
                <span style={{
                  display: 'block', fontWeight: 800, fontSize: '0.8rem',
                  color: '#c4b5fd', letterSpacing: '0.03em'
                }}>
                  {describeCost(ability) || 'No cost'}
                </span>
                <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                  {/* effectText omits the cost, which the line above already shows */}
                  {ability.effectText || ability.raw}
                </span>
                {ability.equipGrant && <span style={{display:'block',fontSize:'0.72rem',color:'#7dd3fc',marginTop:'5px'}}>
                  From {ability.equipGrant.sourceName}
                </span>}
                {ability.activationGrant && <span style={{display:'block',fontSize:'0.72rem',color:'#7dd3fc',marginTop:'5px'}}>
                  From {ability.activationGrant.sourceName}
                </span>}
                {ability.borrowedGrant && <span style={{display:'block',fontSize:'0.72rem',color:'#7dd3fc',marginTop:'5px'}}>
                  From {ability.borrowedGrant.donorName}{ability.borrowedGrant.duration === 'turn' ? ' · until end of turn' : ''}{Number.isFinite(ability.borrowedGrant.expiresAtTurn) ? ' · until its controller’s next turn' : ''}
                  {ability.borrowedGrant.blueAsAnyColor && ability.borrowedGrant.controller === 'player' && <><br />You may spend blue mana as any color for this ability.</>}
                </span>}
                {ability.timing === 'sorcery' && (
                  <span style={{ display: 'block', fontSize: '0.62rem', color: '#f59e0b', marginTop: '4px', fontWeight: 700 }}>
                    SORCERY SPEED
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>

        <button
          onClick={onCancel}
          className="btn-secondary"
          style={{ marginTop: '18px', display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 16px', fontSize: '0.72rem' }}
        >
          <X size={13} /> Cancel
        </button>
      </div>
    </ChoiceOverlay>
  );
}
