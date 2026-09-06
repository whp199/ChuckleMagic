import { useState } from 'react';
import { X, Check, Zap } from 'lucide-react';
import { formatManaCost, solveManaPayment, getManaProduction, isUsableManaSource, MANA_COLORS } from '../services/rules';

const COLOR_STYLES = {
  W: { bg: '#f8f6d8', fg: '#111' },
  U: { bg: '#3b82f6', fg: '#fff' },
  B: { bg: '#3f3f46', fg: '#fff' },
  R: { bg: '#ef4444', fg: '#fff' },
  G: { bg: '#22c55e', fg: '#0b2e13' },
  C: { bg: '#94a3b8', fg: '#111' }
};

function ManaPip({ symbol }) {
  const style = COLOR_STYLES[symbol] || { bg: '#cbd5e1', fg: '#111' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: '22px', height: '22px', borderRadius: '50%',
      backgroundColor: style.bg, color: style.fg,
      fontSize: '0.72rem', fontWeight: 800, marginRight: '3px',
      border: '1px solid rgba(0,0,0,0.35)'
    }}>
      {symbol}
    </span>
  );
}

/**
 * Manual mana payment: the player picks which untapped sources to tap.
 * The solver validates that the chosen sources (plus floating mana) cover the
 * cost and works out color assignments, so the player can't misPay.
 */
