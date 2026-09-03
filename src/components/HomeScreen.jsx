import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Play, Library, RotateCcw, Crown, AlertTriangle, RefreshCw,
  Settings2, FlaskConical, Sparkles, Bot, UserPlus, Pencil
} from 'lucide-react';
import DeckBoxModal from './DeckBoxModal';
import FixNamesModal from './FixNamesModal';
import OpponentPortrait from './OpponentPortrait';
import { DEFAULT_OPPONENT_ID, getOpponent, allOpponents } from '../services/opponents';
import { loadPersonaLibrary, savePersona, deletePersona } from '../services/personas';
import PersonaEditor from './PersonaEditor';
import { resolveDecklist, applyFixes, deckColorIdentity } from '../services/deckImport';
import { rememberDeck } from '../services/deckLibrary';
import { PRESETS } from '../services/presetDecks';
import { describeProvider } from '../services/aiConfig';
import { VERSION_LABEL, SOURCE_URL } from '../services/appInfo';
import { isSeatId } from '../engine/seats';
import playerAvatar from '../assets/khan_chuckling.jpg';

// The home screen (0.6.1). Everything that used to be spread over a splash
// page, a two-textarea importer and a separate "choose commander" screen now
// lives on one screen that fits without scrolling:
//
//   YOU (deck + commander)   |   OPPONENT (planeswalker + deck + commander)
//                     [ Start Match ]
//
// Decks resolve against Scryfall the moment they are chosen, not when the
// match starts — which is what lets the commander picker sit in the slot
// instead of being a second screen.

const PIP = { W: '#f9fafb', U: '#3b82f6', B: '#6b7280', R: '#ef4444', G: '#10b981' };

const remembered = (key, fallback) => {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
};

const freshSide = (name, text) => ({
  name, text, status: 'idle', progress: 0, currentCard: '',
  deck: [], commanders: [], commanderName: '', error: ''
});

const PRESET_KEYS = Object.keys(PRESETS);
// A seat's kind when the config leaves it out: the human's chair is `player`
// (plan §1 — at most one human, always at `player`); every other seat an AI.
const DEFAULT_KIND = { player: 'human' };
// The deck slot's caption per seat — yours at `player`, theirs anywhere else.
const DECK_LABEL = { player: 'Your deck' };

/** The chosen commander of a resolved side record, else its first card. */
const commanderOf = (s) => s.deck.find(c => c.name === s.commanderName) || s.deck[0];

// ------------------------------------------------------ the pod config
// The argument of the DEV-only `window.__chuckleSeatPod` entry (four-seat
// series, step 3F — plan §10.5, §0.4 M4/M5), checked and filled in:
//
//   { seats: [{ id, kind, personaId, presetKey | decklist, name, startingLife }, …], firstSeat }
//
// 3 or 4 seats; `player` and `ai` required; every id a seat id and unique;
// at most one human and it sits at `player` (the one-human invariant the
// single request slot rests on). `presetKey` names a preset by KEY (elves,
// lands, prosper, vrondiss, osgir, nghathrod, greyfax); absent → the first
// key no other seat uses; `decklist` is a decklist text instead. A persona
// must exist (an unknown id would silently become the default opponent) and
// no two AI seats share one (the log and the chat name seats by persona).
// Throws on the first problem, so a driver sees a message and not a stall.
const normalizePodConfig = (config) => {
  const fail = (msg) => { throw new Error(`__chuckleSeatPod: ${msg}`); };
  const entries = Array.isArray(config?.seats) ? config.seats : null;
  if (!entries || entries.length < 3 || entries.length > 4) fail('`seats` must list 3 or 4 seats');
  const ids = entries.map(e => e?.id);
  ids.forEach(id => { if (!isSeatId(id)) fail(`"${id}" is not a seat id (player, ai, ai2, ai3)`); });
  if (new Set(ids).size !== ids.length) fail(`duplicate seat ids: ${ids.join(', ')}`);
  if (!ids.includes('player') || !ids.includes('ai')) fail('the pod must seat "player" and "ai"');
  const usedPresets = new Set(entries.map(e => e?.presetKey).filter(Boolean));
  const personas = new Set();
  const seats = entries.map(e => {
    const kind = e.kind || DEFAULT_KIND[e.id] || 'ai';
    if (kind !== 'human' && kind !== 'ai') fail(`seat ${e.id}: kind must be "human" or "ai"`);
    if (kind === 'human' && e.id !== 'player') fail(`seat ${e.id}: the human, when present, sits at "player"`);
    let decklist, name;
    if (typeof e.decklist === 'string' && e.decklist.trim()) {
      decklist = e.decklist;
      name = e.name || 'Custom deck';
    } else {
      let key = e.presetKey;
      if (key == null) { key = PRESET_KEYS.find(k => !usedPresets.has(k)); usedPresets.add(key); }
      if (!PRESETS[key]) fail(`seat ${e.id}: unknown preset "${key}" (${PRESET_KEYS.join(', ')})`);
      decklist = PRESETS[key].decklist;
      name = e.name || PRESETS[key].commander;
    }
    const personaId = kind === 'human' ? null : (e.personaId || DEFAULT_OPPONENT_ID);
    if (personaId !== null) {
      if (getOpponent(personaId).id !== personaId) fail(`seat ${e.id}: unknown persona "${personaId}"`);
      if (personas.has(personaId)) fail(`seat ${e.id}: persona "${personaId}" is already seated`);
      personas.add(personaId);
    }
    return { id: e.id, kind, personaId, decklist, name, startingLife: Math.max(1, parseInt(e.startingLife, 10) || 40) };
  });
  const firstSeat = config.firstSeat == null ? 'player' : config.firstSeat;
  if (!ids.includes(firstSeat)) fail(`firstSeat "${firstSeat}" is not a seated id`);
  return { seats, firstSeat };
};

