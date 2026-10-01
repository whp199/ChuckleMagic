import { X, ChevronRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import ChoiceOverlay from './ChoiceOverlay';

export default function AdditionalCastCostModal({ sourceName, options = [], graveyard = false, onChoose, onCancel }) {
  const dialog = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.querySelector('button:not(:disabled)')?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, []);
  const handleKeyDown = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCancel(); }
    if (event.key !== 'Tab') return;
    const buttons = [...dialog.current.querySelectorAll('button:not(:disabled)')];
    const first = buttons[0], last = buttons.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };
  return (
    <ChoiceOverlay label={sourceName} style={{ position: 'fixed', inset: 0, background: 'rgba(7, 5, 12, 0.92)',
      backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 2450, color: 'var(--text-heading)', fontFamily: 'Outfit, Inter, sans-serif' }}>
      <section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="additional-cost-title" onKeyDown={handleKeyDown}
        style={{ width: 'min(500px, 92vw)', maxHeight: '85vh', overflowY: 'auto', boxSizing: 'border-box',
          padding: 24, borderRadius: 14, background: '#100d1b',
          border: '1px solid rgba(167, 139, 250, 0.32)', boxShadow: '0 24px 60px rgba(0,0,0,0.6)' }}>
        <p style={{ margin: '0 0 8px', color: '#c4b5fd', fontSize: '0.75rem', fontWeight: 700 }}>{graveyard?'CAST FROM GRAVEYARD':'ADDITIONAL COST'}</p>
        <h2 id="additional-cost-title" style={{ margin: 0, fontSize: '1.4rem' }}>{sourceName}</h2>
        <p style={{ color: 'var(--text-soft)', fontSize: '0.88rem', lineHeight: 1.5, margin: '10px 0 20px' }}>
          {graveyard?'Choose the casting permission and cost to use.':'Choose one cost to pay along with this spell’s mana cost.'}
        </p>
        <div style={{ display: 'grid', gap: 10 }}>
          {options.map(option => (
            <button key={option.optionIndex} disabled={!option.available}
              data-additional-cost-option={option.optionIndex}
              onClick={() => onChoose(option.optionIndex)}
              style={{ padding: '15px 16px', textAlign: 'left', display: 'flex', alignItems: 'center',
                justifyContent: 'space-between', gap: 14, borderRadius: 10,
                border: '1px solid rgba(167, 139, 250, 0.25)', background: 'rgba(139, 92, 246, 0.09)',
                color: option.available ? 'var(--text-heading)' : 'var(--text-secondary)', opacity: option.available ? 1 : 0.65,
                cursor: option.available ? 'pointer' : 'not-allowed', font: 'inherit' }}>
              <span>
                <span style={{ display: 'block', fontWeight: 700, fontSize: '0.95rem' }}>{option.label}</span>
                {!option.available && <span style={{ display: 'block', marginTop: 5, fontSize: '0.78rem' }}>
                  {option.reason || 'You cannot pay this cost.'}
                </span>}
              </span>
              {option.available && <ChevronRight size={18} aria-hidden="true" />}
            </button>
          ))}
        </div>
        <button onClick={onCancel} className="btn-secondary"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            marginTop: 18, width: '100%', padding: 11 }}>
          <X size={15} aria-hidden="true" /> Cancel Cast
        </button>
      </section>
    </ChoiceOverlay>
  );
}
