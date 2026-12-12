import { useEffect, useRef, useState } from 'react';
import { Check, CircleHelp, Copy, Download, Handshake, Save, Swords, X } from 'lucide-react';
import OpponentPortrait from '../OpponentPortrait';
import { HoverPreviewContext } from '../hoverPreview';
import CardFace from './CardFace.jsx';
import GuestDot from './GuestDot';
import { DECK_SIZE, backgroundOf, commanderOf } from '../../services/hangoutConstraints';
import { deckNameOf, exportFileName, exportText } from '../../services/deckRules';
import { copyText, ruleZeroView, saveTextFile, seatWord } from './briefModel';
import {
  companyLine, countLine, freshLine, issuesByWeight, lightsOf, nameOffersOf, priceLine, saveBlock, verdictsOf
} from './deckBenchModel';
import './brew.css';
import './FinishDialog.css';

// Brew Night (0.96.0) — the end of the night: the verdicts, a name, and the
// two ways out with the deck.
//
// THE PROBLEM THIS SOLVES. A night of building has to END somewhere, and
// "Save" in a toolbar is not an ending. The guests have been at the table
// all evening; the last thing they do is say what they make of the deck and
// argue over what to call it. So finishing is a room of its own — a native
// modal dialog over the table — where each guest's verdict arrives beside
// their face in the order they give it, the names they propose are chips to
// pick from (or the player types their own), and under them the deck is
// summed up once more with the only two buttons that matter.
//
// THREE THINGS IT IS CAREFUL ABOUT:
//
//   * ONE FINISH PER OPENING. Opening the dialog asks the table for its
//     verdicts exactly once (`controller.finish()`), however many times the
//     component draws, and a development double-mount does not ask twice.
//     A verdict is "what this guest said since the dialog opened" — told by
//     the room's beat at that moment, so yesterday's line is never shown as
//     tonight's verdict.
//   * IT NEVER CLAIMS WHAT THE ROOM HAS NOT DONE. "Saved" is read from the
//     room (`room.saved`, which the room forgets the moment the deck changes
//     — a new name included), not remembered by the dialog. A deck that is
//     not legal cannot be saved, and the reason is on the screen, in the
//     service's own sentence, beside what the player can do about it.
//   * A MODAL IS ITS OWN LAYER. The room's hover zoom is mounted under the
//     dialog and would open behind it, so hover is switched off in here; the
//     commander is drawn large enough to recognise, which is all the summary
//     needs of it.
//
// Escape, the ✕ and "Keep building" all do the same thing: back to the table.
//
// THREE HONEST VERDICTS (0.97.0). "A legal Commander deck." is said only of a
// deck that is legal by the book and was checked all through. A deck in by
// Rule 0 is legal once the table agrees — it may be saved and played — so it
// gets its own block: the cards the table is asked to agree to, with why,
// and the text to send them. A deck with a card nobody could check says so,
// and may say it beside the Rule 0 block: they are two different truths.

// A state with no icon of its own is drawn as unknown — never a crash.
const LIGHT_ICONS = { ok: Check, bad: X, unverified: CircleHelp, rule0: Handshake };
const iconOf = (state) => LIGHT_ICONS[state] || CircleHelp;

function Dots() {
  return <span className="cm-brew-dots" aria-hidden="true"><i /><i /><i /></span>;
}

function Verdict({ persona, line, thinking, settled }) {
  const name = persona.short || persona.name;
  return (
    <li className="cm-brew-finish__voice" data-cm-brew-verdict={persona.id} style={{ '--pw-accent': persona.accent }} data-said={line ? 'true' : undefined}>
      <span className="cm-brew-finish__face"><OpponentPortrait opponent={persona} size={48} /></span>
      <div className="cm-brew-finish__said">
        <strong>{name}</strong>
        {line ? <p key={line.id} className="cm-brew-finish__line cm-brew-rise">{line.text}</p> : null}
        {!line && thinking ? <p className="cm-brew-finish__wait"><Dots />weighing it up…</p> : null}
        {!line && !thinking ? <p className="cm-brew-finish__wait">{settled ? 'Keeping their counsel tonight.' : 'waiting their turn…'}</p> : null}
      </div>
    </li>
  );
}

