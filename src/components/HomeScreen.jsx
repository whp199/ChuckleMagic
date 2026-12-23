import { Fragment, useState, useEffect, useCallback, useRef } from 'react';
import {
  Play, RotateCcw, Settings2, Sparkles, UserPlus, Pencil, Users, Dices, Plus, Shuffle, History, Swords, Layers, Lamp
} from 'lucide-react';
import DeckBoxModal from './DeckBoxModal';
import FixNamesModal from './FixNamesModal';
import OpponentPortrait from './OpponentPortrait';
import SeatCard, { DeckSlot, LifeInput, SeatAiToggle, SandboxToggle } from './SeatCard';
import { DEFAULT_OPPONENT_ID, getOpponent, allOpponents } from '../services/opponents';
import { loadPersonaLibrary, savePersona, deletePersona } from '../services/personas';
import PersonaEditor from './PersonaEditor';
import { resolveDecklist, applyFixes, seatedCommanderName, seatedSecondName, fixDeclared } from '../services/deckImport';
import { rememberDeck } from '../services/deckLibrary';
import { PRESETS } from '../services/presetDecks';
import { judgeMode } from '../services/deckSupport';
import { describeProvider, getSeatAiOverrides, saveSeatAiOverrides, resolveSeatAiConfig } from '../services/aiConfig';
import SeatAiModelDialog, { SeatAiModelButton } from './SeatAiModel';
import { VERSION_LABEL, SOURCE_URL } from '../services/appInfo';
import UpdateNotice from './UpdateNotice';
import SavedDataNotice, { WarningStrip } from './SavedDataNotice';
import { toast } from './Toast';
import { storageAdvice } from '../services/savedData';
import { updatesSupported, checkForUpdates } from '../services/updates';
import { normalizePodConfig, startPayload, podStartPayload, PRESET_KEYS } from '../services/podSetup';
import { seatsOf, liveSeats, seatIsHuman, seatPersonaId as personaIdOfSeat } from '../engine/seats';
import { commandPair } from '../engine/commanderPermission';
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
//
// Four-seat series, step 5B (plan §10.5): a TABLE strip above the panels
// sizes the pod (2 / 3 / 4), offers four presets and, in a pod, the "Roll
// for first" toggle. At two seats the screen below the strip is the two
// panels above, verbatim — the wave's DOM gate. At three or four it is a row
// of SEAT CARDS in turn order (`SeatCard.jsx`), draggable to reorder, each
// with its persona, deck and life; Start emits the pod through the ONE
// builder the DEV-only programmatic entry uses (`services/podSetup.js`).

const remembered = (key, fallback) => {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
};

// 0.96.0 — a deck handed over from Brew Night may have been built with a
// Background beside its commander. The hand-off names it; the first time
// the player's deck resolves after that it is stood beside the commander —
// when it is in that deck and the pairing is a legal one — instead of the
// seat being left at "No second commander" and the Background shuffled into
// the library. The name is TAKEN, not read: it is about one hand-off, and
// must not follow the player to the next deck they load.
const HANDED_BACKGROUND_KEY = 'last_player_background_v2';
const takeHandedBackground = (deck, commanderName) => {
  let wanted = '';
  try {
    wanted = localStorage.getItem(HANDED_BACKGROUND_KEY) || '';
    if (wanted) localStorage.removeItem(HANDED_BACKGROUND_KEY);
  } catch { return ''; }
  if (!wanted) return '';
  const commander = deck.find(card => card.name === commanderName);
  const beside = deck.find(card => card.name === wanted);
  return commander && beside && commandPair(commander, beside) ? beside.name : '';
};

const freshSide = (name, text) => ({
  name, text, status: 'idle', progress: 0, currentCard: '',
  deck: [], commanders: [], commanderName: '', backgroundName: '', error: ''
});

// The seat ids a table can hold, in the order the chairs are added. The
// human's chair is `player` (at most one human — plan §1); `ai` is the seat
// the two-seat contract requires; `ai2`/`ai3` are a pod's extra chairs.
const SEAT_IDS = ['player', 'ai', 'ai2', 'ai3'];
const MAX_SEATS = SEAT_IDS.length;

// What each seat remembers, and under which key. The two 0.6.1 seats keep
// the keys they always had (`last_player_deck_v2`, `last_ai_deck_v2`,
// `starting_life_ai`, `last_opponent_id`); the extra chairs are numbered by
// CHAIR (`last_seat3_deck_v2`, `starting_life_seat4`, `last_seat3_persona`).
const STEM = { player: 'player', ai: 'ai', ai2: 'seat3', ai3: 'seat4' };
const deckKey = (id) => `last_${STEM[id]}_deck_v2`;
const deckNameKey = (id) => `last_${STEM[id]}_deck_name_v2`;
const lifeKey = (id) => `starting_life_${STEM[id]}`;
const PERSONA_KEY = { ai: 'last_opponent_id', ai2: 'last_seat3_persona', ai3: 'last_seat4_persona' };
const personaKey = (id) => PERSONA_KEY[id];

// The deck a chair starts with when nothing is remembered: the presets in
// shipping order, one per chair (elves, lands, prosper, vrondiss) — the same
// assignment the headless driver makes.
const DEFAULT_PRESET = { player: 'elves', ai: 'lands', ai2: 'prosper', ai3: 'vrondiss' };
// The five 0.6.1 F9 precons (the presets that name a product); the "Precon
// pod" seats four of them, one per chair.
const PRECON_KEYS = PRESET_KEYS.filter(k => PRESETS[k].set);

const podSizeOf = (v) => { const n = parseInt(v, 10); return [2, 3, 4].includes(n) ? n : 2; };
const rememberedLife = (id) => parseInt(remembered(lifeKey(id), '40'), 10) || 40;

/** The first roster persona not in `taken` (roster order — the built-ins first). */
const firstFreePersona = (roster, taken) => (roster.find(o => !taken.has(o.id)) || roster[0]).id;

/**
 * The preset a chair defaults to: its own (`DEFAULT_PRESET`), unless a seat
 * already shows that list — then the first in shipping order nobody shows.
 * `usedTexts` is the lists on the table; the caller adds the pick to it, so
 * two chairs added by one click never take the same deck.
 */
const defaultPresetFor = (id, usedTexts) =>
  [DEFAULT_PRESET[id], ...PRESET_KEYS].find(k => !usedTexts.has(PRESETS[k].decklist)) || DEFAULT_PRESET[id];

/**
 * Whether `id` names a persona the roster knows — a built-in, or a library
 * persona once the library is registered. The predicate the setup contract
 * checks (`normalizePodConfig`), so a chair that passes it starts.
 */
const knownPersona = (id) => !!id && getOpponent(id).id === id;

/**
 * The persona the human's chair is played by, when no opponent chair may
 * hold it: in a POD only. `normalizePodConfig` refuses a persona seated
 * twice; a duel's `startPayload` never did — the 0.8.0 two-AI table lets one
 * persona play both sides — and a duel stays today's screen.
 */
const reservedPersona = (size, seatAiOn, seatAiPersona) => (size > 2 && seatAiOn ? seatAiPersona : null);

