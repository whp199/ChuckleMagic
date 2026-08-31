import { useState } from 'react';
import CardWidget from './CardWidget';
import { Swords, Check } from 'lucide-react';
import { getStats } from '../services/rules';

/**
 * CR 510.1c — the ATTACKING player announces a damage assignment order among
 * the creatures blocking each of their attackers.
 *
 * This engine never asked. A reported game had Lathril (2 power) blocked by a
 * 0/4 Wall and a 1/1: both points went into the Wall, nothing died, and no
 * choice was offered. 0.4.2 replaced declaration order with an
 * ascending-lethal sort — defensible, and still the engine deciding for you.
 *
 * Only opens for attackers with MORE THAN ONE blocker, which is rare, so
 * ordinary combat is untouched. Blockers are pre-ordered by the same
 * ascending-lethal heuristic, so confirming immediately reproduces 0.4.2's
 * behaviour and the prompt costs one click when the player does not care.
 */
export default function DamageOrderModal({ isOpen, assignments = [], statics, onHover, onComplete }) {
  // { [attackerInstanceId]: [blockerInstanceId, …] }
  const [order, setOrder] = useState(() => seedOrder(assignments, statics));

  if (!isOpen || assignments.length === 0) return null;

  const move = (attackerId, blockerId, delta) => {
    setOrder(prev => {
      const list = [...(prev[attackerId] || [])];
      const i = list.indexOf(blockerId);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= list.length) return prev;
      [list[i], list[j]] = [list[j], list[i]];
      return { ...prev, [attackerId]: list };
    });
  };

  return (
    <div style={{
      position: 'fixed', inset: 0,
      backgroundColor: 'rgba(7, 5, 12, 0.96)', backdropFilter: 'blur(16px)',
      display: 'flex', flexDirection: 'column', zIndex: 2500, padding: '24px',
      color: '#f8fafc', fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        borderBottom: '1px solid rgba(239, 68, 68, 0.25)',
        paddingBottom: '16px', marginBottom: '20px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            background: 'linear-gradient(135deg, #ef4444, #b91c1c)',
            borderRadius: '8px', padding: '8px',
            boxShadow: '0 0 15px rgba(239, 68, 68, 0.45)'
          }}>
            <Swords size={22} className="text-white" />
          </div>
          <div>
            <h2 style={{
              fontSize: '1.4rem', fontWeight: 800, margin: 0, letterSpacing: '0.02em',
              background: 'linear-gradient(to right, #ffffff, #fca5a5)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
            }}>
              Damage Assignment Order
            </h2>
            <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '4px 0 0 0' }}>
              Your attacker must assign <strong style={{ color: '#fca5a5' }}>lethal damage</strong> to
              each blocker before moving to the next (CR 510.1c)
            </p>
          </div>
        </div>

        <button
          onClick={() => onComplete(order)}
          style={{
            padding: '10px 24px', borderRadius: '8px',
            background: 'linear-gradient(135deg, #ef4444, #b91c1c)',
            border: 'none', color: '#ffffff', fontSize: '0.85rem', fontWeight: 700,
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px',
            boxShadow: '0 0 15px rgba(239, 68, 68, 0.35)', transition: 'all 0.2s ease'
          }}
          onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'none'; }}
        >
          <Check size={16} />
          Assign Damage
        </button>
      </div>

      <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {assignments.map(({ attacker, blockers }) => {
          const list = order[attacker.instanceId] || [];
          const power = statsFor(attacker, statics).power;
          return (
            <div key={attacker.instanceId} style={{
              border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '12px',
              padding: '16px', background: 'rgba(239, 68, 68, 0.04)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ flexShrink: 0 }}>
                  <CardWidget card={attacker} onHover={onHover} isMini />
                </div>
                <div style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>
                  <strong style={{ color: '#fca5a5' }}>{attacker.name}</strong> has{' '}
                  <strong>{power}</strong> damage to assign among {list.length} blockers.
                  <div style={{ color: '#64748b', fontSize: '0.75rem', marginTop: '4px' }}>
                    Damage goes to the first blocker until it would be lethal, then the next.
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '14px', flexWrap: 'wrap' }}>
                {list.map((blockerId, i) => {
                  const blocker = blockers.find(b => b.instanceId === blockerId);
                  if (!blocker) return null;
                  return (
                    <div key={blockerId} style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
                      border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', padding: '8px',
                      background: 'rgba(255,255,255,0.03)'
                    }}>
                      <div style={{
                        fontSize: '0.7rem', fontWeight: 800, color: '#fca5a5', letterSpacing: '0.08em'
                      }}>
                        #{i + 1}
                      </div>
                      <CardWidget card={blocker} onHover={onHover} isMini />
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          onClick={() => move(attacker.instanceId, blockerId, -1)}
                          disabled={i === 0}
                          style={arrowStyle(i === 0)}
                          aria-label={`Move ${blocker.name} earlier in the damage order`}
                        >
                          ←
                        </button>
                        <button
                          onClick={() => move(attacker.instanceId, blockerId, 1)}
                          disabled={i === list.length - 1}
                          style={arrowStyle(i === list.length - 1)}
                          aria-label={`Move ${blocker.name} later in the damage order`}
                        >
                          →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const arrowStyle = (disabled) => ({
  padding: '2px 10px', borderRadius: '6px',
  background: disabled ? 'rgba(255,255,255,0.03)' : 'rgba(239, 68, 68, 0.15)',
  border: `1px solid ${disabled ? 'rgba(255,255,255,0.06)' : 'rgba(239, 68, 68, 0.35)'}`,
  color: disabled ? '#475569' : '#fca5a5',
  cursor: disabled ? 'not-allowed' : 'pointer', fontSize: '0.8rem', fontWeight: 700
});

const statsFor = (card, statics) =>
  getStats(card, statics ? statics.get(card.instanceId) : undefined);

/**
 * The default order is the ascending-lethal sort 0.4.2 shipped, so a player
 * who does not care confirms and gets exactly what the engine used to do on
 * its own. The prompt adds a choice; it does not change the default answer.
 */
const seedOrder = (assignments, statics) => {
  const out = {};
  assignments.forEach(({ attacker, blockers }) => {
    const lethalPer = (b) => statsFor(b, statics).toughness;
    out[attacker.instanceId] = [...blockers]
      .sort((a, b) => lethalPer(a) - lethalPer(b))
      .map(b => b.instanceId);
  });
  return out;
};