// The Rule 0 verdict (0.97.0): legal once the table agrees to these cards,
// and the ask to send them. A copy that could not reach a clipboard shows the
// text instead, so the player can still take it by hand.
function RuleZeroVerdict({ brew, legal }) {
  const view = ruleZeroView(brew.rule0);
  const [copied, setCopied] = useState(null);   // { ask, done } — what the last copy came to, for the ask as it was then
  if (!view.count) return null;
  const said = copied && copied.ask === view.ask ? copied.done : null;
  const n = view.count === 1 ? '1 card' : `${view.count} cards`;
  return (
    <div className="cm-brew-finish__rule0" data-cm-brew-finish-rule0="">
      <p className="cm-brew-finish__legal" data-tone="rule0">
        <Handshake size={13} strokeWidth={2.5} aria-hidden="true" />
        {legal ? `A Rule 0 deck — legal once your table agrees to ${n}:` : `Rule 0 — your table has to agree to ${n}:`}
      </p>
      <ul>
        {view.cards.map(card => (
          <li key={card.cardId}>
            <strong>{seatWord(card.slot, card.partner) ? `${seatWord(card.slot, card.partner)}: ` : ''}{card.name}</strong>
            {card.line ? <span> — {card.line}</span> : null}
          </li>
        ))}
      </ul>
      {view.ask ? (
        <div className="cm-brew-finish__ask">
          <button
            type="button"
            className="cm-brew-btn cm-brew-btn--small"
            data-cm-brew-finish-ask=""
            onClick={() => { const ask = view.ask; copyText(ask).then(done => setCopied({ ask, done })); }}
          >
            {said === true ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}Copy the ask
          </button>
          <span className="cm-brew-finish__small" role="status">
            {said === true ? 'Copied — paste it to your table.' : said === false ? 'Could not reach the clipboard — here it is to copy by hand:' : 'The cards and why, ready to send your table.'}
          </span>
          {said === false ? <pre className="cm-brew-finish__ask-text">{view.ask}</pre> : null}
        </div>
      ) : null}
    </div>
  );
}

// Taking the list elsewhere (0.99.1): the deck as a deck site reads it, or
// as a shop's paste box wants it — copied, or saved as a .txt. It is there
// for a deck that is not finished or not legal too: a list to keep working on
// somewhere else, or to price up, is still a list. A copy that could not reach
// a clipboard shows the text instead, as the Rule 0 ask does.
const EXPORTS = Object.freeze([
  { format: 'moxfield', label: 'Moxfield · Archidekt', note: 'For a deck site — the commander under its own header.' },
  { format: 'shopping', label: 'Card Kingdom · TCGplayer', note: 'For a shop’s paste box — a quantity and a name on every line.' }
]);

function ExportList({ room }) {
  const [format, setFormat] = useState('moxfield');
  const [skipBasics, setSkipBasics] = useState(true);
  const [done, setDone] = useState(null);   // { text, how, ok } — what the last copy or save came to, for the text as it was then
  const shopping = format === 'shopping';
  const text = exportText(room, { format, basics: !(shopping && skipBasics) });
  if (!text) return null;
  const said = done && done.text === text ? done : null;
  const chosen = EXPORTS.find(one => one.format === format);
  const copy = () => copyText(text).then(ok => setDone({ text, how: 'copy', ok }));
  const save = () => setDone({ text, how: 'save', ok: saveTextFile(exportFileName(room, format), text) });
  const status = !said
    ? chosen.note
    : said.how === 'copy'
      ? (said.ok ? 'Copied — paste it into the import box.' : 'Could not reach the clipboard — here it is to copy by hand:')
      : (said.ok ? `Handed over to be saved as ${exportFileName(room, format)}.` : 'Could not hand over a file here — here it is to copy by hand:');

  return (
    <div className="cm-brew-finish__export" data-cm-brew-export="">
      <h4 className="cm-brew-eyebrow">Take the list elsewhere</h4>
      <div className="cm-brew-finish__export-to" role="group" aria-label="Where the list is going">
        {EXPORTS.map(one => (
          <button
            key={one.format}
            type="button"
            className="cm-brew-chip"
            aria-pressed={format === one.format}
            data-cm-brew-export-format={one.format}
            onClick={() => setFormat(one.format)}
          >
            {one.label}
          </button>
        ))}
      </div>
      {shopping ? (
        <label className="cm-brew-finish__export-basics">
          <input type="checkbox" checked={skipBasics} onChange={(e) => setSkipBasics(e.target.checked)} data-cm-brew-export-basics="" />
          Leave out basic lands
        </label>
      ) : null}
      <div className="cm-brew-finish__ask">
        <button type="button" className="cm-brew-btn cm-brew-btn--small" data-cm-brew-export-copy="" onClick={copy}>
          {said?.how === 'copy' && said.ok ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}Copy the list
        </button>
        <button type="button" className="cm-brew-btn cm-brew-btn--small cm-brew-btn--ghost" data-cm-brew-export-save="" onClick={save}>
          {said?.how === 'save' && said.ok ? <Check size={12} aria-hidden="true" /> : <Download size={12} aria-hidden="true" />}Save as .txt
        </button>
        <span className="cm-brew-finish__small" role="status">{status}</span>
        {said && !said.ok ? <pre className="cm-brew-finish__ask-text">{text}</pre> : null}
      </div>
    </div>
  );
}

