import { CircleHelp, PackageOpen, Search } from 'lucide-react';
import { largestGap } from '../../services/deckRules';
import { describeAsk } from '../../services/hangoutTools';
import { ROLE_CHIPS } from './cardActions';
import CardFace from './CardFace.jsx';
import GuestDot from './GuestDot';
import './Stage.css';

// Brew Night (0.96.0) — "On the table": the cards a guest was dealt to choose
// from, laid out for the player to choose from too.
//
// A guest never names a card out of the air. The app deals real candidates —
// from every card that fits the brief, not from what was opened — and the
// guest picks among them. Those candidates are worth seeing: the ones the
// guest held up carry their portrait and their reason, and the ones they
// passed over are right there to be added by the player's own hand. So this
// is the same grid as everywhere else, a size larger, with what was asked
// for as its heading and the asks themselves one press away.

// Where a spread was dealt from, in the room's own words.
const DEALT_FROM = {
  pack: 'straight from the pack you opened',
  scryfall: 'dealt from every card that fits the brief',
  edhrec: 'dealt from what decks like this one play',
  pool: 'dealt from what you have opened — Scryfall is away'
};

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export default function SpreadView({ brew, active, tile, doors, onGo }) {
  if (!active) return null;
  const { room, controller, turn, personas } = brew;
  const spread = room.spread;
  const dealt = spread ? spread.cards.map(one => ({ ...one, card: room.cards[one.cardId] })).filter(one => one.card) : [];
  const deep = dealt.filter(one => one.fresh).length;
  const crowned = Boolean(room.deck.commanderId);
  const speaker = turn ? personas[turn.guestId] || null : null;
  const name = speaker ? speaker.short || speaker.name : 'The table';
  const heading = !spread ? '' : spread.source === 'pack' && !spread.ask ? 'The pack you opened' : capital(describeAsk(spread.ask));

  // What the table is doing right now, said beside the heading.
  const doing = !turn ? null : (
    <span className="cm-brew-view__doing" role="status">
      {speaker ? <GuestDot persona={speaker} size={18} /> : null}
      <span>{name} is {turn.phase === 'dealing' ? 'dealing' : 'going through these'}</span>
      <span className="cm-brew-dots" aria-hidden="true"><i /><i /><i /></span>
    </span>
  );

  const asks = crowned ? (
    <div className="cm-brew-view__asks" role="group" aria-label="Ask the table for">
      <span className="cm-brew-eyebrow">Ask for</span>
      <button type="button" className="cm-brew-chip" data-cm-brew-ask="missing" onClick={() => controller.ask(largestGap(room) || '')}>
        <CircleHelp size={12} aria-hidden="true" />What’s missing?
      </button>
      {ROLE_CHIPS.map(role => (
        <button key={role.key} type="button" className="cm-brew-chip" data-cm-brew-ask={role.key} onClick={() => controller.ask(role.key)}>{role.label}</button>
      ))}
      <button type="button" className="cm-brew-chip" data-cm-brew-ask="theme" onClick={() => controller.ask('theme')}>On theme</button>
    </div>
  ) : null;

  let body;
  if (dealt.length) {
    body = (
      <ul className="cm-brew-grid cm-brew-grid--roomy" role="list" data-cm-brew-spread={spread.id}>
        {dealt.map((one) => {
          const dressed = tile(one.card, { roomy: true, fresh: one.fresh });
          return (
            <li key={one.ref} className="cm-brew-grid__cell" data-cm-brew-ref={one.ref} style={dressed.accent ? { '--pw-accent': dressed.accent } : undefined}>
              <span className="cm-brew-grid__ref" aria-hidden="true">{one.ref}</span>
              <CardFace {...dressed.face} />
            </li>
          );
        })}
      </ul>
    );
  } else if (turn && turn.phase === 'dealing') {
    body = (
      <div className="cm-brew-empty" role="status">
        {speaker ? <GuestDot persona={speaker} size={40} /> : null}
        <p className="cm-brew-title">{name} is dealing<span className="cm-brew-dots cm-brew-empty__dots" aria-hidden="true"><i /><i /><i /></span></p>
        <p className="cm-brew-quiet">Real cards, from everything that fits the brief. They land here.</p>
      </div>
    );
  } else if (doors) {
    body = doors;
  } else {
    body = (
      <div className="cm-brew-empty">
        <p className="cm-brew-title">{spread ? 'Nothing fits that ask as the brief stands.' : 'Ask for something — or open a pack.'}</p>
        <p className="cm-brew-quiet">
          {spread ? 'Ask for something else, loosen a rule, or look for it yourself.' : 'Whatever the table deals lands here: the guests pick from it, and so can you.'}
        </p>
        <div className="cm-brew-empty__acts">
          <button type="button" className="cm-brew-btn cm-brew-btn--primary" data-cm-brew-ask="missing" onClick={() => controller.ask(largestGap(room) || '')}>
            <CircleHelp size={14} aria-hidden="true" />What’s missing?
          </button>
          <button type="button" className="cm-brew-btn" onClick={() => onGo('packs')}><PackageOpen size={14} aria-hidden="true" />Open a pack</button>
          <button type="button" className="cm-brew-btn" onClick={() => onGo('search')}><Search size={14} aria-hidden="true" />Search any card</button>
        </div>
      </div>
    );
  }

  return (
    <div className="cm-brew-view" data-cm-brew-view-of="spread">
      {spread || turn ? (
        <header className="cm-brew-view__head">
          <div className="cm-brew-view__titles">
            <p className="cm-brew-eyebrow">On the table</p>
            <h3 className="cm-brew-title">{heading || 'Coming up'}</h3>
          </div>
          {dealt.length ? (
            <p className="cm-brew-quiet cm-brew-view__facts">
              {dealt.length} {dealt.length === 1 ? 'card' : 'cards'}{deep ? ` · ${deep} deep ${deep === 1 ? 'cut' : 'cuts'}` : ''} · {DEALT_FROM[spread.source] || DEALT_FROM.scryfall}
            </p>
          ) : null}
          {dealt.length ? doing : null}
        </header>
      ) : null}
      {asks}
      <div className="cm-brew-view__scroll cm-brew-scroll">{body}</div>
    </div>
  );
}
