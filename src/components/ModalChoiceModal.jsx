import { useState } from 'react';
import { Layers, Check } from 'lucide-react';

/**
 * Pick the mode(s) of a modal spell — "Choose one —" and its bullets.
 * (0.3.4 V4)
 *
 * Deliberately plain: the modes are oracle sentences, so the useful thing is
 * to show them verbatim and let the player read.
 *
 * `min`/`max` are a RANGE, already resolved against the board. "Choose one or
 * more" is a minimum of one, not "choose all of them", and Akroma's Will's
 * "you may choose both instead" is permission rather than obligation — taking
 * either as an exact count locks the player out of resolving at all.
 */
export default function ModalChoiceModal({
  isOpen, sourceCardName = '', modes = [], min = 1, max = 1, onComplete,
  searchable = false, choiceLabel = 'mode'
}) {
  const [selected, setSelected] = useState([]);
  const [query, setQuery] = useState('');
  if (!isOpen) return null;

  const hi = Math.min(max, modes.length);
  const lo = Math.min(min, hi);
  const ready = selected.length >= lo && selected.length <= hi;

  const toggle = (i) => {
    setSelected(prev => {
      if (prev.includes(i)) return prev.filter(x => x !== i);
      if (prev.length < hi) return [...prev, i];
      // At the limit, replace the oldest pick so clicking always does something.
      return [...prev.slice(1), i];
    });
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(7, 5, 12, 0.92)', backdropFilter: 'blur(12px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 2450, color: '#f8fafc', fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      <div style={{
        width: 'min(620px, 94vw)', maxHeight: '82vh', overflowY: 'auto',
        background: 'rgba(15, 12, 24, 0.97)', border: '1px solid rgba(167, 139, 250, 0.32)',
        borderRadius: '14px', padding: '22px 24px', boxShadow: '0 24px 60px rgba(0,0,0,0.6)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '6px' }}>
          <div style={{
            background: 'linear-gradient(135deg, #a855f7, #6366f1)', borderRadius: '8px',
            padding: '7px', boxShadow: '0 0 14px rgba(168, 85, 247, 0.45)'
          }}>
            <Layers size={18} />
          </div>
          <h2 style={{
            fontSize: '1.25rem', fontWeight: 800, margin: 0,
            background: 'linear-gradient(to right, #ffffff, #a78bfa)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
          }}>
            {sourceCardName}
          </h2>
        </div>
        <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '0 0 16px 0' }}>
          Choose <strong style={{ color: '#c084fc' }}>{lo === hi ? lo : `${lo}–${hi}`}</strong>
          {` ${choiceLabel}${hi === 1 ? '' : 's'}`}
        </p>

        {searchable && <input
          type="search" aria-label={`Search ${choiceLabel}s`} placeholder={`Search ${choiceLabel}s`}
          value={query} onChange={e => setQuery(e.target.value)}
          style={{ width: '100%', boxSizing: 'border-box', padding: '10px', marginBottom: '12px',
            borderRadius: '8px', border: '1px solid #64748b', background: '#0f172a', color: '#f8fafc' }}
        />}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {modes.map((text, i) => {
            if (searchable && !String(text).toLowerCase().includes(query.trim().toLowerCase())) return null;
            const on = selected.includes(i);
            return (
              <button
                key={i}
                onClick={() => toggle(i)}
                style={{
                  textAlign: 'left', padding: '12px 14px', borderRadius: '10px',
                  border: on ? '1px solid rgba(168, 85, 247, 0.75)' : '1px solid rgba(255,255,255,0.09)',
                  background: on ? 'rgba(139, 92, 246, 0.16)' : 'rgba(255,255,255,0.03)',
                  color: '#e2e8f0', fontSize: '0.84rem', lineHeight: 1.45,
                  cursor: 'pointer', transition: 'all 0.15s ease',
                  display: 'flex', gap: '10px', alignItems: 'flex-start'
                }}
              >
                <span style={{
                  flexShrink: 0, width: '18px', height: '18px', marginTop: '1px',
                  borderRadius: '5px', border: on ? 'none' : '1px solid rgba(255,255,255,0.25)',
                  background: on ? 'linear-gradient(135deg, #a855f7, #6366f1)' : 'transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  {on && <Check size={12} />}
                </span>
                {text}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => onComplete({ selectedIndices: selected })}
          disabled={!ready}
          style={{
            marginTop: '18px', width: '100%', padding: '11px', borderRadius: '9px',
            background: ready
              ? 'linear-gradient(135deg, #8b5cf6, #6366f1)' : 'rgba(255,255,255,0.05)',
            border: ready ? 'none' : '1px solid rgba(255,255,255,0.1)',
            color: ready ? '#fff' : '#64748b',
            fontSize: '0.85rem', fontWeight: 700,
            cursor: ready ? 'pointer' : 'not-allowed'
          }}
        >
          Resolve ({selected.length} / {lo === hi ? lo : hi})
        </button>
      </div>
    </div>
  );
}