function Summary({ brew }) {
  const { room, stats, legality } = brew;
  const commander = commanderOf(room);
  const background = backgroundOf(room);
  const count = countLine(stats.count);
  const price = priceLine(brew.spend, brew.chips);
  const fresh = freshLine(stats.fresh);
  const lights = lightsOf(legality);
  const { blocking, unverified } = issuesByWeight(legality, stats.count);
  // `legality.unverified` too: on the light the two share, Rule 0 outranks unknown.
  const unsure = legality.unverified === true || unverified.length > 0 || Object.values(legality.lights).includes('unverified');
  const byLeave = Array.isArray(legality.rule0) && legality.rule0.length > 0;
  const seated = new Set(room.deck.entries.map(entry => entry.cardId).concat(room.deck.commanderId, room.deck.backgroundId));
  const exceptions = room.brief.exceptions.filter(exception => seated.has(exception.cardId)).length;

  return (
    <section className="cm-brew-finish__deck" aria-label="The deck">
      <div className="cm-brew-finish__hero" data-pair={background ? 'true' : undefined}>
        <div className="cm-brew-finish__leaders">
          {commander
            ? <CardFace card={commander} facts={false} />
            : <span className="cm-brew-finish__vacant">No commander yet</span>}
          {background ? <CardFace card={background} facts={false} className="cm-brew-finish__second" /> : null}
        </div>

        <dl className="cm-brew-finish__figures">
          <div data-tone={count.tone}>
            <dt>Cards</dt>
            <dd><strong>{count.have}</strong><span>{count.note}</span></dd>
          </div>
          <div data-tone={price.tone}>
            <dt>Price</dt>
            <dd><strong>{price.about}</strong><span>{[price.of, price.over].filter(Boolean).join(' — ') || 'approximate'}</span></dd>
          </div>
          <div>
            <dt>Fresh</dt>
            <dd><strong>{fresh.counted ? `${fresh.percent}%` : '—'}</strong><span>{fresh.counted ? 'off the beaten path' : 'nothing ranked yet'}</span></dd>
          </div>
        </dl>
      </div>
      {price.unpriced ? <p className="cm-brew-finish__small" title={price.unpriced.title}>{price.unpriced.text}: {price.unpriced.title}.</p> : null}

      <ul className="cm-brew-finish__lights" aria-label="Is it a legal Commander deck?">
        {lights.map(light => {
          const Icon = iconOf(light.state);
          return (
            <li key={light.key} data-light={light.key} data-state={light.state}>
              <Icon size={12} strokeWidth={3} aria-hidden="true" />
              <span>{light.word}</span>
              <em>{light.stateWord}</em>
            </li>
          );
        })}
      </ul>

      {brew.chips.length ? (
        <div className="cm-brew-finish__brief">
          <h4 className="cm-brew-eyebrow">The brief</h4>
          <ul>
            {brew.chips.map(chip => (
              <li key={chip.kind} className="cm-brew-chip" data-tone={chip.state === 'ok' ? undefined : chip.state} title={chip.detail}>
                {chip.label}
                {chip.state === 'over' ? <span className="cm-brew-chip__detail">not kept</span> : null}
                {chip.state === 'short' ? <span className="cm-brew-chip__detail">short</span> : null}
              </li>
            ))}
          </ul>
          {exceptions ? <p className="cm-brew-finish__small">{exceptions === 1 ? '1 card was added anyway.' : `${exceptions} cards were added anyway.`}</p> : null}
        </div>
      ) : null}

      {/* "Legal" is said only of a deck every light passed. One with a card
          nobody could check is not known to be legal, and is not called it;
          one in by Rule 0 is legal once the table agrees, and says that. */}
      {legality.legal && !unsure && !byLeave ? (
        <p className="cm-brew-finish__legal"><Check size={13} strokeWidth={3} aria-hidden="true" />A legal Commander deck.</p>
      ) : null}
      {legality.legal && unsure ? (
        <p className="cm-brew-finish__legal" data-tone="unverified" data-cm-brew-finish-unverified>
          <CircleHelp size={13} strokeWidth={2.5} aria-hidden="true" />Nothing against it — but not everything could be checked.
        </p>
      ) : null}
      {byLeave ? <RuleZeroVerdict brew={brew} legal={legality.legal === true} /> : null}

      {blocking.length ? (
        <div className="cm-brew-finish__issues" data-tone="bad">
          <h4>Before it can be saved</h4>
          <ul>{blocking.map(issue => <li key={issue.text}>{issue.text}{issue.fix ? <span> {issue.fix}</span> : null}</li>)}</ul>
        </div>
      ) : null}
      {unverified.length ? (
        <div className="cm-brew-finish__issues" data-tone="unverified">
          <h4>Could not be checked</h4>
          <ul>{unverified.map(issue => <li key={issue.text}>{issue.text}{issue.fix ? <span> {issue.fix}</span> : null}</li>)}</ul>
        </div>
      ) : null}

      <ExportList room={room} />
    </section>
  );
}

