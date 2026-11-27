import { useEffect, useRef, useState } from 'react';
import { Coffee, CornerDownRight, Eye, Frown, Heart, Laugh, Meh, Sparkles, ThumbsDown } from 'lucide-react';
import CardHover from '../CardHover';
import OpponentPortrait from '../OpponentPortrait';
import HeldOffer from './HeldOffer';
import {
  CANCEL_AFTER_MS, addresseeOf, leaveOf, lineCardsOf, lookOf, offersOf, refusalOf, rowSpansOf, sharedWhyOf, takeAllOf, thinkingWords, voiceOf
} from './couchModel';
import { tasteLine, tasteOf } from '../../services/hangoutTaste';
import './Couch.css';

// Brew Night (0.96.0) — one guest on the couch.
//
// THE PROBLEM THIS SOLVES. A chat log beside a card grid is a tool; a face
// that winces when you turn over a card is company. The seat is where that
// difference is made, and it has to be read in a glance, four things in the
// order a person looks for them:
//
//   WHO            the portrait, ringed in the guest's own colour, and a name;
//   HOW THEY FEEL  a mood (an icon AND a word), and — the moment anything
//                  happens — a nod, a shake or a laugh of the portrait with an
//                  emote that floats off it and settles as a small badge;
//   WHAT THEY SAID the last thing they said, in a bubble that points at them,
//                  and under it any mutter about somebody else's pick;
//   WHAT THEY HOLD the cards they are offering, hung off a rule in their
//                  colour, with the other guests' ticks and crosses.
//
// Two things keep it honest. The guest who spoke last is drawn at full
// strength and the others quietly, so the column has one focus rather than
// three bubbles shouting. And nothing here is said by colour or motion
// alone: the mood is a word, the look has a label, a thinking guest says what
// they are doing, and a player who asked for stillness gets the badge without
// the float.
//
// THE PORTRAIT IS NOT REMOUNTED TO RESTART ITS NOD. Keying it on the look's
// stamp would rebuild the picture on every card turned — a flicker, and the
// hover preview it owns would close under the pointer. The emote and the
// badge ARE keyed (they are an icon each); the portrait's own keyframe is
// started again through the animation it already has.

const ICONS = { Coffee, Eye, Frown, Heart, Laugh, Meh, Sparkles, ThumbsDown };

// While a guest is holding anything up, the cards ARE the cards their line is
// about; the names come back as chips under the line once the hands are empty.
const NO_CHIPS = { cards: [], more: 0 };

function Face({ persona, portrait, look, thinking, addressed, onAddress, reduced }) {
  const frame = useRef(null);
  const { stamp, feeling } = look;
  const motion = feeling && !reduced ? feeling.motion : 'none';

  // The same feeling about the next card is the same keyframe: nothing in
  // the stylesheet changes, so the animation is asked to run again.
  useEffect(() => {
    if (motion === 'none' || !stamp) return;
    frame.current?.getAnimations?.().forEach((animation) => {
      if (!animation.animationName) return;
      animation.cancel();
      animation.play();
    });
  }, [stamp, motion]);

  const Emote = feeling ? ICONS[feeling.icon] : null;
  const who = persona.short || persona.name;
  return (
    <div className="cm-brew-seat__face">
      <button
        ref={frame}
        type="button"
        className="cm-brew-seat__portrait"
        data-motion={motion}
        data-thinking={thinking ? 'true' : undefined}
        aria-pressed={addressed}
        aria-label={addressed ? `Talking to ${who} — press to talk to the whole table` : `Talk to ${who}`}
        onClick={onAddress}
      >
        <OpponentPortrait opponent={persona} size={portrait} shape="card" preview />
      </button>
      {Emote && !reduced ? (
        <span key={`rise-${stamp}`} className="cm-brew-seat__emote" data-feel={feeling.key} aria-hidden="true"><Emote size={14} /></span>
      ) : null}
      {Emote ? (
        <span key={`feel-${stamp}`} className="cm-brew-seat__feel cm-brew-pop" data-feel={feeling.key} role="img" aria-label={look.said} title={look.said}>
          <Emote size={12} aria-hidden="true" />
        </span>
      ) : null}
      {addressed ? <span className="cm-brew-seat__to">listening</span> : null}
    </div>
  );
}

