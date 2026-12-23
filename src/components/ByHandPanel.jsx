// 0.101 — the player is working out one effect by hand: a spell or ability
// the engine cannot read, or one taken off the stack with "Resolve
// manually…". The table waits (`gameState.byHand`) and the tools that already
// exist are one click away: every card's menu has the "By hand" actions while
// this is open (cardMenuModel.js), and the buttons here open the rest.
//
// Docked over the sidebar's table talk, not a modal: the whole point is to
// reach every card on the board while it is open.
import { useEffect, useRef } from 'react';

const tool = {
  padding: '6px 10px', borderRadius: 8, border: '1px solid rgba(148,163,184,.4)', background: 'rgba(255,255,255,.05)',
  color: 'var(--text-primary)', fontFamily: 'inherit', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer'
};

export default function ByHandPanel({ task, onDraw, onLibrary, onShuffle, onToken, onZone, onDone }) {
  // The keyboard and a screen reader are brought to the panel the game waits
  // for, but never out of a line of table talk that is being typed.
  const panel = useRef(null);
  useEffect(() => {
    if (!document.activeElement?.closest?.('input, textarea, select')) panel.current?.focus({ preventScroll: true });
  }, [task.id]);
  return (
    <section
      ref={panel} tabIndex={-1} id="by-hand-panel" aria-label={`Do ${task.name} by hand`} aria-describedby={task.text ? 'by-hand-text' : undefined}
      style={{
        position: 'fixed', right: 12, bottom: 12, zIndex: 1290, outline: 'none', width: 'min(320px, calc(100vw - 24px))', boxSizing: 'border-box',
        padding: '12px 14px', borderRadius: 12, fontFamily: 'Outfit, Inter, sans-serif', color: 'var(--text-heading)',
        background: 'rgba(21,18,30,.97)', border: '1px solid rgba(251,191,36,.6)', boxShadow: '0 10px 34px rgba(0,0,0,.65)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <strong style={{ flex: 1, fontSize: '0.95rem', color: '#fde68a' }}>Do it by hand: {task.name}</strong>
        <button id="btn-by-hand-done" onClick={onDone} style={{ ...tool, background: '#fbbf24', borderColor: '#fbbf24', color: '#1c1408', padding: '6px 16px' }}>Done</button>
      </div>
      {task.text && <p id="by-hand-text" style={{ margin: '8px 0', maxHeight: '6.5em', overflowY: 'auto', whiteSpace: 'pre-line', fontSize: '0.82rem', lineHeight: 1.4 }}>{task.text}</p>}
      <p style={{ margin: '8px 0', fontSize: '0.76rem', lineHeight: 1.4, color: 'var(--text-secondary)' }}>
        Click a card and look under &quot;By hand&quot; to tap it, change its counters or move it. Point at a player&apos;s name to change their life with + and −. The game waits until you press Done.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <button id="btn-by-hand-draw" onClick={onDraw} style={tool}>Draw a card</button>
        <button id="btn-by-hand-library" onClick={onLibrary} style={tool}>Scry, surveil or mill</button>
        <button id="btn-by-hand-shuffle" onClick={onShuffle} style={tool}>Shuffle library</button>
        <button id="btn-by-hand-token" onClick={onToken} style={tool}>Create a token</button>
        <button id="btn-by-hand-graveyard" onClick={() => onZone('graveyard')} style={tool}>Your graveyard</button>
        <button id="btn-by-hand-exile" onClick={() => onZone('exile')} style={tool}>Your exile</button>
      </div>
    </section>
  );
}
