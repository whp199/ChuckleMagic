import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Fence, Handshake, Pencil, Shuffle, Sparkles, Trash2, UserPlus, X } from 'lucide-react';
import OpponentPortrait from '../OpponentPortrait';
import PersonaEditor from '../PersonaEditor';
import SavedDataNotice from '../SavedDataNotice';
import { toast } from '../Toast';
import { listDecks } from '../../services/deckLibrary';
import { deleteRoom, listRooms } from '../../services/hangoutStore';
import { roomSummary } from '../../services/hangoutRoom';
import { tasteLine, tasteOf } from '../../services/hangoutTaste';
import { allOpponents, getOpponent } from '../../services/opponents';
import { deletePersona, loadPersonaLibrary, savePersona } from '../../services/personas';
import { storageAdvice } from '../../services/savedData';
import GuestDot from './GuestDot';
import {
  LAST_GUESTS_KEY, MAX_GUESTS, couchLine, deckChoices, doorsFor, guestsToStore, knownGuests, listCardCount, listRuleZeroHint, mintRoom, parseGuests,
  roomCardOf, toggleGuest
} from './lobbyModel';
import './Lobby.css';

// Brew Night (0.96.0) — the lobby: who is coming, and how the night starts.
//
// THE PROBLEM THIS SOLVES. The room is about company, so the first thing the
// player does is choose it — and that choice has to feel like inviting
// people over, not like filling in a form. So the roster is the planeswalkers
// themselves, as tall as the window can spare, and a guest who is coming is
// MARKED (a tick, a filled "Coming", a lift) rather than merely tinted: High
// Contrast greys every button border and strips every glow, and a colour is
// not a state.
//
// Then the night has to start, and there are three honest ways for it to:
// the table deals a brief; the player already knows what they want; the
// player brings a list to work on. They are three doors, side by side, each
// saying in one line what happens behind it — and none of them is "open
// packs": the packs are for the fun of the pull, and the deck is built from
// any card in the game. Until somebody is coming the doors are shut and the
// line above them says why.
//
// A room is a night in progress and is saved as it goes, so a night left
// half-built is a card here: who was there, how far the deck had got, who
// leads it. Deleting one asks first, in place — no browser dialog.
//
// The room itself is made in the click that opens a door (`mintRoom`, with
// the clock and the dice read there, never in a render) and handed up whole:
// `onEnter({ room, entry, listText })`.
//
// RULE 0 AT THE DOOR (0.97.0). A list is seated the moment its room opens,
// before any switch in the room can be reached — so a list led by a card
// only Rule 0 lets lead (an Arena-only planeswalker, say) would have its
// commander benched on the way in. The list's own dialog has the switch for
// that, beside the box, off unless the player turns it on; a list that names
// its commander gets a hint, never a decision made for the player. A saved
// night that plays Rule 0 says so on its card.

const isKnownGuest = (id) => getOpponent(id).id === id;

// The clock and the dice, read from a click — module-level so it is plain
// that no render ever rolls them.
const newRoom = (guests, rule0 = false) => mintRoom({ guests, now: Date.now(), roll: Math.random(), rule0 });

// The last couch, as it was remembered. A browser that will not say is a
// browser that remembered nobody.
const readLastGuests = () => {
  try {
    return parseGuests(localStorage.getItem(LAST_GUESTS_KEY));
  } catch {
    return [];
  }
};
const rememberGuests = (ids) => {
  try {
    localStorage.setItem(LAST_GUESTS_KEY, guestsToStore(ids));
  } catch { /* remembered for this visit only */ }
};

// What is behind each door, drawn small: the three cards of a brief, face
// up; something said across a table; a list on a sheet. Decoration only —
// the door's title and line say it in words.
function DoorMotif({ entry }) {
  if (entry === 'brief') {
    return (
      <span className="cm-brew-door__motif cm-brew-door__motif--brief" aria-hidden="true">
        <i data-part="boundary"><Fence size={15} strokeWidth={1.75} /></i>
        <i data-part="theme"><Sparkles size={15} strokeWidth={1.75} /></i>
        <i data-part="twist"><Shuffle size={15} strokeWidth={1.75} /></i>
      </span>
    );
  }
  if (entry === 'free') {
    return (
      <span className="cm-brew-door__motif cm-brew-door__motif--free" aria-hidden="true">
        <i>“Zombies — but cheap.”</i>
        <i>“Ooh. Go on.”</i>
      </span>
    );
  }
  return (
    <span className="cm-brew-door__motif cm-brew-door__motif--list" aria-hidden="true">
      <i>1 Meren of Clan Nel Toth</i>
      <i>1 Eternal Witness</i>
      <i>12 Swamp …</i>
    </span>
  );
}