/**
 * The persona your chair's AI falls back to when its own is gone: chandra,
 * the 0.8.0 default — in a pod, where no persona sits twice, the first one
 * no chair holds (chandra preferred).
 */
const seatAiFallback = (size, roster, chairs) =>
  (size <= 2 || !chairs.has('chandra') ? 'chandra' : firstFreePersona(roster, chairs));

/**
 * Every chair whose persona the roster does not know takes the first free
 * one — the `ai` chair the default opponent when it is free, as the 0.8.0
 * screen did for a deleted persona — in chair order, so no persona is seated
 * twice and the persona in your chair (`reserved`, a pod's) is never taken.
 * Returns `prev` itself when nothing changes, so React bails out.
 */
const reseatUnknown = (prev, roster, reserved) => {
  const known = new Set(roster.map(o => o.id));
  const out = { ...prev };
  let changed = false;
  SEAT_IDS.filter(k => k in out && !known.has(out[k])).forEach(k => {
    const taken = new Set([...Object.values(out).filter(v => known.has(v)), ...(reserved ? [reserved] : [])]);
    out[k] = k === 'ai' && !taken.has(DEFAULT_OPPONENT_ID) ? DEFAULT_OPPONENT_ID : firstFreePersona(roster, taken);
    changed = true;
  });
  return changed ? out : prev;
};

/**
 * The table as it was last started — the boot state and the "Last table"
 * preset. `pod_size` is the chair count; `pod_order` the turn order (kept
 * only when it is a permutation of the seated ids); per seat the deck, its
 * name, the life and (opponents) the persona, all by the keys above. A
 * persona remembered for two chairs is not seated twice, nor (in a pod) the
 * one playing your chair (`seatAi`): the later chair takes the first free
 * one.
 *
 * `libraryLoaded` is whether the persona library has been registered. At
 * boot it has NOT — it loads in an effect — so a remembered id the built-ins
 * do not know is KEPT, as the 0.8.0 screen kept the raw id: it is a library
 * persona until the library says otherwise, and `reseatUnknown` runs once
 * the library is in. Checking it here seated the default in every library
 * persona's chair at boot (found by the 0.10.0 fix pass).
 */
const rememberedTable = (roster, { libraryLoaded, seatAi }) => {
  const size = podSizeOf(remembered('pod_size', '2'));
  const ids = SEAT_IDS.slice(0, size);
  const stored = remembered('pod_order', '').split(',').filter(Boolean);
  const order = size > 2 && stored.length === ids.length && ids.every(id => stored.includes(id)) ? stored : ids;
  const personas = {};
  const reserved = reservedPersona(size, seatAi.on, seatAi.id);
  const taken = new Set(reserved ? [reserved] : []);
  ids.filter(id => id !== 'player').forEach(id => {
    const want = remembered(personaKey(id), id === 'ai' ? DEFAULT_OPPONENT_ID : '');
    personas[id] = want && !taken.has(want) && (knownPersona(want) || !libraryLoaded) ? want : firstFreePersona(roster, taken);
    taken.add(personas[id]);
  });
  const decks = {};
  ids.forEach(id => {
    decks[id] = {
      name: remembered(deckNameKey(id), PRESETS[DEFAULT_PRESET[id]].commander),
      text: remembered(deckKey(id), PRESETS[DEFAULT_PRESET[id]].decklist)
    };
  });
  const life = Object.fromEntries(ids.map(id => [id, rememberedLife(id)]));
  // 0.101.0 — a duel's roll has its own key and is ON until turned off. A
  // pod's says '0' for every pod that was ever started without touching it,
  // so it cannot say that anybody chose to go first.
  return {
    order, personas, decks, life,
    rollFirst: remembered('pod_roll_first', '0') === '1',
    rollDuel: remembered('duel_roll_first', '1') === '1'
  };
};

const ORDINAL_WORD = ['first', 'second', 'third', 'fourth'];

