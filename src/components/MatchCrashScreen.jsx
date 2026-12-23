import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Home, Trash2, Undo2 } from 'lucide-react';
import { matchRecovery } from '../services/matchRecovery';
import { answersItself } from './engineFaultModel';

/**
 * What stands in for the table when it cannot be drawn at all (0.101) — the
 * `match` variant of ErrorBoundary. The match is not lost: the recorder
 * (services/matchRecovery.js) still has the states before this one, so the
 * first button goes back to the newest that is not known to crash as well,
 * where the table asks what to do about the thing that failed. The other two
 * leave: home with the match kept, or home with it discarded.
 *
 * It erases nothing else. The old screen's "Reset Cache" and "Full reset"
 * deleted the card cache or every saved setting for a fault that is in one
 * match.
 *
 * With nobody at the table it goes back by itself; a table of AI players has
 * no one to press the button.
 */
export default function MatchCrashScreen({ error, errorInfo, onGoBack, onHome, onDiscard }) {
  const [found, setFound] = useState({ point: null, looked: false });
  const { point } = found;

  // In an effect, not while rendering: React draws a crash more than once,
  // and each asking of the recorder is one failure of the point it gave last.
  // A resumed match may have crashed before its earlier points were read from
  // disk, so an empty answer is asked for once more when they are.
  useEffect(() => {
    let here = true;
    const look = async () => {
      let state = matchRecovery.crash(error);
      if (!state) { await matchRecovery.ready(); state = here ? matchRecovery.crash(error) : null; }
      if (here) setFound({ point: state, looked: true });
    };
    look();
    return () => { here = false; };
  }, [error]);

  const alone = answersItself(point);
  useEffect(() => {
    if (!alone) return undefined;
    const timer = setTimeout(() => onGoBack(point), 400);
    return () => clearTimeout(timer);
  }, [alone, point, onGoBack]);

  return <MatchCrashView {...found} alone={alone} onGoBack={() => onGoBack(point)} onHome={onHome} onDiscard={onDiscard}
    diagnostics={() => `${matchRecovery.diagnostics(point?.engineFault, point, error)}\n\nComponents:${errorInfo?.componentStack || ' not known'}`} />;
}

/** The screen itself: `point` is where "Go back" goes, `looked` whether the search for one is over. */
export function MatchCrashView({ point, looked, alone, onGoBack, onHome, onDiscard, diagnostics }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(diagnostics()).then(() => setCopied(true)).catch(() => {});
  };
  const button = { padding: '10px 18px', fontSize: '0.88rem', borderRadius: '10px' };

  return (
    <div role="alert" data-cm-match-crash style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', boxSizing: 'border-box',
      backgroundColor: 'var(--table-bg)', color: 'var(--text-soft)', fontFamily: 'Outfit, system-ui, sans-serif'
    }}>
      <div style={{
        width: '100%', maxWidth: '560px', padding: '32px', boxSizing: 'border-box', borderRadius: '18px',
        border: '1px solid var(--ui-border-strong)', background: 'var(--panel-bg)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
          <AlertTriangle size={28} aria-hidden="true" style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
          <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, lineHeight: 1.3, color: 'var(--text-heading)' }}>The table could not be shown</h1>
        </div>
        <p style={{ margin: '0 0 20px', fontSize: '0.94rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
          {alone ? 'The program ran into an error. The match is going back to the last point that worked.'
            : point ? 'The program ran into an error while drawing the match. You can go back to the last point that worked and play on from there. Your decks and settings are not affected.'
              : looked ? 'The program ran into an error while drawing the match, and no earlier point of it is left to go back to. Your decks and settings are not affected.'
                : 'The program ran into an error while drawing the match. Looking for an earlier point to go back to.'}
        </p>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {point ? (
            <button className="btn-premium" data-cm-crash-back onClick={onGoBack} style={button}>
              <Undo2 size={16} aria-hidden="true" />
              Go back to the last good point
            </button>
          ) : null}
          <button className={looked && !point ? 'btn-premium' : 'btn-secondary'} data-cm-crash-home onClick={onHome} style={button}>
            <Home size={16} aria-hidden="true" />
            Home screen
          </button>
          <button className="btn-secondary" data-cm-crash-discard onClick={onDiscard} style={button}>
            <Trash2 size={16} aria-hidden="true" />
            Discard this match
          </button>
          <button className="btn-secondary" data-cm-crash-copy onClick={copy} style={button}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy diagnostics'}
          </button>
        </div>
        <p style={{ margin: '16px 0 0', fontSize: '0.8rem', lineHeight: 1.5, color: 'var(--text-muted)' }}>
          From the home screen you can resume the match later or discard it there.
        </p>
      </div>
    </div>
  );
}
