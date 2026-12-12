import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crown, Search, Sparkles } from 'lucide-react';
import { scryfallPauseRemaining } from '../../services/scryfall';
import {
  RULE0_OFFER, ROLE_CHIPS, TYPE_CHIPS, briefKey, inRuns, pastRankFloor, rankFloorOf, searchFrom, searchWords, splitBarred, startPageOf
} from './cardActions';
import CardFace from './CardFace.jsx';
import './Stage.css';

// Brew Night (0.96.0) — "Any card": the player's own way to every card in the
// game.
//
// THE PROBLEM THIS SOLVES. A deck here is built from any card, not from what
// the packs turned up — and the guests are not the only way to one. This is
// the player's hand on the whole Commander pool: a box for a name or for
// words on a card, a few chips for the jobs a deck needs filling, and the
// answer as the same tiles, with the same buttons, as everywhere else.
//
// How it is asked:
//
//   * ONE QUESTION AT A TIME. A new search replaces the last one's answer,
//     and an answer that comes back to a question already replaced is
//     dropped. Typing waits a moment before it asks; a chip asks at once.
//   * INSIDE THE BRIEF BY DEFAULT. "Within the brief" is on: the room's
//     rules narrow the search itself. Switched off, the search is every
//     Commander-legal card — a card that breaks a rule says which, and offers
//     "Add anyway"; a card Commander itself bars is counted and kept out of
//     the way unless asked for.
//   * SCRYFALL ASKING FOR A PAUSE IS NOT A FAILURE. It is said plainly, with
//     the seconds left, and the question is asked again when they are up.
//   * A BRIEF THAT RULES OUT THE MOST-PLAYED CARDS STARTS PAST THEM. Answers
//     come most played first and a play rank cannot be asked for, so under
//     "no top 1,000" the first page inside the brief would be nothing but
//     cards the brief has just ruled out. When a whole first page is inside
//     that line the search is picked up further down (`startPageOf`,
//     cardActions.js), and says so.
//
//   * RULE 0 WIDENS IT, AND ONLY THE ROOM SAYS SO (0.97.0). While the table
//     plays Rule 0 a search looks at every card in the game, and one more
//     chip, "Outside the format", narrows it to the cards Commander keeps
//     out. Every line that names where a search looks comes from one reader
//     (`searchWords`, cardActions.js), so none of them is left saying
//     "Commander-legal" once it is not true. With the switch off, a search
//     that typed a name is told there is a way to the cards Commander does
//     not allow — that is how a player looking for Tasha, Unholy Archmage
//     finds out — with one button that switches it on; the answer is asked
//     again by itself, because the switch is part of the question's key.
//
// The form is the table's (Stage.jsx hands it down): "Find a commander
// yourself" is a door on another tab that switches a toggle here.

const NOTHING = Object.freeze({ status: 'idle', key: '', cards: [], total: 0, hasMore: false, page: 0, skipped: 0, error: '' });

// One printing of a card once, however many pages returned it.
const once = (cards) => {
  const seen = new Set();
  return cards.filter(card => (seen.has(card.id) ? false : seen.add(card.id)));
};

const grouped = (n) => Number(n || 0).toLocaleString('en-US');

