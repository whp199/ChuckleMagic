import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Lamp, ScrollText, Settings2 } from 'lucide-react';
import { HoverPreviewContext } from '../hoverPreview';
import { hoverKeyOf } from '../hoverGuard';
import { toast } from '../Toast';
import { describeProvider } from '../../services/aiConfig';
import { normalizeRoom } from '../../services/hangoutRoom';
import { getOpponent } from '../../services/opponents';
import BriefBar from './BriefBar';
import BriefDeal from './BriefDeal';
import CardZoom from './CardZoom';
import Couch from './Couch';
import DeckBench from './DeckBench';
import FinishDialog from './FinishDialog';
import Lobby from './Lobby';
import Stage from './Stage';
import { createBrewTable } from './brewTable';
import { enterSpecOf, importSummary, mintRoom, nightTitle, providerPill, scriptedView, sweptLine } from './lobbyModel';
import { useHangoutRoom } from './useHangoutRoom';
import './brew.css';
import './HangoutScreen.css';

// Brew Night (0.96.0) — the screen: the lobby, then the room; the header,
// the three columns and the footer round them.
//
// THE PROBLEM THIS SOLVES. A night is a table — the room, the controller
// that runs it, who is thinking right now — and a table must outlive every
// redraw of the screen that shows it. In development React mounts everything
// twice: make the table while rendering, or in an effect, and the first one
// is thrown away with a guest half-way through a greeting and a brief
// half-dealt. So a table is made in exactly one place, the EVENT that enters
// the room (a door clicked in the lobby, a saved night resumed, the
// development hook), and the first things the night does are asked of it
// right there: everybody sits down; a brief is dealt, or a list is seated.
// The screen then only holds the table and watches it (`useHangoutRoom`),
// and lets go of it when the room leaves the screen — which saves the room
// and calls off a guest's turn in flight, and nothing else, so letting go
// twice is harmless.
//
// The frame is three rows that never scroll — a 52-pixel header, the room,
// a 24-pixel footer — and the room is three columns that each scroll inside
// themselves: the couch, the table, the deck bench. The bench is a spine
// while packs are being opened and a full column while the deck is being
// built (`data-cm-brew-view`). The columns are handed one object, `brew`,
// and nothing else: they meet in the room, never in each other's props. The
// screen adds one fact of its own to it — `brew.dealing`, true from the
// click on "Deal us a brief" until that first brief lands — because for
// those seconds there is no brief in the room yet and the couch and the
// header would otherwise both say "nothing here, ask for something".
//
// Four things are the screen's own:
//   * THE LANTERN. One warm light behind the couch, burning warmer the
//     further the deck strays from what everybody plays (`--brew-warmth`,
//     the deck's Fresh share). High Contrast has none.
//   * THE ZOOM. One hover zoom for every card in the room, mounted last and
//     outside every transformed ancestor.
//   * HONESTY IN THE CHROME. Which model the guests are speaking through, or
//     that they are on their script and why; and the footer every screen of
//     this app carries, plus what a simulated pack and a price are.
//   * WHAT ONE COLUMN DID TO ANOTHER. A rule set in the header, or a new
//     commander crowned on the table, holds the deck to it at once: cards
//     that no longer fit go to the Maybe board. The board is on the bench,
//     and the bench may be a spine just then — so the count would simply
//     drop. The screen says where they went, in a toast.

const isKnownGuest = (id) => getOpponent(id).id === id;

const DEAL_FAILED = 'The table could not deal a brief just now. Add a rule yourself from “+ rule”, or build without one.';
const SAVE_FAILED = 'This room could not be saved just now.';

