import { useEffect, useRef, useState } from 'react';
import { BookOpen, Crown, FastForward, FlaskConical, Gem, Gift, Library, Search, Sparkles, X } from 'lucide-react';
import { priceOf } from '../../services/cardCatalogue';
import { BIG_PULL_USD, pullValue } from '../../services/deckRules';
import CardFace, { CardBack } from './CardFace.jsx';
import { faceImage } from './cardFace';
import GuestDot from './GuestDot';
import { usePrefersReducedMotion } from './motion';
import {
  FAN_STAGGER_MS, HONEST_LINE, TEAR_MS, fanLean, fanRows, filterSets, nightPullLine, packChips, packPhase, packPullLine,
  packTimeline, shelfOffers, slotWord, turnedCards
} from './packRevealModel';
import './PackStage.css';

// Brew Night (0.96.0) — the Packs tab: the shelf of packs to open, and the
// one pack on the table being opened.
//
// THE PROBLEM THIS SOLVES. A pack here costs nothing and limits nothing:
// every card in it is in the pool the moment it is dealt, and the deck is
// built from any card in the game. So the only thing a pack IS, is the
// opening of it — and a grid of fifteen cards appearing at once is not an
// opening. This file gives it its little drama, in the order a real one has:
// a sealed pouch, a tear, the backs fanned out, cards turned one at a time, a
// held breath, the last card, what it all came to.
//
// How the drama is kept honest:
//
//   * WHAT IS FACE UP IS THE ROOM'S. A card is drawn face up when
//     `pack.revealed` says so and for no other reason; turning one is
//     `controller.reveal(packId, count)`. The screen remembers only that a
//     pouch was torn — so a pack left half-turned comes back half-turned.
//   * A FACE-DOWN CARD IS NOT IN THE PAGE. Its tile is mounted when it turns,
//     not before: nothing in the document names a card the player has not
//     seen. (Its picture is fetched ahead of time, so the turn does not land
//     on a grey box.)
//   * NOTHING IS EVER DONE TO A PICTURE. The halo round the last card, the
//     ring and the sparks of a big pull, the hint on the next back — all of
//     it is drawn on the wrapper AROUND the tile. The "big pull" tag sits
//     above the card, not on it.
//   * THE POUCH IS DRAWN, NOT BORROWED. CSS and an icon: no wrapper art, no
//     set symbol. A set's own icon appears only as a small picture in the
//     list a set is chosen from.
//   * EVERY SEQUENCE ENDS ON THE READABLE PICTURE. A player who has asked for
//     less motion tears the pouch and sees every card, face up, at once.
//
// Packs are never rationed: no cap, no countdown, no currency. The only pack
// that leaves the shelf is a guest's own, which they bring once.

const SEALS = { legends: Crown, brew: FlaskConical, guest: Gift, set: BookOpen, shelf: Library };

// The pouch: a sleeve, a tear strip, a wax seal. `size` is 'mini' (a button's
// glyph), 'small' (a shelf card) or 'full' (the one on the table).
function Pouch({ kind, label = '', code = '', fine = '', persona = null, size = 'full' }) {
  const Seal = SEALS[kind] || Gift;
  const dot = size === 'full' ? 46 : size === 'small' ? 22 : 12;
  return (
    <span className={`cm-brew-pouch cm-brew-pouch--${size}`} data-kind={kind} style={persona ? { '--pw-accent': persona.accent } : undefined} aria-hidden="true">
      <span className="cm-brew-pouch__strip" />
      <span className="cm-brew-pouch__body">
        <span className="cm-brew-pouch__seal">
          {persona ? <GuestDot persona={persona} size={dot} /> : <Seal size={Math.round(dot * 0.62)} strokeWidth={2.2} />}
        </span>
        {size === 'full' ? (
          <>
            <span className="cm-brew-pouch__label">{label}</span>
            {code ? <span className="cm-brew-pouch__code">{code.toUpperCase()}</span> : null}
            <span className="cm-brew-pouch__fine">{fine}</span>
          </>
        ) : null}
      </span>
    </span>
  );
}

