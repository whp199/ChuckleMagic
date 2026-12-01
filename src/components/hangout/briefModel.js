// src/components/hangout/briefModel.js — what the brief's bar and the brief's
// deal say, worked out as plain values (0.96.0).
//
// THE PROBLEM THIS SOLVES. A brief is shown twice — as three cards dealt on
// the table before the night starts, and as a row of chips in the header for
// the rest of it — and both are small: a chip has room for a label and five
// or six characters of state. The room's own account of a rule
// (`chipFor`) is a whole sentence ("about $31.20 of $50 — $3.10 over · 2
// cards with no price"), which is right for a tooltip and far too long for a
// 52-pixel bar. Cutting it down inside the component would be done by eye,
// differently for each kind, and nobody could test that "over" still reads as
// over. So the cutting is done here, once: the short form for the chip, the
// whole sentence for its tooltip, a word beside every colour.
//
// The same goes for the menu of rules. Every preset is a real rule
// (`{ kind, params }`) and its label is the room's own description of that
// rule (`CONSTRAINT_KINDS[kind].describe`) — so the menu, the chip it makes
// and the sentence the gate says when it refuses a card can never drift
// apart: there is one wording, and it lives with the rule.
//
// Pure: no React, no storage, no clock. Plain .js — helpers cannot be
// exported from a .jsx beside a component.

import { THEMES } from '../../services/cardQuery';
import { CONSTRAINT_KINDS, CONSTRAINT_LIMITS, DEFAULT_GOALS, PROBE_FLOOR } from '../../services/hangoutConstraints';
import { openOffers } from '../../services/hangoutRoom';

const listOf = (value) => (Array.isArray(value) ? value : []);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** The three parts of a brief, in the order they are dealt, with what each is for. */
export const BRIEF_FAMILIES = Object.freeze([
  Object.freeze({ key: 'boundary', label: 'Boundary', line: 'What the deck may not spend or touch.' }),
  Object.freeze({ key: 'theme', label: 'Theme', line: 'What the deck is about.' }),
  Object.freeze({ key: 'twist', label: 'Twist', line: 'The rule that makes it a puzzle.' })
]);

// ─── Money and counts, as the room writes them ──────────────────────────────

const grouped = (n) => Math.round(n).toLocaleString('en-US');

// Dollars for a chip: cents only where they matter — under ten dollars. The
// exact sum is in the chip's tooltip, in the room's own sentence.
const usd = (amount) => {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '$?';
  if (n >= 10 || Number.isInteger(n)) return `$${grouped(n)}`;
  return `$${n.toFixed(2)}`;
};

// A big number, honestly vague: 1,237 is "about 1,200", 163 is "about 160".
const about = (n) => {
  if (!Number.isFinite(n)) return '?';
  if (n < 100) return String(Math.round(n));
  const step = n >= 1000 ? 100 : 10;
  return `about ${grouped(Math.round(n / step) * step)}`;
};

// ─── The chips ──────────────────────────────────────────────────────────────

// The header's name for a rule. The two rules that count towards a goal
// describe themselves with it ("Zombie tribal — 25 or more"); on a chip the
// goal is the meter's job, so only the name is kept.
const chipLabel = (chip) => (chip.progress && chip.kind !== 'budget' ? String(chip.label).split(' — ')[0] : String(chip.label));

// The five or six characters of state a chip has room for.
const chipShort = (chip) => {
  if (chip.progress) {
    const { have, want } = chip.progress;
    if (chip.kind === 'budget') return have > want ? `${usd(have - want)} over` : `about ${usd(have)}`;
    return `${have} / ${want}`;
  }
  // "3 cards break it: A, B and C" → "3 break it"; "Meren is black and green
  // — outside it" → "outside it". Which cards is the tooltip's business.
  if (chip.state === 'over') return String(chip.detail).split(':')[0].split(' — ').pop().replace(/^(\d+) cards? /, '$1 ');
  return '';
};

