import { Wand2, Trash2, X } from 'lucide-react';

// Name-correction step (0.6.1, moved out of DeckImporter). Shown only when
// Scryfall could not resolve something in a decklist that was just chosen —
// pick a suggestion, type a correction, or drop the card. Controlled: the
// home screen owns the list so the fixes apply against the parsed names.
//
// Four-seat series, step 5B (§0.4 M28): `seatId` is the seat whose deck it
// is; `persona` (a pod's opponent cards) names it — "Liliana's deck".
export default function FixNamesModal({ seatId, persona = null, unresolved, onChange, onApply, onCancel }) {
  const label = seatId === 'player' ? 'your deck' : persona ? `${persona.short}'s deck` : "the opponent's deck";

  const update = (idx, patch) => onChange(unresolved.map((f, i) => (i === idx ? { ...f, ...patch } : f)));

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 460,
      background: 'rgba(6, 4, 11, 0.9)', backdropFilter: 'blur(10px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px'
    }}>
      <div className="glass-panel" style={{
        width: 'min(680px, 96vw)', maxHeight: '86vh', display: 'flex', flexDirection: 'column',
        padding: '22px 24px', borderRadius: '16px', border: '1px solid rgba(251, 191, 36, 0.35)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
          <Wand2 size={18} style={{ color: '#fbbf24' }} />
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-heading)' }}>
            {unresolved.length} card name{unresolved.length > 1 ? 's' : ''} in {label} didn&apos;t match
          </h2>
          <button onClick={onCancel} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}>
            <X size={18} />
          </button>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', margin: '0 0 16px 0' }}>
          Pick a suggested spelling, type a correction, or remove the card.
        </p>

        <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '4px' }}>
          {unresolved.map((fix, idx) => (
            <div key={fix.original} style={{
              display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
              padding: '10px 14px', borderRadius: '10px',
              background: fix.removed ? 'rgba(244, 63, 94, 0.05)' : 'rgba(251, 191, 36, 0.05)',
              border: `1px solid ${fix.removed ? 'rgba(244, 63, 94, 0.25)' : 'rgba(251, 191, 36, 0.22)'}`
            }}>
              <span style={{
                fontFamily: 'monospace', fontSize: '0.76rem', color: '#fbbf24', minWidth: '150px',
                textDecoration: fix.removed ? 'line-through' : 'none', opacity: fix.removed ? 0.5 : 1
              }}>
                {fix.original}
              </span>
              {!fix.removed && (
                <>
                  <input
                    value={fix.replacement}
                    onChange={e => update(idx, { replacement: e.target.value })}
                    style={{
                      flex: 1, minWidth: '170px', padding: '7px 10px', borderRadius: '8px',
                      border: '1px solid rgba(139, 92, 246, 0.3)', background: 'rgba(0,0,0,0.45)',
                      color: 'white', fontSize: '0.78rem', fontFamily: 'monospace', outline: 'none'
                    }}
                  />
                  {fix.suggestions.length > 0 && (
                    <select
                      value=""
                      onChange={e => e.target.value && update(idx, { replacement: e.target.value })}
                      style={{
                        padding: '7px 8px', borderRadius: '8px', fontSize: '0.72rem',
                        border: '1px solid rgba(56, 189, 248, 0.3)', background: 'rgba(0,0,0,0.45)', color: '#38bdf8'
                      }}
                    >
                      <option value="">Suggestions…</option>
                      {fix.suggestions.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  )}
                </>
              )}
              <button
                onClick={() => update(idx, { removed: !fix.removed })}
                className="btn-secondary"
                style={{ padding: '6px 11px', fontSize: '0.68rem', display: 'flex', alignItems: 'center', gap: '5px' }}
              >
                <Trash2 size={11} />
                {fix.removed ? 'Keep' : 'Remove'}
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '18px' }}>
          <button onClick={onCancel} className="btn-secondary" style={{ padding: '10px 18px', fontSize: '0.8rem' }}>
            Cancel
          </button>
          <button onClick={onApply} className="btn-premium" style={{ padding: '10px 20px', fontSize: '0.8rem' }}>
            <Wand2 size={14} />
            Apply &amp; continue
          </button>
        </div>
      </div>
    </div>
  );
}