export default function SearchView({ brew, active, tile, form, onForm }) {
  const { room, controller, supportOf } = brew;
  const [typed, setTyped] = useState(form.text);
  const [found, setFound] = useState(NOTHING);
  const [showBarred, setShowBarred] = useState(false);
  const [wait, setWait] = useState(0);
  const asked = useRef(0);
  // The room as it stands when an answer comes back (an answer is read against the brief of that moment).
  const roomNow = useRef(room);
  useEffect(() => {
    roomNow.current = room;
  }, [room]);

  // The "Outside the format" chip means nothing while Rule 0 is off, however the form was left.
  const rule0 = searchWords(room, form).rule0;
  const asking = useMemo(() => (rule0 || !form.outside ? form : { ...form, outside: false }), [form, rule0]);
  const quest = useMemo(() => searchFrom(asking), [asking]);
  const want = `${quest.key}|${briefKey(room, quest.free)}`;

  const search = useCallback((question, key, page) => {
    asked.current += 1;
    const mine = asked.current;
    setFound(was => (page === 1 ? { ...NOTHING, status: 'searching', key } : { ...was, status: 'more' }));
    const show = (answer, at, skipped) => setFound(was => ({
      status: 'done', key, error: '', page: at,
      skipped: page === 1 ? skipped : was.skipped,
      cards: page === 1 ? once(answer.cards || []) : once([...was.cards, ...(answer.cards || [])]),
      total: answer.total || 0, hasMore: answer.hasMore === true
    }));
    controller.search(question.ask, { free: question.free, page }).then((answer) => {
      // A newer question has been asked: this answer is nobody's.
      if (mine !== asked.current) return;
      if (answer?.ok) {
        // A first page wholly inside the brief's "no top N" line: pick the search up past it.
        const start = page === 1 ? startPageOf(roomNow.current, answer.cards, { total: answer.total, free: question.free }) : 1;
        if (start === 1) {
          show(answer, page, 0);
          return;
        }
        // The page the line falls in: its near side is still inside the line, and is left out.
        const floor = rankFloorOf(roomNow.current);
        const landed = (deeper, at) => show({ ...deeper, cards: pastRankFloor(deeper.cards, floor), total: deeper.total || answer.total }, at, at - 1);
        controller.search(question.ask, { free: question.free, page: start }).then((deeper) => {
          if (mine !== asked.current) return;
          // If the deeper page will not come, the first one is still an answer.
          if (!deeper?.ok || !(deeper.cards || []).length) {
            show(answer, page, 0);
            return;
          }
          if (pastRankFloor(deeper.cards, floor).length > 0 || deeper.hasMore !== true) {
            landed(deeper, start);
            return;
          }
          // The guess fell a page short of the line. One page more, and no further.
          controller.search(question.ask, { free: question.free, page: start + 1 }).then((next) => {
            if (mine !== asked.current) return;
            if (next?.ok && (next.cards || []).length) landed(next, start + 1);
            else landed(deeper, start);
          });
        });
        return;
      }
      setFound(was => ({ ...was, status: answer?.paused ? 'paused' : 'failed', key, error: answer?.cancelled ? '' : answer?.error || '' }));
    });
  }, [controller]);

  // What is typed becomes the question a moment after the typing stops.
  useEffect(() => {
    if (typed === form.text) return undefined;
    const id = setTimeout(() => onForm({ ...form, text: typed }), 450);
    return () => clearTimeout(id);
  }, [typed, form, onForm]);

  // A question not yet asked is asked — when this tab is the one showing.
  useEffect(() => {
    if (!active || want === found.key) return undefined;
    const id = setTimeout(() => search(quest, want, 1), 0);
    return () => clearTimeout(id);
  }, [active, want, found.key, quest, search]);

  // Scryfall's pause, counted down; the question is put again when it is over.
  useEffect(() => {
    if (!active || found.status !== 'paused') return undefined;
    let waited = false;
    const tick = () => {
      const left = Math.ceil(scryfallPauseRemaining() / 1000);
      setWait(left);
      if (left > 0) waited = true;
      else if (waited) search(quest, want, 1);
    };
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [active, found.status, quest, want, search]);

  if (!active) return null;

  const submit = (event) => {
    event.preventDefault();
    const next = { ...form, text: typed };
    onForm(next);
    const now = searchFrom(rule0 || !next.outside ? next : { ...next, outside: false });
    search(now, `${now.key}|${briefKey(room, now.free)}`, 1);
  };
  const choose = (key, value) => onForm({ ...form, text: typed, [key]: form[key] === value ? '' : value });
  const flip = (key) => onForm({ ...form, text: typed, [key]: !form[key] });

  const { shown, barred } = splitBarred(found.cards, room, { supportOf });
  const cards = showBarred ? found.cards : shown;
  const words = searchWords(room, asking);
  const scope = words.scope;
  // Switching Rule 0 on changes the question's key, so the search is asked again by itself.
  const ruleZero = () => controller.setRuleZero?.(true);
  const offerRule0 = (
    <p className="cm-brew-quiet cm-brew-find__rule0">
      {RULE0_OFFER.line}
      <button type="button" className="cm-brew-btn cm-brew-btn--small" data-cm-brew-rule0-offer="" title={RULE0_OFFER.title} onClick={ruleZero}>
        <Sparkles size={12} aria-hidden="true" />{RULE0_OFFER.label}
      </button>
    </p>
  );
  const busy = found.status === 'searching' || (found.status === 'idle' && want !== found.key);
  // An answer already on the table stays there while more of it is fetched — and if that fetch fails.
  const answered = !busy && found.page > 0;

  return (
    <div className="cm-brew-view" data-cm-brew-view-of="search">
      <div className="cm-brew-find">
        <form className="cm-brew-find__bar" role="search" onSubmit={submit}>
          <label className="cm-brew-field cm-brew-field--big">
            <Search size={18} aria-hidden="true" />
            <span className="cm-brew-sr">Search any card</span>
            <input
              type="search"
              value={typed}
              onChange={event => setTyped(event.target.value)}
              placeholder="Any card in the game — a name, or words on the card"
              autoComplete="off"
              spellCheck={false}
              data-cm-brew-search
            />
          </label>
          <button type="submit" className="cm-brew-btn cm-brew-btn--primary cm-brew-find__go" data-cm-brew-search-go>Search</button>
        </form>
        <div className="cm-brew-view__filters" role="group" aria-label="Narrow the search">
          {ROLE_CHIPS.map(role => (
            <button key={role.key} type="button" className="cm-brew-chip" aria-pressed={form.role === role.key} data-cm-brew-search-chip={`role:${role.key}`} onClick={() => choose('role', role.key)}>{role.label}</button>
          ))}
          <span className="cm-brew-view__rule" aria-hidden="true" />
          {TYPE_CHIPS.map(type => (
            <button key={type} type="button" className="cm-brew-chip" aria-pressed={form.type === type} data-cm-brew-search-chip={`type:${type.toLowerCase()}`} onClick={() => choose('type', type)}>{type}</button>
          ))}
        </div>
        <div className="cm-brew-view__filters cm-brew-find__toggles" role="group" aria-label="What to search">
          <button type="button" className="cm-brew-chip" aria-pressed={form.commander} data-cm-brew-search-chip="commander" onClick={() => flip('commander')} title={words.commander || undefined}>
            <Crown size={12} aria-hidden="true" />Can lead a deck
          </button>
          <button type="button" className="cm-brew-chip" aria-pressed={form.within} data-cm-brew-search-chip="within" onClick={() => flip('within')} title={words.within}>
            {form.within ? <Check size={12} aria-hidden="true" /> : null}Within the brief
          </button>
          {rule0 ? (
            <button type="button" className="cm-brew-chip" aria-pressed={asking.outside === true} data-cm-brew-search-chip="outside" onClick={() => flip('outside')} title={words.outside}>
              {asking.outside ? <Check size={12} aria-hidden="true" /> : null}Outside the format
            </button>
          ) : null}
          <span className="cm-brew-quiet cm-brew-find__count" role="status" data-cm-brew-search-status={found.status}>
            {busy ? <>Searching {scope}<span className="cm-brew-dots cm-brew-find__dots" aria-hidden="true"><i /><i /><i /></span></> : null}
            {answered ? `${grouped(found.total)} ${found.total === 1 ? 'card' : 'cards'} · ${scope} · ${found.skipped ? `from past the top ${grouped(rankFloorOf(room))}` : 'most played first'}` : null}
          </span>
        </div>
      </div>

      <div className="cm-brew-view__scroll cm-brew-scroll">
        {found.status === 'paused' ? (
          <div className="cm-brew-notice cm-brew-find__notice" role="status" data-cm-brew-search-paused>
            <span><strong>Scryfall asked us to wait a moment.</strong> {wait > 0 ? `Asking again in ${wait} s.` : 'Asking again shortly.'}</span>
            {wait > 0 ? null : <button type="button" className="cm-brew-btn cm-brew-btn--small" onClick={() => search(quest, want, 1)}>Ask now</button>}
          </div>
        ) : null}
        {found.status === 'failed' ? (
          <div className="cm-brew-notice cm-brew-find__notice" role="status">
            <span><strong>That search did not come back.</strong> {found.error || 'Nothing was changed.'}</span>
            <button type="button" className="cm-brew-btn cm-brew-btn--small" onClick={() => search(quest, want, 1)}>Try again</button>
          </div>
        ) : null}

        {busy ? (
          <ul className="cm-brew-grid cm-brew-grid--ghost" role="list" aria-hidden="true">
            {Array.from({ length: 16 }, (unused, n) => <li key={n} className="cm-brew-grid__ghost" style={{ '--i': n }} />)}
          </ul>
        ) : null}

        {answered && found.skipped > 0 ? (
          <p className="cm-brew-quiet cm-brew-find__barred" data-cm-brew-search-skipped={found.skipped}>
            The brief rules out the {grouped(rankFloorOf(room))} most-played cards, and a search comes back most played first — so this one starts past them.
          </p>
        ) : null}

        {answered && barred.length ? (
          <p className="cm-brew-quiet cm-brew-find__barred">
            {showBarred ? `Showing ${barred.length} that cannot join this deck.` : words.barred(barred.length)}
            <button type="button" className="cm-brew-btn cm-brew-btn--small cm-brew-btn--ghost" aria-pressed={showBarred} onClick={() => setShowBarred(was => !was)}>{showBarred ? 'Hide them' : 'Show them'}</button>
          </p>
        ) : null}

        {answered && cards.length ? inRuns(cards).map((run, n) => (
          <ul key={run[0].id} className={`cm-brew-grid${n ? ' cm-brew-grid--later' : ''}`} role="list" data-cm-brew-results>
            {run.map((card) => {
              const dressed = tile(card);
              return (
                <li key={card.id} className="cm-brew-grid__cell" style={dressed.accent ? { '--pw-accent': dressed.accent } : undefined}>
                  <CardFace {...dressed.face} />
                </li>
              );
            })}
          </ul>
        )) : null}

        {found.status === 'done' && !cards.length ? (
          <div className="cm-brew-empty">
            <p className="cm-brew-title">{found.cards.length ? 'Every card on this page is outside the deck’s colours.' : 'No card answers that.'}</p>
            <p className="cm-brew-quiet">
              {form.within ? 'That is inside the brief as it stands. The whole game is one switch away.' : 'Try fewer words, or a different chip — the box looks at names and at the words printed on a card.'}
            </p>
            <div className="cm-brew-empty__acts">
              {form.within ? <button type="button" className="cm-brew-btn cm-brew-btn--primary" onClick={() => flip('within')}>Look outside the brief</button> : null}
              {form.role || form.type || form.commander || asking.outside ? (
                <button type="button" className="cm-brew-btn" onClick={() => onForm({ ...form, text: typed, role: '', type: '', commander: false, outside: false })}>Clear the chips</button>
              ) : null}
            </div>
            {words.offer ? offerRule0 : null}
          </div>
        ) : null}

        {answered && found.hasMore ? (
          <div className="cm-brew-find__more">
            <button type="button" className="cm-brew-btn" data-cm-brew-search-more disabled={found.status === 'more'} onClick={() => search(quest, want, found.page + 1)}>
              {found.status === 'more' ? <>Fetching more<span className="cm-brew-dots" aria-hidden="true"><i /><i /><i /></span></> : `More — ${grouped(found.cards.length)} of ${grouped(found.total)} shown`}
            </button>
          </div>
        ) : null}

        {/* A name typed and answered, with Rule 0 off: the card the player had in mind may be one Commander does not allow. */}
        {answered && cards.length > 0 && words.foot ? <div className="cm-brew-find__foot">{offerRule0}</div> : null}
      </div>
    </div>
  );
}