/**
 * One rule as the header draws it: `{ kind, family, label, short, title,
 * tone, word, fill, meterTone, by }`. `tone` is the chip's `data-tone`
 * ('over' | 'short' | undefined) and `word` says the same thing aloud, so
 * neither state is a border colour alone; `fill` is 0..1 for the rules that
 * have a meter and null for the rest.
 */
export const chipView = (chip) => {
  if (!isObject(chip)) return null;
  const progress = chip.progress && Number.isFinite(chip.progress.have) && chip.progress.want > 0 ? chip.progress : null;
  const over = chip.state === 'over';
  const short = chip.state === 'short';
  const met = Boolean(progress) && chip.kind !== 'budget' && progress.have >= progress.want;
  return {
    kind: chip.kind,
    family: chip.family,
    label: chipLabel(chip),
    short: chipShort({ ...chip, progress }),
    title: `${chip.label} — ${chip.detail}`,
    tone: over ? 'over' : short ? 'short' : undefined,
    word: over ? 'broken' : short ? 'not there yet' : met ? 'met' : 'holding',
    fill: progress ? Math.min(1, Math.max(0, progress.have / progress.want)) : null,
    meterTone: over ? 'over' : met ? 'done' : undefined,
    by: chip.by ?? null
  };
};

/** Who set a rule, in words: the dealt brief, the player, or a guest by name. */
export const ruleSource = (by, personas) => {
  if (by === 'brief') return 'From the brief you shook on.';
  if (by === 'player' || !by) return 'A rule of your own.';
  const persona = personas?.[by];
  return persona ? `${persona.short || persona.name}’s idea — you took it.` : 'A guest’s idea — you took it.';
};

// Which number of a rule the player may change from its chip, and how far.
const EDITORS = Object.freeze({
  budget: { param: 'total', label: 'Whole deck, in dollars', unit: '$', step: 5, range: CONSTRAINT_LIMITS.budget },
  perCard: { param: 'max', label: 'Most for one card, in dollars', unit: '$', step: 0.5, range: CONSTRAINT_LIMITS.perCard },
  deepCuts: { param: 'minRank', label: 'Rule out the most-played…', unit: 'top', step: 100, range: CONSTRAINT_LIMITS.minRank },
  mvCap: { param: 'max', label: 'Highest mana value', unit: '', step: 1, range: CONSTRAINT_LIMITS.mvCap },
  tribe: { param: 'goal', label: 'How many the deck wants', unit: '', step: 1, range: CONSTRAINT_LIMITS.goal },
  theme: { param: 'goal', label: 'How many the deck wants', unit: '', step: 1, range: CONSTRAINT_LIMITS.goal }
});

/**
 * The number a chip's popover edits: `{ param, label, unit, step, min, max,
 * value }`, or null for a rule with no number in it (it can only be removed).
 */
export const editorOf = (chip) => {
  const editor = EDITORS[chip?.kind];
  if (!editor || !isObject(chip.params)) return null;
  const value = chip.params[editor.param];
  if (!Number.isFinite(value)) return null;
  return { param: editor.param, label: editor.label, unit: editor.unit, step: editor.step, min: editor.range[0], max: editor.range[1], value };
};

/**
 * The rule a chip becomes when its number is changed: `{ kind, params }` for
 * `controller.setRule`, or null when what was typed is not a number in range
 * (the room would clamp it; the popover would rather say so).
 */
export const ruleWith = (chip, typed) => {
  const editor = editorOf(chip);
  if (!editor) return null;
  const n = typeof typed === 'number' ? typed : Number(String(typed ?? '').replace(/[$,\s]/g, ''));
  if (!Number.isFinite(n) || n < editor.min || n > editor.max) return null;
  return { kind: chip.kind, params: { ...chip.params, [editor.param]: n } };
};

// ─── The menu of rules ──────────────────────────────────────────────────────

// A preset is worded by the room (`describe`) unless the room's wording only
// counts — "3 cards banned" names nobody — and then it is given a name of
// its own, with the cards it names as its hint.
const preset = (id, kind, params, named = null) => Object.freeze({
  id,
  kind,
  params: Object.freeze(params),
  label: named ? named.label : CONSTRAINT_KINDS[kind].describe(params),
  hint: named ? named.hint : ''
});