export default function FinishDialog({ brew, open, onClose, onPlayed }) {
  const { room, controller, personas, legality } = brew;
  const dialog = useRef(null);
  const asked = useRef(0);   // the opening the table was last asked to judge

  // Each opening is numbered, and remembers the room's beat as it began:
  // worked out while drawing, so the first frame of an opening already knows
  // which lines are too old to be verdicts.
  //
  // A verdict is on a FINISHED deck. Opened early — the button is there from
  // the first card — the table is not asked to pronounce on thirty-four cards
  // as though they were a hundred: `early` is settled as the dialog opens,
  // and it says what is still missing instead.
  const short = brew.stats.count < DECK_SIZE;
  const [opening, setOpening] = useState(() => ({ open: !!open, n: open ? 1 : 0, beat: open ? room.beat : null, early: !!open && short }));
  if (!!open !== opening.open) {
    setOpening({ open: !!open, n: opening.n + (open ? 1 : 0), beat: open ? room.beat : opening.beat, early: open ? short : opening.early });
  }

  const [settled, setSettled] = useState(0);     // the opening whose verdicts are all in
  const [work, setWork] = useState({ saving: false, playing: false });
  const [answer, setAnswer] = useState(null);    // { n, tone, text } — what the last Save or Play came to, when it was not a plain yes
  const [ownName, setOwnName] = useState('');

  const { open: showing, n, early } = opening;
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (!showing) {
      if (el.open) el.close();
      return;
    }
    if (!el.open) el.showModal();
    if (early || asked.current === n) return;
    asked.current = n;
    controller.finish().then(() => setSettled(n));
  }, [showing, n, early, controller]);

  const name = deckNameOf(room);
  const guests = room.guests.filter(id => personas[id]);
  const verdicts = showing && !early ? verdictsOf(room, opening.beat) : {};
  const offers = showing ? nameOffersOf(room) : [];
  const allIn = early || settled === n;
  const blocked = saveBlock(legality);
  const saved = !!room.saved;
  const said = answer && answer.n === n ? answer : null;

  const save = () => {
    setAnswer(null);
    setWork(now => ({ ...now, saving: true }));
    controller.save().then(result => {
      setWork(now => ({ ...now, saving: false }));
      if (!result.ok) setAnswer({ n, tone: 'bad', text: result.error || 'The deck could not be saved just now.' });
    });
  };

  const play = () => {
    setAnswer(null);
    setWork(now => ({ ...now, playing: true }));
    controller.playNow().then(result => {
      setWork(now => ({ ...now, playing: false }));
      if (result.ok) onPlayed?.();
      // `saved: true` — the deck IS on the shelf; only the table could not be laid.
      else setAnswer({ n, tone: result.saved ? 'warn' : 'bad', text: result.error || 'The table could not be laid just now.' });
    });
  };

  const useOwnName = (e) => {
    e.preventDefault();
    const next = ownName.trim();
    if (!next) return;
    controller.rename(next);
    setOwnName('');
  };

  const status = said
    ? { tone: said.tone, text: said.text }
    : blocked
      ? { tone: 'bad', text: `Not ready to save yet. ${blocked}` }
      : saved
        ? { tone: 'good', text: 'Saved — it is on your Deck Box shelf.' }
        : null;

  return (
    <dialog
      ref={dialog}
      className="cm-brew-finish"
      data-cm-brew-finish-dialog=""
      aria-labelledby="cm-brew-finish-title"
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
    >
      {showing ? (
        <HoverPreviewContext value={null}>
          <div className="cm-brew-finish__sheet">
            <header className="cm-brew-finish__head">
              <div className="cm-brew-finish__heading">
                <p className="cm-brew-eyebrow">Last call{companyLine(room, personas) ? ` · built ${companyLine(room, personas)}` : ''}</p>
                <h2 id="cm-brew-finish-title" key={name} className="cm-brew-finish__title cm-brew-pop">{name}</h2>
              </div>
              <button type="button" className="cm-brew-btn cm-brew-btn--icon cm-brew-btn--ghost" onClick={onClose} aria-label="Keep building" title="Back to the table">
                <X size={16} aria-hidden="true" />
              </button>
            </header>

            <div className="cm-brew-finish__body">
              <section className="cm-brew-finish__table" aria-label="What the table makes of it">
                <h3 className="cm-brew-eyebrow">What they make of it</h3>
                {early ? (
                  <p className="cm-brew-finish__early" data-cm-brew-finish-early>
                    <span className="cm-brew-finish__faces" aria-hidden="true">
                      {guests.map(id => <GuestDot key={id} persona={personas[id]} size={22} />)}
                    </span>
                    <span>
                      <strong>Not a hundred yet — {brew.stats.count} of {DECK_SIZE}.</strong>{' '}
                      The table says its piece when the deck is whole. Keep building, or let <em>Finish it for me</em> and <em>Fill basics</em> close the gap.
                    </span>
                  </p>
                ) : (
                  <ul className="cm-brew-finish__voices" aria-live="polite">
                    {guests.map(id => (
                      <Verdict key={id} persona={personas[id]} line={verdicts[id] || null} thinking={brew.turn?.guestId === id} settled={allIn} />
                    ))}
                  </ul>
                )}

                <h3 className="cm-brew-eyebrow">What shall we call it?</h3>
                {offers.length ? (
                  <div className="cm-brew-finish__names">
                    {offers.map(offer => (
                      <button
                        key={offer.id}
                        type="button"
                        className="cm-brew-chip cm-brew-finish__name cm-brew-pop"
                        data-cm-brew-name={offer.id}
                        onClick={() => controller.take(offer.id)}
                        title={`Call it “${offer.name}”`}
                      >
                        <GuestDot persona={personas[offer.by]} size={16} />
                        {offer.name}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="cm-brew-finish__small">{allIn ? 'Nobody has put a name forward — yours, then.' : 'They are thinking of names…'}</p>
                )}
                <form className="cm-brew-finish__own" onSubmit={useOwnName}>
                  <input
                    type="text"
                    value={ownName}
                    maxLength={60}
                    onChange={(e) => setOwnName(e.target.value)}
                    placeholder="…or name it yourself"
                    aria-label="Your own name for the deck"
                  />
                  <button type="submit" className="cm-brew-btn cm-brew-btn--small" disabled={!ownName.trim()}>Call it that</button>
                </form>
              </section>

              <Summary brew={brew} />
            </div>

            <footer className="cm-brew-finish__foot">
              <button type="button" className="cm-brew-btn cm-brew-btn--ghost" onClick={onClose}>Keep building</button>
              <p className="cm-brew-finish__status" role="status" data-tone={status?.tone}>
                {status?.tone === 'good' ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : null}
                {status?.text || ''}
              </p>
              <button
                type="button"
                className="cm-brew-btn"
                data-cm-brew-save=""
                onClick={save}
                disabled={!!blocked || saved || work.saving || work.playing}
                aria-busy={work.saving}
                title={blocked || (saved ? 'Already on your Deck Box shelf' : 'Keep it in the Deck Box')}
              >
                {work.saving ? <><Dots />Saving</> : saved ? <><Check size={13} aria-hidden="true" />Saved</> : <><Save size={13} aria-hidden="true" />Save to Deck Box</>}
              </button>
              <button
                type="button"
                className="cm-brew-btn cm-brew-btn--primary"
                data-cm-brew-play=""
                onClick={play}
                disabled={!!blocked || work.playing || work.saving}
                aria-busy={work.playing}
                title={blocked || 'Save it, and sit down to a game against tonight’s guests'}
              >
                {work.playing ? <><Dots />Laying the table</> : <><Swords size={13} aria-hidden="true" />Play it now — against us</>}
              </button>
            </footer>
          </div>
        </HoverPreviewContext>
      ) : null}
    </dialog>
  );
}
