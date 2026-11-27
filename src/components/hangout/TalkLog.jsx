import { useEffect, useRef } from 'react';
import { CornerDownRight, Info, X } from 'lucide-react';
import CardHover from '../CardHover';
import GuestDot from './GuestDot';
import { addresseeOf, lineCardsOf } from './couchModel';
import './Couch.css';

// Brew Night (0.96.0) — the whole conversation, for when the faces are not
// enough.
//
// The couch shows each guest's LAST line, because that is what makes them
// people rather than a feed. The price is that everything before it is gone
// from view, and "what did Jace say about the budget?" needs an answer. This
// drawer is that answer: every line of the night, oldest first, each with
// its speaker's face as a dot, the player's own lines on the right, and the
// app's out-of-character notes in grey.
//
// IT COVERS THE SEATS AND NOTHING ELSE. The drawer lies over the couch's
// upper part and leaves the composer where it was, so the log and the box
// under it read as an ordinary chat and the player can go on talking with it
// open. It never covers the table or the deck.
//
// It is announced by nobody: the couch already has the one polite live
// region the room allows, so the list is a `log` with its own announcements
// turned off. Escape closes it — from anywhere, unless a dialog is open over
// the room — and so does its button; the couch hands focus back to the toggle.

const MAX_CHIPS = 6;

export default function TalkLog({ brew, id, onClose }) {
  const { room, personas } = brew;
  const list = useRef(null);
  const close = useRef(null);
  const lines = room.transcript;

  // Opened at the newest line, and kept there as more are said.
  useEffect(() => {
    const element = list.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [lines.length]);

  useEffect(() => {
    close.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      // A dialog over the room takes its own Escape.
      if (document.querySelector('dialog[open]')) return;
      onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <section className="cm-brew-log" id={id} data-cm-brew-log-panel="" aria-label="The whole conversation">
      <header className="cm-brew-log__head">
        <h3 className="cm-brew-eyebrow">The night so far</h3>
        <span className="cm-brew-quiet cm-brew-log__count">{lines.length === 1 ? '1 line' : `${lines.length} lines`}</span>
        <button ref={close} type="button" className="cm-brew-btn cm-brew-btn--small cm-brew-btn--icon cm-brew-log__close" aria-label="Close the log" title="Close (Esc)" onClick={onClose}>
          <X size={13} aria-hidden="true" />
        </button>
      </header>

      <ol ref={list} className="cm-brew-log__lines cm-brew-scroll" role="log" aria-live="off" aria-label="Everything said tonight" tabIndex={0}>
        {lines.length === 0 ? <li className="cm-brew-log__empty">Nobody has said anything yet. Say hello — the box is just below.</li> : null}
        {lines.map((line) => {
          const chips = lineCardsOf(line, room, { limit: MAX_CHIPS });
          const cards = chips.cards.length > 0 ? (
            <span className="cm-brew-bubble__cards">
              {chips.cards.map(card => <CardHover key={card.id} as="span" card={card} className="cm-brew-tag">{card.frontName || card.name}</CardHover>)}
              {chips.more > 0 ? <span className="cm-brew-tag" data-tone="quiet">+{chips.more}</span> : null}
            </span>
          ) : null;

          if (line.from === 'notice') {
            return (
              <li key={line.id} className="cm-brew-log__line" data-from="notice">
                <Info size={13} aria-hidden="true" className="cm-brew-log__mark" />
                <div className="cm-brew-log__said"><span className="cm-brew-sr">Note: </span>{line.text}{cards}</div>
              </li>
            );
          }

          if (line.from === 'player') {
            const to = line.to && personas[line.to] ? personas[line.to].short || personas[line.to].name : '';
            return (
              <li key={line.id} className="cm-brew-log__line" data-from="player">
                <div className="cm-brew-log__said">
                  <span className="cm-brew-log__who">You{to ? ` → ${to}` : ''}</span>
                  {line.text}
                </div>
              </li>
            );
          }

          const persona = personas[line.from];
          const who = persona ? persona.short || persona.name : 'A guest';
          const to = addresseeOf(line, personas);
          const aside = line.kind === 'aside';
          return (
            <li key={line.id} className="cm-brew-log__line" data-from="guest" data-kind={line.kind} style={persona ? { '--pw-accent': persona.accent } : undefined}>
              {persona ? <GuestDot persona={persona} size={20} className="cm-brew-log__mark" /> : <span className="cm-brew-log__mark" aria-hidden="true" />}
              <div className="cm-brew-log__said">
                <span className="cm-brew-log__who">
                  {who}
                  {aside ? <span className="cm-brew-log__aside"><CornerDownRight size={10} aria-hidden="true" />aside</span> : null}
                  {to ? <span className="cm-brew-log__to">→ {to}</span> : null}
                </span>
                {line.text}
                {cards}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