const PRESETS = Object.freeze({
  boundary: Object.freeze([
    preset('budget-25', 'budget', { total: 25 }),
    preset('budget-50', 'budget', { total: 50 }),
    preset('budget-100', 'budget', { total: 100 }),
    preset('per-card-1', 'perCard', { max: 1 }),
    preset('per-card-2', 'perCard', { max: 2 }),
    preset('no-training-wheels', 'banned', { names: ['Sol Ring', 'Arcane Signet', 'Command Tower'] }, {
      label: 'No training wheels', hint: 'Sol Ring, Arcane Signet and Command Tower sit this one out.'
    })
  ]),
  twist: Object.freeze([
    preset('commons-uncommons', 'rarity', { max: 'uncommon' }),
    preset('no-top-1000', 'deepCuts', { minRank: 1000 }),
    preset('engine-only', 'engineOnly', {}),
    preset('opened-only', 'opened', {}),
    preset('curve-4', 'mvCap', { max: 4 }),
    preset('odd', 'parity', { odd: true }),
    preset('even', 'parity', { odd: false })
  ])
});

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The "+ rule" menu: the three families, each with its ready-made rules.
 * A preset is `{ id, kind, params, label, hint, on }` — `on` when the room already
 * holds exactly that rule (clicking it again takes it off). The theme family
 * has no presets: a tribe is typed and a theme is chosen (`themeChoices`).
 */
export const ruleMenu = (constraints) => {
  const held = new Map(listOf(constraints).filter(isObject).map(rule => [rule.kind, rule.params]));
  const marked = (list) => list.map(one => ({ ...one, on: held.has(one.kind) && same(held.get(one.kind), one.params) }));
  return BRIEF_FAMILIES.map(family => ({ ...family, presets: marked(PRESETS[family.key] || []) }));
};

/** The themes a rule can be made of, as `{ key, label }`, in the room's own order. */
export const themeChoices = () => THEMES.map(theme => ({ key: theme.key, label: theme.label }));