// "Bring a list": paste one, or take one off the Deck Box shelf. A native
// dialog, opened as a modal for as long as it is mounted. `onBring(text, {
// rule0 })` — whether the room should open with Rule 0 on. Exported so its
// markup can be drawn by a test (it opens from a click in the lobby).
export function ListDialog({ onClose, onBring }) {
  const dialog = useRef(null);
  const [text, setText] = useState('');
  const [decks, setDecks] = useState([]);
  const [shelfProblem, setShelfProblem] = useState('');
  const [rule0, setRule0] = useState(false);
  const cards = listCardCount(text);
  const hint = listRuleZeroHint(text, rule0);

  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    // A modal focuses its first control — the close button. The box the
    // player came here to paste into is the better place to start.
    el.querySelector('textarea')?.focus();
    return () => el.close();
  }, []);
  useEffect(() => {
    let live = true;
    listDecks().then(found => { if (live) setDecks(deckChoices(found)); })
      .catch(err => { if (live) setShelfProblem(`Your Deck Box could not be read. ${storageAdvice(err.message)}`); });
    return () => { live = false; };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="cm-brew-listdlg"
      aria-labelledby="cm-brew-listdlg-title"
      onKeyDown={(event) => event.stopPropagation()}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <form className="cm-brew cm-brew-listdlg__form" onSubmit={(event) => { event.preventDefault(); if (cards > 0) onBring(text, { rule0 }); }}>
        <header className="cm-brew-listdlg__head">
          <div>
            <p className="cm-brew-eyebrow">Bring a list</p>
            <h2 id="cm-brew-listdlg-title" className="cm-brew-title">What are we working on?</h2>
          </div>
          <button type="button" className="cm-brew-btn cm-brew-btn--icon cm-brew-btn--ghost" aria-label="Close" onClick={onClose}><X size={16} aria-hidden="true" /></button>
        </header>
        <p className="cm-brew-quiet">
          One card a line — “1 Sol Ring” or just the name. A card the list marks as its commander (*CMDR*, or under a Commander heading) leads it; otherwise the first card that can lead does.
          Anything the room cannot seat waits in Maybe with the reason, and names it cannot find are listed for you.
        </p>
        {shelfProblem ? <p className="cm-brew-quiet" role="alert">{shelfProblem}</p> : null}
        {decks.length > 0 ? (
          <label className="cm-brew-listdlg__shelf">
            <span className="cm-brew-quiet">From your Deck Box</span>
            <select
              defaultValue=""
              data-cm-brew-list-deck
              onChange={(event) => {
                const picked = decks.find(deck => deck.id === event.target.value);
                if (picked) setText(picked.text);
              }}
            >
              <option value="">Pick a deck to fill the box below…</option>
              {decks.map(deck => <option key={deck.id} value={deck.id}>{deck.name} — {deck.cards} cards</option>)}
            </select>
          </label>
        ) : null}
        <textarea
          className="cm-brew-listdlg__text cm-brew-scroll"
          data-cm-brew-list-text
          aria-label="The decklist"
          placeholder={'1 Meren of Clan Nel Toth\n1 Sakura-Tribe Elder\n1 Eternal Witness\n…'}
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="cm-brew-listdlg__rule0">
          <button
            type="button"
            className="cm-brew-chip"
            aria-pressed={rule0}
            data-cm-brew-lobby-rule0=""
            title="Open the room with Rule 0 on: cards Commander does not allow may join, and any card but a land may lead — if your table agrees"
            onClick={() => setRule0(now => !now)}
          >
            {rule0 ? <Check size={12} aria-hidden="true" /> : <Handshake size={12} aria-hidden="true" />}This list needs Rule 0
          </button>
          {hint ? <span className="cm-brew-quiet" data-cm-brew-lobby-rule0-hint="">{hint}</span> : null}
        </div>
        <footer className="cm-brew-listdlg__foot">
          <span className="cm-brew-quiet" role="status">{cards > 0 ? `${cards} card${cards === 1 ? '' : 's'} on the list.` : 'Nothing on the list yet.'}</span>
          <button type="button" className="cm-brew-btn" onClick={onClose}>Not now</button>
          <button type="submit" className="cm-brew-btn cm-brew-btn--primary" data-cm-brew-list-bring disabled={cards === 0}>
            Bring it in<ArrowRight size={14} aria-hidden="true" />
          </button>
        </footer>
      </form>
    </dialog>
  );
}

