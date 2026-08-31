import { useEffect, useRef } from 'react';
import { Terminal } from 'lucide-react';

export default function GameLog({ logHistory }) {
  const containerRef = useRef(null);

  // Auto-scroll the log's own container to the newest entry. scrollTop (not
  // scrollIntoView) so the scroll never propagates to the sidebar column and
  // yanks the whole right-hand panel to the bottom.
  useEffect(() => {
    const el = containerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logHistory]);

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
    
    if (text.startsWith('AI')) {
      return { color: '#c084fc' }; // Purple AI logs
    }

    if (text.startsWith('System') || text.startsWith('Game')) {
      return { color: '#34d399', fontWeight: 500 }; // Green system logs
    }

    return { color: '#94a3b8' }; // Gray default logs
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
      <div ref={containerRef} style={{
        flex: 1,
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
        {logHistory.map((log, index) => (
          <div key={index} style={getLogStyle(log)}>
            {log.startsWith('---') ? log : `> ${log}`}
          </div>
        ))}
      </div>
    </div>
  );
}
