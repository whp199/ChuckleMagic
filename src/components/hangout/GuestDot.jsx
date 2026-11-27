// src/components/hangout/GuestDot.jsx — a guest, small: the portrait as a dot,
// wherever the room needs to say WHO (0.96.0).
//
// A vote on a held-up card, the corner of a tile a guest is holding, the row
// of a card somebody talked the player into, a line in the log — each wants
// the same thing, a face about the size of a letter, and three hand-rolled
// versions of it would be three different sizes and rings. So there is one.
//
// `mark` puts a tick or a cross on the dot's shoulder ('yes' | 'no'): an icon,
// with the word in the label, because a vote is never said by colour alone.
// A guest the roster no longer knows draws nothing rather than somebody else.

import { Check, X } from 'lucide-react';
import OpponentPortrait from '../OpponentPortrait';

const MARKS = {
  yes: { Icon: Check, word: 'for' },
  no: { Icon: X, word: 'against' }
};

export default function GuestDot({ persona, size = 18, mark = null, title = '', className = '' }) {
  if (!persona) return null;
  const vote = MARKS[mark] || null;
  const said = title || (vote ? `${persona.short || persona.name}: ${vote.word}` : persona.short || persona.name);
  return (
    <span
      className={`cm-brew-dot${vote ? ` cm-brew-dot--${mark}` : ''}${className ? ` ${className}` : ''}`}
      role="img"
      aria-label={said}
      title={said}
      style={{ '--pw-accent': persona.accent }}
    >
      <OpponentPortrait opponent={persona} size={size} />
      {vote ? <vote.Icon className="cm-brew-dot__mark" size={Math.max(9, Math.round(size * 0.55))} strokeWidth={3} aria-hidden="true" /> : null}
    </span>
  );
}
