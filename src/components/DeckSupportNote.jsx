import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { loadSupportIndex } from '../services/engineSupport';
import { readCachedCard, warmMatchCache } from '../services/scryfall';
import { parseDecklist, declaredCommanders } from '../services/decklist';
import { summarizeDeckSupport, supportHeadline, supportMeaning, gapLabel, cardWithCount, cardRun } from '../services/deckSupport';
import './DeckSupportNote.css';

// 0.101.0 — the line under a deck that says how many of its cards the rules
// engine does not fully play, what that means with this AI setup, and, opened,
// which ones. It informs and never blocks: Start does not look at it. The
// counting and every sentence are services/deckSupport.js's.

// The index is a third of a megabyte: it is asked for a moment after the
// screen has been drawn, never on the way to the first frame.
const INDEX_DELAY_MS = 300;

const stillToAsk = (deck, index) =>
  summarizeDeckSupport({ cards: deck, index, recordOf: readCachedCard }).unchecked.map(card => card.name);

/**
 * The note itself, from a summary. `final` is false while cards are still
 * being looked up; `resolved` is false until the deck itself is in.
 */
export function DeckSupportView({ summary, judge, final, resolved, open, onToggle }) {
  // A deck slot can sit at the foot of a panel that scrolls: opened, the list
  // comes into view instead of opening below the edge.
  const listRef = useRef(null);
  useEffect(() => { if (open) listRef.current?.scrollIntoView({ block: 'nearest' }); }, [open]);
  const headline = supportHeadline(summary, { final });
  if (!headline) return null;
  const { gaps, unmeasured, unchecked } = summary;
  if (!gaps.length && !unmeasured.length && !unchecked.length) return <p className="deck-support" data-cm-deck-support="full">{headline}</p>;
  return (
    <div className="deck-support" data-cm-deck-support={gaps.length ? 'gaps' : 'unmeasured'}>
      <button type="button" className="deck-support-line" aria-expanded={open} onClick={onToggle}>
        <Info size={13} aria-hidden="true" />
        <span>{headline}</span>
        <span className="deck-support-toggle">{open ? 'Hide' : 'Show'}<ChevronDown size={12} aria-hidden="true" /></span>
      </button>
      {gaps.length > 0 && <p className="deck-support-meaning">{supportMeaning(judge, gaps)}</p>}
      {open && (
        <div className="deck-support-list" ref={listRef}>
          {gaps.length > 0 && <ul>
            {gaps.map(gap => (
              <li key={gap.name}>
                <span>{cardWithCount(gap)}{gap.leader && <em>Commander</em>}</span>
                <span>{gapLabel(gap)}</span>
              </li>
            ))}
          </ul>}
          {unmeasured.length > 0 && <p><b>Not measured:</b> {cardRun(unmeasured)}. Newer than the engine’s card list, or not legal in Commander.</p>}
          {final && unchecked.length > 0 && <p><b>Not checked:</b> {cardRun(unchecked)}. The card data did not arrive. Pick the deck again to retry.</p>}
          {!resolved && <p>The deck is still being looked up, so there may be more.</p>}
          <p>This is the engine’s own check of each card. It does not prove that every interaction works.</p>
        </div>
      )}
    </div>
  );
}

/** `s` is the seat's deck record (HomeScreen's `sides`), `judge` who rules on the gaps (`judgeMode`). */
export default function DeckSupportNote({ s, judge }) {
  const [index, setIndex] = useState(null);
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(null);   // the deck whose missing records were asked for
  const resolved = s.status === 'ready';
  const { deck, text } = s;

  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => { loadSupportIndex().then(loaded => { if (live) setIndex(loaded); }); }, INDEX_DELAY_MS);
    return () => { live = false; clearTimeout(timer); };
  }, []);

  // A deck cached before 0.101.0 does not say which printings it holds, so an
  // unlisted card in it cannot be called supported. Those few are asked for
  // once, through the client's one polite queue; if Scryfall does not answer
  // the note says so and nothing else waits for it.
  useEffect(() => {
    if (!resolved || !index?.poolDate) return undefined;
    let live = true;
    const names = stillToAsk(deck, index);
    const asking = names.length ? warmMatchCache(names, { printing: true, shouldRun: () => live }) : Promise.resolve();
    asking.then(() => { if (live) setAsked(deck); });
    return () => { live = false; };
  }, [resolved, deck, index]);

  // `asked` is passed so the count is made again once its records are in.
  const summary = useMemo(() => (index?.poolDate ? summarizeDeckSupport({
    cards: resolved ? deck : parseDecklist(text).map(name => ({ name })),
    leaders: resolved ? [s.commanderName, s.backgroundName].filter(Boolean) : declaredCommanders(text),
    index, recordOf: readCachedCard, asked
  }) : null), [index, resolved, deck, text, s.commanderName, s.backgroundName, asked]);

  if (!index) return null;
  if (!summary) return <p className="deck-support">The engine’s card list did not load, so this deck was not checked.</p>;
  return <DeckSupportView summary={summary} judge={judge} resolved={resolved} open={open} onToggle={() => setOpen(v => !v)}
    final={resolved && (asked === deck || summary.unchecked.length === 0)} />;
}
