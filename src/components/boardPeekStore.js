// 0.51.0 — the board peek's state: which choice overlays are open, and
// whether the player is looking past them at the battlefield.
//
// Reported: a choice dialog covers the whole table — "which permanent",
// "which land", "which defender" had to be answered without seeing the
// board, and most of these questions have no Cancel to step back with. So
// every choice overlay renders through ChoiceOverlay.jsx, which registers
// here, and one BoardPeek.jsx (mounted once by Tabletop) offers "View
// battlefield": every open overlay hides — still mounted, its picks, typed
// text and scroll kept — until the player comes back.
//
// UI-only, module-level (exactly one table is mounted at a time), read
// through useSyncExternalStore. No game state, prompt slot or seat field.
// Plain .js, so react-refresh never applies.

const listeners = new Set();
let overlays = [];          // [{ token, label, marks, marksKey, z }] in mount order
let hosts = 0;
let peeking = false;
let mode = null;            // 'toggle' | 'hold' while peeking
let interrupted = false;    // the last peek was ended by a question that opened during it

// Marks are the candidates the top overlay chooses among (rings on the board)
// and the ones already picked; compared by this key, so a modal that builds a
// fresh object every render does not churn the store.
export const marksKeyOf = (m) => (m ? `${(m.candidates || []).join(',')}|${(m.picked || []).join(',')}` : '');

// The overlay the player is answering: the highest layer, ties to the last mounted.
const top = () => overlays.reduce((best, o) => (!best || o.z >= best.z ? o : best), null);
const build = () => {
  const t = top();
  return Object.freeze({
    open: overlays.length > 0, host: hosts > 0, peeking, mode,
    label: t?.label ?? null, marks: t?.marks ?? null, topZ: t?.z ?? 0,
    // 0.51.0 — the registered overlays (ChoiceOverlay hides only once it is
    // one of them) and why the last peek ended.
    tokens: Object.freeze(overlays.map(o => o.token)), interrupted
  });
};
let snapshot = build();
const emit = () => { snapshot = build(); listeners.forEach(f => f()); };
const stop = () => { peeking = false; mode = null; };

export const subscribeBoardPeek = (f) => { listeners.add(f); return () => { listeners.delete(f); }; };
// Cached: the same frozen object until something changes.
export const boardPeekSnapshot = () => snapshot;

export function registerChoiceOverlay(token, { label = null, marks = null, z = 0 } = {}) {
  overlays = [...overlays.filter(o => o.token !== token), { token, label, marks, marksKey: marksKeyOf(marks), z }];
  // A question that just appeared is shown, never mounted hidden behind a
  // peek. 0.51.0 — and the peek it ends says so: focus then belongs to that
  // question, not to the element of the one it now covers.
  if (peeking) interrupted = true;
  stop();
  emit();
}

export function updateChoiceOverlay(token, { label = null, marks = null, z = 0 } = {}) {
  const cur = overlays.find(o => o.token === token);
  if (!cur) return;
  const marksKey = marksKeyOf(marks);
  if (cur.label === label && cur.marksKey === marksKey && cur.z === z) return;
  // The marks reference is kept until its key changes, so effects may depend on it.
  overlays = overlays.map(o => (o !== cur ? o : { ...o, label, z, ...(o.marksKey === marksKey ? {} : { marks, marksKey }) }));
  emit();
}

export function unregisterChoiceOverlay(token) {
  const next = overlays.filter(o => o.token !== token);
  if (next.length === overlays.length) return;
  overlays = next;
  if (!overlays.length) stop();   // the question was answered (or auto-answered) mid-peek
  emit();
}

// BoardPeek's presence: without a host nothing can end a peek, so none starts.
export function registerBoardPeekHost() {
  hosts += 1;
  emit();
  let live = true;
  return () => {
    if (!live) return;
    live = false;
    hosts -= 1;
    if (!hosts) stop();
    emit();
  };
}

export function startBoardPeek(how = 'toggle') {
  if (peeking || !overlays.length || !hosts) return false;
  peeking = true;
  interrupted = false;
  mode = how === 'hold' ? 'hold' : 'toggle';
  emit();
  return true;
}

export function setBoardPeekMode(how) {
  if (!peeking || mode === how) return;
  mode = how;
  emit();
}

export function endBoardPeek() {
  if (!peeking) return false;
  stop();
  emit();
  return true;
}

export function resetBoardPeekForTests() {
  overlays = [];
  hosts = 0;
  interrupted = false;
  stop();
  listeners.clear();
  snapshot = build();
}
