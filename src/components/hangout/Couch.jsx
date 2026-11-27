import { useCallback, useRef, useState } from 'react';
import { X } from 'lucide-react';
import Composer from './Composer';
import Seat from './Seat';
import TalkLog from './TalkLog';
import { liveTextOf, mentionOf, noticesOf, nudgeOf, offersOf, seatSize } from './couchModel';
import { usePrefersReducedMotion } from './motion';
import './Couch.css';

// Brew Night (0.96.0) — the couch: the guests, what they said, what they are
// holding up, and the player's way of talking back.
//
// THE PROBLEM THIS SOLVES. Everything else on the screen is cards. This
// column is the only place the mode can feel like an evening with somebody,
// and it has about three hundred pixels to do it in — for up to three people
// at once. So it is built as a room with a fixed floor:
//
//   * THE SEATS take whatever height there is and scroll INSIDE themselves
//     when three busy guests need more. The fewer the guests, the larger
//     each one is drawn (couchModel.js: `seatSize`).
//   * THE FLOOR never moves: what the app has to say for itself (two recent
//     notices at most — the rest are in the log), what the table was asked
//     to keep in mind, and the composer. The player can always talk.
//   * THE LOG is a drawer over the seats only, so it and the composer make a
//     chat, and the table and the deck are never covered.
//
// The couch also owns the things that must outlive a click on a seat or be
// seen by more than one part of it: the words being typed and who they are
// for, what the table answered when an offer could not be taken (the
// controller's own sentence, kept beside that offer), and the one polite live
// region through which every new line is announced.
//
// Nothing here waits on the table. A call that makes a guest speak resolves
// only when they have spoken; the seats show who is thinking from `brew.turn`.

const LOG_ID = 'cm-brew-talk-log';

export default function Couch({ brew }) {
  const { room, controller, personas } = brew;
  const reduced = usePrefersReducedMotion();
  const [text, setText] = useState('');                // what is being typed
  const [to, setTo] = useState(null);                  // the one guest the player picked to talk to, or null for the table
  const [logOpen, setLogOpen] = useState(false);
  const [told, setTold] = useState({});                // { [offerId]: { reason, overridable, waivable? } } — what a take was answered
  const [waved, setWaved] = useState(null);            // the newest notice the player has waved away
  const logButton = useRef(null);

  const guests = room.guests.map(id => personas[id]).filter(Boolean);
  const size = seatSize(guests.length);
  const notices = noticesOf(room, { after: waved });
  // Who the next message is for: a guest named with `@` as it is typed, else
  // the one whose portrait was picked.
  const named = mentionOf(text, Object.fromEntries(guests.map(persona => [persona.id, persona])));
  const addressed = named || (to && personas[to] && room.guests.includes(to) ? to : null);
  // Nobody holding anything, nobody thinking, no brief being dealt or waiting
  // on a handshake: the couch says what is worth asking next.
  const holding = guests.some(persona => offersOf(room, persona.id).length > 0);
  const nudge = guests.length > 0 && !holding && !brew.turn && !brew.pendingBrief && !brew.dealing ? nudgeOf(room) : null;

  const take = (offerId, { override = false } = {}) => controller.take(offerId, { override }).then((answer) => {
    // The table said no: its sentence stays on the offer it was said about.
    const reason = answer?.ok === false ? answer.refusal?.reason || answer.error || '' : '';
    setTold((now) => {
      // Whether Rule 0 would lift it travels with the sentence (0.97.0).
      if (reason) return { ...now, [offerId]: { reason, overridable: answer.refusal?.overridable === true, ...(answer.refusal?.waivable === true ? { waivable: true } : {}) } };
      if (!(offerId in now)) return now;
      const rest = { ...now };
      delete rest[offerId];
      return rest;
    });
    return answer;
  });

  // One after another: each card is a beat of its own, and the gate is asked
  // about each as the deck stands once the one before it is in.
  const takeAll = (offerIds) => offerIds.reduce((before, offerId) => before.then(() => take(offerId)), Promise.resolve());

  const closeLog = useCallback(() => {
    setLogOpen(false);
    logButton.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section
      className="cm-brew-couch"
      data-cm-brew-couch=""
      data-size={size.key}
      aria-label="The couch"
      style={{ '--seat-portrait': `${size.portrait}px`, '--face-w': `${size.face}px`, '--bubble-lines': size.lines }}
    >
      <div className="cm-brew-couch__room">
        <div className="cm-brew-couch__seats cm-brew-scroll" inert={logOpen}>
          {guests.length === 0 ? (
            <p className="cm-brew-couch__empty">
              Nobody is on the couch — the guests of this room are no longer on the roster. The deck is still yours: every card and the bench work without them.
            </p>
          ) : null}
          {guests.map(persona => (
            <Seat
              key={persona.id}
              brew={brew}
              persona={persona}
              size={size}
              addressed={addressed === persona.id}
              told={told}
              reduced={reduced}
              onAddress={() => setTo(now => (now === persona.id ? null : persona.id))}
              onTake={take}
              onTakeAll={takeAll}
              onPass={(offerId) => controller.pass(offerId)}
              onCancel={() => controller.cancel()}
            />
          ))}
          {nudge ? (
            <div className="cm-brew-couch__nudge" data-cm-brew-nudge={nudge.key}>
              <p>{nudge.line}</p>
              <button type="button" className="cm-brew-btn cm-brew-btn--small" onClick={() => (nudge.role === null ? controller.say('Surprise me.') : controller.ask(nudge.role))}>
                {nudge.label}
              </button>
            </div>
          ) : null}
        </div>
        {logOpen ? <TalkLog brew={brew} id={LOG_ID} onClose={closeLog} /> : null}
      </div>

      <div className="cm-brew-couch__floor">
        {notices.map(line => (
          <div key={line.id} className="cm-brew-notice cm-brew-couch__notice cm-brew-rise" data-cm-brew-notice={line.id}>
            <span className="cm-brew-couch__notice-text">{line.text}</span>
            <button type="button" className="cm-brew-couch__x" aria-label="Dismiss this note" title="Dismiss — it stays in the log" onClick={() => setWaved(line.id)}>
              <X size={12} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        ))}

        {room.wishes.length > 0 ? (
          <div className="cm-brew-wishes" role="group" aria-label="What the table is keeping in mind">
            <span className="cm-brew-wishes__label">Keeping in mind:</span>
            {room.wishes.map(wish => (
              <span key={wish.id} className="cm-brew-chip cm-brew-wish" data-cm-brew-wish={wish.id} title={wish.text}>
                <span className="cm-brew-wish__text">{wish.text}</span>
                <button type="button" className="cm-brew-couch__x" aria-label={`Forget: ${wish.text}`} title="Forget this" onClick={() => controller.forget(wish.id)}>
                  <X size={11} strokeWidth={2.5} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        <Composer
          brew={brew}
          text={text}
          onText={setText}
          targetId={addressed}
          typed={named !== null}
          onClearTo={() => setTo(null)}
          logOpen={logOpen}
          onToggleLog={() => (logOpen ? closeLog() : setLogOpen(true))}
          logButtonRef={logButton}
          logId={LOG_ID}
        />
      </div>

      <div className="cm-brew-sr" aria-live="polite" aria-atomic="true">{liveTextOf(room, personas)}</div>
    </section>
  );
}