// `shelved` is a count the screen raises when a room that was just left has
// finished saving; the saved nights are read again each time it changes.
export default function Lobby({ onEnter, shelved = 0 }) {
  // The built-ins at once; the player's own personas once the library is in.
  const [roster, setRoster] = useState(() => allOpponents());
  const [selected, setSelected] = useState(readLastGuests);
  const [full, setFull] = useState(false);
  // null while the saved rooms are being read; then `{ list: [{ room, summary }], at }`.
  const [saved, setSaved] = useState(null);
  const [forgetting, setForgetting] = useState(null);
  const [editing, setEditing] = useState(null);   // null closed, {} new, a persona to edit
  const [listing, setListing] = useState(false);

  useEffect(() => {
    let live = true;
    // The library first: a saved room's guests, and a remembered couch, may
    // be personas of the player's own, and an id the roster does not know
    // yet would answer as somebody else.
    loadPersonaLibrary().then(() => true, () => false).then(async libraryRead => {
      if (!live) return null;
      setRoster(allOpponents());
      if (libraryRead) return listRooms({ isKnownGuest });
      // The library could not be read (0.101.0), which is not the same as
      // these guests being gone. A room opened without them would be saved
      // without them, so the ones they are in wait until it can be.
      const all = await listRooms();
      return { ...all, rooms: all.rooms.filter(room => room.guests.every(isKnownGuest)) };
    }).then(found => {
      if (!live || !found) return;
      setSaved({ list: found.rooms.slice(0, 3).map(room => ({ room, summary: roomSummary(room) })), at: Date.now() });
    }).catch(() => { if (live) setSaved({ list: [], at: 0 }); });
    return () => { live = false; };
  }, [shelved]);

  // Read on every draw: `selected` may hold a persona the library has not
  // registered yet, and it comes back the moment the roster knows it.
  const chosen = knownGuests(selected, isKnownGuest);
  const names = chosen.map(id => getOpponent(id).short);
  const doors = doorsFor(chosen.length);
  const couchFull = chosen.length >= MAX_GUESTS;

  // The couch as the last CLICK left it. Two tiles clicked faster than a draw
  // (a keyboard, a browser drive) must both count, so a click reads the
  // couch from here — written by the click before it — never from a render
  // that may not have happened yet.
  const couch = useRef(selected);
  const seat = (guests) => {
    couch.current = guests;
    setSelected(guests);
    rememberGuests(guests);
  };
  const pick = (id) => {
    const next = toggleGuest(knownGuests(couch.current, isKnownGuest), id);
    setFull(next.full);
    if (!next.full) seat(next.guests);
  };
  const clear = () => {
    setFull(false);
    seat([]);
  };

  // A door opens on the couch as the last click left it (see `couch`).
  const open = (entry) => {
    const guests = knownGuests(couch.current, isKnownGuest);
    if (guests.length === 0) return;
    if (entry === 'list') {
      setListing(true);
      return;
    }
    onEnter({ room: newRoom(guests), entry, listText: '' });
  };
  const bring = (text, { rule0 = false } = {}) => {
    const guests = knownGuests(couch.current, isKnownGuest);
    setListing(false);
    if (guests.length > 0) onEnter({ room: newRoom(guests, rule0 === true), entry: 'list', listText: text });
  };

  const forget = async (id) => {
    setForgetting(null);
    const done = await deleteRoom(id);
    if (!done.ok) {
      toast(`That room was not forgotten. ${storageAdvice(done.error)}`, 'warn');
      return;
    }
    setSaved(now => (now ? { ...now, list: now.list.filter(one => one.room.id !== id) } : now));
  };

  const savePersonaAndRefresh = async (persona) => {
    await savePersona(persona);
    setRoster(allOpponents());
  };
  const deletePersonaAndRefresh = async (id) => {
    await deletePersona(id);
    setRoster(allOpponents());
    seat(couch.current.filter(one => one !== id));
  };

  const rooms = saved?.list || [];

  return (
    <section className="cm-brew-lobby cm-brew-scroll" data-cm-brew-lobby aria-labelledby="cm-brew-lobby-title">
      <div className="cm-brew-lobby__inner">
        <header className="cm-brew-lobby__head cm-brew-rise">
          <div>
            <p className="cm-brew-eyebrow">The guest list</p>
            <h1 id="cm-brew-lobby-title" className="cm-brew-lobby__title">Who’s coming?</h1>
          </div>
          <p className="cm-brew-lobby__about">
            Ask one to three planeswalkers over. You’ll open simulated packs for the thrill of the pull, and build a Commander
            deck together under whatever rules you fancy — from <strong>any card in the game</strong>, not just what you open.
          </p>
        </header>

        <SavedDataNotice only={['rooms', 'personas']} />

        <div className="cm-brew-lobby__roster" role="group" aria-label="The roster — invite one to three guests">
          {roster.map((persona, index) => {
            const on = chosen.includes(persona.id);
            const blocked = couchFull && !on;
            return (
              <div key={persona.id} className="cm-brew-guest" data-on={on || undefined} data-blocked={blocked || undefined} style={{ '--pw-accent': persona.accent, '--i': index }}>
                <button
                  type="button"
                  className="cm-brew-guest__pick"
                  data-cm-brew-guest={persona.id}
                  aria-pressed={on}
                  title={[`${persona.name}${persona.tagline ? ` — ${persona.tagline}` : ''}`, tasteLine(tasteOf(persona))].filter(Boolean).join('\n')}
                  onClick={() => pick(persona.id)}
                >
                  <span className="cm-brew-guest__art">
                    <OpponentPortrait opponent={persona} size={72} shape="card" fill preview dim={blocked} />
                    {on ? <span className="cm-brew-guest__tick" aria-hidden="true"><Check size={14} strokeWidth={3.5} /></span> : null}
                    <span className="cm-brew-guest__state">{on ? 'Coming' : blocked ? 'Couch is full' : 'Invite'}</span>
                  </span>
                  <span className="cm-brew-guest__name">{persona.short}</span>
                  <span className="cm-brew-guest__style">{persona.style || persona.title || 'A planeswalker of your own'}</span>
                </button>
                {persona.custom ? (
                  <button type="button" className="cm-brew-guest__edit" aria-label={`Edit ${persona.name}`} title="Edit this persona" onClick={() => setEditing(persona)}>
                    <Pencil size={11} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            );
          })}
          <button
            type="button"
            className="cm-brew-guest__new"
            title="Add a persona — write one, or import a character card"
            style={{ '--i': roster.length }}
            onClick={() => setEditing({})}
          >
            <UserPlus size={20} aria-hidden="true" />
            <span className="cm-brew-guest__name">New</span>
            <span className="cm-brew-guest__style">A planeswalker of your own</span>
          </button>
        </div>

        <div className="cm-brew-lobby__ways" data-saved={rooms.length > 0 || undefined}>
          <div className="cm-brew-lobby__start">
            <div className="cm-brew-lobby__couch" data-empty={chosen.length === 0 || undefined}>
              <span className="cm-brew-lobby__dots" aria-hidden="true">
                {chosen.map(id => <GuestDot key={id} persona={getOpponent(id)} size={24} />)}
              </span>
              <p id="cm-brew-lobby-couch" className="cm-brew-lobby__who" role="status">
                {full ? 'The couch seats three — pick someone who is coming to free a seat.' : couchLine(names)}
              </p>
              {chosen.length > 0 ? <button type="button" className="cm-brew-btn cm-brew-btn--small cm-brew-btn--ghost" onClick={clear}>Start over</button> : null}
            </div>

            <div className="cm-brew-lobby__doors" role="group" aria-label="Three ways in">
              {doors.map((door, index) => (
                <article
                  key={door.entry}
                  className="cm-brew-door cm-brew-panel"
                  data-primary={door.primary || undefined}
                  data-shut={door.disabled || undefined}
                  style={{ '--i': index }}
                >
                  <DoorMotif entry={door.entry} />
                  <h2 className="cm-brew-door__title">{door.title}</h2>
                  <p className="cm-brew-door__line">{door.line}</p>
                  <button
                    type="button"
                    className={`cm-brew-btn cm-brew-btn--wide${door.primary ? ' cm-brew-btn--primary' : ''}`}
                    data-cm-brew-start={door.entry}
                    disabled={door.disabled}
                    aria-describedby={door.disabled ? 'cm-brew-lobby-couch' : undefined}
                    title={door.why || undefined}
                    onClick={() => open(door.entry)}
                  >
                    {door.cta}<ArrowRight size={14} aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>
          </div>

          {rooms.length > 0 ? (
            <aside className="cm-brew-lobby__saved" aria-label="Pick up where you left off">
              <p className="cm-brew-eyebrow">Pick up where you left off</p>
              {rooms.map(({ room, summary }) => {
                const card = roomCardOf(summary, { now: saved.at, rule0: room?.brief?.rule0 === true });
                const asking = forgetting === card.id;
                return (
                  <article key={card.id} className="cm-brew-saved cm-brew-panel">
                    <div className="cm-brew-saved__top">
                      <h3 className="cm-brew-saved__title" title={card.title}>{card.title}</h3>
                      {card.rule0 ? <span className="cm-brew-tag" data-tone="warn" data-cm-brew-saved-rule0="" title="This night plays Rule 0">Rule 0</span> : null}
                      <span className="cm-brew-quiet">{card.when}</span>
                    </div>
                    <div className="cm-brew-saved__who">
                      <span className="cm-brew-saved__dots">
                        {card.guests.map(id => <GuestDot key={id} persona={getOpponent(id)} size={22} />)}
                      </span>
                      <span className="cm-brew-quiet cm-brew-saved__leader" title={card.leader}>{card.leader}</span>
                    </div>
                    {asking ? (
                      <div className="cm-brew-saved__row" role="group" aria-label={`Delete ${card.title}?`}>
                        <span className="cm-brew-quiet cm-brew-saved__ask">Delete this night for good?</span>
                        <button type="button" className="cm-brew-btn cm-brew-btn--small" data-cm-brew-forget-yes={card.id} onClick={() => forget(card.id)}>Delete</button>
                        <button type="button" className="cm-brew-btn cm-brew-btn--small cm-brew-btn--primary" onClick={() => setForgetting(null)}>Keep it</button>
                      </div>
                    ) : (
                      <div className="cm-brew-saved__row">
                        <span className="cm-brew-meter cm-brew-saved__meter" data-tone={card.count >= 100 ? 'done' : undefined} style={{ '--fill': card.fill }} aria-hidden="true"><i /></span>
                        <span className="cm-brew-saved__count">{card.progress}</span>
                        <button
                          type="button"
                          className="cm-brew-btn cm-brew-btn--small cm-brew-saved__resume"
                          data-cm-brew-resume={card.id}
                          onClick={() => onEnter({ room, entry: 'resume', listText: '' })}
                        >
                          Resume<ArrowRight size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="cm-brew-btn cm-brew-btn--small cm-brew-btn--icon cm-brew-btn--ghost"
                          aria-label={`Delete ${card.title}`}
                          title="Delete this saved night"
                          data-cm-brew-forget={card.id}
                          onClick={() => setForgetting(card.id)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
              {rooms.length < 3 ? <p className="cm-brew-quiet cm-brew-lobby__savednote">A night saves itself as you go.</p> : null}
            </aside>
          ) : null}
        </div>
      </div>

      {listing ? <ListDialog onClose={() => setListing(false)} onBring={bring} /> : null}
      {editing ? (
        <PersonaEditor
          initial={editing.id ? editing : null}
          onSave={savePersonaAndRefresh}
          onDelete={deletePersonaAndRefresh}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </section>
  );
}
