import { useState, useEffect, useRef } from 'react';
import { AlertTriangle, Info, CheckCircle, Sparkles } from 'lucide-react';

// Tiny module-level pub/sub so any code (including non-React services) can
// raise a toast without prop drilling or context.
//
// 0.51.0 — a toast can carry a `tag` (`toast(message, kind, { tag })`): a
// newer toast with the same tag replaces the older one, and
// `dismissToasts(tag)` takes every toast with that tag down at once. The
// targeting hints ("choose a target — …. Esc to cancel.") are tagged, and
// `ToastScope` dismisses them the moment the targeting ends: they outlived
// it by up to four seconds, telling you to choose a target for a spell
// already on the stack.
let listeners = [];
let nextId = 1;
// The table raises toasts from inside its state updates too, which React works
// out while it draws the table; the host may not change then. It hears of them,
// in the order they came, right after.
const tell = entry => queueMicrotask(() => listeners.forEach(fn => fn(entry)));

// A toast can carry one `action` ({ label, run }): a button that does it and
// takes the toast down. It stays long enough to be read and reached.
// eslint-disable-next-line react-refresh/only-export-components -- intentional shared emitter
export const toast = (message, kind = 'info', { tag = null, action = null } = {}) => tell({ id: nextId++, message, kind, tag, action });
const SHOWN_MS = 4200, ACTION_SHOWN_MS = 15000, HELD_MS = 2000;

// eslint-disable-next-line react-refresh/only-export-components -- intentional shared emitter
export const dismissToasts = (tag) => {
  if (!tag) return;
  tell({ dismiss: tag });
};

/**
 * 0.51.0 — the host's list after one message: a dismissal drops every toast
 * with its tag; a tagged toast replaces the one with the same tag; at most
 * four show. Pure (it is a state updater).
 */
// eslint-disable-next-line react-refresh/only-export-components -- the host's pure updater, unit-tested
export const nextToasts = (prev, entry) => (entry.dismiss
  ? prev.filter(t => t.tag !== entry.dismiss)
  : [...prev.filter(t => !entry.tag || t.tag !== entry.tag).slice(-3), entry]);

/**
 * 0.51.0 — takes down every toast tagged `tag` when `active` turns false
 * (Tabletop: `<ToastScope tag="targeting" active={!!targeting} />`). Renders
 * nothing; its one hook lives here, not in Tabletop.
 */
export function ToastScope({ tag, active }) {
  useEffect(() => {
    if (!active) dismissToasts(tag);
  }, [active, tag]);
  return null;
}

const KIND_STYLES = {
  info: { color: '#38bdf8', border: 'rgba(56, 189, 248, 0.4)', Icon: Info },
  warn: { color: '#fbbf24', border: 'rgba(251, 191, 36, 0.4)', Icon: AlertTriangle },
  success: { color: '#34d399', border: 'rgba(52, 211, 153, 0.4)', Icon: CheckCircle },
  trigger: { color: '#fbbf24', border: 'rgba(251, 191, 36, 0.55)', Icon: Sparkles }
};

export function ToastHost() {
  const [toasts, setToasts] = useState([]);
  const host = useRef(null);

  useEffect(() => {
    // One whose button has the focus or the mouse waits until it is let go.
    const expire = (entry, ms) => setTimeout(() => {
      const button = entry.action && host.current?.querySelector(`[data-cm-toast-button="${entry.id}"]`);
      if (button && (button === document.activeElement || button.matches(':hover'))) { expire(entry, HELD_MS); return; }
      setToasts(prev => prev.filter(t => t.id !== entry.id));
    }, ms);
    const onToast = (entry) => {
      setToasts(prev => nextToasts(prev, entry));
      if (!entry.dismiss) expire(entry, entry.action ? ACTION_SHOWN_MS : SHOWN_MS);
    };
    listeners.push(onToast);
    return () => { listeners = listeners.filter(l => l !== onToast); };
  }, []);

  // 0.51.0 — above the modals (2350–2450, and the mulligan's 4000), below
  // the card preview (6000): at 600 a toast raised while a dialog was open,
  // which is when most rules notices fire, was drawn behind it.
  // There while empty too: a screen reader reads out what is added to it.
  return (
    <div ref={host} aria-live="polite" data-cm-toast-host="" style={{
      position: 'fixed', bottom: '24px', left: '50%', transform: 'translateX(-50%)',
      zIndex: 5000, display: 'flex', flexDirection: 'column', gap: '8px',
      pointerEvents: 'none', alignItems: 'center'
    }}>
      {toasts.map(entry => {
        const style = KIND_STYLES[entry.kind] || KIND_STYLES.info;
        const Icon = style.Icon;
        return (
          <div key={entry.id} data-cm-toast={entry.kind} data-cm-toast-tag={entry.tag || undefined} style={{
            display: 'flex', alignItems: 'center', gap: '10px',
            padding: '10px 18px', borderRadius: '12px',
            backgroundColor: 'rgba(10, 6, 18, 0.95)', backdropFilter: 'blur(10px)',
            border: `1.5px solid ${style.border}`,
            color: 'var(--text-primary)', fontSize: '0.82rem', fontWeight: 600,
            boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
            maxWidth: 'min(560px, 90vw)',
            animation: 'toastIn 0.25s ease-out'
          }}>
            <Icon size={15} style={{ color: style.color, flexShrink: 0 }} />
            {entry.message}
            {entry.action && (
              <button className="btn-secondary" data-cm-toast-action={entry.action.label} data-cm-toast-button={entry.id} style={{ pointerEvents: 'auto', flexShrink: 0, padding: '5px 12px', fontSize: '0.74rem' }}
                onClick={() => { setToasts(prev => prev.filter(t => t.id !== entry.id)); entry.action.run(); }}>
                {entry.action.label}
              </button>
            )}
          </div>
        );
      })}
      <style>{`@keyframes toastIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }`}</style>
    </div>
  );
}
