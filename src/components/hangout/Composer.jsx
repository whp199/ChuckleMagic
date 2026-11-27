import { ScrollText, SendHorizontal, X } from 'lucide-react';
import GuestDot from './GuestDot';
import { QUICK_ASKS, lastPlayerLineOf, placeholderOf } from './couchModel';
import { largestGap } from '../../services/deckRules';
import './Couch.css';

// Brew Night (0.96.0) — the player's side of the conversation: one line to
// type in, four things worth a single click, and the way into the whole log.
//
// THE PROBLEM THIS SOLVES. The guests' talk lives at their faces, so the
// player's own words have nowhere to sit — and a column of three people
// answering questions nobody can see reads as three people talking to
// themselves. So the last thing the player said is kept in view just over
// the box it was typed in, right-aligned like the other half of an exchange,
// with the door to the full transcript beside it.
//
// Four rules shape the rest:
//
//   * NEVER LOCKED. A guest thinking is not a reason to stop the player
//     typing: the newest question wins, and the table itself abandons the
//     turn in flight. Send is disabled for an empty box and for nothing else.
//   * NOTHING IS AWAITED. A call that makes a guest speak resolves when they
//     have spoken. The box is cleared the moment the line is sent; who is
//     thinking is the seats' to show.
//   * WHO IS BEING ASKED IS VISIBLE. Clicking a portrait, or typing `@` and a
//     guest's name, addresses one guest; either way the box says so in a
//     small chip before the line is sent. The words being typed are the
//     couch's to hold (`text`), because the seat of the guest they name has
//     to say "listening" as the name is typed.
//   * HONEST ABOUT THE SCRIPT. When the table is answering without a model
//     the placeholder says so, once, quietly. It is not an error and it is
//     not repeated anywhere in the column.
//
// Typed characters are kept from bubbling past the box: the table beside it
// turns pack cards with the space bar, and a space in a sentence is not that.

export default function Composer({
  brew, text = '', onText, targetId = null, typed = false, onClearTo, logOpen = false, onToggleLog, logButtonRef = null, logId = ''
}) {
  const { room, controller, personas, scripted, practice } = brew;
  const target = targetId ? personas[targetId] || null : null;
  const guests = room.guests.map(id => personas[id]).filter(Boolean);
  const last = lastPlayerLineOf(room);
  const lastTo = last?.to && personas[last.to] ? personas[last.to].short || personas[last.to].name : '';
  const lines = room.transcript.length;

  const say = (words) => {
    // Fired, not awaited: it resolves only once a guest has answered.
    controller.say(words, targetId ? { to: targetId } : {});
  };

  const send = (event) => {
    event.preventDefault();
    const words = text.trim();
    if (!words) return;
    say(words);
    onText?.('');
  };

  const quick = (key) => {
    if (key === 'missing') controller.ask(largestGap(room) || '');
    else if (key === 'weirder') controller.weirder().then(() => say('Weirder, please.'));
    else if (key === 'cheaper') say('Anything cheaper?');
    else say('Surprise me.');
  };

  return (
    <form className="cm-brew-composer" onSubmit={send}>
      <div className="cm-brew-composer__last">
        <button
          ref={logButtonRef}
          type="button"
          className="cm-brew-btn cm-brew-btn--small cm-brew-composer__log"
          data-cm-brew-log=""
          aria-expanded={logOpen}
          aria-controls={logId || undefined}
          title={logOpen ? 'Back to the couch' : 'Read the whole conversation'}
          onClick={onToggleLog}
        >
          <ScrollText size={12} aria-hidden="true" />Log{lines > 0 ? <span className="cm-brew-composer__count">{lines}</span> : null}
        </button>
        {last ? (
          <p className="cm-brew-composer__said" title={last.text}>
            <span className="cm-brew-composer__who">You{lastTo ? ` → ${lastTo}` : ''}</span>{last.text}
          </p>
        ) : null}
      </div>

      <div className="cm-brew-composer__quick" role="group" aria-label="Quick asks">
        {QUICK_ASKS.map(ask => (
          <button key={ask.key} type="button" className="cm-brew-chip" data-cm-brew-quick={ask.key} title={ask.title} onClick={() => quick(ask.key)}>
            {ask.label}
          </button>
        ))}
      </div>

      <div className="cm-brew-composer__field">
        {target ? (
          <span className="cm-brew-composer__to" style={{ '--pw-accent': target.accent }}>
            <GuestDot persona={target} size={16} title={`Talking to ${target.short || target.name}`} />
            <span className="cm-brew-composer__to-name">{target.short || target.name}</span>
            {!typed ? (
              <button type="button" className="cm-brew-composer__to-clear" aria-label="Talk to the whole table" title="Talk to the whole table" onClick={onClearTo}>
                <X size={11} strokeWidth={2.5} aria-hidden="true" />
              </button>
            ) : null}
          </span>
        ) : null}
        <input
          type="text"
          className="cm-brew-composer__input"
          data-cm-brew-say=""
          value={text}
          maxLength={1000}
          autoComplete="off"
          spellCheck="true"
          enterKeyHint="send"
          aria-label={target ? `Say something to ${target.short || target.name}` : 'Say something to the table'}
          placeholder={placeholderOf({ scripted, practice, target, guests })}
          onChange={(event) => onText?.(event.target.value)}
          onKeyDown={(event) => { if (event.key.length === 1) event.stopPropagation(); }}
        />
        <button
          type="submit"
          className="cm-brew-btn cm-brew-btn--primary cm-brew-btn--icon cm-brew-composer__send"
          data-cm-brew-send=""
          disabled={text.trim() === ''}
          aria-label="Send"
          title="Send"
        >
          <SendHorizontal size={15} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