/** A tribe rule from what was typed ("zombies" → zombie tribal), or null for nothing usable. */
export const tribeRule = (typed) => {
  const word = typeof typed === 'string' ? typed.trim() : '';
  if (!/^[A-Za-z][A-Za-z' -]{1,30}$/.test(word)) return null;
  return { kind: 'tribe', params: { type: word, goal: DEFAULT_GOALS.tribe } };
};

/** A theme rule for one of `themeChoices`, or null. */
export const themeRule = (key) => (THEMES.some(theme => theme.key === key)
  ? { kind: 'theme', params: { key, goal: DEFAULT_GOALS.theme } }
  : null);

// ─── A guest's proposed rule, and the exceptions ────────────────────────────

/**
 * The rules guests have put forward and the player has not answered: `{
 * offerId, by, kind, label, why }` each. They are drawn dashed, beside the
 * real chips, with a tick and a cross.
 */
export const ghostRules = (room) => openOffers(room)
  .filter(offer => offer.kind === 'rule' && isObject(offer.rule) && CONSTRAINT_KINDS[offer.rule.kind])
  .map(offer => ({
    offerId: offer.id,
    by: offer.by,
    kind: offer.rule.kind,
    label: CONSTRAINT_KINDS[offer.rule.kind].describe(offer.rule.params),
    why: typeof offer.why === 'string' ? offer.why : ''
  }));

/**
 * The cards added anyway that are still in the deck: `{ count, label, title }`
 * — "2 exceptions", and which cards, for the tooltip. null when there are none.
 */
export const exceptionsOf = (room) => {
  const held = new Set([
    room?.deck?.commanderId, room?.deck?.backgroundId, ...listOf(room?.deck?.entries).map(entry => entry?.cardId)
  ].filter(Boolean));
  const kept = listOf(room?.brief?.exceptions).filter(exception => held.has(exception?.cardId));
  if (kept.length === 0) return null;
  const said = kept.map(exception => {
    const name = room.cards?.[exception.cardId]?.name || 'A card';
    const rules = listOf(exception.kinds).map(kind => CONSTRAINT_KINDS[kind]?.label).filter(Boolean);
    return rules.length ? `${name} (${rules.join(', ').toLowerCase()})` : name;
  });
  return {
    count: kept.length,
    label: `${kept.length} exception${kept.length === 1 ? '' : 's'}`,
    title: `Added anyway: ${said.join('; ')}.`
  };
};

// ─── Rule 0 ─────────────────────────────────────────────────────────────────
//
// (0.97.0) Rule 0 is the TABLE's word, not the brief's: a switch that loosens
// the format for the player's own friends, never a rule a guest proposes or
// a deal hands out. So it is not a preset and not a family — the menu's
// families stay the three a brief is dealt in — and nothing here counts its
// cards as exceptions: a card in by Rule 0 broke no rule of the night, it
// stepped outside the format with the table's leave.

/** What the switch in the "+ rule" menu says it does, in one plain sentence. */
export const RULE_ZERO_LINE = 'Cards Commander does not allow — banned, Arena-only, from a novelty set — may join, and any card but a land may lead. '
  + 'Your table has to agree to them; colour identity, one copy of a card and a hundred cards still hold.';

const cardsWord = (n) => `${n} card${n === 1 ? '' : 's'}`;

/**
 * Rule 0 as the header draws it, from `brew.rule0` (`{ on, count, cards, ask
 * }`): `{ on, count, label, title, cards, ask, offLine }`. `label` is the
 * tag's text — "Rule 0", or "Rule 0 · 2" once cards are in by it; each card
 * is `{ cardId, name, slot, line }` with its reasons in a few words; `offLine`
 * says beforehand what switching it off will do ('' when it moves nothing),
 * because the cards step out the moment it goes off.
 */
export const ruleZeroView = (rule0) => {
  const on = rule0?.on === true;
  const cards = (on ? listOf(rule0?.cards) : []).filter(isObject).map(card => ({
    cardId: card.cardId,
    name: typeof card.name === 'string' && card.name ? card.name : 'A card',
    slot: card.slot === 'commander' || card.slot === 'background' ? card.slot : 'main',
    ...(card.slot === 'background' && card.partner === true ? { partner: true } : {}),
    line: listOf(card.shorts).filter(Boolean).join('; ')
  }));
  const count = cards.length;
  return {
    on,
    count,
    label: count ? `Rule 0 · ${count}` : 'Rule 0',
    title: count
      ? `The table plays Rule 0: ${cardsWord(count)} ${count === 1 ? 'is' : 'are'} in by its leave.`
      : 'The table plays Rule 0. Nothing in the deck needs it yet.',
    cards,
    ask: on && typeof rule0?.ask === 'string' ? rule0.ask : '',
    offLine: count ? `${cardsWord(count)} will step out to the Maybe board.` : ''
  };
};

/**
 * Where a Rule 0 card sits, in a word for the list: the commander and the
 * second commander are named, the ninety-nine are not. EDHREC cluster 550 —
 * the second seat holds a Background or (`partner`) a partner.
 */
export const seatWord = (slot, partner = false) => (slot === 'commander' ? 'Commander' : slot === 'background' ? (partner ? 'Partner' : 'Background') : '');

/**
 * Text onto the clipboard, as the app already does it
 * (`navigator.clipboard.writeText`). Resolves true when it landed and false
 * when there is no clipboard to reach or it refused — never a throw, so a
 * window without one (a test, a locked-down browser) only says "could not".
 * `clipboard` is handed in by a test; the app passes nothing.
 */
export const copyText = (text, clipboard = globalThis.navigator?.clipboard) => {
  if (typeof text !== 'string' || !text || typeof clipboard?.writeText !== 'function') return Promise.resolve(false);
  try {
    return Promise.resolve(clipboard.writeText(text)).then(() => true, () => false);
  } catch {
    return Promise.resolve(false);
  }
};

/**
 * Text handed over as a file (0.99.1), the way the app already hands over a
 * profile: a link to a blob, clicked. Electron asks where to keep it; a
 * browser drops it in Downloads. True when the hand-over was made, false
 * when there is nothing to save or no page to do it on — never a throw.
 * `doc` and `urls` are handed in by a test; the app passes nothing.
 */
export const saveTextFile = (name, text, doc = globalThis.document, urls = globalThis.URL) => {
  if (typeof text !== 'string' || !text || !name || typeof doc?.createElement !== 'function' || typeof urls?.createObjectURL !== 'function') return false;
  try {
    const url = urls.createObjectURL(new Blob([`${text}\n`], { type: 'text/plain;charset=utf-8' }));
    const link = doc.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => urls.revokeObjectURL?.(url), 0);
    return true;
  } catch {
    return false;
  }
};

// ─── Whether it can be built ────────────────────────────────────────────────

/**
 * The probe in one line: `{ tone, text }`. `tone` is 'ok' | 'tight' |
 * 'unknown' | 'busy' | 'idle' — and the sentence begins with the same word,
 * so it is never the icon alone that says which.
 */
export const probeLine = (probe) => {
  const state = probe?.state;
  if (state === 'checking') return { tone: 'busy', text: 'checking it can be built…' };
  if (state === 'ok') {
    return { tone: 'ok', text: `Buildable — ${grouped(probe.commanders)} commanders and ${about(probe.cards)} cards fit.` };
  }
  if (state === 'tight') {
    const fewLeaders = Number.isFinite(probe.commanders) && probe.commanders < PROBE_FLOOR.commanders;
    if (fewLeaders && probe.commanders === 0) return { tone: 'tight', text: 'Tight — no commander fits; deal again?' };
    if (fewLeaders && probe.commanders === 1) return { tone: 'tight', text: 'Tight — only 1 commander fits; deal again?' };
    const what = fewLeaders ? `${probe.commanders} commanders` : `${about(probe.cards)} cards`;
    return { tone: 'tight', text: `Tight — only ${what} fit; deal again?` };
  }
  if (state === 'unknown') return { tone: 'unknown', text: 'Could not check (offline). It may still be buildable.' };
  return { tone: 'idle', text: '' };
};

/**
 * What the room did on its own to get here — "The table dealt again twice to
 * find one that can be built." — or, where it tried and the brief is tight
 * all the same, that it tried. '' when it dealt once, or when the answer
 * could not be checked at all (it dealt nothing again on a guess).
 */
export const redealLine = (redeals, state = 'ok') => {
  if (!(redeals > 0) || (state !== 'ok' && state !== 'tight')) return '';
  const times = redeals === 1 ? 'once' : redeals === 2 ? 'twice' : `${redeals} times`;
  return state === 'tight'
    ? `The table has already dealt again ${times} looking for a roomier one.`
    : `The table dealt again ${times} to find one that can be built.`;
};

// ─── The deal ───────────────────────────────────────────────────────────────

/**
 * A dealt brief as three cards: `{ family, label, line, key, title, blurb,
 * rules }` each, `rules` being every rule the part brings in the room's own
 * words. With no brief yet (`null`) the three are face down: `key` is null
 * and there is nothing on them but the family's name.
 */
export const dealCards = (pending) => BRIEF_FAMILIES.map(family => {
  const part = pending?.parts?.[family.key];
  if (!isObject(part)) return { family: family.key, label: family.label, line: family.line, key: null, title: '', blurb: '', rules: [] };
  return {
    family: family.key,
    label: family.label,
    line: family.line,
    key: part.key,
    title: part.title,
    blurb: part.blurb,
    rules: listOf(part.constraints)
      .filter(rule => CONSTRAINT_KINDS[rule?.kind])
      .map(rule => CONSTRAINT_KINDS[rule.kind].describe(rule.params))
  };
});

/**
 * What to keep when one card is dealt again: the other two, as
 * `controller.dealBrief({ locked })` takes them.
 */
export const lockedBut = (parts, family) => Object.fromEntries(
  BRIEF_FAMILIES
    .filter(one => one.key !== family && isObject(parts?.[one.key]))
    .map(one => [one.key, parts[one.key]])
);