// The header's right-hand end, in the lobby and in the room alike: whether
// the guests are on their script (and the way back, where there is one), the
// provider — which opens the AI setup — and the appearance settings.
function Chrome({ aiConfig, scripted = null, controller = null, onOpenSetup, onOpenPreferences }) {
  const provider = describeProvider(aiConfig);
  // Practice Mode has no chip of its own (the pill says it): its sentence is the pill's second line.
  const aside = scripted && !scripted.show ? scripted.why : '';
  return (
    <div className="cm-brew-top__right">
      {scripted?.show ? (
        <span className="cm-brew-chip cm-brew-top__scripted" data-cm-brew-scripted title={scripted.why}>
          <ScrollText size={12} aria-hidden="true" />
          <span>{scripted.label || 'Scripted lines'}</span>
          <span className="cm-brew-sr">. {scripted.why}</span>
          {scripted.reconnect ? (
            <button type="button" className="cm-brew-top__link" data-cm-brew-reconnect onClick={() => controller.reconnect()}>Reconnect</button>
          ) : null}
          {scripted.more ? (
            <button type="button" className="cm-brew-top__link" data-cm-brew-more-calls onClick={() => controller.more()}>More calls</button>
          ) : null}
        </span>
      ) : null}
      <button
        type="button"
        className="cm-brew-top__provider"
        data-cm-brew-provider
        data-set={aiConfig ? 'yes' : 'no'}
        title={`${provider} — open the AI setup${aside ? `\n${aside}` : ''}`}
        onClick={onOpenSetup}
      >
        <i aria-hidden="true" />{providerPill(provider)}
      </button>
      <button
        type="button"
        className="cm-brew-btn cm-brew-btn--small cm-brew-btn--icon"
        aria-label="Appearance and profile"
        title="Appearance and profile"
        onClick={onOpenPreferences}
      >
        <Settings2 size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

// The footer every screen of the app carries, word for word, and what the
// room adds to it.
function Footer() {
  return (
    <footer className="cm-brew-foot">
      <span>
        ChuckleMagic is an unofficial deck-playtesting tool. It is not affiliated with, endorsed,
        sponsored, or approved by Wizards of the Coast. Magic: The Gathering, its card names and
        card text are property of Wizards of the Coast LLC. Card data and images from Scryfall.
      </span>
      <span>Packs are simulated: a random pool. Prices are approximate, from Scryfall&apos;s daily data.</span>
    </footer>
  );
}

// One room on screen. Keyed by the room's id, so another room is another
// instance: nothing of the last night's is left in its state. Exported so the
// whole composed room — every column on one table — can be drawn to markup
// by a test that has no lobby to click through.
export function HangoutRoom({ table, dealing, aiConfig, hovered, setHovered, onLeave, onOpenSetup, onOpenPreferences }) {
  const reading = useHangoutRoom(table);
  const brew = useMemo(() => ({ ...reading, dealing }), [reading, dealing]);
  const { room, controller } = brew;
  const [finishing, setFinishing] = useState(false);

  // The screen has the table for as long as this room is on it. Letting go
  // saves the room and calls off a turn in flight; a development double
  // mount lets go and takes hold again, and loses nothing by it.
  useEffect(() => {
    table.hold();
    return () => { table.release(); };
  }, [table]);

  // Most of what the player does is saved a moment after it is done. A
  // window closed, or a page reloaded, inside that moment would lose it — so
  // the room is written at once when the page is going away.
  useEffect(() => {
    const flush = () => { table.saveNow(); };
    const hidden = () => { if (document.visibilityState === 'hidden') table.saveNow(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [table]);

  // New AI settings are a fresh go for every guest: one whose model had
  // failed twice was on the script because of the settings as they WERE.
  const settings = useRef(aiConfig);
  useEffect(() => {
    if (settings.current === aiConfig) return;
    settings.current = aiConfig;
    controller.reconnect();
  }, [aiConfig, controller]);

  // THE KEYBOARD DOES NOT FALL OFF THE PAGE. Most of what a player presses
  // here removes the very button that was pressed — a card taken, a rule
  // removed, an offer passed — and a focused element that leaves the page
  // leaves the focus on nothing: the next Tab starts again from the top. So
  // the room remembers where the focus last was, and when the room changes
  // and that element is gone with nothing having taken its place, the part of
  // the screen it was in takes the focus instead. Tab then goes on from there.
  const rootRef = useRef(null);
  const focusWas = useRef(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const onFocusIn = (event) => {
      const at = event.target;
      if (at instanceof HTMLElement && root.contains(at)) focusWas.current = { at, region: at.closest('[data-cm-brew-region]') };
    };
    root.addEventListener('focusin', onFocusIn);
    return () => root.removeEventListener('focusin', onFocusIn);
  }, []);
  useEffect(() => {
    const was = focusWas.current;
    if (!was || was.at.isConnected) return;
    focusWas.current = null;
    const now = document.activeElement;
    // Something took the focus already, or a dialog has the page: leave it be.
    if ((now && now !== document.body) || document.querySelector('dialog[open]')) return;
    const region = was.region && was.region.isConnected ? was.region : rootRef.current;
    region?.focus({ preventScroll: true });
  }, [room]);

  // Development only: the night, reachable from a console and from a browser drive.
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    window.__chuckleHangout = {
      table,
      get state() { return table.store.getRoom(); },
      do: table.controller,
      signals: table.signals
    };
    return () => { delete window.__chuckleHangout; };
  }, [table]);

  // A deck saved to the Deck Box is said once, wherever on the screen the
  // save was asked for — but not for a save this room arrived with, and not
  // while the finish dialog is open: the dialog says "Saved" itself, and a
  // toast raised under a modal is a second, dimmed copy of it behind the veil.
  const savedId = room.saved?.deckId || null;
  const toldOf = useRef(savedId);
  useEffect(() => {
    if (savedId && savedId !== toldOf.current && !finishing) toast('Saved — the deck is on your Deck Box shelf.', 'success');
    toldOf.current = savedId;
  }, [savedId, finishing]);

  // Cards swept to the Maybe board by a change of rules or of commander:
  // the room as it stood at the last draw against the room now. (0.97.0)
  // Rule 0 switched off sweeps too — the cards only it let in, a commander
  // among them — so the switch is watched with the rules.
  const { deck, maybe } = room;
  const { constraints, rule0 } = room.brief;
  const standing = useMemo(() => ({ deck, maybe, brief: { constraints, rule0 } }), [deck, maybe, constraints, rule0]);
  const stood = useRef(standing);
  useEffect(() => {
    const said = sweptLine(stood.current, standing);
    stood.current = standing;
    if (said) toast(said, 'info', { tag: 'brew-swept' });
  }, [standing]);

  const fresh = brew.stats?.fresh;
  const warmth = fresh && fresh.counted > 0 && Number.isFinite(fresh.share) ? Math.min(1, Math.max(0, fresh.share)) : 0;
  const title = nightTitle(room);
  const scripted = scriptedView({ scripted: brew.scripted, aiConfig, ai: room.ai, personas: brew.personas });
  const onTheTable = Boolean(brew.pendingBrief) || dealing;

  return (
    <div ref={rootRef} className="cm-brew cm-brew-screen" data-cm-brew="" data-cm-brew-view={room.view} style={{ '--brew-warmth': warmth }}>
      <header className="cm-brew-top" data-cm-brew-region="top" tabIndex={-1}>
        <div className="cm-brew-top__left">
          <button type="button" className="cm-brew-btn cm-brew-btn--small" data-cm-brew-exit title="Back to the home screen — this room is saved as you go" onClick={() => onLeave('home')}>
            <ArrowLeft size={14} aria-hidden="true" />Home
          </button>
          <button
            type="button"
            className="cm-brew-btn cm-brew-btn--small cm-brew-btn--ghost"
            data-cm-brew-to-lobby
            title="Back to the lobby, to change guests or pick up another night — this room is saved as you go"
            onClick={() => onLeave('lobby')}
          >
            Lobby
          </button>
          <div className="cm-brew-top__name">
            <span className="cm-brew-eyebrow"><Lamp size={10} aria-hidden="true" />Brew Night</span>
            <strong className="cm-brew-top__title" title={title}>{title}</strong>
          </div>
        </div>
        <BriefBar brew={brew} />
        <Chrome aiConfig={aiConfig} scripted={scripted} controller={controller} onOpenSetup={onOpenSetup} onOpenPreferences={onOpenPreferences} />
      </header>

      <main className="cm-brew-room">
        <div className="cm-brew-room__couch" data-cm-brew-region="couch" tabIndex={-1}><Couch brew={brew} /></div>
        <div className="cm-brew-room__table" data-cm-brew-region="table" tabIndex={-1}>
          {onTheTable ? <BriefDeal brew={brew} /> : <Stage brew={brew} />}
        </div>
        <div className="cm-brew-room__bench" data-cm-brew-region="bench" tabIndex={-1}><DeckBench brew={brew} onFinish={() => setFinishing(true)} /></div>
      </main>

      <Footer />

      <FinishDialog brew={brew} open={finishing} onClose={() => setFinishing(false)} onPlayed={() => onLeave('home', { played: true })} />
      <CardZoom card={hovered} sourceKey={hoverKeyOf(hovered)} setHovered={setHovered} supportOf={brew.supportReady ? brew.supportOf : null} />
    </div>
  );
}

export default function HangoutScreen({ aiConfig, onExit, onOpenPreferences, onOpenSetup }) {
  // The room on screen: `{ table, roomId, dealing }`, or null in the lobby.
  // `dealing` is true from the click on "Deal us a brief" until that first
  // deal has landed — the brief's own cards lie face down meanwhile.
  const [seat, setSeat] = useState(null);
  const [hovered, setHovered] = useState(null);

  // However the screen comes to be taken down — by its own doors, by a match
  // starting over it, by a fault above it — the table that was on it is done
  // with. Retiring one twice is nothing: the second finds nothing to do.
  const seated = useRef(null);
  useEffect(() => { seated.current = seat; }, [seat]);
  useEffect(() => () => { seated.current?.table.retire(); }, []);
  // Goes up each time a room that was left has finished saving: the lobby
  // reads its "pick up where you left off" list again then, so the night
  // just left is on it as it was left, not as it last happened to be saved.
  const [shelved, setShelved] = useState(0);

  // Into a room. Called from an EVENT and nowhere else — a door in the
  // lobby, a saved night resumed, the development hook — because this is
  // where the table is made and where the night's first calls are asked of
  // it. `deps` is the development hook's only (a browser drive hands in a
  // world of its own); the lobby never passes one.
  const enter = useCallback(({ room, entry, listText = '', deps = null }) => {
    const table = createBrewTable(deps ? { room, deps } : { room });
    const { controller } = table;
    setHovered(null);
    setSeat({ table, roomId: room.id, dealing: entry === 'brief' });

    // Everybody sits down: each guest's greeting, once per room (a resumed
    // room has been greeted and says nothing).
    controller.sit();
    if (entry === 'brief') {
      controller.dealBrief().then((dealt) => {
        setSeat(now => (now && now.table === table ? { ...now, dealing: false } : now));
        if (!dealt?.ok) toast(DEAL_FAILED, 'warn');
      });
    }
    if (entry === 'list') {
      controller.show('build');
      controller.importList(listText).then((done) => {
        const said = importSummary(done);
        toast(said.text, said.kind);
      });
    }
    return table;
  }, []);

  // Out of the room: to the lobby, or home. The table is let go here so a
  // room that would not save can say so; the room's own cleanup lets go
  // again, which by then has nothing left to do.
  const leave = (to, result) => {
    // Retired, not merely released: whatever this table still had in the air
    // must not change or write the room once the player has walked away.
    seat?.table.retire().then((done) => {
      if (done && done.ok === false) toast(done.error || SAVE_FAILED, 'warn');
      setShelved(n => n + 1);
    });
    setHovered(null);
    if (to === 'lobby') setSeat(null);
    else onExit(result);
  };

  // Development only: enter a room exactly as the lobby would, from a
  // console or a browser drive. `spec` is `{ guests, seed?, entry?,
  // listText?, room?, deps? }`; a saved `room` is resumed.
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    window.__chuckleHangoutEnter = (spec) => {
      const how = enterSpecOf(spec, { isKnown: isKnownGuest });
      if (!how.ok) return how;
      const room = how.room
        ? normalizeRoom(how.room, { isKnownGuest })
        : mintRoom({ guests: how.guests, seed: how.seed ?? undefined, now: Date.now(), roll: Math.random(), rule0: how.rule0 === true });
      if (!room) return { ok: false, error: 'That saved room could not be read.' };
      enter({ room, entry: how.entry, listText: how.listText, deps: spec?.deps || null });
      return { ok: true, roomId: room.id, entry: how.entry };
    };
    return () => { delete window.__chuckleHangoutEnter; };
  }, [enter]);

  return (
    <HoverPreviewContext value={setHovered}>
      {seat ? (
        <HangoutRoom
          key={seat.roomId}
          table={seat.table}
          dealing={seat.dealing}
          aiConfig={aiConfig}
          hovered={hovered}
          setHovered={setHovered}
          onLeave={leave}
          onOpenSetup={onOpenSetup}
          onOpenPreferences={onOpenPreferences}
        />
      ) : (
        <div className="cm-brew cm-brew-screen" data-cm-brew="">
          <header className="cm-brew-top">
            <div className="cm-brew-top__left">
              <button type="button" className="cm-brew-btn cm-brew-btn--small" data-cm-brew-exit title="Back to the home screen" onClick={() => onExit()}>
                <ArrowLeft size={14} aria-hidden="true" />Home
              </button>
              <div className="cm-brew-top__name">
                <span className="cm-brew-eyebrow"><Lamp size={10} aria-hidden="true" />Brew Night</span>
                <strong className="cm-brew-top__title">The lobby</strong>
              </div>
            </div>
            <span />
            <Chrome aiConfig={aiConfig} onOpenSetup={onOpenSetup} onOpenPreferences={onOpenPreferences} />
          </header>
          <main className="cm-brew-room cm-brew-room--lobby">
            <Lobby onEnter={enter} shelved={shelved} />
          </main>
          <Footer />
        </div>
      )}
    </HoverPreviewContext>
  );
}