// A pack named in a sentence: "the Legends pack", "Liliana's pack", "a Modern Horizons 2 pack".
const named = (kind, label) => (kind === 'set' ? `a ${label} pack` : kind === 'guest' ? label : `the ${label}`);

const openLabel = (offer) => (offer.kind === 'set' ? 'Open a pack from any set' : offer.kind === 'guest' ? `Open ${offer.label}` : `Open a ${offer.label}`);

// The shelf. As a row it is the quiet strip above a pack; as cards it is the
// whole table when nothing has been opened.
function Shelf({ offers, personas, density, busy, setsOpen, onPick, lead = 'Open a pack' }) {
  if (density === 'cards') {
    return (
      <div className="cm-brew-shelf cm-brew-shelf--cards cm-brew-rise">
        <div className="cm-brew-shelf__head">
          <p className="cm-brew-eyebrow">Packs</p>
          <h3 className="cm-brew-title cm-brew-shelf__title">Open one, just for fun</h3>
          <p className="cm-brew-quiet">They cost nothing and limit nothing — the deck is built from any card. A pack is the thrill of the pull, and a few ideas you had not asked for.</p>
        </div>
        <div className="cm-brew-shelf__cards">
          {offers.map(offer => (
            <button
              key={offer.key}
              type="button"
              className="cm-brew-way cm-brew-way--pack"
              data-cm-brew-pack-open={offer.kind}
              data-by={offer.by || undefined}
              data-prominent={offer.prominent ? 'true' : undefined}
              aria-expanded={offer.kind === 'set' ? setsOpen : undefined}
              disabled={busy}
              onClick={() => onPick(offer)}
            >
              <Pouch kind={offer.kind} persona={offer.by ? personas[offer.by] : null} size="small" />
              <span className="cm-brew-way__words">
                <span className="cm-brew-way__name">{offer.label}</span>
                <span className="cm-brew-way__line">{offer.blurb}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="cm-brew-shelf cm-brew-shelf--row">
      <p className="cm-brew-eyebrow cm-brew-shelf__lead">{lead}</p>
      <div className="cm-brew-shelf__row">
        {offers.map(offer => (
          <button
            key={offer.key}
            type="button"
            className={`cm-brew-btn cm-brew-btn--small cm-brew-shelf__btn${offer.prominent ? ' cm-brew-btn--primary' : ''}`}
            data-cm-brew-pack-open={offer.kind}
            data-by={offer.by || undefined}
            aria-label={openLabel(offer)}
            aria-expanded={offer.kind === 'set' ? setsOpen : undefined}
            title={offer.blurb}
            disabled={busy}
            onClick={() => onPick(offer)}
          >
            <Pouch kind={offer.kind} persona={offer.by ? personas[offer.by] : null} size="mini" />
            {offer.short}
          </button>
        ))}
      </div>
    </div>
  );
}

// Every set a pack can be opened from, newest first, with a box to narrow it.
function SetList({ sets, typed, onType, onPick, onClose, onRetry }) {
  const found = filterSets(sets.list, typed);
  return (
    <section className="cm-brew-sets cm-brew-rise" data-cm-brew-sets aria-label="Choose a set">
      <header className="cm-brew-sets__head">
        <div>
          <p className="cm-brew-eyebrow">Set pack</p>
          <h3 className="cm-brew-title">Which set shall we open?</h3>
        </div>
        <label className="cm-brew-field cm-brew-sets__find">
          <Search size={14} aria-hidden="true" />
          <span className="cm-brew-sr">Find a set by name or code</span>
          <input type="search" value={typed} onChange={event => onType(event.target.value)} placeholder="Find a set by name or code" data-cm-brew-set-find />
        </label>
        <button type="button" className="cm-brew-btn cm-brew-btn--small cm-brew-btn--ghost" onClick={onClose}><X size={12} aria-hidden="true" />Close</button>
      </header>
      {sets.status === 'loading' ? (
        <p className="cm-brew-quiet cm-brew-sets__status"><span className="cm-brew-dots" aria-hidden="true"><i /><i /><i /></span> fetching the list of sets…</p>
      ) : null}
      {sets.status === 'failed' ? (
        <div className="cm-brew-notice cm-brew-sets__status" role="status">
          <span>{sets.paused ? 'Scryfall asked us to wait a moment. The list of sets will be there when it is ready.' : sets.error}</span>
          <button type="button" className="cm-brew-btn cm-brew-btn--small" onClick={onRetry}>Try again</button>
        </div>
      ) : null}
      {sets.status === 'ready' && !found.length ? (
        <p className="cm-brew-quiet cm-brew-sets__status">No set by that name. Try a few letters of it, or its three-letter code.</p>
      ) : null}
      {sets.status === 'ready' && found.length ? (
        <ul className="cm-brew-sets__list cm-brew-scroll" role="list">
          {found.map(set => (
            <li key={set.code}>
              <button type="button" className="cm-brew-sets__set" data-cm-brew-set={set.code} onClick={() => onPick(set)}>
                <span className="cm-brew-sets__icon">
                  {set.iconSvgUri ? <img src={set.iconSvgUri} alt="" width="16" height="16" loading="lazy" decoding="async" /> : null}
                </span>
                <span className="cm-brew-sets__name">{set.name}</span>
                <span className="cm-brew-sets__meta">{String(set.releasedAt || '').slice(0, 4)} · {String(set.code || '').toUpperCase()}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

// One card of the fan. The wrapper leans while the card is face down and
// straightens as it turns; the two faces are back to back on the flipper.
function Slot({ index, total, position, count, word, up, next, last, big, cheer, halo, face, accent, nextRef, onFlip, onCheered, onHaloed }) {
  const lean = fanLean(position, count);
  const ended = (event) => {
    if (event.animationName === 'cmBrewCheer') onCheered();
    if (event.animationName === 'cmBrewHalo') onHaloed();
  };
  return (
    <li
      className="cm-brew-pack__slot"
      data-cm-brew-slot={index}
      data-face={up ? 'up' : 'down'}
      data-next={next ? 'true' : undefined}
      data-last={last ? 'true' : undefined}
      style={{ '--i': index, '--tilt': `${lean.tilt}deg`, '--dip': `${lean.dip}px`, ...(accent ? { '--pw-accent': accent } : {}) }}
    >
      <span className="cm-brew-pack__word">
        {up && big ? <span className="cm-brew-tag cm-brew-pack__big" data-tone="fresh"><Sparkles size={9} aria-hidden="true" />big pull</span> : up ? word : ''}
      </span>
      <div className="cm-brew-pack__lean" data-halo={halo ? 'true' : undefined} data-cheer={cheer ? 'true' : undefined} onAnimationEnd={ended}>
        <div className="cm-brew-pack__flip">
          <div className="cm-brew-pack__down">
            {next ? (
              <button type="button" className="cm-brew-pack__turn" data-cm-brew-flip-next ref={nextRef} onClick={onFlip} aria-label={`Turn the next card: ${index + 1} of ${total}`}>
                <CardBack />
              </button>
            ) : <CardBack />}
          </div>
          {up ? <div className="cm-brew-pack__up"><CardFace {...face} /></div> : null}
        </div>
        {cheer ? <span className="cm-brew-pack__sparks" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span> : null}
      </div>
    </li>
  );
}

export default function PackStage({ brew, active, tile, doors, desk, onOpen, onDismiss }) {
  const { room, controller, personas, bigPull } = brew;
  const reduced = usePrefersReducedMotion();
  const packs = room.packs;

  // Which pack is on the table: the newest, until the player picks another.
  const [watch, setWatch] = useState(() => ({ shownId: packs[packs.length - 1]?.id || null, count: packs.length }));
  let shownId = watch.shownId;
  if (packs.length !== watch.count) {
    shownId = packs[packs.length - 1]?.id || null;
    setWatch({ shownId, count: packs.length });
  }
  const pack = packs.find(one => one.id === shownId) || packs[packs.length - 1] || null;

  // Pouches the player has torn here: 'tearing' while the strip peels and the backs rise, then true.
  const [torn, setTorn] = useState({});
  const [running, setRunning] = useState(null);       // the pack whose cards are turning by themselves
  const [played, setPlayed] = useState({});           // halos and cheers that have had their one go
  const [sets, setSets] = useState({ open: false, status: 'idle', list: [], error: '', paused: false });
  const [typed, setTyped] = useState('');
  const [width, setWidth] = useState(0);

  const rootRef = useRef(null);
  const tearRef = useRef(null);
  const nextRef = useRef(null);
  const afterRef = useRef(null);
  const timers = useRef([]);
  const warmed = useRef(new Set());

  // What the middle of the tab is showing: the list of sets, a pack being sealed, one that failed, a pack, or nothing yet.
  const showing = sets.open ? 'sets' : desk.sealing ? 'sealing' : desk.failure ? 'failure' : pack ? 'pack' : 'none';
  const packId = pack?.id || null;
  const total = pack ? pack.slots.length : 0;
  const turned = pack ? Math.min(pack.revealed, total) : 0;
  const tornHere = pack ? torn[pack.id] : undefined;
  const phase = pack ? packPhase(pack, Boolean(tornHere)) : null;
  const tearing = tornHere === 'tearing';

  // Appointments made here — the end of a tear, each step of "turn the rest" — are kept even if
  // the player looks at another tab meanwhile, and called off only when the table itself goes.
  useEffect(() => {
    const made = timers.current;
    return () => {
      made.forEach(clearTimeout);
      made.length = 0;
    };
  }, []);

  // How wide the table is, for how many cards go in a row.
  useEffect(() => {
    const node = rootRef.current;
    if (!active || !node || typeof ResizeObserver !== 'function') return undefined;
    const watcher = new ResizeObserver((entries) => {
      const wide = Math.round(entries[0]?.contentRect?.width || 0);
      setWidth(was => (Math.abs(was - wide) > 1 ? wide : was));
    });
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [active]);

  // The pack's pictures are fetched while it is still sealed, so a card turns onto its art.
  const { cards } = room;
  useEffect(() => {
    if (!pack || typeof Image !== 'function') return;
    pack.slots.forEach((slot) => {
      const src = faceImage(cards[slot.cardId], 'grid');
      if (!src || warmed.current.has(src)) return;
      warmed.current.add(src);
      const ahead = new Image();
      ahead.decoding = 'async';
      ahead.src = src;
    });
  }, [pack, cards]);

  // Space turns the next card, unless the player is typing or on a control of their own.
  useEffect(() => {
    if (!active || phase !== 'fanned' || !packId) return undefined;
    const onKey = (event) => {
      if (event.key !== ' ' || event.repeat || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const at = event.target;
      if (at instanceof HTMLElement && (at.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(at.tagName))) return;
      if (document.querySelector('dialog[open]')) return;
      // Space belongs to whatever has the focus. It turns a card from the
      // pack's own part of the screen, or from nowhere at all — not from the
      // conversation log, where it scrolls, nor from a panel laid over the room.
      const nowhere = at === document.body || at === document.documentElement || at === window || at === document;
      const here = at instanceof Node && rootRef.current?.contains(at);
      const landing = at instanceof HTMLElement && at.dataset?.cmBrewRegion === 'table';
      if (!nowhere && !here && !landing) return;
      event.preventDefault();
      setTorn(now => (now[packId] ? now : { ...now, [packId]: true }));
      controller.reveal(packId, turned + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, phase, packId, turned, controller]);

  // The keyboard follows the pack: the pouch when it arrives, then each next back, when nothing else has the focus.
  useEffect(() => {
    if (!active || showing !== 'pack' || !packId) return;
    const at = document.activeElement;
    // Nowhere — or parked on the table as a whole, which is where the room
    // puts the focus when the button that had it has left the page.
    const nowhere = !at || at === document.body || (at instanceof HTMLElement && at.dataset?.cmBrewRegion === 'table');
    // A new pouch takes the focus from the shelf button that asked for it: Enter should tear it, not open another.
    if (phase === 'sealed' && (nowhere || rootRef.current?.contains(at))) tearRef.current?.focus({ preventScroll: true });
    else if (phase === 'fanned' && tornHere && nowhere) nextRef.current?.focus({ preventScroll: true });
  }, [active, showing, packId, phase, turned, tornHere]);

  // The last card turned is the pack's moment: what it came to is brought into view if a tall row has pushed it out.
  const finished = phase === 'done' && Boolean(tornHere);
  useEffect(() => {
    if (active && finished) afterRef.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }, [active, finished, packId, reduced]);

  if (!active) return null;

  // Eight across on the wide table, five beside the open deck — the same steps the grids take, so a tile never
  // gets narrower than its two buttons. Before the table has been measured, the room's view says which it is.
  const perRow = width ? (width >= 780 ? 8 : width >= 620 ? 6 : width >= 500 ? 5 : 4) : (room.view === 'packs' ? 8 : 5);
  const rows = fanRows(total, perRow);
  const longest = rows.reduce((most, row) => Math.max(most, row.length), 1);
  const roomy = rows.length === 1 && longest <= 6 && perRow >= 7;

  const offers = shelfOffers(room, personas);
  const busy = Boolean(desk.sealing);

  const tear = () => {
    if (!pack || phase !== 'sealed') return;
    if (reduced) {
      // Less motion asked for: the pouch is open and every card is face up, at once.
      setTorn(now => ({ ...now, [pack.id]: true }));
      controller.revealAll(pack.id);
      return;
    }
    const id = pack.id;
    setTorn(now => ({ ...now, [id]: 'tearing' }));
    timers.current.push(setTimeout(() => setTorn(now => ({ ...now, [id]: true })), TEAR_MS + total * FAN_STAGGER_MS + 520));
  };

  const flipNext = () => {
    if (!pack || phase !== 'fanned') return;
    setTorn(now => (now[pack.id] ? now : { ...now, [pack.id]: true }));
    controller.reveal(pack.id, turned + 1);
  };

  const flipAll = () => {
    if (!pack || phase !== 'fanned' || running === pack.id) return;
    const id = pack.id;
    const steps = packTimeline(total, { from: turned, reduced });
    if (!steps.length) return;
    setTorn(now => (now[id] === true ? now : { ...now, [id]: true }));
    setRunning(id);
    steps.forEach((step, n) => {
      timers.current.push(setTimeout(() => {
        controller.reveal(id, step.index + 1);
        if (n === steps.length - 1) setRunning(null);
      }, step.at));
    });
  };

  const loadSets = () => {
    setSets(now => ({ ...now, open: true, status: 'loading', error: '', paused: false }));
    controller.listSets().then((answer) => {
      setSets(now => (answer?.ok
        ? { ...now, status: 'ready', list: answer.sets || [] }
        : { ...now, status: 'failed', error: answer?.error || 'The list of sets could not be fetched.', paused: answer?.paused === true }));
    });
  };

  const pickOffer = (offer) => {
    if (offer.kind !== 'set') {
      setSets(now => ({ ...now, open: false }));
      onOpen(offer);
      return;
    }
    if (sets.open) {
      setSets(now => ({ ...now, open: false }));
      return;
    }
    // The list is fetched the first time it is asked for, and kept.
    if (sets.status === 'ready') setSets(now => ({ ...now, open: true }));
    else loadSets();
  };

  const pickSet = (set) => {
    setSets(now => ({ ...now, open: false }));
    setTyped('');
    onOpen({ kind: 'set', label: set.name }, { setCode: set.code, label: set.name });
  };

  const again = () => {
    if (!pack || pack.kind === 'guest') return;
    onOpen({ kind: pack.kind, label: pack.label }, pack.kind === 'set' ? { setCode: pack.setCode, label: pack.label } : {});
  };

  const chips = packChips(room);
  const chip = chips.find(one => one.id === packId) || null;
  const faceUp = pack ? pack.slots.slice(0, turned).map(slot => cards[slot.cardId]).filter(Boolean) : [];
  const value = pullValue(faceUp);
  // The night's tally counts what has been TURNED: a sealed pack's worth is not given away by the line under it.
  const night = nightPullLine({ packs: packs.length, ...pullValue(turnedCards(room)) });
  const holder = pack?.by ? personas[pack.by] || null : null;
  const sealing = desk.sealing;
  const failure = desk.failure;
  const showDoors = showing === 'none' && Boolean(doors);
  const showCards = showing === 'none' && !doors;

  let table = null;
  if (sets.open) {
    table = <SetList sets={sets} typed={typed} onType={setTyped} onPick={pickSet} onClose={() => setSets(now => ({ ...now, open: false }))} onRetry={loadSets} />;
  } else if (sealing) {
    table = (
      <div className="cm-brew-pack__sealed" data-cm-brew-sealing={sealing.kind} role="status">
        <span className="cm-brew-pack__waiting">
          <Pouch kind={sealing.kind} label={sealing.label} code={sealing.setCode || ''} fine="sealing…" persona={sealing.by ? personas[sealing.by] : null} />
        </span>
        <p className="cm-brew-title">Sealing {named(sealing.kind, sealing.label)}<span className="cm-brew-dots cm-brew-pack__dots" aria-hidden="true"><i /><i /><i /></span></p>
        <p className="cm-brew-quiet">
          {sealing.percent !== null && sealing.percent < 100 ? `Fetching the set — ${sealing.percent}%.` : 'Choosing its cards. This can take a few seconds.'}
        </p>
      </div>
    );
  } else if (failure) {
    table = (
      <div className="cm-brew-pack__failure" data-cm-brew-pack-failed={failure.kind}>
        <div className="cm-brew-notice cm-brew-pack__failed" role="status">
          <span><strong>No {failure.kind === 'set' ? `${failure.label} pack` : failure.label} this time.</strong> {failure.error}</span>
        </div>
        <div className="cm-brew-pack__after">
          <button type="button" className="cm-brew-btn cm-brew-btn--small" onClick={() => onOpen(failure, failure.setCode ? { setCode: failure.setCode, label: failure.label } : {})}>Try again</button>
          <button type="button" className="cm-brew-btn cm-brew-btn--small cm-brew-btn--ghost" onClick={onDismiss}>Never mind</button>
        </div>
      </div>
    );
  } else if (pack) {
    table = (
      <section className="cm-brew-pack__table" data-cm-brew-pack={pack.id} data-cm-brew-pack-state={phase} data-kind={pack.kind} aria-label={chip?.label || pack.label}>
        <header className="cm-brew-pack__head">
          <div className="cm-brew-pack__name">
            <p className="cm-brew-eyebrow">{packs[packs.length - 1].id === pack.id ? 'The latest pack' : 'Earlier tonight'}</p>
            <h3 className="cm-brew-title">{chip?.label || pack.label}</h3>
          </div>
          {phase === 'fanned' ? (
            <div className="cm-brew-pack__controls">
              <span className="cm-brew-quiet cm-brew-pack__count">{turned} of {total} turned{value.best ? ` · ${packPullLine(value, { soFar: true }).toLowerCase()}` : ''}</span>
              <button type="button" className="cm-brew-btn cm-brew-btn--small" data-cm-brew-flip-all onClick={flipAll} disabled={running === pack.id}>
                <FastForward size={12} aria-hidden="true" />Turn the rest
              </button>
            </div>
          ) : null}
        </header>

        {phase === 'sealed' ? (
          <div className="cm-brew-pack__sealed">
            <button type="button" className="cm-brew-pack__tear" data-cm-brew-tear ref={tearRef} onClick={tear} aria-label={`Tear open ${named(pack.kind, pack.label)}`}>
              <Pouch kind={pack.kind} label={pack.label} code={pack.kind === 'set' ? pack.setCode || '' : ''} fine={`${total} cards · simulated`} persona={holder} />
            </button>
            <p className="cm-brew-title">Tear it open</p>
            <p className="cm-brew-quiet">Click the pack, or press Enter.</p>
          </div>
        ) : (
          <div className="cm-brew-pack__fan" data-rising={tearing ? 'true' : undefined} data-roomy={roomy ? 'true' : undefined} style={{ '--per-row': longest }}>
            {rows.map(row => (
              <ul key={row[0]} className="cm-brew-pack__row" role="list">
                {row.map((index, position) => {
                  const slot = pack.slots[index];
                  const card = cards[slot.cardId];
                  const up = index < turned && Boolean(card);
                  const dressed = up ? tile(card, { roomy }) : null;
                  const worth = up ? priceOf(card) : null;
                  const lastUp = up && index === total - 1;
                  return (
                    <Slot
                      key={index}
                      index={index}
                      total={total}
                      position={position}
                      count={row.length}
                      word={slotWord(slot.slot)}
                      up={up}
                      next={index === turned}
                      last={index === total - 1}
                      big={worth !== null && worth >= BIG_PULL_USD}
                      cheer={up && Boolean(tornHere) && bigPull?.cardId === card.id && !played[`cheer:${card.id}`]}
                      halo={lastUp && Boolean(tornHere) && !played[`halo:${pack.id}`]}
                      face={dressed?.face}
                      accent={dressed?.accent}
                      nextRef={index === turned ? nextRef : null}
                      onFlip={flipNext}
                      onCheered={() => setPlayed(now => ({ ...now, [`cheer:${card.id}`]: true }))}
                      onHaloed={() => setPlayed(now => ({ ...now, [`halo:${pack.id}`]: true }))}
                    />
                  );
                })}
              </ul>
            ))}
            {tearing ? (
              <span className="cm-brew-pack__torn" aria-hidden="true">
                <Pouch kind={pack.kind} label={pack.label} code={pack.kind === 'set' ? pack.setCode || '' : ''} fine={`${total} cards · simulated`} persona={holder} />
              </span>
            ) : null}
          </div>
        )}

        <div className="cm-brew-pack__after" ref={afterRef}>
          {phase === 'fanned' ? <p className="cm-brew-quiet cm-brew-pack__hint">Click the next card, or press Space.</p> : null}
          {phase === 'done' ? (
            <>
              <p className="cm-brew-pack__pull" data-cm-brew-pull>
                <Gem size={14} aria-hidden="true" />
                <span>{packPullLine(value)}</span>
              </p>
              {pack.kind !== 'guest' ? (
                <button type="button" className="cm-brew-btn cm-brew-btn--small" data-cm-brew-pack-again onClick={again} disabled={busy}>Open another</button>
              ) : null}
            </>
          ) : null}
        </div>
      </section>
    );
  } else if (showDoors) {
    // Beside the doors the Legends pack IS the first door, so the row leaves it out: one way to press it, not two.
    table = (
      <div className="cm-brew-pack__start">
        {doors}
        <Shelf offers={offers.filter(offer => offer.kind !== 'legends')} personas={personas} density="row" busy={busy} setsOpen={sets.open} onPick={pickOffer} lead="Or open a pack, just for fun" />
      </div>
    );
  } else if (showCards) {
    table = <Shelf offers={offers} personas={personas} density="cards" busy={busy} setsOpen={sets.open} onPick={pickOffer} />;
  }

  return (
    <div className="cm-brew-pack">
      <div className="cm-brew-pack__scroll cm-brew-scroll" ref={rootRef}>
        {showCards || showDoors ? null : <Shelf offers={offers} personas={personas} density="row" busy={busy} setsOpen={sets.open} onPick={pickOffer} />}
        <div className="cm-brew-pack__stage">{table}</div>
      </div>
      <footer className="cm-brew-pack__foot">
        {chips.length ? (
          <div className="cm-brew-pack__night">
            <span className="cm-brew-quiet cm-brew-pack__tally" data-cm-brew-night>{night}</span>
            {chips.length > 1 ? (
              <div className="cm-brew-pack__chips" role="group" aria-label="Packs opened tonight">
                {chips.map(one => (
                  <button key={one.id} type="button" className="cm-brew-chip" data-cm-brew-pack-chip={one.id} aria-pressed={one.id === packId} onClick={() => setWatch({ shownId: one.id, count: packs.length })}>
                    {one.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        <p className="cm-brew-quiet cm-brew-pack__honest">{HONEST_LINE}</p>
      </footer>
    </div>
  );
}