// The two dice this screen rolls — module-level, so the purity lint can see
// they are rolled from a click and never from a render.
const randomItem = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffled = (arr) => {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

export default function HomeScreen({
  aiConfig, onOpenSetup, onStart,
  savedMatch, onResumeMatch, onDiscardMatch, savedMatchProblem = null, onRetrySavedMatch, confirmStart = async () => true,
  sandboxMode, onToggleSandbox, playerProfile = {}, onOpenPreferences,
  updateCheckOnStart = true, onOpenHangout
}) {
  // 0.8.0 S3 — the roster is the built-ins plus the persona library, which
  // loads once here (and again after every save/delete in the editor).
  const [roster, setRoster] = useState(() => allOpponents());
  const [seatModels, setSeatModels] = useState(getSeatAiOverrides);
  const [modelSeat, setModelSeat] = useState(null);
  const modelButton = (id, name) => <SeatAiModelButton seat={id} name={name}
    config={resolveSeatAiConfig(aiConfig, seatModels[id])} override={seatModels[id]}
    onClick={() => setModelSeat({ id, name })} />;
  const [editing, setEditing] = useState(null);   // null closed, {} new, a persona to edit
  // 0.8.0 S2 — an AI in YOUR seat: the two-AI table. Remembered like the
  // opponent, so a playtesting session can be restarted with one click.
  // Declared before the table: a pod must not seat this persona twice.
  const [seatAi, setSeatAi] = useState(() => remembered('player_seat_ai', '0') === '1');
  const [seatPersonaId, setSeatPersonaId] = useState(() => remembered('player_seat_persona', 'chandra'));

  // The table as last started (5B): the seat ids in TURN ORDER, the persona
  // per opponent chair, the life per seat, the roll-for-first toggle. The
  // boot roster is the built-ins — the library is still loading, so a
  // remembered library persona is kept on trust and checked once it is in.
  const [boot] = useState(() => rememberedTable(allOpponents(), { libraryLoaded: false, seatAi: { on: seatAi, id: seatPersonaId } }));
  const [order, setOrder] = useState(boot.order);
  const [personas, setPersonas] = useState(boot.personas);
  const [rollFirst, setRollFirst] = useState(boot.rollFirst);
  // 0.101.0 — a duel rolls for first too, on its own switch: `rolling` is
  // whichever of the two this table size reads.
  const [rollDuel, setRollDuel] = useState(boot.rollDuel);
  const [life, setLife] = useState(boot.life);
  const podSize = order.length;
  // 0.101.0 — who rules on a card the engine does not play: the table's
  // default AI, whatever model a seat plays with (gemini.js `callLlmForJson`).
  const judge = judgeMode(aiConfig);
  const rolling = podSize > 2 ? rollFirst : rollDuel;

  // Keyed by SEAT ID (four-seat series, step 3F — §0.4 M4): one record per
  // seated id. The two panels' `DeckSlot`s read `sides.player` and `sides.ai`;
  // a pod's cards read theirs; `ready` is "every seated id resolved", which at
  // two seats is what it always was.
  const [sides, setSides] = useState(() => Object.fromEntries(
    boot.order.map(id => [id, freshSide(boot.decks[id].name, boot.decks[id].text)])
  ));
  // The latest `sides` and `onStart` for the programmatic entry, which waits
  // across renders (synced in an effect, never read during render).
  const sidesRef = useRef(sides);
  const onStartRef = useRef(onStart);
  useEffect(() => { sidesRef.current = sides; }, [sides]);
  useEffect(() => { onStartRef.current = onStart; }, [onStart]);
  const opponentId = personas.ai;
  const setOpponentId = (id) => setPersonas(prev => ({ ...prev, ai: id }));
  const [deckBoxSide, setDeckBoxSide] = useState(null);
  const [fix, setFix] = useState(null); // { side, names, declared, unresolved }
  // 0.8.0 S3 — the persona library, registered once here (and again after
  // every save or delete in the editor). Once it is in, every chair whose
  // remembered persona it does not know takes a free one — a chair holding
  // a library persona keeps it (see `rememberedTable`) — and so does your
  // own chair's AI. `tableRef` is the table as it stands when the load lands
  // (synced in an effect, never read during render): a pod reserves the
  // persona in your chair. The load never fails the screen: a library that
  // cannot be read leaves the built-ins, and `SavedDataNotice` says so.
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const tableRef = useRef({ size: podSize, seatAi, seatPersonaId, personas });
  useEffect(() => { tableRef.current = { size: podSize, seatAi, seatPersonaId, personas }; }, [podSize, seatAi, seatPersonaId, personas]);
  useEffect(() => {
    loadPersonaLibrary().catch(() => {}).then(() => {
      const next = allOpponents();
      const known = new Set(next.map(o => o.id));
      setRoster(next);
      setLibraryLoaded(true);
      const t = tableRef.current;
      let seatPid = t.seatPersonaId;
      if (t.seatAi && !known.has(seatPid)) {
        seatPid = seatAiFallback(t.size, next, new Set(Object.values(t.personas)));
        setSeatPersonaId(seatPid);
      }
      setPersonas(prev => reseatUnknown(prev, next, reservedPersona(t.size, t.seatAi, seatPid)));
    });
  }, []);
  // A pod's Start can refuse (the setup contract's own checks — a persona
  // seated twice); the reason shows beside the footer until the next change.
  const [startError, setStartError] = useState('');
  // The seats the owner edited by hand since boot or the last preset — a
  // preset never overwrites one of these without asking. An edit is a deck
  // picked from the box, a persona chosen, a life or a commander changed — at
  // the duel's two panels as much as at a pod's cards (the 0.10.0 fix pass:
  // the duel's opponent tile and life inputs did not count, and Shuffle
  // replaced them unasked). Your chair's AI toggle and its persona are not
  // an edit a preset can overwrite — every preset seats around them.
  const editedRef = useRef(new Set());
  const touched = (id) => { editedRef.current.add(id); setStartError(''); };

  const opponent = getOpponent(opponentId);
  const seatPersona = getOpponent(seatPersonaId);
  // The strip's sentence about who goes first. In a duel with the roll off
  // that is your seat, whoever plays it.
  const leader = podSize > 2 ? personas[order[0]] : (seatAi ? seatPersonaId : null);
  const firstNote = `${rolling ? 'The table rolls for first' : `${leader ? `${getOpponent(leader).short} goes` : 'You go'} first`}${podSize > 2 ? ' · drag a card to change the turn order' : ''}`;
  const patch = (side, next) => setSides(prev => ({ ...prev, [side]: { ...prev[side], ...next } }));

  // Resolve a decklist into a playable deck, reporting progress into the slot.
  // A stale run (the user picked another deck mid-fetch) is dropped on arrival
  // rather than overwriting the newer selection. THE one fetch path: every
  // seat — the two on screen and a pod's extra seats — resolves through it,
  // keyed by seat id; a seat not yet in `sides` is minted on its first run.
  //
  // Resolves to THIS run's outcome — `{ status: 'ready', deck, commanders,
  // commanderName }`, `{ status: 'error', error }`, `{ status: 'fixing' }`
  // (the fix-names modal is up) or `{ status: 'stale' }` (a newer run for
  // the seat superseded it) — so a caller that must wait on its own run (the
  // programmatic seat entry below) never reads another run's record out of
  // `sides`. `interactive: false` is for a seat nobody is at: names that do
  // not match become the slot's error instead of the modal.
  //
  // 0.97.0 — a list may say who leads it (a `*CMDR*` tag, a "Commander"
  // header or category); `resolveDecklist` puts those cards first in
  // `commanders`, whatever the rules say of them, so a Rule 0 deck's
  // planeswalker is seated rather than the first legend in the ninety-nine.
  // A name list (the fix path) has lost its tags, so it carries the
  // declaration in `declared`. Still no legality check here: the home screen
  // has never had one, and seats what the list says.
  const runRef = useRef({});
  const resolve = useCallback(async (side, source, name, { interactive = true, declared = [] } = {}) => {
    const run = (runRef.current[side] = (runRef.current[side] || 0) + 1);
    setSides(prev => ({
      ...prev,
      [side]: {
        ...(prev[side] || freshSide('', '')),
        ...(name ? { name } : {}),
        ...(typeof source === 'string' ? { text: source } : {}),
        status: 'loading', progress: 0, currentCard: '', error: '',
        deck: [], commanders: [], commanderName: '', backgroundName: ''
      }
    }));

    const result = await resolveDecklist(source, (percent, cardName) => {
      if (runRef.current[side] !== run) return;
      patch(side, { progress: percent, currentCard: cardName });
    }, { declared });
    if (runRef.current[side] !== run) return { status: 'stale' };

    if (result.status === 'ok') {
      const commanderName = seatedCommanderName(result);
      const ready = {
        status: 'ready',
        deck: result.deck,
        commanders: result.commanders,
        commanderName,
        // EDHREC cluster 550 — a list that names two commanders that pair
        // (a Background or a partner) seats both, at any seat.
        backgroundName: (side === 'player' ? takeHandedBackground(result.deck, commanderName) : '') || seatedSecondName(result),
        error: ''
      };
      patch(side, ready);
      return ready;
    }
    if (result.status === 'fix' && interactive) {
      patch(side, { status: 'fixing' });
      setFix({ side, names: result.names, declared: result.declared || [], unresolved: result.unresolved });
      return { status: 'fixing' };
    }
    const error = result.status === 'fix'
      ? `Some card names could not be matched: ${result.unresolved.map(u => u.original).join(', ')}`
      : result.error;
    patch(side, { status: 'error', error });
    return { status: 'error', error };
  }, []);

  // Resolve whatever every seat starts on, so the commander pickers are
  // populated and Start is live without the player touching anything.
  // Scryfall results are cached in localStorage, so this is instant after the
  // first run.
  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    const start = sidesRef.current;
    Object.keys(start).forEach(id => { resolve(id, start[id].text); });
  }, [resolve]);

  const handlePick = ({ name, text }) => {
    const side = deckBoxSide;
    setDeckBoxSide(null);
    touched(side);
    resolve(side, text, name);
  };

  const handleApplyFixes = () => {
    const { side, names, declared, unresolved } = fix;
    setFix(null);
    // The declaration takes the same corrections as the list (0.97.0), so
    // the corrected name is the one that leads.
    resolve(side, applyFixes(names, unresolved), undefined, { declared: fixDeclared(declared, unresolved) });
  };

  const handleCancelFixes = () => {
    const side = fix.side;
    setFix(null);
    patch(side, { status: 'error', error: 'Some card names could not be matched. Fix them or pick another deck.' });
  };

  // Every SEATED id resolved — at two seats, "both sides ready" as before.
  const ready = Object.keys(sides).every(id => sides[id].status === 'ready');

  // ------------------------------------------------------------ the table
  // The chairs' bookkeeping (5B). `sides`, `life` and `personas` hold exactly
  // the seated ids, so `ready` stays "every seated id resolved" and a chair
  // that left never blocks Start behind "Preparing decks…".
  const dropSeats = (ids) => {
    if (!ids.length) return;
    // Drop the runs still in flight first — an arrival for a seat no longer
    // in `sides` would mint a half record.
    ids.forEach(id => { runRef.current[id] = (runRef.current[id] || 0) + 1; editedRef.current.delete(id); });
    const omit = (o) => { const n = { ...o }; ids.forEach(id => { delete n[id]; }); return n; };
    setSides(omit);
    setLife(omit);
    setPersonas(omit);
    setDeckBoxSide(prev => (ids.includes(prev) ? null : prev));
    setFix(prev => (prev && ids.includes(prev.side) ? null : prev));
  };

  // A chair joins with what it remembers, else a free persona and a preset
  // nobody shows. `taken` (persona ids) and `usedTexts` (decklists) are the
  // table so far; both gain this chair's picks, so a click that adds two
  // chairs seats two personas and two decks.
  const addSeat = (id, taken, usedTexts) => {
    const want = remembered(personaKey(id), '');
    const persona = want && !taken.has(want) && (knownPersona(want) || !libraryLoaded) ? want : firstFreePersona(roster, taken);
    const key = defaultPresetFor(id, usedTexts);
    const text = remembered(deckKey(id), '') || PRESETS[key].decklist;
    const name = remembered(deckNameKey(id), '') || PRESETS[key].commander;
    taken.add(persona);
    usedTexts.add(text);
    setPersonas(prev => ({ ...prev, [id]: persona }));
    setLife(prev => ({ ...prev, [id]: rememberedLife(id) }));
    resolve(id, text, name);
  };

  const seatedPersonas = (except = null) => new Set([
    ...Object.entries(personas).filter(([k]) => k !== except).map(([, v]) => v),
    ...(seatAi && except !== 'player' ? [seatPersonaId] : [])
  ]);

  const setPodSize = (n) => {
    setStartError('');
    if (n === podSize) return;
    const ids = SEAT_IDS.slice(0, n);
    if (n < podSize) {
      dropSeats(order.filter(id => !ids.includes(id)));
      setOrder(order.filter(id => ids.includes(id)));
      return;
    }
    const added = ids.filter(id => !order.includes(id));
    const taken = seatedPersonas();
    const usedTexts = new Set(Object.values(sidesRef.current).map(rec => rec.text));
    added.forEach(id => { addSeat(id, taken, usedTexts); });
    setOrder([...order, ...added]);
    // A duel lets the persona in your chair also play the opponent's (the
    // 0.8.0 two-AI table); a pod refuses it. The chair keeps its persona,
    // yours takes the first free one — the seat-AI toggle's own rule.
    if (seatAi && personas.ai === seatPersonaId) setSeatPersonaId(firstFreePersona(roster, taken));
  };

  // A chair leaves and the later chairs move down one id (ai3 → ai2), so the
  // seated ids are always the first N of SEAT_IDS — the configuration the
  // engine is driven in. Records move with their chair; a deck still
  // resolving under the old id resolves again under the new one.
  const removeSeat = (id) => {
    if (id === 'player' || id === 'ai' || podSize <= 2) return;
    const remaining = order.filter(x => x !== id);
    const opponents = remaining.filter(x => x !== 'player').sort((a, b) => SEAT_IDS.indexOf(a) - SEAT_IDS.indexOf(b));
    const rename = Object.fromEntries(opponents.map((old, i) => [old, SEAT_IDS[i + 1]]));
    const moved = Object.entries(rename).filter(([a, b]) => a !== b);
    const rekey = (o) => {
      const n = { ...o };
      delete n[id];
      moved.forEach(([a]) => { delete n[a]; });
      moved.forEach(([a, b]) => { if (a in o) n[b] = o[a]; });
      return n;
    };
    // Models follow the remaining opponent when chair IDs compact.
    try { setSeatModels(saveSeatAiOverrides(rekey(seatModels))); }
    catch (error) { setStartError(error.message); return; }
    // Every run in flight for a chair that moves or leaves is dropped; a
    // moved chair whose deck was not ready resolves again below.
    [id, ...moved.flatMap(([a, b]) => [a, b])].forEach(x => { runRef.current[x] = (runRef.current[x] || 0) + 1; });
    const before = sidesRef.current;
    const edited = new Set([...editedRef.current].filter(x => x !== id).map(x => rename[x] || x));
    editedRef.current = edited;
    setSides(rekey);
    setLife(rekey);
    setPersonas(rekey);
    setOrder(remaining.map(x => rename[x] || x));
    setDeckBoxSide(null);
    setFix(null);
    setStartError('');
    moved.forEach(([a, b]) => {
      const rec = before[a];
      if (rec && rec.status !== 'ready') resolve(b, rec.text, rec.name);
    });
  };

  // Drag a card onto another to move it there in the turn order.
  const [dragId, setDragId] = useState(null);
  const [dropId, setDropId] = useState(null);
  const handleDrop = (target) => {
    const from = dragId;
    setDragId(null);
    setDropId(null);
    if (!from || from === target || !order.includes(from) || !order.includes(target)) return;
    const next = order.filter(x => x !== from);
    next.splice(next.indexOf(target), 0, from);
    setOrder(next);
    setStartError('');
  };

  // ------------------------------------------------------------- presets
  // Each preset is a whole table; `applyTable` seats it — chairs join or
  // leave, a deck that differs from the one shown resolves again, the rest
  // is left alone. A seat the owner edited is replaced only after asking.
  const applyTable = (table, label) => {
    const ids = table.order;
    const changed = ids.filter(id => {
      const rec = sidesRef.current[id];
      return !rec || rec.text !== table.decks[id].text || (id !== 'player' && personas[id] !== table.personas[id]) || life[id] !== table.life[id];
    });
    const dropped = order.filter(id => !ids.includes(id));
    const edited = [...changed, ...dropped].filter(id => editedRef.current.has(id));
    if (edited.length && !window.confirm(`${label}: this replaces ${edited.length === 1 ? 'a seat' : `${edited.length} seats`} you set up by hand. Go ahead?`)) return;
    dropSeats(dropped);
    editedRef.current = new Set();
    setStartError('');
    setOrder(ids);
    setPersonas(table.personas);
    setLife(table.life);
    setRollFirst(!!table.rollFirst);
    if (table.rollDuel !== undefined) setRollDuel(table.rollDuel);
    ids.forEach(id => {
      const rec = sidesRef.current[id];
      if (!rec || rec.text !== table.decks[id].text || rec.status === 'error') resolve(id, table.decks[id].text, table.decks[id].name);
    });
  };

  const presetLastTable = () => applyTable(rememberedTable(roster, { libraryLoaded, seatAi: { on: seatAi, id: seatPersonaId } }), 'Last table');

  // Four of the five precons, one per chair, the first three personas free
  // of the one playing your chair — jace, liliana, chandra when the chair is
  // yours. (Hard-coding those three seated the seat-AI's persona twice and
  // Start refused: the 0.10.0 fix pass.)
  const presetPrecon = () => {
    const ids = SEAT_IDS.slice(0, MAX_SEATS);
    const keys = PRECON_KEYS.slice(0, MAX_SEATS);
    const reserved = reservedPersona(MAX_SEATS, seatAi, seatPersonaId);
    const taken = new Set(reserved ? [reserved] : []);
    const seated = {};
    ids.filter(id => id !== 'player').forEach(id => { seated[id] = firstFreePersona(roster, taken); taken.add(seated[id]); });
    const table = {
      order: ids,
      personas: seated,
      decks: Object.fromEntries(ids.map((id, i) => [id, { name: PRESETS[keys[i]].commander, text: PRESETS[keys[i]].decklist }])),
      life: Object.fromEntries(ids.map(id => [id, 40])),
      rollFirst
    };
    applyTable(table, 'Precon pod');
  };

  // The current chairs, shuffled: distinct random personas for the opponents,
  // distinct random presets for every seat, a random turn order (a duel has no
  // order to shuffle: its own roll for first decides).
  const presetShuffle = () => {
    const ids = SEAT_IDS.slice(0, podSize);
    const pool = roster.map(o => o.id).filter(id => !(seatAi && id === seatPersonaId));
    const chosen = {};
    ids.filter(id => id !== 'player').forEach(id => {
      const free = pool.filter(p => !Object.values(chosen).includes(p));
      chosen[id] = randomItem(free.length ? free : pool);
    });
    const keys = shuffled(PRESET_KEYS);
    const decks = Object.fromEntries(ids.map((id, i) => [id, { name: PRESETS[keys[i]].commander, text: PRESETS[keys[i]].decklist }]));
    applyTable({
      order: podSize > 2 ? shuffled(ids) : ids,
      personas: chosen,
      decks,
      life: Object.fromEntries(ids.map(id => [id, life[id] || 40])),
      rollFirst
    }, 'Shuffle the table');
  };

  // Today's defaults: you with the elves, Jace with the lands, 40 life each.
  const presetDuel = () => applyTable({
    order: SEAT_IDS.slice(0, 2),
    personas: { ai: DEFAULT_OPPONENT_ID },
    decks: {
      player: { name: PRESETS.elves.commander, text: PRESETS.elves.decklist },
      ai: { name: PRESETS.lands.commander, text: PRESETS.lands.decklist }
    },
    life: { player: 40, ai: 40 },
    rollFirst: false
  }, 'Duel');

  const handleStart = async () => {
    if (!ready) return;
    const pod = podSize > 2;
    let payload;
    if (pod) {
      // The pod through the ONE builder the programmatic entry uses (plan
      // §10.5, §0.4 M3/M5): the config `normalizePodConfig` checks, the
      // payload `podStartPayload` builds — today's legacy fields (`seats`
      // stays the object) plus `pod: { seats, firstSeat }`.
      try {
        payload = podStartPayload(normalizePodConfig({
          seats: order.map(id => ({
            id,
            kind: id === 'player' ? (seatAi ? 'ai' : 'human') : 'ai',
            personaId: id === 'player' ? (seatAi ? seatPersonaId : null) : personas[id],
            decklist: sides[id].text,
            name: sides[id].name,
            startingLife: life[id]
          })),
          firstSeat: rollFirst ? randomItem(order) : order[0]
        }), sides);
      } catch (err) {
        setStartError(String(err.message || err).replace(/^__chuckleSeatPod: /, ''));
        return;
      }
    }
    // 0.101.0 — before the first thing this writes: a no changes nothing.
    if (!await confirmStart()) return;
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
      localStorage.setItem('pod_size', String(podSize));
      if (pod) {
        localStorage.setItem('pod_order', order.join(','));
        localStorage.setItem('pod_roll_first', rollFirst ? '1' : '0');
        order.filter(id => id !== 'player' && id !== 'ai').forEach(id => {
          localStorage.setItem(deckKey(id), sides[id].text);
          localStorage.setItem(deckNameKey(id), sides[id].name);
          localStorage.setItem(lifeKey(id), String(life[id]));
          localStorage.setItem(personaKey(id), personas[id]);
        });
      } else localStorage.setItem('duel_roll_first', rollDuel ? '1' : '0');
    } catch { /* storage full */ }

    // The deck box fills itself: every deck a match starts with lands on the
    // shelf, deduplicated by normalized text. One that cannot be kept does not
    // stop the match; the toast waits for the table's own toast host.
    const unkept = [];
    for (const id of order) {
      const name = sides[id].commanderName || sides[id].name;
      const kept = await rememberDeck({ name, decklistText: sides[id].text });
      if (kept?.ok === false) unkept.push({ name, error: kept.error });
    }
    if (unkept.length) {
      setTimeout(() => toast(`Not added to your deck box: ${unkept.map(one => one.name).join(', ')}. ${storageAdvice(unkept[0].error)}`, 'warn'), 400);
    }

    // The one builder of the setup contract (services/podSetup.js) — the
    // programmatic entry below emits the same legacy fields through it.
    // 0.101.0 — a duel's starting player is rolled here, once, as a pod's is.
    onStart(pod ? payload : startPayload({
      sides, life, opponentId, seatAi, seatPersonaId,
      firstSeat: rollDuel ? randomItem(SEAT_IDS.slice(0, 2)) : 'player'
    }));
  };

  // One start at a time: the button stays live while the question is up, and a
  // double click would ask it twice.
  const startingRef = useRef(false);
  const startOnce = async () => {
    if (startingRef.current) return;
    startingRef.current = true;
    try { await handleStart(); } finally { startingRef.current = false; }
  };

  // ---------------------------------------------- the programmatic seat entry
  // Four-seat series, step 3F (plan §10.5, §0.4 M3/M4/M5). DEV only. The
  // headless drivers seat a pod through THIS, never through the controls
  // above — the click path is exercised once by 5B's E2E, so a DOM change
  // never strands a drive, and there are no `pod_*` localStorage keys the
  // entry reads or writes (the seat cards remember theirs at Start).
  //
  //   await window.__chuckleSeatPod({
  //     seats: [{ id, kind, personaId, presetKey | decklist, name?, startingLife? }, …],
  //     firstSeat
  //   })
  //
  // The config is checked by `normalizePodConfig` (services/podSetup.js).
  // Every seat's deck resolves through the ONE `resolve` path, and the entry
  // waits on ITS OWN runs' outcomes — never on whatever record `sides` holds
  // for an id (a remembered deck that failed at boot, an earlier pod's
  // failure) — then calls `onStart` with `podStartPayload`: today's legacy
  // fields (`seats` STAYS the two-seat OBJECT the engine's `normalizeSeats`
  // and the greeting read; `opponentId` is the `ai` seat's persona) PLUS
  // `pod: { seats: [{ id, kind, personaId, deck, commander, startingLife }],
  // firstSeat }` — the payload `initializeGameFromSeats` takes (App passes it
  // through; Tabletop reads it from 3A on). Resolves to `{ ok, seats: [ids],
  // firstSeat }` once the match has started; rejects with the first seat's
  // error when a deck does not resolve (no fix-names modal for a seat nobody
  // is at), or when the config is wrong. A rejected pod puts the screen back
  // as it was: its extra seats leave `sides` (a stale `ai2` record would
  // keep Start disabled behind "Preparing decks…"), its runs still in flight
  // are dropped, and the seats on screen re-resolve the decks they showed
  // before — so the entry can be called again. Nothing is remembered in
  // localStorage and nothing lands in the deck box: a drive must not change
  // what the owner sees next time. One pod at a time.
  const podRef = useRef(null);
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    window.__chuckleSeatPod = async (config) => {
      if (podRef.current) throw new Error('__chuckleSeatPod: a pod is already being seated');
      const pod = normalizePodConfig(config);
      podRef.current = pod;
      const ids = pod.seats.map(s => s.id);
      const before = sidesRef.current;
      // A fix-names modal open for a seat the pod re-resolves would apply its
      // corrections onto the pod's deck.
      setFix(prev => (prev && ids.includes(prev.side) ? null : prev));
      try {
        const resolved = Object.fromEntries(await Promise.all(pod.seats.map(async (s) => {
          const outcome = await resolve(s.id, s.decklist, s.name, { interactive: false });
          if (outcome.status !== 'ready') {
            const why = outcome.status === 'stale' ? 'another deck was picked for this seat meanwhile' : outcome.error;
            throw new Error(`__chuckleSeatPod: seat ${s.id}: ${why}`);
          }
          return [s.id, {...outcome,
            ...(s.commanderName ? {commanderName:s.commanderName} : {}),
            ...(s.backgroundName ? {backgroundName:s.backgroundName} : {})}];
        })));
        onStartRef.current(podStartPayload(pod, resolved));
        return { ok: true, seats: ids, firstSeat: pod.firstSeat };
      } catch (err) {
        // Drop the runs still in flight first (an arrival for a seat that is
        // no longer in `sides` would mint a half record), then the extra
        // seats, then re-resolve the seats on screen from what they showed
        // before.
        ids.forEach(id => { runRef.current[id] = (runRef.current[id] || 0) + 1; });
        setSides(prev => {
          const next = { ...prev };
          ids.forEach(id => { if (!(id in before)) delete next[id]; });
          return next;
        });
        ids.filter(id => id in before).forEach(id => { resolve(id, before[id].text, before[id].name); });
        throw err;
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
    const next = allOpponents();
    setRoster(next);
    // Your chair's AI falls back to its default (in a pod, to one no chair
    // holds); every chair that had the persona is reseated by the rule the
    // library load uses — at a duel the `ai` chair takes the default
    // opponent, exactly as it did before the seat cards.
    let seatPid = seatPersonaId;
    if (seatPersonaId === id) {
      seatPid = seatAiFallback(podSize, next, new Set(Object.values(personas).filter(v => v !== id)));
      setSeatPersonaId(seatPid);
    }
    setPersonas(prev => reseatUnknown(prev, next, reservedPersona(podSize, seatAi, seatPid)));
  };

  // The resume banner's copy: today's two-seat line, or — for a saved pod —
  // the turn, whose it is and how many seats are still in it.
  const resumeCopy = () => {
    const turn = savedMatch.turnNumber ?? '?';
    if (seatsOf(savedMatch).length <= 2) return ` — turn ${turn}, ${savedMatch.activePlayer === 'ai' ? "opponent's" : 'your'} turn.`;
    const active = savedMatch.activePlayer;
    const whose = seatIsHuman(savedMatch, active) ? 'your turn' : `${getOpponent(personaIdOfSeat(savedMatch, active)).short}'s turn`;
    return ` — turn ${turn}, ${whose}, ${liveSeats(savedMatch).length} seats left.`;
  };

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

  const chip = (active, accent = '#c084fc') => ({
    display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer',
    padding: '5px 11px', borderRadius: '50px', fontSize: '0.68rem', fontWeight: 800, fontFamily: 'Outfit',
    letterSpacing: '0.02em',
    border: `1px solid ${active ? `${accent}99` : 'rgba(255,255,255,0.08)'}`,
    background: active ? `${accent}1f` : 'rgba(255,255,255,0.02)',
    color: active ? accent : 'var(--text-secondary)',
    transition: 'all 0.18s ease'
  });
  const stripLabel = {
    fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)'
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
        {/* 0.25.0 — in the desktop build the version is also the manual
            "check for updates" (the answer appears in the update strip). */}
        {updatesSupported()
          ? <button id="btn-check-updates" type="button" title="Check for updates" onClick={() => checkForUpdates({ manual: true })} style={{
            fontSize: '0.6rem', color: 'var(--text-subtle)', fontWeight: 700, alignSelf: 'flex-end', marginBottom: '4px',
            background: 'none', border: 'none', padding: 0, cursor: 'pointer', textDecoration: 'underline dotted'
          }}>{VERSION_LABEL}</button>
          : <span style={{ fontSize: '0.6rem', color: 'var(--text-subtle)', fontWeight: 700, alignSelf: 'flex-end', marginBottom: '4px' }}>
            {VERSION_LABEL}
          </span>}
        {/* The tagline. "Playtest harness", deliberately — this is a deck
            TESTING tool in the way Moxfield's playtester is, not a game
            product, and no WotC format name belongs in the branding. */}
        <span style={{
          fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700,
          letterSpacing: '0.06em', textTransform: 'uppercase',
          borderLeft: '1px solid rgba(255,255,255,0.12)', paddingLeft: '12px'
        }}>
          AI-Powered Playtest Harness
        </span>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '9px' }}>
          {/* 0.96.0 — the way into Brew Night: the one accented button in the
              header, so the new mode costs the home screen no height. */}
          <button onClick={onOpenHangout} className="btn-premium" data-cm-open-hangout
            title="Open packs and build a deck with planeswalkers" style={{ padding: '5px 12px', fontSize: '0.68rem', gap: '5px' }}>
            <Lamp size={12} />
            Brew Night
          </button>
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
          <button onClick={onOpenPreferences} className="btn-secondary" style={{ padding: '5px 12px', fontSize: '0.68rem' }}>Appearance &amp; profile</button>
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

      <UpdateNotice checkOnStart={updateCheckOnStart} />

      {/* ------------------------------------------------------------ body */}
      <main style={{
        flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column',
        gap: '12px', padding: '14px 24px'
      }}>
        <SavedDataNotice />
        {savedMatchProblem && (
          <WarningStrip data-cm-saved-match-problem="" action={<>
            {savedMatchProblem.retry && <button onClick={onRetrySavedMatch} className="btn-secondary" style={{ padding: '7px 13px', fontSize: '0.73rem' }}>
              Try again
            </button>}
            <button onClick={onDiscardMatch} className="btn-secondary" style={{ padding: '7px 13px', fontSize: '0.73rem' }}>
              Discard
            </button>
          </>}>
            <strong style={{ fontWeight: 800 }}>{savedMatchProblem.title}</strong>
            <span style={{ color: 'var(--text-secondary)' }}> — {savedMatchProblem.text}</span>
          </WarningStrip>
        )}
        {savedMatch && (
          <div style={{
            flexShrink: 0, display: 'flex', alignItems: 'center', gap: '12px',
            padding: '10px 16px', borderRadius: '12px',
            background: 'rgba(139, 92, 246, 0.09)', border: '1px solid rgba(139, 92, 246, 0.28)'
          }}>
            <RotateCcw size={16} style={{ color: '#c084fc', flexShrink: 0 }} />
            <span style={{ fontSize: '0.8rem', color: 'var(--text-primary)', flex: 1 }}>
              <strong style={{ fontWeight: 800 }}>Match in progress</strong>
              <span style={{ color: 'var(--text-secondary)' }}>
                {resumeCopy()}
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

        {/* ------------------------------------------------------ the table
            5B — the pod-size control, the presets and (in a pod) roll for
            first (0.101.0: at every size). The ONE root this step adds to the
            two-seat screen: the panels below it stay today's, byte for byte. */}
        <div
          data-cm-pod-strip=""
          style={{
            flexShrink: 0, display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
            padding: '8px 14px', borderRadius: '14px',
            background: 'rgba(13, 9, 21, 0.4)', border: '1px solid rgba(255,255,255,0.05)'
          }}
        >
          <Users size={14} style={{ color: '#c084fc', flexShrink: 0 }} />
          <span style={stripLabel}>Seats</span>
          <div role="group" aria-label="Seats at the table" style={{ display: 'flex', gap: '4px' }}>
            {[2, 3, 4].map(n => (
              <button
                key={n}
                data-cm-pod-size={n}
                aria-pressed={n === podSize}
                onClick={() => setPodSize(n)}
                title={n === 2 ? 'A duel — you and one opponent' : `A pod of ${n}`}
                style={{ ...chip(n === podSize), minWidth: '34px', justifyContent: 'center' }}
              >
                {n}
              </button>
            ))}
          </div>

          <span style={{ width: '1px', height: '18px', background: 'rgba(255,255,255,0.08)', margin: '0 2px' }} />
          <span style={stripLabel}>Presets</span>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            <button data-cm-preset="last" onClick={presetLastTable} title="The table as it was last started" style={chip(false)}>
              <History size={11} /> Last table
            </button>
            <button data-cm-preset="precon" onClick={presetPrecon} title="Four seats, four precons, one per persona" style={chip(false)}>
              <Layers size={11} /> Precon pod
            </button>
            <button data-cm-preset="shuffle" onClick={presetShuffle} title="Random personas, random decks, random order" style={chip(false)}>
              <Shuffle size={11} /> Shuffle the table
            </button>
            <button data-cm-preset="duel" onClick={presetDuel} title="Today's defaults: you and Jace" style={chip(false)}>
              <Swords size={11} /> Duel
            </button>
          </div>

          <span style={{ width: '1px', height: '18px', background: 'rgba(255,255,255,0.08)', margin: '0 2px' }} />
          <button
            data-cm-roll-first=""
            aria-pressed={rolling}
            onClick={() => { (podSize > 2 ? setRollFirst : setRollDuel)(v => !v); setStartError(''); }}
            title={rolling ? 'Who goes first is rolled when the match starts' : podSize > 2 ? 'The first card in the row goes first' : 'Your seat goes first'}
            style={chip(rolling, '#fbbf24')}
          >
            <Dices size={12} /> Roll for first
          </button>
          <span data-cm-first-note="" style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600, marginLeft: 'auto' }}>
            {firstNote}
          </span>
        </div>

        {podSize === 2 ? (
          <div style={{
            flex: 1, minHeight: 0, display: 'grid',
            gridTemplateColumns: 'minmax(280px, 0.85fr) minmax(420px, 1.15fr)', gap: '16px'
          }}>
            {/* ------------------------------------------------------ you */}
            <section style={panel}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <img src={playerProfile.portrait || playerAvatar} alt={playerProfile.name || 'You'} style={{
                  width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover',
                  border: '1.5px solid rgba(56, 189, 248, 0.5)', boxShadow: '0 0 14px rgba(56,189,248,0.2)'
                }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.95rem', fontWeight: 900, color: 'var(--text-heading)', fontFamily: 'Outfit', letterSpacing: '-0.01em' }}>
                    {playerProfile.name || 'You'}
                  </div>
                  <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {playerProfile.title || 'the deck you’ll be playing'}
                  </div>
                </div>
                <LifeInput value={life.player} onChange={v => { touched('player'); setLife(prev => ({ ...prev, player: v })); }} />
              </div>

              <DeckSlot
                side="player"
                s={sides.player}
                accent="#38bdf8"
                judge={judge}
                onOpenDeckBox={() => setDeckBoxSide('player')}
                onRetry={() => resolve('player', sides.player.text)}
                onCommanderChange={name => { touched('player'); patch('player', { commanderName: name, backgroundName: '' }); }}
                onBackgroundChange={name => { touched('player'); patch('player', { backgroundName: name }); }}
              />

              <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {/* 0.8.0 S2 — hand your seat to an AI: the two-AI table, for
                    watching a deck play itself and for testing without playing. */}
                <SeatAiToggle
                  on={seatAi}
                  onToggle={() => setSeatAi(v => !v)}
                  persona={seatPersona}
                  personaId={seatPersonaId}
                  onPersonaChange={setSeatPersonaId}
                  roster={roster}
                />
                {seatAi && modelButton('player', seatPersona.name)}
                <SandboxToggle on={sandboxMode} onToggle={onToggleSandbox} />
              </div>
            </section>

            {/* ------------------------------------------------- opponent */}
            <section style={{ ...panel, borderColor: `${opponent.accent}26` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Sparkles size={15} style={{ color: opponent.accent }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.95rem', fontWeight: 900, color: 'var(--text-heading)', fontFamily: 'Outfit', letterSpacing: '-0.01em' }}>
                    Your opponent
                  </div>
                  <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    the planeswalker the AI plays as
                  </div>
                </div>
                <LifeInput value={life.ai} onChange={v => { touched('ai'); setLife(prev => ({ ...prev, ai: v })); }} />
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
                      onClick={() => { touched('ai'); setOpponentId(o.id); }}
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
                        color: active ? o.accent : 'var(--text-muted)', letterSpacing: '0.01em'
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
                            borderRadius: '50%', background: 'rgba(0,0,0,0.6)', color: 'var(--text-soft)',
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
                    border: '1px dashed rgba(148,163,184,0.3)', background: 'rgba(255,255,255,0.012)', color: 'var(--text-muted)'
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
                    <span style={{ fontSize: '1.02rem', fontWeight: 900, color: 'var(--text-heading)', fontFamily: 'Outfit', letterSpacing: '-0.02em' }}>
                      {opponent.name}
                    </span>
                    <span style={{ fontSize: '0.66rem', fontWeight: 700, color: opponent.accent, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                      {opponent.style}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '2px', lineHeight: 1.4 }}>
                    {opponent.tagline}
                  </div>
                </div>
              </div>

              {modelButton('ai', opponent.name)}
              <DeckSlot
                side="ai"
                s={sides.ai}
                accent={opponent.accent}
                judge={judge}
                onOpenDeckBox={() => setDeckBoxSide('ai')}
                onRetry={() => resolve('ai', sides.ai.text)}
                onCommanderChange={name => { touched('ai'); patch('ai', { commanderName: name, backgroundName: '' }); }}
                onBackgroundChange={name => { touched('ai'); patch('ai', { backgroundName: name }); }}
              />
            </section>
          </div>
        ) : (
          /* ------------------------------------------------ the seat cards
             A pod: one card per seat in turn order, the "add a seat" tile
             after the last while a chair is free. */
          <div
            data-cm-seat-row=""
            style={{
              flex: 1, minHeight: 0, display: 'grid',
              gridTemplateColumns: `repeat(${podSize}, minmax(0, 1fr))${podSize < MAX_SEATS ? ' 84px' : ''}`, gap: '12px'
            }}
          >
            {order.map((id, i) => {
              const you = id === 'player';
              const persona = you ? null : getOpponent(personas[id]);
              return (
                <SeatCard
                  key={id}
                  seatId={id}
                  variant={you ? 'you' : 'opponent'}
                  playerProfile={playerProfile}
                  modelControl={(!you || seatAi) ? modelButton(id, you ? seatPersona.name : persona.name) : null}
                  index={i}
                  first={i === 0}
                  rolling={rollFirst}
                  s={sides[id] || freshSide('', '')}
                  accent={you ? '#38bdf8' : persona.accent}
                  judge={judge}
                  onOpenDeckBox={() => setDeckBoxSide(id)}
                  onRetry={() => resolve(id, sides[id].text)}
                  onCommanderChange={name => { touched(id); patch(id, { commanderName: name, backgroundName: '' }); }}
                onBackgroundChange={name => { touched(id); patch(id, { backgroundName: name }); }}
                  life={life[id]}
                  onLifeChange={v => { touched(id); setLife(prev => ({ ...prev, [id]: v })); }}
                  persona={persona}
                  roster={roster}
                  seatedElsewhere={seatedPersonas(id)}
                  onPersonaChange={pid => { touched(id); setPersonas(prev => ({ ...prev, [id]: pid })); }}
                  onEditPersona={setEditing}
                  onNewPersona={() => setEditing({})}
                  onRemove={id === 'ai' ? null : () => removeSeat(id)}
                  seatAi={seatAi}
                  onToggleSeatAi={() => {
                    setStartError('');
                    setSeatAi(v => {
                      // Switching the chair to an AI whose persona is seated
                      // elsewhere takes the first free one instead.
                      if (!v && Object.values(personas).includes(seatPersonaId)) {
                        setSeatPersonaId(firstFreePersona(roster, new Set(Object.values(personas))));
                      }
                      return !v;
                    });
                  }}
                  seatPersona={seatPersona}
                  seatPersonaId={seatPersonaId}
                  onSeatPersonaChange={pid => { setStartError(''); setSeatPersonaId(pid); }}
                  sandboxMode={sandboxMode}
                  onToggleSandbox={onToggleSandbox}
                  dragging={dragId === id}
                  dropTarget={dropId === id && dragId !== id}
                  onDragStart={setDragId}
                  onDragOver={setDropId}
                  onDrop={handleDrop}
                  onDragEnd={() => { setDragId(null); setDropId(null); }}
                />
              );
            })}
            {podSize < MAX_SEATS && (
              <button
                data-cm-seat-add=""
                onClick={() => setPodSize(podSize + 1)}
                title={`Add a ${ORDINAL_WORD[podSize]} seat`}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px',
                  borderRadius: '18px', cursor: 'pointer', minHeight: 0,
                  border: '1px dashed rgba(148,163,184,0.3)', background: 'rgba(255,255,255,0.012)', color: 'var(--text-muted)'
                }}
              >
                <Plus size={18} />
                <span style={{ fontSize: '0.62rem', fontWeight: 800, fontFamily: 'Outfit', textAlign: 'center', lineHeight: 1.3 }}>
                  Add a<br />seat
                </span>
              </button>
            )}
          </div>
        )}
      </main>

      {/* ---------------------------------------------------------- footer */}
      <footer style={{
        flexShrink: 0, display: 'flex', alignItems: 'center', gap: '16px',
        padding: '12px 24px', borderTop: '1px solid rgba(255,255,255,0.05)'
      }}>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
          {ready
            ? order.map((id, i) => (
              // Fragments, never wrappers: at two seats this is today's text
              // and its two <strong>s, byte for byte.
              id === 'player'
                ? <Fragment key={id}>{i > 0 ? ' · ' : ''}{seatAi ? `${seatPersona.short} plays your seat and leads ` : 'You lead '}<strong style={{ color: '#38bdf8' }}>{sides.player.commanderName || sides.player.name}</strong></Fragment>
                : <Fragment key={id}>{i > 0 ? ' · ' : ''}{getOpponent(personas[id]).short} leads <strong style={{ color: getOpponent(personas[id]).accent }}>{sides[id].commanderName || sides[id].name}</strong></Fragment>
            ))
            : 'Preparing decks…'}
        </span>
        {startError && (
          <span data-cm-start-error="" style={{ fontSize: '0.72rem', color: '#fda4af', fontWeight: 600 }}>
            {startError}
          </span>
        )}
        <button
          onClick={startOnce}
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
        <DeckBoxModal
          seatId={deckBoxSide}
          persona={podSize > 2 && deckBoxSide !== 'player' ? getOpponent(personas[deckBoxSide]) : null}
          onClose={() => setDeckBoxSide(null)}
          onPick={handlePick}
        />
      )}
      {modelSeat && <SeatAiModelDialog key={modelSeat.id} seat={modelSeat.id} name={modelSeat.name}
        defaults={aiConfig} override={seatModels[modelSeat.id]} onClose={() => setModelSeat(null)}
        onSave={value => setSeatModels(saveSeatAiOverrides({ ...seatModels, [modelSeat.id]: value }))} />}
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
          seatId={fix.side}
          persona={podSize > 2 && fix.side !== 'player' && personas[fix.side] ? getOpponent(personas[fix.side]) : null}
          unresolved={fix.unresolved}
          onChange={unresolved => setFix(prev => ({ ...prev, unresolved }))}
          onApply={handleApplyFixes}
          onCancel={handleCancelFixes}
        />
      )}
    </div>
  );
}