function Thinking({ guestId, words, onCancel, small = false }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), CANCEL_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className={`cm-brew-bubble cm-brew-bubble--thinking${small ? ' cm-brew-bubble--small' : ''}`} data-cm-brew-thinking={guestId} data-fresh="true">
      <span className="cm-brew-dots" aria-hidden="true"><i /><i /><i /></span>
      <span className="cm-brew-bubble__doing">{words}</span>
      {late ? <button type="button" className="cm-brew-link" onClick={onCancel}>Cancel</button> : null}
    </div>
  );
}

function CardChips({ cards, more }) {
  if (cards.length === 0) return null;
  return (
    <span className="cm-brew-bubble__cards">
      {cards.map(card => <CardHover key={card.id} as="span" card={card} className="cm-brew-tag">{card.frontName || card.name}</CardHover>)}
      {more > 0 ? <span className="cm-brew-tag" data-tone="quiet">+{more}</span> : null}
    </span>
  );
}

function Bubble({ guestId, line, to, chips, fresh }) {
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(false);
  const text = useRef(null);

  // Whether the clamp is hiding anything is the layout's to say, so it is
  // asked of the layout: once the line has been laid out, again when the
  // room's typeface arrives (a clamped box does not change size when its
  // text re-wraps, so nothing else would notice), and whenever the bubble's
  // own box changes.
  useEffect(() => {
    const element = text.current;
    if (!element || open) return undefined;
    let gone = false;
    const measure = () => {
      if (!gone) setClipped(element.scrollHeight > element.clientHeight + 1);
    };
    const first = setTimeout(measure, 0);
    document.fonts?.ready?.then(measure);
    const watcher = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    watcher?.observe(element);
    return () => {
      gone = true;
      clearTimeout(first);
      watcher?.disconnect();
    };
  }, [open]);

  return (
    <div className="cm-brew-bubble cm-brew-rise" data-cm-brew-line={guestId} data-kind={line.kind} data-fresh={fresh ? 'true' : undefined} data-open={open ? 'true' : undefined}>
      <p ref={text} className="cm-brew-bubble__text">
        {to ? <span className="cm-brew-bubble__to">→ {to} </span> : null}
        {line.text}
      </p>
      {clipped || open ? (
        <button type="button" className="cm-brew-link" aria-expanded={open} onClick={() => setOpen(now => !now)}>{open ? 'less' : 'more'}</button>
      ) : null}
      <CardChips {...chips} />
    </div>
  );
}

