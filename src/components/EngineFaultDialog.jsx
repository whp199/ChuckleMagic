import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, Home } from 'lucide-react';
import ChoiceOverlay from './ChoiceOverlay';

/**
 * The program failed and the table was put back (0.101): what failed, in one
 * sentence, and the ways on (engineFaultModel.js). There is no Escape and no
 * close button — the table is frozen until one of the answers is given, and
 * every answer moves it. "View battlefield" works over it like over any
 * other question (ChoiceOverlay).
 */
export default function EngineFaultDialog({ text, choices, onChoose, onLeave, diagnostics }) {
  const [copied, setCopied] = useState(false);
  const dialog = useRef(null);
  useEffect(() => { dialog.current?.querySelector('button')?.focus(); }, []);

  const copy = () => {
    navigator.clipboard?.writeText(diagnostics()).then(() => setCopied(true)).catch(() => {});
  };
  // Tab stays inside, and no table hotkey (Space passes priority) sees a key pressed here.
  const onKeyDown = (event) => {
    event.stopPropagation();
    if (event.key !== 'Tab') return;
    const stops = [...dialog.current.querySelectorAll('button')];
    const at = stops.indexOf(document.activeElement);
    event.preventDefault();
    stops[(at + (event.shiftKey ? stops.length - 1 : 1)) % stops.length]?.focus();
  };

  return (
    <ChoiceOverlay label={text.title} style={{
      position: 'fixed', inset: 0, backgroundColor: 'rgba(7, 5, 12, 0.88)', backdropFilter: 'blur(10px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', boxSizing: 'border-box',
      zIndex: 2600, color: 'var(--text-heading)', fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      <div ref={dialog} role="alertdialog" aria-modal="true" aria-labelledby="engine-fault-title" aria-describedby="engine-fault-body"
        data-cm-engine-fault onKeyDown={onKeyDown} style={{
          width: '100%', maxWidth: '520px', maxHeight: '100%', overflowY: 'auto', padding: '26px', boxSizing: 'border-box',
          borderRadius: '16px', border: '1px solid var(--ui-border-strong)', background: 'var(--panel-bg)',
          boxShadow: '0 24px 70px rgba(0, 0, 0, 0.7)'
        }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
          <AlertTriangle size={24} aria-hidden="true" style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
          <h2 id="engine-fault-title" style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, lineHeight: 1.3 }}>{text.title}</h2>
        </div>
        <p id="engine-fault-body" style={{ margin: '0 0 18px', fontSize: '0.9rem', lineHeight: 1.55, color: 'var(--text-secondary)' }}>
          {text.body}
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {choices.map((choice, i) => (
            <button key={choice.id} data-cm-fault-choice={choice.id} onClick={() => onChoose(choice.id)}
              className={i === 0 ? 'btn-premium' : 'btn-secondary'}
              style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '3px', padding: '11px 16px', textAlign: 'left', borderRadius: '10px' }}>
              <span style={{ fontSize: '0.92rem', fontWeight: 600 }}>{choice.label}</span>
              <span style={{ fontSize: '0.78rem', fontWeight: 400, opacity: 0.85, lineHeight: 1.4 }}>{choice.hint}</span>
            </button>
          ))}
        </div>
        {text.after ? <p style={{ margin: '14px 0 0', fontSize: '0.82rem', lineHeight: 1.5, color: 'var(--text-secondary)' }}>{text.after}</p> : null}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--ui-border)' }}>
          <button className="btn-secondary" data-cm-fault-copy onClick={copy} style={{ fontSize: '0.78rem', padding: '7px 12px' }}>
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy diagnostics'}
          </button>
          {text.after ? (
            <button className="btn-secondary" data-cm-fault-home onClick={onLeave} style={{ fontSize: '0.78rem', padding: '7px 12px' }}>
              <Home size={14} aria-hidden="true" />
              Home screen
            </button>
          ) : null}
        </div>
      </div>
    </ChoiceOverlay>
  );
}
