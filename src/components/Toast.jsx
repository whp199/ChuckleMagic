import { useState, useEffect } from 'react';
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

// eslint-disable-next-line react-refresh/only-export-components -- intentional shared emitter
export const toast = (message, kind = 'info', { tag = null } = {}) => {
  listeners.forEach(fn => fn({ id: nextId++, message, kind, tag }));
};

// eslint-disable-next-line react-refresh/only-export-components -- intentional shared emitter
export const dismissToasts = (tag) => {
  if (!tag) return;
  listeners.forEach(fn => fn({ dismiss: tag }));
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

  useEffect(() => {
    const onToast = (entry) => {
      setToasts(prev => nextToasts(prev, entry));
      if (entry.dismiss) return;
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== entry.id));
      }, 4200);
    };
    listeners.push(onToast);
    return () => { listeners = listeners.filter(l => l !== onToast); };
  }, []);

  if (toasts.length === 0) return null;

  // 0.51.0 — above the modals (2350–2450, and the mulligan's 4000), below
  // the card preview (6000): at 600 a toast raised while a dialog was open,
  // which is when most rules notices fire, was drawn behind it.
  return (
    <div style={{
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
          </div>
        );
      })}
      <style>{`@keyframes toastIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }`}</style>
    </div>
  );
}
