import { useRef } from 'react';
import CardHover from './CardHover';
import ChoiceOverlay from './ChoiceOverlay';

// 0.101 — Practice Mode, a spell or ability the engine cannot read: said
// before anything is paid. The mana used to be spent and nothing happened.
// Two answers: leave it where it is, or play it and apply the effect by hand
// (ByHandPanel.jsx opens when it resolves).
const button = { textAlign: 'left', padding: '12px 14px', borderRadius: 8, border: '1px solid #64748b', background: 'var(--bg-dark)', color: 'var(--text-heading)', cursor: 'pointer', fontFamily: 'inherit' };
const note = { marginTop: 4, fontSize: 14, color: 'var(--text-secondary)' };

export default function UnreadPrompt({ card, ability = false, text = '', onSkip, onByHand }) {
  const dialog = useRef(null);
  // Tab stays on the two answers: the table's own buttons are behind this.
  const onKeyDown = (event) => {
    if (event.key === 'Escape') { event.stopPropagation(); onSkip(); return; }
    if (event.key !== 'Tab') return;
    const stops = [...dialog.current.querySelectorAll('button')];
    const at = stops.indexOf(document.activeElement);
    event.preventDefault();
    stops[(at + (event.shiftKey ? stops.length - 1 : 1)) % stops.length]?.focus();
  };
  return (
    <ChoiceOverlay
      ref={dialog} label={card.name} role="dialog" aria-modal="true" aria-labelledby="unread-title" id="unread-prompt"
      tabIndex={-1} onKeyDown={onKeyDown} /* a click on the text keeps the keyboard here */
      style={{ position: 'fixed', inset: 0, zIndex: 3000, outline: 'none', background: 'rgba(7,5,12,.92)', color: 'var(--text-heading)', display: 'grid', placeItems: 'center', padding: 24, fontFamily: 'Outfit, Inter, sans-serif' }}
    >
      <div style={{ width: 'min(560px,100%)', maxHeight: '100%', overflowY: 'auto', background: '#15121e', padding: 24, border: '1px solid #475569', borderRadius: 12 }}>
        <h2 id="unread-title" style={{ marginTop: 0 }}>
          The game can&apos;t read {ability ? 'this ability of ' : ''}<CardHover card={card} className="cm-hover-name" /> yet
        </h2>
        {text && <p style={{ whiteSpace: 'pre-line', padding: '10px 12px', borderLeft: '3px solid #64748b', color: 'var(--text-secondary)' }}>{text}</p>}
        <p>No AI is connected to work it out, so nothing would happen when it resolves. You have not paid anything.</p>
        <div style={{ display: 'grid', gap: 12 }}>
          <button id="btn-unread-skip" onClick={onSkip} autoFocus style={button}>
            <div style={{ fontWeight: 700, fontSize: 16 }}>{ability ? "Don't use it" : "Don't play it"}</div>
            <div style={note}>{ability ? 'Nothing is spent.' : 'Nothing is spent and the card stays where it is.'}</div>
          </button>
          <button id="btn-unread-by-hand" onClick={onByHand} style={button}>
            <div style={{ fontWeight: 700, fontSize: 16 }}>{ability ? 'Use it' : 'Play it'} and do the effect by hand</div>
            <div style={note}>You pay for it as usual. When it resolves, the game waits while you make the changes yourself.</div>
          </button>
        </div>
      </div>
    </ChoiceOverlay>
  );
}
