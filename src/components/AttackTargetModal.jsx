import { Swords, User, X } from 'lucide-react';
import { loyaltyOf } from '../engine/planeswalkers';

// Choose what an attacker is attacking (0.3.0 R5). Only shown when the
// defender actually controls a planeswalker, so ordinary games never see it.
export default function AttackTargetModal({ attackerName, walkers = [], onChoose, onCancel }) {
  if (!attackerName) return null;

  const row = (key, label, sub, icon, onClick) => (
    <button
      key={key}
      id={`btn-attack-target-${key}`}
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: '12px', textAlign: 'left', width: '100%',
        background: 'rgba(244, 63, 94, 0.08)', border: '1px solid rgba(244, 63, 94, 0.28)',
        borderRadius: '10px', padding: '12px 14px', cursor: 'pointer', color: '#e2e8f0'
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(244, 63, 94, 0.18)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(244, 63, 94, 0.08)'; }}
    >
      {icon}
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', fontWeight: 800, fontSize: '0.82rem', color: '#fda4af' }}>{label}</span>
        <span style={{ display: 'block', fontSize: '0.72rem', color: '#94a3b8', marginTop: '2px' }}>{sub}</span>
      </span>
    </button>
  );

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(7, 5, 12, 0.9)', backdropFilter: 'blur(12px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 2400, color: '#f8fafc', fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      <div style={{
        width: 'min(520px, 92vw)', background: 'rgba(15, 12, 24, 0.96)',
        border: '1px solid rgba(244, 63, 94, 0.3)', borderRadius: '14px',
        padding: '22px 24px', boxShadow: '0 24px 60px rgba(0,0,0,0.6)'
      }}>
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
          borderBottom: '1px solid rgba(244,63,94,0.2)', paddingBottom: '12px', marginBottom: '16px'
        }}>
          <span style={{
            fontSize: '1rem', fontWeight: 800, letterSpacing: '0.05em',
            textTransform: 'uppercase', color: '#fb7185'
          }}>
            {attackerName}
          </span>
          <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
            what is it attacking?
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {row('player', 'The opponent', 'Damage hits their life total', <User size={16} style={{ color: '#fb7185' }} />,
            () => onChoose(null))}
          {walkers.map(w =>
            row(w.instanceId, w.name, `Planeswalker · ${loyaltyOf(w)} loyalty`,
              <Swords size={16} style={{ color: '#fb7185' }} />,
              () => onChoose(w.instanceId)))}
        </div>

        <button
          onClick={onCancel}
          className="btn-secondary"
          style={{ marginTop: '18px', display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 16px', fontSize: '0.72rem' }}
        >
          <X size={13} /> Cancel
        </button>
      </div>
    </div>
  );
}