export default function Seat({
  brew, persona, size, addressed = false, told = {}, reduced = false,
  onAddress, onTake, onTakeAll, onPass, onCancel
}) {
  const { room, personas, presence, turn, supportOf } = brew;
  const guestId = persona.id;
  const who = persona.short || persona.name;
  const voice = voiceOf(room, guestId);
  const look = lookOf(presence, persona, room);
  const offers = offersOf(room, guestId);
  // A hand of cards held up for one reason says it once, over the hand. In a
  // narrower seat each card has the room beside it for its own.
  const sharedWhy = size.perRow >= 3 ? sharedWhyOf(offers) : '';
  // Each offer with what stands against it, and whether it takes a whole row:
  // a refusal, a rule and a name have a sentence to carry; a card does not.
  const refusals = offers.map(offer => refusalOf(offer, { told: told[offer.id], room, supportOf }));
  // A pick in only by Rule 0 carries a line of its own too (0.97.0).
  const leaves = offers.map(offer => leaveOf(offer, { room, supportOf }));
  const spans = rowSpansOf(offers.map((offer, index) => refusals[index] !== null || leaves[index] !== '' || offer.kind === 'rule' || offer.kind === 'name'), size.perRow);
  // "Take all" leaves out a card the table has just said no to — and one that
  // needs the player's leave under Rule 0, which is given a card at a time.
  const takeAll = takeAllOf(offers.filter((_offer, index) => refusals[index] === null && leaves[index] === ''));
  const thinking = turn?.guestId === guestId ? turn : null;
  const answering = thinking !== null && thinking.role !== 'aside';

  // Whoever has just spoken is brought into view: at a busy table the third
  // seat can sit below the fold, and a line nobody saw arrive was not said.
  // It is the seat's HEAD that is brought up — the face and the line — not
  // the whole seat: a guest holding eight cards is taller than the column,
  // and "nearest" on the whole of them shows the eighth card and cuts the
  // sentence off. "Nearest" moves the seats and nothing else, and moves
  // nothing when the head is already on show.
  const head = useRef(null);
  const spoke = voice.fresh && voice.line ? `${voice.line.id}:${offers.length}` : '';
  useEffect(() => {
    if (spoke) head.current?.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }, [spoke, reduced]);
  const muttering = thinking !== null && thinking.role === 'aside';
  const Mood = ICONS[look.mood.icon];
  const Feel = look.feeling ? ICONS[look.feeling.icon] : null;
  const asideTo = voice.aside ? addresseeOf(voice.aside, personas) : '';
  // Who they are, in a line — only where there is room to say it.
  const taste = size.detail === 'full' ? tasteLine(tasteOf(persona)) : '';

  // What they said: the bubble, and any mutter under it. Beside the portrait
  // at a full table; under it — at the column's whole width — for a guest
  // who has the couch to themselves.
  const said = (
    <>
      {answering ? (
        <Thinking guestId={guestId} words={thinkingWords(thinking)} onCancel={onCancel} />
      ) : voice.line ? (
        <Bubble
          key={voice.line.id}
          guestId={guestId}
          line={voice.line}
          fresh={voice.fresh}
          to={addresseeOf(voice.line, personas)}
          chips={offers.length > 0 ? NO_CHIPS : lineCardsOf(voice.line, room)}
        />
      ) : (
        <p className="cm-brew-seat__settling">{who} is pulling up a chair…</p>
      )}

      {voice.aside ? (
        <p key={voice.aside.id} className="cm-brew-seat__aside cm-brew-rise" data-cm-brew-aside={guestId}>
          <CornerDownRight size={12} aria-hidden="true" />
          <span>
            {asideTo ? <span className="cm-brew-bubble__to">to {asideTo}: </span> : null}
            {voice.aside.text}
          </span>
        </p>
      ) : muttering ? (
        <Thinking guestId={guestId} words={thinkingWords(thinking)} onCancel={onCancel} small />
      ) : null}
    </>
  );

  return (
    <article
      className="cm-brew-seat"
      data-cm-brew-seat={guestId}
      data-cm-brew-mood={look.mood.key}
      data-live={voice.live || thinking ? 'true' : undefined}
      style={{ '--pw-accent': persona.accent }}
    >
      <div ref={head} className="cm-brew-seat__head">
        <Face persona={persona} portrait={size.portrait} look={look} thinking={thinking !== null} addressed={addressed} onAddress={onAddress} reduced={reduced} />

        <div className="cm-brew-seat__body">
          <header className="cm-brew-seat__who">
            <h3 className="cm-brew-seat__name" title={persona.name}>{size.detail === 'none' ? who : persona.name}</h3>
            <span className="cm-brew-seat__mood" title={`${who} is ${look.mood.word}`}>
              <Mood size={12} aria-hidden="true" />{look.mood.word}
            </span>
          </header>

          {size.detail !== 'none' && persona.style ? <p className="cm-brew-seat__style">{persona.style}</p> : null}
          {taste ? <p className="cm-brew-seat__taste">{taste}</p> : null}
          {size.detail !== 'none' && Feel && look.card ? (
            <p className="cm-brew-seat__look">
              <Feel size={12} aria-hidden="true" />{look.feeling.word}{' '}
              <CardHover as="span" card={look.card} className="cm-brew-seat__look-card">{look.card.frontName || look.card.name}</CardHover>
            </p>
          ) : null}

          {size.voice === 'beside' ? said : null}
        </div>
      </div>

      {size.voice === 'below' ? <div className="cm-brew-seat__said">{said}</div> : null}

      {offers.length > 0 ? (
        <div className="cm-brew-seat__held" aria-label={`What ${who} is holding up`} role="group">
          {sharedWhy || takeAll.length > 0 ? (
            <div className="cm-brew-held-top">
              <p className="cm-brew-held-top__why" title={sharedWhy || undefined}>{sharedWhy}</p>
              {takeAll.length > 0 ? (
                <button type="button" className="cm-brew-link" data-cm-brew-take-all={guestId} onClick={() => onTakeAll?.(takeAll)}>
                  Take all {takeAll.length}
                </button>
              ) : null}
            </div>
          ) : null}
          <div className="cm-brew-held-grid">
            {offers.map((offer, index) => (
              <HeldOffer
                key={offer.id}
                offer={offer}
                card={offer.cardId ? room.cards[offer.cardId] : null}
                why={sharedWhy ? '' : offer.why}
                wide={spans[index]}
                personas={personas}
                guests={room.guests}
                refusal={refusals[index]}
                leave={leaves[index]}
                onTake={onTake}
                onPass={onPass}
              />
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}
