import { Crown, PenLine, Scale, Scissors } from 'lucide-react';
import CardHover from '../CardHover';
import CardFace from './CardFace.jsx';
import GuestDot from './GuestDot';
import { WAIVABLE_LINE, ruleLabel, takeWord, votesOf } from './couchModel';
import './Couch.css';

// Brew Night (0.96.0) — one thing a guest is holding up for the player to
// take or pass: a card for the deck, a commander, a cut, a rule for the
// brief, a name for the deck.
//
// A guest never changes the deck; they OFFER, and this is the offer. So it
// has to carry, in a strip not much wider than the card itself, everything
// the player decides on: which card (the tile, and its name in words — a
// 52-pixel picture is not a label), what the other guests make of it (their
// faces under the card, each with a tick or a cross: an icon, never a colour
// alone), and the two answers. The guest's reason is drawn here only when it is this card's
// alone (`why`); a reason several cards share is said once, by the seat.
//
// A pick the table refused stays where it was held up, its name struck
// through, with the table's own sentence beside it. Whether the player may
// take it anyway is the gate's answer (`refusal.anyway`, worked out in
// couchModel.js) and never assumed: a rule of the format gets no button.
// A pick still open that the deck has since moved away from (`refusal.stale`
// — another commander, a new rule) is drawn the same way and says "No
// longer fits", because nobody has refused it: the deck changed under it.
//
// A pick the table plays by Rule 0 (0.97.0) is not refused: the gate let the
// guest hold it up, and whether it comes in is the player's leave to give.
// So it keeps its ordinary Take and its ordinary look, with one short line
// (`leave`, couchModel.js) that says why it needs that leave. A pick that
// went stale or was refused where Rule 0 would let it in says that too
// (`refusal.waivable`), and still offers no button for it: the switch is on
// the brief, not on a card.
//
// `wide` says the offer has a row to itself (the seat works that out for the
// whole hand: couchModel.js, `rowSpansOf`), so its answers can be full-sized
// buttons rather than two halves of a narrow strip.
//
// The component only draws and reports clicks. Taking and passing are the
// couch's to do, because what the controller answers has to outlive a click.

const KIND_TAGS = {
  crown: { Icon: Crown, word: 'to lead the deck' },
  cut: { Icon: Scissors, word: 'to come out' }
};

function Votes({ offer, guests, personas }) {
  const votes = votesOf(offer, guests).filter(vote => personas[vote.guestId]);
  if (votes.length === 0) return null;
  return (
    <span className="cm-brew-held__votes">
      {votes.map(({ guestId, vote }) => <GuestDot key={guestId} persona={personas[guestId]} size={16} mark={vote} />)}
    </span>
  );
}

export default function HeldOffer({ offer, card = null, why = '', wide = false, personas = {}, guests = [], refusal = null, leave = '', onTake, onPass }) {
  const refused = refusal !== null;
  const status = offer.status;
  const noteId = `cm-brew-offer-note-${offer.id}`;
  const leaveId = `cm-brew-offer-leave-${offer.id}`;
  const word = takeWord(offer);
  const take = refused
    ? (refusal.anyway ? { label: `${word} anyway`, override: refusal.anyway === 'override' } : null)
    : { label: word, override: false };
  const passWord = status === 'refused' ? 'Clear' : 'Pass';

  const answers = (subject) => (
    <span className="cm-brew-held__acts">
      {take ? (
        <button
          type="button"
          className={`cm-brew-btn cm-brew-btn--small${refused ? '' : ' cm-brew-btn--primary'}`}
          data-cm-brew-take={take.override ? 'anyway' : ''}
          aria-label={`${take.label}: ${subject}`}
          aria-describedby={refused ? noteId : leave ? leaveId : undefined}
          onClick={() => onTake?.(offer.id, { override: take.override })}
        >
          {take.label}
        </button>
      ) : null}
      <button
        type="button"
        className="cm-brew-btn cm-brew-btn--small cm-brew-btn--ghost"
        data-cm-brew-pass=""
        aria-label={`${passWord}: ${subject}`}
        onClick={() => onPass?.(offer.id)}
      >
        {passWord}
      </button>
    </span>
  );

  const told = refused ? (
    <p className="cm-brew-held__no" id={noteId}>
      <strong>{refusal.stale ? 'No longer fits.' : 'Refused.'}</strong> {refusal.reason}
      {refusal.waivable ? <> <span className="cm-brew-held__waivable" data-cm-brew-rule0-waivable="">{WAIVABLE_LINE}</span></> : null}
    </p>
  ) : null;
  const allowed = leave ? <p className="cm-brew-held__leave" id={leaveId} data-cm-brew-rule0-leave="">{leave}</p> : null;

  // ── A rule for the brief, or a name for the deck: a chip and its two answers ──
  if (offer.kind === 'rule' || offer.kind === 'name') {
    const isRule = offer.kind === 'rule';
    const label = isRule ? ruleLabel(offer.rule) : String(offer.name || '');
    if (!label) return null;
    const Icon = isRule ? Scale : PenLine;
    return (
      <div className="cm-brew-held cm-brew-held--chip" data-cm-brew-offer={offer.id} data-cm-brew-offer-status={status} data-kind={offer.kind} data-wide="true" data-refused={refused ? 'true' : undefined}>
        <span className="cm-brew-held__line">
          <span className="cm-brew-chip cm-brew-held__chip" data-tone="ghost" title={isRule ? 'A rule proposed for the brief' : 'A name proposed for the deck'}>
            <Icon size={12} aria-hidden="true" />
            <span className="cm-brew-held__chip-text">{isRule ? label : `“${label}”`}</span>
          </span>
          <Votes offer={offer} guests={guests} personas={personas} />
        </span>
        {why && !refused ? <p className="cm-brew-held__why" title={why}>{why}</p> : null}
        {told}
        {answers(isRule ? `the rule ${label}` : `the name ${label}`)}
      </div>
    );
  }

  // ── A card ──
  if (!card) return null;
  const name = card.frontName || card.name;
  const tag = KIND_TAGS[offer.kind] || null;
  return (
    <div className="cm-brew-held" data-cm-brew-offer={offer.id} data-cm-brew-offer-status={status} data-kind={offer.kind} data-wide={wide || refused || leave ? 'true' : undefined} data-refused={refused ? 'true' : undefined}>
      {/* The votes sit under the card they are about: the strip beside it is for words. */}
      <div className="cm-brew-held__side">
        <CardFace card={card} size="thumb" facts={false} state={refused ? 'out' : 'held'} />
        <Votes offer={offer} guests={guests} personas={personas} />
      </div>
      <div className="cm-brew-held__body">
        <CardHover as="span" card={card} className="cm-brew-held__name">{name}</CardHover>
        {tag ? <span className="cm-brew-held__kind"><tag.Icon size={11} aria-hidden="true" />{tag.word}</span> : null}
        {why && !refused ? <p className="cm-brew-held__why" title={why}>{why}</p> : null}
        {allowed}
        {told}
        {answers(name)}
      </div>
    </div>
  );
}