export default function ManaPaymentModal({
  card,
  baseCost,           // parsed cost (kicker already added by caller)
  pool,               // floating mana pool
  sources,            // all battlefield cards (incl. pre-floated tapped ones)
  solveCtx = {},      // { battlefield, opponentBattlefield, commanderIdentity }
  reasonHint,         // why auto-tap failed, if it did
  onConfirm,          // (paymentSolution, xValue) => void
  onCancel
}) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [xValue, setXValue] = useState(1);

  const manaSources = (sources || []).filter(s => isUsableManaSource(s, { ...solveCtx, allowTapped: true }));
  const selectedSources = manaSources.filter(s => selectedIds.includes(s.instanceId));
  // 0.5.1 review — every PRE-FLOATED source rides along whether selected or
  // not: the solver reserves a floated source's mana out of the anonymous
  // pool only if it can see the source, so leaving one out let restricted
  // floated mana (Cavern of Souls) pay for anything through the raw pool.
  // An unselected unrestricted float still spends exactly as before — the
  // solver re-assigns it through the source's own options.
  const floatedUnselected = (sources || []).filter(s =>
    !selectedIds.includes(s.instanceId) &&
    Object.values(s.floatingFrom || {}).some(v => v > 0));
  const attempt = solveManaPayment(baseCost, pool,
    [...selectedSources, ...floatedUnselected], baseCost.x > 0 ? xValue : 0, solveCtx);

  const costText = baseCost.x > 0
    ? `${formatManaCost(baseCost)} (X = ${xValue})`
    : formatManaCost(baseCost);

  const toggleSource = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const poolTotal = MANA_COLORS.reduce((n, c) => n + (pool?.[c] || 0), 0);
  const dragonMana=(pool?.lots||[]).filter(lot=>lot.restriction?.dragonSpellsOrAbilities)
    .reduce((n,lot)=>n+MANA_COLORS.reduce((sum,c)=>sum+(lot.mana[c]||0),0),0);

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 300,
      backgroundColor: 'rgba(7, 5, 12, 0.9)', backdropFilter: 'blur(10px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center'
    }}>
      <div className="glass-panel" style={{
        width: 'min(640px, 92vw)', maxHeight: '84vh', overflowY: 'auto',
        padding: '26px', borderRadius: '14px',
        border: '1px solid rgba(139, 92, 246, 0.35)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Zap size={18} style={{ color: '#c084fc' }} />
            Pay for {card?.name}
          </h2>
          <button onClick={onCancel} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ color: '#cbd5e1', fontSize: '0.85rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          Cost: <strong>{costText}</strong>
          {poolTotal > 0 && <span style={{ color: '#64748b' }}>(floating mana is spent first)</span>}
        </div>

        {dragonMana>0&&<p style={{color:'#c4b5fd',fontSize:'0.85rem'}}>{dragonMana} floating mana can pay only for Dragon spells or activated abilities of Dragons on the battlefield.</p>}

        {reasonHint && (
          <div style={{
            backgroundColor: 'rgba(244, 63, 94, 0.08)', border: '1px solid rgba(244, 63, 94, 0.25)',
            color: '#fda4af', fontSize: '0.78rem', padding: '8px 12px', borderRadius: '8px', marginBottom: '14px'
          }}>
            {reasonHint}
          </div>
        )}

        {baseCost.x > 0 && (
          <div style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '10px', color: '#cbd5e1', fontSize: '0.85rem' }}>
            Choose X:
            <input
              type="number" min={0} max={99} value={xValue}
              onChange={e => setXValue(Math.max(0, parseInt(e.target.value, 10) || 0))}
              style={{
                width: '64px', padding: '6px 8px', borderRadius: '8px',
                border: '1px solid rgba(139, 92, 246, 0.4)', backgroundColor: 'rgba(0,0,0,0.4)',
                color: 'white', fontWeight: 700
              }}
            />
          </div>
        )}

        <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
          Tap mana sources ({selectedSources.length} selected)
        </div>

        {manaSources.length === 0 ? (
          <div style={{ color: '#64748b', fontSize: '0.85rem', padding: '12px 0' }}>
            No untapped mana sources on your battlefield.
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '18px' }}>
            {manaSources.map(source => {
              const production = getManaProduction(source, solveCtx);
              const selected = selectedIds.includes(source.instanceId);
              // Render each alternative bundle as its pips; alternatives are
              // separated by "/" ("{B}{G}" = both; "{B} / {G}" = a choice)
              const shownOptions = production.options.slice(0, 5);
              return (
                <button
                  key={source.instanceId}
                  onClick={() => toggleSource(source.instanceId)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    padding: '7px 12px', borderRadius: '10px', cursor: 'pointer',
                    border: selected ? '1.5px solid #a78bfa' : '1px solid rgba(255,255,255,0.12)',
                    backgroundColor: selected ? 'rgba(139, 92, 246, 0.25)' : 'rgba(255,255,255,0.03)',
                    color: 'white', fontSize: '0.8rem', fontWeight: 600
                  }}
                >
                  {source.name}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    {shownOptions.map((option, optionIndex) => (
                      <span key={optionIndex} style={{ display: 'inline-flex', alignItems: 'center' }}>
                        {optionIndex > 0 && <span style={{ color: '#64748b', margin: '0 2px' }}>/</span>}
                        {option.cost > 0 && (
                          <span title={`Costs {${option.cost}} to activate`} style={{ color: '#94a3b8', fontSize: '0.68rem', marginRight: '2px' }}>
                            {`{${option.cost}}→`}
                          </span>
                        )}
                        {MANA_COLORS.flatMap(color =>
                          Array.from({ length: option.bundle[color] || 0 }, (_, i) =>
                            <ManaPip key={`${color}${i}`} symbol={color} />)
                        )}
                      </span>
                    ))}
                    {production.options.length > 5 && <span style={{ color: '#64748b', fontSize: '0.7rem' }}>…</span>}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', alignItems: 'center' }}>
          {!attempt.ok && selectedSources.length > 0 && (
            <span style={{ color: '#fda4af', fontSize: '0.75rem', marginRight: 'auto' }}>{attempt.reason}</span>
          )}
          <button onClick={onCancel} className="btn-secondary" style={{ padding: '9px 16px', fontSize: '0.8rem' }}>
            Cancel
          </button>
          <button
            onClick={() => attempt.ok && onConfirm(attempt, xValue)}
            className="btn-premium"
            disabled={!attempt.ok}
            style={{
              padding: '9px 18px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px',
              opacity: attempt.ok ? 1 : 0.4, cursor: attempt.ok ? 'pointer' : 'not-allowed'
            }}
          >
            <Check size={14} />
            Pay & Cast
          </button>
        </div>
      </div>
    </div>
  );
}
