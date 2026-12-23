import { useSyncExternalStore } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { savedDataNotices } from '../services/savedData';

// 0.101.0 — something the player saved could not be read, or came back from its
// backup. Most of these are found while a screen is opening, so a toast would
// be gone before anybody looked: this strip stays until it is dismissed.
// Renders nothing when all is well. `only` limits it to some of the stores.

const strip = {
  flexShrink: 0, display: 'flex', alignItems: 'center', gap: '10px',
  padding: '9px 16px', borderRadius: '12px', fontSize: '0.78rem', lineHeight: 1.45,
  color: 'var(--text-primary)', background: '#f59e0b14', border: '1px solid #f59e0b47'
};

/** One amber line: an icon, what happened, and whatever can be done about it. */
export function WarningStrip({ children, action = null, style, ...rest }) {
  return (
    <div role="alert" style={{ ...strip, ...style }} {...rest}>
      <AlertTriangle size={16} aria-hidden="true" style={{ color: '#fbbf24', flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{children}</span>
      {action}
    </div>
  );
}

export default function SavedDataNotice({ only = null, style }) {
  const notices = useSyncExternalStore(savedDataNotices.subscribe, savedDataNotices.get, savedDataNotices.get);
  return notices.filter(one => !only || only.includes(one.id)).map(one => (
    <WarningStrip key={one.id} style={style} data-cm-saved-data={`${one.id}:${one.kind}`} action={
      <button type="button" className="btn-icon" aria-label="Hide this notice" onClick={() => savedDataNotices.dismiss(one.id)}><X size={14} /></button>
    }>{one.text}</WarningStrip>
  ));
}
