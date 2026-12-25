import { useEffect, useRef, useState } from 'react';
import { Layers, Check } from 'lucide-react';
import CardHover from './CardHover';
import ChoiceOverlay from './ChoiceOverlay';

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
 *
 * 0.51.0 — `modeCards`, when given, is the card behind each mode (index for
 * index, null for a mode that is only words): a cascade or discover hit, a
 * Leyline in the opening hand, a creature to devour. Its row drives the hover
 * preview, so the card can be read before it is chosen.
 *
 * EDHREC cluster 530 — `budget`, when given, turns the list into a budget of
 * modes (the Seasons' "Choose up to five {P} worth of modes. You may choose
 * the same mode more than once."): `{ total, prices, groups }`, a price and a
 * printed mode for each entry of `modes`, the copies of one printed mode
 * sharing a group. Each printed mode is one row with a count; the answer is
 * still the chosen entries' indices, the first copies of each mode.
 *
 * `unavailable`, when given, holds the indices of the modes that have no legal
 * target: shown, but not to be chosen (CR 700.2a). `taken` holds those already
 * chosen this turn ("choose one that hasn't been chosen this turn").
 */
export default function ModalChoiceModal({
  isOpen, sourceCardName = '', modes = [], min = 1, max = 1, onComplete,
  searchable = false, choiceLabel = 'mode', onCancel = null, confirmLabel = 'Resolve', choiceNote = null,
  modeCards = null, budget = null, unavailable = null, taken = null
}) {
  const [selected, setSelected] = useState([]);
  const [query, setQuery] = useState('');
  const dialog = useRef(null);
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement;
    dialog.current?.querySelector('input,button:not(:disabled)')?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, [isOpen]);
  if (!isOpen) return null;

  const hi = Math.min(max, modes.length);
  const lo = Math.min(min, hi);
  // EDHREC cluster 530 — under a budget: the price paid so far, one row per
  // printed mode, and a step that takes the next copy while the budget holds.
  const spent = budget ? selected.reduce((n, i) => n + (budget.prices[i] || 0), 0) : 0;
  const rows = budget ? [...new Set(budget.groups)].map(group => budget.groups.map((g, i) => (g === group ? i : -1)).filter(i => i >= 0)) : [];
  const ready = budget ? selected.length >= Math.max(1, lo) && spent <= budget.total : selected.length >= lo && selected.length <= hi;
  const step = (copies, delta) => setSelected(prev => {
    const taken = copies.filter(i => prev.includes(i));
    if (delta < 0) return taken.length ? prev.filter(i => i !== taken.at(-1)) : prev;
    const next = copies.find(i => !prev.includes(i));
    const paid = prev.reduce((n, i) => n + (budget.prices[i] || 0), 0);
    return next === undefined || paid + budget.prices[next] > budget.total ? prev : [...prev, next];
  });

  const toggle = (i) => {
    setSelected(prev => {
      if (prev.includes(i)) return prev.filter(x => x !== i);
      if (prev.length < hi) return [...prev, i];
      // At the limit, replace the oldest pick so clicking always does something.
      return [...prev.slice(1), i];
    });
  };

  return (
    <ChoiceOverlay label={sourceCardName} onCancel={onCancel} style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(7, 5, 12, 0.92)', backdropFilter: 'blur(12px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 2450, color: 'var(--text-heading)', fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-label={sourceCardName} onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Escape' && onCancel) { event.preventDefault(); onCancel(); }
        if (event.key !== 'Tab') return;
        const controls = [...dialog.current.querySelectorAll('input,button:not(:disabled)')];
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }} style={{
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
        {budget ? <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 16px 0' }}>
          Choose modes worth up to{' '}<strong style={{ color: '#c084fc' }}>{budget.total} {'{P}'}</strong> — a mode may be chosen more than once
        </p> : <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 16px 0' }}>
          Choose{' '}<strong style={{ color: '#c084fc' }}>{lo === hi ? lo : `${lo}–${hi}`}</strong>
          {` ${choiceLabel}${hi === 1 ? '' : 's'}`}
        </p>}
        {choiceNote && <p style={{ color: '#c4b5fd', fontSize: '.85rem', lineHeight: 1.5, whiteSpace:'pre-line' }}>{choiceNote}</p>}

        {searchable && <input
          type="search" aria-label={`Search ${choiceLabel}s`} placeholder={`Search ${choiceLabel}s`}
          value={query} onChange={e => setQuery(e.target.value)}
          style={{ width: '100%', boxSizing: 'border-box', padding: '10px', marginBottom: '12px',
            borderRadius: '8px', border: '1px solid #64748b', background: 'var(--bg-dark)', color: 'var(--text-heading)' }}
        />}

        {budget && <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {rows.map((copies, row) => {
            const count = copies.filter(i => selected.includes(i)).length, price = budget.prices[copies[0]] || 0, barred = !!unavailable?.includes(copies[0]);
            const more = !barred && count < copies.length && spent + price <= budget.total;
            const stepStyle = enabled => ({ width: '30px', height: '30px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)',
              background: enabled ? 'rgba(139, 92, 246, 0.25)' : 'rgba(255,255,255,0.03)', color: enabled ? '#fff' : 'var(--text-muted)',
              fontSize: '1rem', fontWeight: 700, cursor: enabled ? 'pointer' : 'not-allowed' });
            return (
              <div key={row} data-cm-budget-row={row} style={{ display: 'flex', gap: '10px', alignItems: 'center', padding: '12px 14px', borderRadius: '10px',
                border: count ? '1px solid rgba(168, 85, 247, 0.75)' : '1px solid rgba(255,255,255,0.09)',
                background: count ? 'rgba(139, 92, 246, 0.16)' : 'rgba(255,255,255,0.03)', color: 'var(--text-primary)', fontSize: '0.84rem', lineHeight: 1.45 }}>
                <strong style={{ flexShrink: 0, color: '#c084fc', minWidth: '58px' }}>{'{P}'.repeat(price)}</strong>
                <span style={{ flex: 1, ...(barred ? { color: 'var(--text-muted)' } : null) }}>{modes[copies[0]]}{barred && ' (no legal target)'}</span>
                <button type="button" aria-label={`Remove one: ${modes[copies[0]]}`} disabled={!count} onClick={() => step(copies, -1)} style={stepStyle(count > 0)}>−</button>
                <strong aria-label={`Times chosen: ${count}`} style={{ minWidth: '14px', textAlign: 'center' }}>{count}</strong>
                <button type="button" aria-label={`Add one: ${modes[copies[0]]}`} disabled={!more} onClick={() => step(copies, 1)} style={stepStyle(more)}>+</button>
              </div>
            );
          })}
        </div>}
        {!budget && <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {modes.map((text, i) => {
            if (searchable && !String(text).toLowerCase().includes(query.trim().toLowerCase())) return null;
            const on = selected.includes(i), had = !!taken?.includes(i), barred = had || !!unavailable?.includes(i);
            return (
              <CardHover
                as="button"
                card={modeCards?.[i] || null}
                key={i}
                aria-pressed={on}
                disabled={barred}
                onClick={() => toggle(i)}
                // 0.51.0 — a single-choice option confirms on a double-click
                // (a pay or may gate was two clicks each: pick, then Resolve).
                onDoubleClick={() => { if (hi === 1 && !barred) onComplete({ selectedIndices: [i] }); }}
                style={{
                  textAlign: 'left', padding: '12px 14px', borderRadius: '10px',
                  border: on ? '1px solid rgba(168, 85, 247, 0.75)' : '1px solid rgba(255,255,255,0.09)',
                  background: on ? 'rgba(139, 92, 246, 0.16)' : 'rgba(255,255,255,0.03)',
                  color: barred ? 'var(--text-muted)' : 'var(--text-primary)', fontSize: '0.84rem', lineHeight: 1.45,
                  cursor: barred ? 'not-allowed' : 'pointer', transition: 'all 0.15s ease',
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
                {text}{barred && (had ? ' (already chosen this turn)' : ' (no legal target)')}
              </CardHover>
            );
          })}
        </div>}

        <button
          onClick={() => onComplete({ selectedIndices: budget ? [...selected].sort((a, b) => a - b) : selected })}
          disabled={!ready}
          style={{
            marginTop: '18px', width: '100%', padding: '11px', borderRadius: '9px',
            background: ready
              ? 'linear-gradient(135deg, #8b5cf6, #6366f1)' : 'rgba(255,255,255,0.05)',
            border: ready ? 'none' : '1px solid rgba(255,255,255,0.1)',
            color: ready ? '#fff' : 'var(--text-muted)',
            fontSize: '0.85rem', fontWeight: 700,
            cursor: ready ? 'pointer' : 'not-allowed'
          }}
        >
          {budget ? `${confirmLabel} (${spent} / ${budget.total} {P})` : `${confirmLabel} (${selected.length} / ${lo === hi ? lo : hi})`}
        </button>
        {onCancel && <button type="button" onClick={onCancel} className="btn-secondary"
          style={{ marginTop: 10, width: '100%', padding: 10 }}>Cancel cast</button>}
      </div>
    </ChoiceOverlay>
  );
}
