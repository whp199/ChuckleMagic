import { useEffect, useRef, useState } from 'react';
import { Terminal } from 'lucide-react';
import { formatLogLine } from './logFormat';
import { followsLog } from './logFollow';

// 5A (the four-seat series, plan §10.2) — the SEAT LABEL a log line opens
// with, when it opens with one: `PLAYER`, `AI`, `AI2`, `AI3`. A line is
// tinted by that label alone — the two-seat colours (cyan for PLAYER, purple
// for AI) are what they have always been, and a pod seat's lines take its
// persona accent from `accents` (`{ AI2: '#a855f7', … }`), so a scroll back
// through three opponents' turns can be read by colour. The `\b` matters:
// "AI2 casts" is AI2's line, not AI's.
const SEAT_LABEL_RE = /^(PLAYER|AI\d*)\b/;

// 0.51.0 — `names` (Tabletop's `logNames`, `{ PLAYER: 'You', AI: 'Chandra',
// … }`) is how a seat label is DRAWN: step changes become quiet dividers
// ("Chandra · Declare Attackers") and an AI seat's lines open with its
// persona (logFormat.js). The tint is still read off the stored line.
export default function GameLog({ logHistory, accents = null, names = null }) {
  const containerRef = useRef(null);
  // 0.51.0 — the log follows the newest line only while you are AT the
  // bottom. Scrolled up to read back (during an AI turn, say), it stays
  // where you are and counts what arrived below: the "↓ N new" pill.
  const stuckRef = useRef(true);
  const topRef = useRef(0);   // where the log stood when it was last looked at
  const seenRef = useRef(logHistory.length);
  const [unseen, setUnseen] = useState(0);

  // Auto-scroll the log's own container to the newest entry. scrollTop (not
  // scrollIntoView) so the scroll never propagates to the sidebar column and
  // yanks the whole right-hand panel to the bottom.
  useEffect(() => {
    const el = containerRef.current;
    const grew = logHistory.length - seenRef.current;
    seenRef.current = logHistory.length;
    if (!el) return;
    if (stuckRef.current || grew < 0) {
      // at the bottom, or the log was rewound (an undo, a new game)
      el.scrollTop = el.scrollHeight;
      topRef.current = el.scrollTop;
      stuckRef.current = true;
      setUnseen(0);
    } else if (grew > 0) {
      setUnseen(n => n + grew);
    }
  }, [logHistory]);

  const onScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    stuckRef.current = followsLog(el, { from: topRef.current, followed: stuckRef.current });
    topRef.current = el.scrollTop;
    if (stuckRef.current) setUnseen(0);
  };
  // At once, and not with the scroll it causes: a line that arrives in between
  // would take the log down again.
  const onWheel = (e) => {
    if (e.deltaY < 0 && containerRef.current?.scrollTop > 0) stuckRef.current = false;
  };
  const jumpToNewest = () => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    topRef.current = el.scrollTop;
    stuckRef.current = true;
    setUnseen(0);
  };

  const getLogStyle = (text) => {
    if (text.startsWith('---')) {
      return {
        color: '#fbbf24', // Gold turn breaks
        fontWeight: 700,
        borderBottom: '1px solid rgba(251, 191, 36, 0.1)',
        paddingBottom: '4px',
        marginTop: '10px'
      };
    }

    // 0.7.16 — checked BEFORE the side prefixes, because "[AI OFFLINE]" is not
    // an AI ACTION and must not be purple, and because without this it falls
    // all the way to the gray default at the bottom of this function — QUIETER
    // than the "AI passes priority." line it exists to explain. The whole point
    // of this milestone is that the outage stops hiding among routine chatter.
    if (text.startsWith('[AI OFFLINE]') || text.startsWith('[AI ONLINE]')) {
      const down = text.startsWith('[AI OFFLINE]');
      return {
        color: down ? '#fb7185' : '#34d399',
        fontWeight: 800,
        borderLeft: `2px solid ${down ? 'rgba(244, 63, 94, 0.55)' : 'rgba(52, 211, 153, 0.5)'}`,
        paddingLeft: '6px'
      };
    }

    if (text.startsWith('PLAYER')) {
      return { color: '#38bdf8' }; // Cyan player logs
    }

    // 5A — a pod seat's label (AI2, AI3) takes its persona accent when the
    // table sent one; the two-seat `AI` keeps its purple, so no two-player
    // line changes colour.
    const label = SEAT_LABEL_RE.exec(text)?.[1];
    if (label && label !== 'AI' && accents?.[label]) {
      return { color: accents[label] };
    }

    if (text.startsWith('AI')) {
      return { color: '#c084fc' }; // Purple AI logs
    }

    if (text.startsWith('System') || text.startsWith('Game')) {
      return { color: '#34d399', fontWeight: 500 }; // Green system logs
    }

    return { color: 'var(--text-secondary)' }; // Gray default logs
  };

  return (
    <div className="glass-panel" style={{
      padding: '16px',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
      boxSizing: 'border-box'
    }}>
      {/* Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#38bdf8' }}>
        <Terminal size={16} />
        <span style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          Game Log
        </span>
      </div>

      {/* Terminal scrolling container */}
      <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <div ref={containerRef} data-cm-game-log="1" onScroll={onScroll} onWheel={onWheel} style={{
        flex: 1,
        minHeight: 0,
        backgroundColor: 'rgba(5, 3, 10, 0.65)',
        border: '1px solid rgba(255,255,255,0.03)',
        borderRadius: '8px',
        padding: '12px',
        overflowY: 'auto',
        fontFamily: 'monospace',
        fontSize: '0.7rem',
        lineHeight: '1.45',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px'
      }}>
        {logHistory.map((log, index) => {
          const { kind, text } = formatLogLine(log, names);
          if (kind === 'divider') {
            return (
              <div key={index} data-cm-log-divider="1" style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                color: 'var(--text-muted)', fontSize: '0.62rem', fontFamily: 'Outfit',
                fontWeight: 600, letterSpacing: '0.04em'
              }}>
                <span style={{ flex: '0 0 10px', height: '1px', background: 'rgba(148, 163, 184, 0.18)' }} />
                <span style={{ whiteSpace: 'nowrap' }}>{text}</span>
                <span style={{ flex: 1, height: '1px', background: 'rgba(148, 163, 184, 0.18)' }} />
              </div>
            );
          }
          return (
            <div key={index} style={getLogStyle(log)}>
              {kind === 'turn' ? text : `> ${text}`}
            </div>
          );
        })}
      </div>
      {unseen > 0 && (
        <button
          type="button"
          data-cm-log-new={unseen}
          onClick={jumpToNewest}
          title="Jump to the newest line"
          style={{
            position: 'absolute', bottom: '8px', left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(14, 116, 144, 0.92)', color: '#ecfeff',
            border: '1px solid rgba(103, 232, 249, 0.55)', borderRadius: '999px',
            padding: '3px 12px', fontSize: '0.66rem', fontWeight: 800, fontFamily: 'Outfit',
            cursor: 'pointer', boxShadow: '0 4px 14px rgba(0,0,0,0.5)', whiteSpace: 'nowrap'
          }}
        >
          ↓ {unseen} new
        </button>
      )}
      </div>
    </div>
  );
}
