import { useEffect, useState } from 'react';
import { Download, RefreshCw, X, ExternalLink } from 'lucide-react';
import {
  updatesSupported, getUpdateState, onUpdateState, checkForUpdates, checkForUpdatesAtStartup,
  downloadUpdate, installUpdate, openReleasePage, lastCheckWasManual, formatBytes, plainNotes
} from '../services/updates';

// The home screen's update strip (0.25.0). It says nothing until there is
// something to say: an update to download, a download in progress, one ready
// to install — or, after a check the player asked for, "up to date" or why the
// check failed. The desktop build only; the browser build renders nothing.
const strip = (accent) => ({
  flexShrink: 0, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px',
  padding: '9px 16px', margin: '10px 24px 0', borderRadius: '12px', fontSize: '0.78rem',
  color: 'var(--text-primary)', background: `${accent}14`, border: `1px solid ${accent}47`
});
const small = { padding: '5px 12px', fontSize: '0.7rem', gap: '5px' };

export default function UpdateNotice({ checkOnStart = true }) {
  const [state, setState] = useState(null);
  const [dismissed, setDismissed] = useState(null);   // the status/version a "Later" hid
  const [showNotes, setShowNotes] = useState(false);

  useEffect(() => {
    if (!updatesSupported()) return undefined;
    let live = true;
    const off = onUpdateState(next => {
      if (!live) return;
      // An explicit recheck should show even a previously dismissed result.
      if (lastCheckWasManual()) setDismissed(null);
      setState(next);
    });
    getUpdateState().then(next => { if (live && next) setState(next); });
    checkForUpdatesAtStartup(checkOnStart);
    return () => { live = false; off(); };
  }, [checkOnStart]);

  if (!state || state.mode === 'none') return null;
  const key = `${state.status}:${state.latest?.version || ''}`;
  if (dismissed === key) return null;
  const manual = lastCheckWasManual();
  const version = state.latest?.version;
  const title = state.latest?.name && !state.latest.name.startsWith(version) ? `${version} — ${state.latest.name}` : (state.latest?.name || version);
  const later = <button type="button" className="btn-icon" aria-label="Hide this notice" onClick={() => setDismissed(key)}><X size={14} /></button>;

  if (state.status === 'checking') {
    return manual ? <div id="update-notice" data-status="checking" style={strip('#8b5cf6')}><RefreshCw size={14} /> Checking for updates…</div> : null;
  }
  if (state.status === 'none') {
    return manual ? <div id="update-notice" data-status="none" style={strip('#10b981')}>
      <span style={{ flex: 1 }}>ChuckleMagic v{state.currentVersion} is the newest version.</span>{later}
    </div> : null;
  }
  if (state.status === 'error') {
    // A startup check that failed (offline, say) stays quiet; a check the
    // player asked for, or a download, says why.
    if (!manual && !version) return null;
    return <div id="update-notice" data-status="error" style={strip('#f59e0b')}>
      <span style={{ flex: 1 }}>{version ? `The update to ${version} did not finish` : 'Could not check for updates'}: {state.error}</span>
      <button type="button" className="btn-secondary" style={small} onClick={() => checkForUpdates({ manual: true })}><RefreshCw size={12} /> Try again</button>
      {later}
    </div>;
  }
  if (state.status === 'available') {
    return <div id="update-notice" data-status="available" style={{ ...strip('#8b5cf6'), flexDirection: 'column', alignItems: 'stretch' }}>
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <Download size={16} style={{ color: '#c084fc', flexShrink: 0 }} />
        <span style={{ flex: 1 }}><strong style={{ fontWeight: 800 }}>ChuckleMagic {title} is available</strong>
          <span style={{ color: 'var(--text-secondary)' }}> — you have v{state.currentVersion}.</span></span>
        {state.latest?.notes && <button type="button" className="btn-secondary" style={small} onClick={() => setShowNotes(v => !v)}>{showNotes ? 'Hide' : "What's new"}</button>}
        {state.mode === 'install'
          ? <button id="btn-update-download" type="button" className="btn-premium" style={small} onClick={() => downloadUpdate()}><Download size={12} /> Download and install</button>
          : <button id="btn-update-page" type="button" className="btn-premium" style={small} onClick={() => openReleasePage()}><ExternalLink size={12} /> Open the download page</button>}
        {later}
      </div>
      {showNotes && <pre style={{
        margin: 0, maxHeight: '220px', overflowY: 'auto', whiteSpace: 'pre-wrap', fontFamily: 'inherit',
        fontSize: '0.74rem', lineHeight: 1.5, color: 'var(--text-secondary)'
      }}>{plainNotes(state.latest.notes)}</pre>}
    </div>;
  }
  if (state.status === 'downloading') {
    const p = state.progress || {};
    return <div id="update-notice" data-status="downloading" style={strip('#8b5cf6')}>
      <span style={{ flex: 1 }}>Downloading ChuckleMagic {version}… {Math.round(p.percent || 0)}%{p.total ? ` (${formatBytes(p.transferred)} of ${formatBytes(p.total)})` : ''}</span>
      <span style={{ flexBasis: '100%', height: '4px', borderRadius: '2px', background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
        <span style={{ display: 'block', height: '100%', width: `${Math.min(100, p.percent || 0)}%`, background: '#8b5cf6', transition: 'width 0.3s ease' }} />
      </span>
    </div>;
  }
  if (state.status === 'downloaded') {
    return <div id="update-notice" data-status="downloaded" style={strip('#10b981')}>
      <span style={{ flex: 1 }}><strong style={{ fontWeight: 800 }}>ChuckleMagic {version} is ready.</strong>
        <span style={{ color: 'var(--text-secondary)' }}> Restart to update now — or it installs the next time you quit.
          {state.target === 'appimage' ? ' The new AppImage replaces this one, in the same folder, under the new version\'s name.' : ''}</span></span>
      <button id="btn-update-install" type="button" className="btn-premium" style={small} onClick={() => installUpdate()}><RefreshCw size={12} /> Restart to update</button>
    </div>;
  }
  return null;
}
