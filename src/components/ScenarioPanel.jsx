import { useState, useEffect, useRef } from 'react';
import { FlaskConical, X, Download, Play } from 'lucide-react';

// Scenario panel (0.4.2 Y2c). DEV ONLY — the caller guards on
// `import.meta.env.DEV`, so this never reaches a packaged build and costs the
// shipped bundle nothing.
//
// It is deliberately a text box rather than a card-search-and-drag editor.
// The scenario FORMAT is the product here; this is just a view onto it, and
// the primary author is the harness driving the game through
// `window.__chuckle.do`, which types JSON far faster than it clicks.
//
// The bundled list is served from /scenarios by the dev server.
const BUNDLED = [
  'combat-priority-deadlock',
  'village-rites-cost',
  'scute-swarm-instead',
  'ai-end-step-response',
  'prefloat-double-spend'
];

export default function ScenarioPanel({ onLoad, onCapture }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [status, setStatus] = useState(null);
  const operationRef = useRef(0);

  // `\`` toggles it — out of the way of every gameplay key.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '`' && !/input|textarea/i.test(e.target?.tagName || '')) {
        setOpen(o => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        title="Scenario panel (dev only) — ` to toggle"
        style={{
          position: 'fixed', bottom: '10px', left: '10px', zIndex: 3000,
          background: 'rgba(139,92,246,0.18)', border: '1px solid rgba(139,92,246,0.45)',
          color: '#c084fc', borderRadius: '8px', padding: '6px 8px',
          fontSize: '0.62rem', fontWeight: 700, cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: '5px', fontFamily: 'Outfit'
        }}
      >
        <FlaskConical size={12} /> Scenario
      </button>
    );
  }

  const run = async (fn, okMsg) => {
    const operation = ++operationRef.current;
    const current = () => operationRef.current === operation;
    try {
      const res = await fn(current);
      if (!current() || res?.superseded) return;
      setStatus({ ok: true, msg: res?.warnings?.length ? `${okMsg} — ${res.warnings.join(' ')}` : okMsg });
    } catch (e) {
      if (current()) setStatus({ ok: false, msg: e.message });
    }
  };

  const loadTyped = () => run(async () => {
    const spec = JSON.parse(text);
    return onLoad(spec);
  }, 'Loaded.');

  const loadBundled = (name) => run(async (current) => {
    const spec = await (await fetch(`/scenarios/${name}.json`)).json();
    if (!current()) return { superseded: true };
    setText(JSON.stringify(spec, null, 2));
    return onLoad(spec);
  }, 'Loaded.');

  const capture = () => run(() => {
    const spec = onCapture();
    setText(JSON.stringify(spec, null, 2));
  }, 'Captured the full game, including its stack and choices. Copy the JSON to keep it.');

  return (
    <div style={{
      position: 'fixed', bottom: '10px', left: '10px', zIndex: 3000,
      width: '380px', maxHeight: '70vh', display: 'flex', flexDirection: 'column',
      background: 'rgba(10,7,18,0.97)', border: '1px solid rgba(139,92,246,0.4)',
      borderRadius: '10px', padding: '10px', fontFamily: 'Outfit',
      boxShadow: '0 10px 40px rgba(0,0,0,0.6)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#c084fc', letterSpacing: '0.05em' }}>
          SCENARIO · dev only
        </span>
        <button onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
          <X size={14} />
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '8px' }}>
        {BUNDLED.map(n => (
          <button
            key={n}
            onClick={() => loadBundled(n)}
            style={{
              background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
              color: 'var(--text-secondary)', borderRadius: '5px', padding: '3px 6px',
              fontSize: '0.55rem', cursor: 'pointer', fontFamily: 'Outfit'
            }}
          >
            {n}
          </button>
        ))}
      </div>

      <textarea
        value={text}
        aria-label="Scenario or game capture JSON"
        onChange={e => setText(e.target.value)}
        spellCheck={false}
        placeholder='{ "name": "my-test", "phase": "main1", "player": { "battlefield": ["Grizzly Bears"] } }'
        style={{
          flex: 1, minHeight: '180px', resize: 'vertical',
          background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '6px', color: 'var(--text-soft)', fontSize: '0.6rem',
          fontFamily: 'ui-monospace, Menlo, monospace', padding: '8px', lineHeight: 1.45
        }}
      />

      <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
        <button
          onClick={loadTyped}
          className="btn-primary"
          style={{ flex: 1, fontSize: '0.62rem', padding: '5px', justifyContent: 'center', display: 'flex', alignItems: 'center', gap: '4px' }}
        >
          <Play size={11} /> Load
        </button>
        <button
          onClick={capture}
          className="btn-secondary"
          style={{ flex: 1, fontSize: '0.62rem', padding: '5px', justifyContent: 'center', display: 'flex', alignItems: 'center', gap: '4px' }}
        >
          <Download size={11} /> Capture game
        </button>
      </div>

      {status && (
        <div role="status" style={{
          marginTop: '6px', fontSize: '0.58rem', lineHeight: 1.4,
          color: status.ok ? '#34d399' : '#fb7185'
        }}>
          {status.msg}
        </div>
      )}
    </div>
  );
}