// ------------------------------------------------------------------ deck slot
// Hoisted out of HomeScreen: a component declared inside render is a NEW type
// every render, so React remounts it — which blanks the commander <select>
// mid-interaction and restarts the progress bar's transition on every tick.
function DeckSlot({ side, s, accent, onOpenDeckBox, onRetry, onCommanderChange }) {
  const commander = s.deck.find(c => c.name === s.commanderName);
  const colors = s.status === 'ready' ? deckColorIdentity(s.deck) : [];

  return (
    <div style={{
      background: 'rgba(10, 7, 17, 0.6)',
      border: `1px solid ${accent}2b`,
      borderRadius: '14px', padding: '12px 14px',
      display: 'flex', flexDirection: 'column', gap: '10px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{
          fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.1em',
          textTransform: 'uppercase', color: accent
        }}>
          {DECK_LABEL[side] || 'Their deck'}
        </span>
        <button
          onClick={onOpenDeckBox}
          className="btn-secondary"
          style={{ marginLeft: 'auto', padding: '5px 11px', fontSize: '0.68rem', fontWeight: 700, gap: '5px' }}
        >
          <Library size={11} />
          Deck box
        </button>
      </div>

      {s.status === 'loading' ? (
        <div style={{ padding: '6px 0 10px 0' }}>
          <div style={{ fontSize: '0.74rem', color: '#cbd5e1', marginBottom: '8px' }}>
            Looking up cards… <span style={{ color: accent, fontFamily: 'monospace' }}>{s.currentCard}</span>
          </div>
          <div style={{ height: '6px', background: 'rgba(0,0,0,0.6)', borderRadius: '50px', overflow: 'hidden' }}>
            <div style={{
              width: `${s.progress}%`, height: '100%', background: accent,
              transition: 'width 0.25s ease', boxShadow: `0 0 10px ${accent}88`
            }} />
          </div>
        </div>
      ) : s.status === 'error' ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '4px 0' }}>
          <AlertTriangle size={15} style={{ color: '#fb7185', flexShrink: 0 }} />
          <span style={{ fontSize: '0.73rem', color: '#fda4af', flex: 1, lineHeight: 1.4 }}>{s.error}</span>
          <button onClick={onRetry} className="btn-secondary" style={{ padding: '5px 10px', fontSize: '0.68rem', gap: '5px' }}>
            <RefreshCw size={11} /> Retry
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '11px', alignItems: 'flex-start' }}>
          {commander?.imageUrl ? (
            <img src={commander.imageUrl} alt={commander.name}
              style={{ width: '46px', height: '64px', objectFit: 'cover', borderRadius: '6px', flexShrink: 0, border: `1px solid ${accent}44` }} />
          ) : (
            <div style={{
              width: '46px', height: '64px', borderRadius: '6px', flexShrink: 0,
              background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(255,255,255,0.07)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Crown size={15} style={{ color: '#475569' }} />
            </div>
          )}

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontSize: '0.9rem', fontWeight: 800, color: '#f1f5f9', fontFamily: 'Outfit',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
            }}>
              {s.name}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', margin: '3px 0 7px 0' }}>
              <span style={{ fontSize: '0.66rem', color: '#64748b', fontWeight: 600 }}>
                {s.deck.length} cards
              </span>
              <span style={{ display: 'flex', gap: '3px' }}>
                {colors.map(c => (
                  <span key={c} title={c} style={{
                    width: '9px', height: '9px', borderRadius: '50%', background: PIP[c],
                    border: '1px solid rgba(0,0,0,0.5)', display: 'inline-block'
                  }} />
                ))}
              </span>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Crown size={11} style={{ color: accent, flexShrink: 0 }} />
              <select
                value={s.commanderName}
                onChange={e => onCommanderChange(e.target.value)}
                disabled={s.commanders.length === 0}
                style={{
                  flex: 1, minWidth: 0, background: 'rgba(4, 2, 8, 0.9)',
                  border: `1px solid ${accent}3d`, borderRadius: '7px',
                  color: '#e2e8f0', fontSize: '0.74rem', fontWeight: 600,
                  padding: '5px 8px', outline: 'none', cursor: 'pointer', fontFamily: 'Outfit'
                }}
              >
                {s.commanders.length === 0
                  ? <option>No legendary creature found</option>
                  : s.commanders.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HomeScreen({
  aiConfig, onOpenSetup, onStart,
  savedMatch, onResumeMatch, onDiscardMatch,
  sandboxMode, onToggleSandbox
}) {
  // Keyed by SEAT ID (four-seat series, step 3F — §0.4 M4): one record per
  // seated id. The screen still shows two — the `DeckSlot`s read
  // `sides.player` and `sides.ai` — and a pod's extra seats (`ai2`, `ai3`)
  // are seated only through the DEV-only programmatic entry below until
  // 5B's seat cards; `ready` is "every seated id resolved", which at two
  // seats is what it always was.
  const [sides, setSides] = useState(() => ({
    player: freshSide(
      remembered('last_player_deck_name_v2', PRESETS.elves.commander),
      remembered('last_player_deck_v2', PRESETS.elves.decklist)
    ),
    ai: freshSide(
      remembered('last_ai_deck_name_v2', PRESETS.lands.commander),
      remembered('last_ai_deck_v2', PRESETS.lands.decklist)
    )
  }));
  // The latest `sides` and `onStart` for the programmatic entry, which waits
  // across renders (synced in an effect, never read during render).
  const sidesRef = useRef(sides);
  const onStartRef = useRef(onStart);
  useEffect(() => { sidesRef.current = sides; }, [sides]);
  useEffect(() => { onStartRef.current = onStart; }, [onStart]);
  const [opponentId, setOpponentId] = useState(() => remembered('last_opponent_id', DEFAULT_OPPONENT_ID));
  const [life, setLife] = useState(() => ({
    player: parseInt(remembered('starting_life_player', '40'), 10) || 40,
    ai: parseInt(remembered('starting_life_ai', '40'), 10) || 40
  }));
  const [deckBoxSide, setDeckBoxSide] = useState(null);
  const [fix, setFix] = useState(null); // { side, names, unresolved }
  // 0.8.0 S3 — the roster is the built-ins plus the persona library, which
  // loads once here (and again after every save/delete in the editor).
  const [roster, setRoster] = useState(() => allOpponents());
  const [editing, setEditing] = useState(null);   // null closed, {} new, a persona to edit
  useEffect(() => {
    loadPersonaLibrary().then(() => setRoster(allOpponents())).catch(() => {});
  }, []);
  // 0.8.0 S2 — an AI in YOUR seat: the two-AI table. Remembered like the
  // opponent, so a playtesting session can be restarted with one click.
  const [seatAi, setSeatAi] = useState(() => remembered('player_seat_ai', '0') === '1');
  const [seatPersonaId, setSeatPersonaId] = useState(() => remembered('player_seat_persona', 'chandra'));

  const opponent = getOpponent(opponentId);
  const seatPersona = getOpponent(seatPersonaId);
  const patch = (side, next) => setSides(prev => ({ ...prev, [side]: { ...prev[side], ...next } }));

  // Resolve a decklist into a playable deck, reporting progress into the slot.
  // A stale run (the user picked another deck mid-fetch) is dropped on arrival
  // rather than overwriting the newer selection. THE one fetch path: every
  // seat — the two on screen and a pod's extra seats — resolves through it,
  // keyed by seat id; a seat not yet in `sides` is minted on its first run.
  const runRef = useRef({});
  const resolve = useCallback(async (side, source, name) => {
    const run = (runRef.current[side] = (runRef.current[side] || 0) + 1);
    setSides(prev => ({
      ...prev,
      [side]: {
        ...(prev[side] || freshSide('', '')),
        ...(name ? { name } : {}),
        ...(typeof source === 'string' ? { text: source } : {}),
        status: 'loading', progress: 0, currentCard: '', error: '',
        deck: [], commanders: [], commanderName: ''
      }
    }));

    const result = await resolveDecklist(source, (percent, cardName) => {
      if (runRef.current[side] !== run) return;
      patch(side, { progress: percent, currentCard: cardName });
    });
    if (runRef.current[side] !== run) return;

    if (result.status === 'ok') {
      patch(side, {
        status: 'ready',
        deck: result.deck,
        commanders: result.commanders,
        commanderName: result.commanders[0]?.name || result.deck[0]?.name || '',
        error: ''
      });
    } else if (result.status === 'fix') {
      patch(side, { status: 'fixing' });
      setFix({ side, names: result.names, unresolved: result.unresolved });
    } else {
      patch(side, { status: 'error', error: result.error });
    }
  }, []);

  // Resolve whatever both sides start on, so the commander pickers are
  // populated and Start is live without the player touching anything.
  // Scryfall results are cached in localStorage, so this is instant after the
  // first run.
  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    resolve('player', sides.player.text);
    resolve('ai', sides.ai.text);
  }, [resolve, sides.player.text, sides.ai.text]);

  const handlePick = ({ name, text }) => {
    const side = deckBoxSide;
    setDeckBoxSide(null);
    resolve(side, text, name);
  };

  const handleApplyFixes = () => {
    const { side, names, unresolved } = fix;
    setFix(null);
    resolve(side, applyFixes(names, unresolved));
  };

  const handleCancelFixes = () => {
    const side = fix.side;
    setFix(null);
    patch(side, { status: 'error', error: 'Some card names could not be matched. Fix them or pick another deck.' });
  };

  // Every SEATED id resolved — at two seats, "both sides ready" as before.
  const ready = Object.keys(sides).every(id => sides[id].status === 'ready');

  const handleStart = async () => {
    if (!ready) return;
    const pick = (side) => commanderOf(sides[side]);
    try {
      localStorage.setItem('last_player_deck_v2', sides.player.text);
      localStorage.setItem('last_ai_deck_v2', sides.ai.text);
      localStorage.setItem('last_player_deck_name_v2', sides.player.name);
      localStorage.setItem('last_ai_deck_name_v2', sides.ai.name);
      localStorage.setItem('last_opponent_id', opponentId);
      localStorage.setItem('player_seat_ai', seatAi ? '1' : '0');
      localStorage.setItem('player_seat_persona', seatPersonaId);
      localStorage.setItem('starting_life_player', String(life.player));
      localStorage.setItem('starting_life_ai', String(life.ai));
    } catch { /* storage full */ }

    // The deck box fills itself: every deck a match starts with lands on the
    // shelf, deduplicated by normalized text. Sequential — rememberDeck is
    // read-modify-write, so two concurrent calls would lose one.
    await rememberDeck({ name: sides.player.commanderName || sides.player.name, decklistText: sides.player.text });
    await rememberDeck({ name: sides.ai.commanderName || sides.ai.name, decklistText: sides.ai.text });

    onStart({
      playerDeck: sides.player.deck,
      aiDeck: sides.ai.deck,
      playerCommander: pick('player'),
      aiCommander: pick('ai'),
      startingLife: life,
      opponentId,
      seats: {
        player: seatAi ? { kind: 'ai', personaId: seatPersonaId } : { kind: 'human', personaId: null },
        ai: { kind: 'ai', personaId: opponentId }
      }
    });
  };

  // ---------------------------------------------- the programmatic seat entry
  // Four-seat series, step 3F (plan §10.5, §0.4 M3/M4/M5). DEV only. The
  // headless drivers seat a pod through THIS, never through the controls
  // above — the click path is exercised once by 5B's E2E, so a DOM change
  // never strands a drive, and there are no `pod_*` localStorage keys.
  //
  //   await window.__chuckleSeatPod({
  //     seats: [{ id, kind, personaId, presetKey | decklist, name?, startingLife? }, …],
  //     firstSeat
  //   })
  //
  // The config is checked by `normalizePodConfig` (above). Every seat's deck
  // resolves through the ONE `resolve` path; once every seat is `ready` it
  // calls `onStart` with today's legacy fields (`seats` STAYS the two-seat
  // OBJECT the engine's `normalizeSeats` and the greeting read; `opponentId`
  // is the `ai` seat's persona) PLUS `pod: { seats: [{ id, kind, personaId,
  // deck, commander, startingLife }], firstSeat }` — the payload
  // `initializeGameFromSeats` takes (App passes it through; Tabletop reads
  // it from 3A on). Resolves to `{ ok, seats: [ids], firstSeat }` once the
  // match has started; rejects with the first seat's error when a deck does
  // not resolve, or when the config is wrong. Nothing is remembered in
  // localStorage and nothing lands in the deck box: a drive must not change
  // what the owner sees next time. One pod at a time.
  const podRef = useRef(null);
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    window.__chuckleSeatPod = async (config) => {
      if (podRef.current) throw new Error('__chuckleSeatPod: a pod is already being seated');
      const pod = normalizePodConfig(config);
      podRef.current = pod;
      try {
        pod.seats.forEach(s => { resolve(s.id, s.decklist, s.name); });
        await new Promise((res, rej) => {
          const tick = () => {
            const now = sidesRef.current;
            const bad = pod.seats.find(s => now[s.id]?.status === 'error' || now[s.id]?.status === 'fixing');
            if (bad) return rej(new Error(`__chuckleSeatPod: seat ${bad.id}: ${now[bad.id].error || 'some card names could not be matched'}`));
            if (pod.seats.every(s => now[s.id]?.status === 'ready')) return res();
            setTimeout(tick, 100);
          };
          tick();
        });
        const now = sidesRef.current;
        const byId = Object.fromEntries(pod.seats.map(s => [s.id, s]));
        const record = (s) => ({ kind: s.kind, personaId: s.personaId });
        onStartRef.current({
          playerDeck: now.player.deck,
          aiDeck: now.ai.deck,
          playerCommander: commanderOf(now.player),
          aiCommander: commanderOf(now.ai),
          startingLife: { player: byId.player.startingLife, ai: byId.ai.startingLife },
          opponentId: byId.ai.personaId,
          seats: { player: record(byId.player), ai: record(byId.ai) },
          pod: {
            seats: pod.seats.map(s => ({
              id: s.id, kind: s.kind, personaId: s.personaId,
              deck: now[s.id].deck, commander: commanderOf(now[s.id]), startingLife: s.startingLife
            })),
            firstSeat: pod.firstSeat
          }
        });
        return { ok: true, seats: pod.seats.map(s => s.id), firstSeat: pod.firstSeat };
      } finally {
        podRef.current = null;
      }
    };
    return () => { delete window.__chuckleSeatPod; };
  }, [resolve]);

  const handleSavePersona = async (persona) => {
    await savePersona(persona);
    setRoster(allOpponents());
  };
  const handleDeletePersona = async (id) => {
    await deletePersona(id);
    setRoster(allOpponents());
    if (opponentId === id) setOpponentId(DEFAULT_OPPONENT_ID);
    if (seatPersonaId === id) setSeatPersonaId('chandra');
  };

  const lifeInput = (side) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#64748b', fontSize: '0.64rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
      Life
      <input
        type="number" min="1" max="999"
        value={life[side]}
        onChange={e => setLife(prev => ({ ...prev, [side]: Math.max(1, parseInt(e.target.value, 10) || 40) }))}
        style={{
          width: '52px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(148,163,184,0.2)',
          borderRadius: '6px', padding: '4px 6px', color: '#e2e8f0', fontSize: '0.8rem',
          fontWeight: 800, textAlign: 'center', outline: 'none', fontFamily: 'Outfit'
        }}
      />
    </label>
  );

  const panel = {
    background: 'rgba(13, 9, 21, 0.55)',
    border: '1px solid rgba(255,255,255,0.055)',
    borderRadius: '18px', padding: '16px 18px',
    display: 'flex', flexDirection: 'column', gap: '13px',
    // The screen is sized to fit 100vh and does at every window size worth
    // caring about. On a very short window the PANEL scrolls rather than the
    // page, so the header and the Start button never leave the screen.
    minHeight: 0, overflowY: 'auto'
  };

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* ---------------------------------------------------------- header */}
      <header style={{
        flexShrink: 0, display: 'flex', alignItems: 'center', gap: '12px',
        padding: '12px 24px', borderBottom: '1px solid rgba(255,255,255,0.05)'
      }}>
        <span style={{
          fontFamily: 'Outfit', fontWeight: 900, fontSize: '1.3rem', letterSpacing: '0.02em',
          background: 'linear-gradient(100deg, #ffffff 20%, #c084fc 70%, #6366f1 100%)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
        }}>
          CHUCKLEMAGIC
        </span>
        <span style={{ fontSize: '0.6rem', color: '#475569', fontWeight: 700, alignSelf: 'flex-end', marginBottom: '4px' }}>
          {VERSION_LABEL}
        </span>
        {/* The tagline. "Playtest harness", deliberately — this is a deck
            TESTING tool in the way Moxfield's playtester is, not a game
            product, and no WotC format name belongs in the branding. */}
        <span style={{
          fontSize: '0.68rem', color: '#7c8aa5', fontWeight: 700,
          letterSpacing: '0.06em', textTransform: 'uppercase',
          borderLeft: '1px solid rgba(255,255,255,0.12)', paddingLeft: '12px'
        }}>
          AI-Powered Playtest Harness
        </span>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '9px' }}>
          <span style={{
            display: 'flex', alignItems: 'center', gap: '6px',
            fontSize: '0.68rem', fontWeight: 700, borderRadius: '50px', padding: '4px 11px',
            color: aiConfig ? '#34d399' : '#fbbf24',
            background: aiConfig ? 'rgba(16,185,129,0.09)' : 'rgba(251,191,36,0.09)',
            border: `1px solid ${aiConfig ? 'rgba(16,185,129,0.22)' : 'rgba(251,191,36,0.25)'}`
          }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor' }} />
            {describeProvider(aiConfig)}
          </span>
          <button onClick={onOpenSetup} className="btn-secondary" style={{ padding: '5px 12px', fontSize: '0.68rem', gap: '5px' }}>
            <Settings2 size={12} />
            AI setup
          </button>
        </div>
      </header>

      {/* Non-affiliation disclaimer — on the MAIN screen, visible without
          digging, which is the requirement it exists to meet.

          The source link beside it is the AGPL's requirement, not decoration.
          §13 obliges anyone running a MODIFIED version as a network service to
          "prominently offer" Corresponding Source to the people using it, and
          this strip is the one surface every user already sees. Card art is
          fetched from Scryfall, so the credit belongs here too. */}
      <div style={{
        flexShrink: 0, padding: '5px 24px', fontSize: '0.63rem', lineHeight: 1.4,
        color: '#556072', borderBottom: '1px solid rgba(255,255,255,0.04)',
        background: 'rgba(255,255,255,0.015)'
      }}>
        ChuckleMagic is an unofficial deck-playtesting tool. It is not affiliated with, endorsed,
        sponsored, or approved by Wizards of the Coast. Magic: The Gathering, its card names and
        card text are property of Wizards of the Coast LLC. Card data and images from Scryfall.
        {' '}Free software under the AGPL-3.0-or-later —{' '}
        <a
          href={SOURCE_URL}
          target="_blank"
          rel="noreferrer noopener"
          style={{ color: '#7c8598', textDecoration: 'underline' }}
        >
          source
        </a>.
      </div>

      {/* ------------------------------------------------------------ body */}
      <main style={{
        flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column',
        gap: '12px', padding: '14px 24px'
      }}>
        {savedMatch && (
          <div style={{
            flexShrink: 0, display: 'flex', alignItems: 'center', gap: '12px',
            padding: '10px 16px', borderRadius: '12px',
            background: 'rgba(139, 92, 246, 0.09)', border: '1px solid rgba(139, 92, 246, 0.28)'
          }}>
            <RotateCcw size={16} style={{ color: '#c084fc', flexShrink: 0 }} />
            <span style={{ fontSize: '0.8rem', color: '#e2e8f0', flex: 1 }}>
              <strong style={{ fontWeight: 800 }}>Match in progress</strong>
              <span style={{ color: '#94a3b8' }}>
                {' '}— turn {savedMatch.turnNumber ?? '?'}, {savedMatch.activePlayer === 'ai' ? "opponent's" : 'your'} turn.
              </span>
            </span>
            <button onClick={onDiscardMatch} className="btn-secondary" style={{ padding: '7px 13px', fontSize: '0.73rem' }}>
              Discard
            </button>
            <button onClick={onResumeMatch} className="btn-premium" style={{ padding: '7px 16px', fontSize: '0.73rem' }}>
              Resume match
            </button>
          </div>
        )}

        <div style={{
          flex: 1, minHeight: 0, display: 'grid',
          gridTemplateColumns: 'minmax(280px, 0.85fr) minmax(420px, 1.15fr)', gap: '16px'
        }}>
          {/* ------------------------------------------------------ you */}
          <section style={panel}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <img src={playerAvatar} alt="You" style={{
                width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover',
                border: '1.5px solid rgba(56, 189, 248, 0.5)', boxShadow: '0 0 14px rgba(56,189,248,0.2)'
              }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#f8fafc', fontFamily: 'Outfit', letterSpacing: '-0.01em' }}>
                  You
                </div>
                <div style={{ fontSize: '0.66rem', color: '#64748b', fontWeight: 600 }}>
                  the deck you&apos;ll be playing
                </div>
              </div>
              {lifeInput('player')}
            </div>

            <DeckSlot
              side="player"
              s={sides.player}
              accent="#38bdf8"
              onOpenDeckBox={() => setDeckBoxSide('player')}
              onRetry={() => resolve('player', sides.player.text)}
              onCommanderChange={name => patch('player', { commanderName: name })}
            />

            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {/* 0.8.0 S2 — hand your seat to an AI: the two-AI table, for
                  watching a deck play itself and for testing without playing. */}
              <div style={{
                display: 'flex', flexDirection: 'column', gap: '8px',
                padding: '9px 12px', borderRadius: '10px',
                border: `1px solid ${seatAi ? `${seatPersona.accent}66` : 'rgba(255,255,255,0.06)'}`,
                background: seatAi ? `${seatPersona.accent}12` : 'rgba(255,255,255,0.02)'
              }}>
                <button
                  onClick={() => setSeatAi(v => !v)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '9px', cursor: 'pointer', textAlign: 'left',
                    background: 'none', border: 'none', padding: 0, color: seatAi ? seatPersona.accent : '#94a3b8'
                  }}
                >
                  <Bot size={14} style={{ flexShrink: 0 }} />
                  <span style={{ flex: 1 }}>
                    <span style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800 }}>Let an AI play my seat</span>
                    <span style={{ display: 'block', fontSize: '0.63rem', color: '#64748b', marginTop: '1px' }}>
                      Two AIs play the match — watch your deck pilot itself
                    </span>
                  </span>
                  <span style={{
                    width: '30px', height: '17px', borderRadius: '50px', flexShrink: 0, position: 'relative',
                    background: seatAi ? `${seatPersona.accent}59` : 'rgba(255,255,255,0.08)'
                  }}>
                    <span style={{
                      position: 'absolute', top: '2px', left: seatAi ? '15px' : '2px',
                      width: '13px', height: '13px', borderRadius: '50%',
                      background: seatAi ? seatPersona.accent : '#64748b', transition: 'left 0.18s ease'
                    }} />
                  </span>
                </button>
                {seatAi && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <OpponentPortrait opponent={seatPersona} size={26} shape="circle" />
                    <select
                      value={seatPersonaId}
                      onChange={e => setSeatPersonaId(e.target.value)}
                      style={{
                        flex: 1, minWidth: 0, background: 'rgba(4, 2, 8, 0.9)',
                        border: `1px solid ${seatPersona.accent}3d`, borderRadius: '7px',
                        color: '#e2e8f0', fontSize: '0.74rem', fontWeight: 600,
                        padding: '5px 8px', outline: 'none', cursor: 'pointer', fontFamily: 'Outfit'
                      }}
                    >
                      {roster.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                    </select>
                  </label>
                )}
              </div>
              <button
                onClick={onToggleSandbox}
                style={{
                  display: 'flex', alignItems: 'center', gap: '9px', cursor: 'pointer',
                  padding: '9px 12px', borderRadius: '10px', textAlign: 'left',
                  border: `1px solid ${sandboxMode ? 'rgba(251, 191, 36, 0.4)' : 'rgba(255,255,255,0.06)'}`,
                  background: sandboxMode ? 'rgba(251, 191, 36, 0.09)' : 'rgba(255,255,255,0.02)',
                  color: sandboxMode ? '#fbbf24' : '#94a3b8'
                }}
              >
                <FlaskConical size={14} style={{ flexShrink: 0 }} />
                <span style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800 }}>Sandbox mode</span>
                  <span style={{ display: 'block', fontSize: '0.63rem', color: '#64748b', marginTop: '1px' }}>
                    Rules enforcement off — move anything anywhere
                  </span>
                </span>
                <span style={{
                  width: '30px', height: '17px', borderRadius: '50px', flexShrink: 0, position: 'relative',
                  background: sandboxMode ? 'rgba(251, 191, 36, 0.35)' : 'rgba(255,255,255,0.08)'
                }}>
                  <span style={{
                    position: 'absolute', top: '2px', left: sandboxMode ? '15px' : '2px',
                    width: '13px', height: '13px', borderRadius: '50%',
                    background: sandboxMode ? '#fbbf24' : '#64748b', transition: 'left 0.18s ease'
                  }} />
                </span>
              </button>
            </div>
          </section>

          {/* ------------------------------------------------- opponent */}
          <section style={{ ...panel, borderColor: `${opponent.accent}26` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Sparkles size={15} style={{ color: opponent.accent }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#f8fafc', fontFamily: 'Outfit', letterSpacing: '-0.01em' }}>
                  Your opponent
                </div>
                <div style={{ fontSize: '0.66rem', color: '#64748b', fontWeight: 600 }}>
                  the planeswalker the AI plays as
                </div>
              </div>
              {lifeInput('ai')}
            </div>

            {/* roster */}
            {/* 0.6.4: the portraits carry this screen, so the tiles take the
                width the panel gives them (`fill`) instead of a fixed 54px
                thumbnail, and hovering pops a full-size copy.
                `auto-fit` with an 84px floor rather than a hard `repeat(7, …)`:
                seven fixed columns is what kept these tiny, and on a narrow
                window it made them SMALLER than the thumbnail it replaced. This
                gives one row of ~120px tiles on a wide display and wraps to two
                rows of ~90px when the panel is cramped, instead of shrinking.
                The `minmax(0, …)` floor matters too — a plain `1fr` track is
                min-content wide, so the columns were being sized by the LABELS
                and "Chandra" came out 8px wider than "Jace". */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))',
              gap: '10px', flexShrink: 0
            }}>
              {roster.map(o => {
                const active = o.id === opponentId;
                return (
                  <button
                    key={o.id}
                    onClick={() => setOpponentId(o.id)}
                    title={`${o.name} — ${o.tagline}`}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px',
                      padding: '6px 4px', borderRadius: '12px', cursor: 'pointer', position: 'relative',
                      border: `1px solid ${active ? `${o.accent}99` : 'rgba(255,255,255,0.055)'}`,
                      background: active ? `${o.accent}1a` : 'rgba(255,255,255,0.018)',
                      boxShadow: active ? `0 0 18px ${o.accent}2e` : 'none',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <OpponentPortrait opponent={o} size={54} shape="card" dim={!active} fill preview />
                    <span style={{
                      fontSize: '0.63rem', fontWeight: 800, fontFamily: 'Outfit',
                      color: active ? o.accent : '#64748b', letterSpacing: '0.01em'
                    }}>
                      {o.short}
                    </span>
                    {o.custom && (
                      <span
                        role="button"
                        title="Edit this persona"
                        onClick={(e) => { e.stopPropagation(); setEditing(o); }}
                        style={{
                          position: 'absolute', top: '4px', right: '4px', width: '18px', height: '18px',
                          borderRadius: '50%', background: 'rgba(0,0,0,0.6)', color: '#cbd5e1',
                          display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}
                      >
                        <Pencil size={10} />
                      </span>
                    )}
                  </button>
                );
              })}
              {/* 0.8.0 S3 — add a planeswalker: a character card of your own. */}
              <button
                onClick={() => setEditing({})}
                title="Add a persona — write one, or import a SillyTavern character card"
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px',
                  padding: '6px 4px', borderRadius: '12px', cursor: 'pointer', minHeight: '96px',
                  border: '1px dashed rgba(148,163,184,0.3)', background: 'rgba(255,255,255,0.012)', color: '#64748b'
                }}
              >
                <UserPlus size={18} />
                <span style={{ fontSize: '0.63rem', fontWeight: 800, fontFamily: 'Outfit' }}>New</span>
              </button>
            </div>

            {/* selected opponent */}
            <div style={{
              display: 'flex', gap: '13px', alignItems: 'center', flexShrink: 0,
              padding: '11px 13px', borderRadius: '14px',
              background: `linear-gradient(100deg, ${opponent.accent}14, rgba(10,7,17,0.4) 70%)`,
              border: `1px solid ${opponent.accent}33`
            }}>
              <OpponentPortrait opponent={opponent} size={72} shape="circle" preview />
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1.02rem', fontWeight: 900, color: '#f8fafc', fontFamily: 'Outfit', letterSpacing: '-0.02em' }}>
                    {opponent.name}
                  </span>
                  <span style={{ fontSize: '0.66rem', fontWeight: 700, color: opponent.accent, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                    {opponent.style}
                  </span>
                </div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '2px', lineHeight: 1.4 }}>
                  {opponent.tagline}
                </div>
              </div>
            </div>

            <DeckSlot
              side="ai"
              s={sides.ai}
              accent={opponent.accent}
              onOpenDeckBox={() => setDeckBoxSide('ai')}
              onRetry={() => resolve('ai', sides.ai.text)}
              onCommanderChange={name => patch('ai', { commanderName: name })}
            />
          </section>
        </div>
      </main>

      {/* ---------------------------------------------------------- footer */}
      <footer style={{
        flexShrink: 0, display: 'flex', alignItems: 'center', gap: '16px',
        padding: '12px 24px', borderTop: '1px solid rgba(255,255,255,0.05)'
      }}>
        <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
          {ready
            ? <>{seatAi ? `${seatPersona.short} plays your seat and leads ` : 'You lead '}<strong style={{ color: '#38bdf8' }}>{sides.player.commanderName || sides.player.name}</strong>
              {' · '}{opponent.short} leads <strong style={{ color: opponent.accent }}>{sides.ai.commanderName || sides.ai.name}</strong></>
            : 'Preparing decks…'}
        </span>
        <button
          onClick={handleStart}
          disabled={!ready}
          className={ready ? 'btn-premium pulse-glowing' : 'btn-premium'}
          style={{
            marginLeft: 'auto', padding: '12px 34px', fontSize: '0.95rem', borderRadius: '12px',
            gap: '9px', opacity: ready ? 1 : 0.4, cursor: ready ? 'pointer' : 'not-allowed'
          }}
        >
          <Play size={18} />
          Start match
        </button>
      </footer>

      {deckBoxSide && (
        <DeckBoxModal side={deckBoxSide} onClose={() => setDeckBoxSide(null)} onPick={handlePick} />
      )}
      {editing && (
        <PersonaEditor
          initial={editing.id ? editing : null}
          onSave={handleSavePersona}
          onDelete={handleDeletePersona}
          onClose={() => setEditing(null)}
        />
      )}
      {fix && (
        <FixNamesModal
          side={fix.side}
          unresolved={fix.unresolved}
          onChange={unresolved => setFix(prev => ({ ...prev, unresolved }))}
          onApply={handleApplyFixes}
          onCancel={handleCancelFixes}
        />
      )}
    </div>
  );
}
