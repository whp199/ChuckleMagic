// Replacement effects (CR 614). 0.5.0 B1.
//
// Deferred from 0.4.0, 0.4.2 and 0.4.3, each time as "structural work that
// would eat a release for 3 cards". Scoping 0.5.0 found the count was six, not
// three — `As ~ enters, choose …` is CR 614.12 and belongs to the same layer.
//
// ---------------------------------------------------------------------------
// Where this lives, and why it is cheap
// ---------------------------------------------------------------------------
//
// In `applyMutations`, in front of its switch. Architecture rule 2 says there
// is exactly ONE state applier, and every rung already funnels through it —
// the named registry, the compiled IR, and the LLM enactor. So Doubling Season
// doubles tokens created by all three without any of them knowing this module
// exists, which is the entire argument for putting it here rather than
// teaching each rung about it.
//
//     mutations → [this] → the existing switch
//
// ---------------------------------------------------------------------------
// The rules that are easy to get wrong, each of which is a real bug
// ---------------------------------------------------------------------------
//
// * **A given replacement applies at most ONCE to a given event** (CR 614.5).
//   Without it, one Doubling Season re-reads its own output forever. Here that
//   falls out of the shape: each collected effect is applied once, in a single
//   pass, and the result is never fed back in.
//
// * **Two DIFFERENT replacements both apply, and order changes the answer**
//   (CR 616.1). Doubling Season plus Hardened Scales on one +1/+1 counter is
//   `(1 + 1) × 2 = 4` or `1 × 2 + 1 = 3` depending which goes first. The rules
//   give the choice to the affected player; prompting on every counter would
//   be unplayable, so additive effects are applied BEFORE multiplicative ones
//   — the order that favours the player who is being asked — and the result is
//   logged so it is never silently surprising.
//
// * **`you control` scopes it.** Doubling Season does not double an opponent's
//   tokens. This engine has been caught by exactly that scoping twice
//   (0.3.1's LORD_RE, 0.4.4's Reliquary Tower), so the side is compared
//   explicitly rather than assumed from the mutation's controller.

const fieldKeyFor = (side) => side === 'player' ? 'playerBattlefield' : 'aiBattlefield';
const SIDES = ['player', 'ai'];

// Doubling Season, first clause — and the PASSIVE-voice templating Adrix and
// Nev, Twincasters uses ("If one or more tokens would be created under your
// control, twice that many of those tokens are created instead"), which is
// the same replacement. Parallel Lives matches the active form. 0.6.0 E3.
const TOKEN_MULTIPLY =
  /if an effect would create one or more tokens under your control, it creates (twice|three times) that many|if one or more tokens would be created under your control, (twice|three times) that many of those tokens are created instead/i;

// Doubling Season, second clause.
const COUNTER_MULTIPLY =
  /if an effect would put one or more counters on a permanent you control, it puts (twice|three times) that many/i;

// Hardened Scales, and the shape it shares with Conclave Mentor / Kalonian Hydra's
// cousins: "that many plus N".
const COUNTER_PLUS =
  /if one or more ([\w+/-]+) counters would be put on an? ([a-z]+) you control, that many plus (one|two|\d+)/i;

const FACTORS = { twice: 2, 'three times': 3 };
const WORDS = { one: 1, two: 2, three: 3 };
const toN = (w) => WORDS[String(w).toLowerCase()] ?? Number(w);

/**
 * Every replacement effect in play, from both battlefields.
 *
 * Each carries the SIDE that controls it, because "you control" in the oracle
 * text means that side and nothing else.
 */
export const collectReplacements = (state) => {
  const out = [];
  SIDES.forEach(side => {
    (state?.[fieldKeyFor(side)] || []).forEach(source => {
      const text = String(source?.rulesText || '');

      const tokenM = text.match(TOKEN_MULTIPLY);
      if (tokenM) {
        out.push({
          id: `${source.instanceId}:token`, source: source.name, side,
          // Group 1 is the active-voice factor, group 2 the passive-voice one.
          event: 'token', mode: 'multiply', factor: FACTORS[(tokenM[1] || tokenM[2]).toLowerCase()] || 2
        });
      }

      const counterM = text.match(COUNTER_MULTIPLY);
      if (counterM) {
        out.push({
          id: `${source.instanceId}:counter`, source: source.name, side,
          event: 'counter', mode: 'multiply', factor: FACTORS[counterM[1].toLowerCase()] || 2,
          counterType: null, filter: 'permanent'
        });
      }

      const plusM = text.match(COUNTER_PLUS);
      if (plusM) {
        const amount = toN(plusM[3]);
        if (Number.isFinite(amount)) {
          out.push({
            id: `${source.instanceId}:counterPlus`, source: source.name, side,
            event: 'counter', mode: 'add', amount,
            counterType: plusM[1], filter: plusM[2].toLowerCase()
          });
        }
      }
    });
  });
  return out;
};

/** Which side controls the permanent a counter is being placed on. */
const sideOfCard = (state, cardId) => {
  for (const side of SIDES) {
    if ((state?.[fieldKeyFor(side)] || []).some(c => c.instanceId === cardId)) return side;
  }
  return null;
};

const cardById = (state, cardId) => {
  for (const side of SIDES) {
    const hit = (state?.[fieldKeyFor(side)] || []).find(c => c.instanceId === cardId);
    if (hit) return hit;
  }
  return null;
};

const matchesFilter = (card, filter) => {
  if (!filter || filter === 'permanent') return true;
  return String(card?.typeLine || '').toLowerCase().includes(filter);
};

const sameCounterType = (want, actual) => {
  if (!want) return true;                       // "one or more counters" — any kind
  return String(want).toLowerCase() === String(actual || '+1/+1').toLowerCase();
};

/**
 * Run one mutation through the replacement layer.
 *
 * Returns `{ mutation, notes }` — the mutation to apply instead, and any log
 * lines explaining what changed it. The mutation is returned UNCHANGED when
 * nothing applies, which is the overwhelmingly common case and must stay
 * allocation-cheap: this runs on every mutation in the game.
 */
/**
 * The counter-arithmetic core, shared by replaceMutation's ADD_COUNTER
 * branch and the battlefield-entry path (0.5.1): "enters with N counters"
 * (CR 614.1c) and a planeswalker's starting loyalty are counters being PUT
 * on a permanent — the canonical Doubling Season ruling — but they are
 * stamped on the card object before insertion and never exist as a
 * mutation, so the entry path asks with the card and side given explicitly.
 */
export const replaceCounterAmount = (state, affected, targetCard, counterType, before, replacements = null) => {
  // A negative amount is a REMOVAL and zero is no event: "if counters would
  // be put on" matches neither. Doubling Season must not double a removal,
  // and Hardened Scales must not cancel a -1 into 0.
  if (!(before > 0) || !affected) return { amount: before, notes: [] };
  const all = replacements || collectReplacements(state);
  if (all.length === 0) return { amount: before, notes: [] };

  const applicable = all.filter(r => {
    if (r.side !== affected) return false;                 // "you control"
    if (r.event !== 'counter') return false;
    if (!sameCounterType(r.counterType, counterType)) return false;
    return matchesFilter(targetCard, r.filter);
  });
  if (applicable.length === 0) return { amount: before, notes: [] };

  // CR 616.1 — the affected player orders these. Additive first, then
  // multiplicative, which is the order that favours them; see the header.
  const ordered = [
    ...applicable.filter(r => r.mode === 'add'),
    ...applicable.filter(r => r.mode === 'multiply')
  ];
  let amount = before;
  ordered.forEach(r => {
    amount = r.mode === 'add' ? amount + r.amount : amount * r.factor;
  });
  if (amount === before) return { amount: before, notes: [] };

  const by = ordered.map(r => `"${r.source}"`).join(' then ');
  return {
    amount,
    notes: [`[Replacement] ${by}: ${before} ${counterType} counter${before === 1 ? '' : 's'} becomes ${amount}.`]
  };
};

export const replaceMutation = (state, mut, controller, replacements = null) => {
  if (!mut || (mut.type !== 'CREATE_TOKEN' && mut.type !== 'ADD_COUNTER')) {
    return { mutation: mut, notes: [] };
  }
  const before = mut.amount !== undefined ? mut.amount : 1;
  // See replaceCounterAmount: a removal or a zero is not this event.
  if (before <= 0) return { mutation: mut, notes: [] };
  const all = replacements || collectReplacements(state);
  if (all.length === 0) return { mutation: mut, notes: [] };

  if (mut.type === 'ADD_COUNTER') {
    const affected = sideOfCard(state, mut.cardId);
    const res = replaceCounterAmount(
      state, affected, cardById(state, mut.cardId), mut.counterType || '+1/+1', before, all);
    return res.amount === before
      ? { mutation: mut, notes: [] }
      : { mutation: { ...mut, amount: res.amount }, notes: res.notes };
  }

  const affected = mut.controller || controller;
  if (!affected) return { mutation: mut, notes: [] };
  const applicable = all.filter(r => r.side === affected && r.event === 'token');
  if (applicable.length === 0) return { mutation: mut, notes: [] };

  const ordered = [
    ...applicable.filter(r => r.mode === 'add'),
    ...applicable.filter(r => r.mode === 'multiply')
  ];
  let amount = before;
  ordered.forEach(r => {
    amount = r.mode === 'add' ? amount + r.amount : amount * r.factor;
  });
  if (amount === before) return { mutation: mut, notes: [] };

  const by = ordered.map(r => `"${r.source}"`).join(' then ');
  return {
    mutation: { ...mut, amount },
    notes: [`[Replacement] ${by}: ${before} token${before === 1 ? '' : 's'} becomes ${amount}.`]
  };
};

// ---------------------------------------------------------------------------
// Trigger-count replacements (0.5.0 B5)
// ---------------------------------------------------------------------------
//
// Roaming Throne (#127): "If a triggered ability of another creature you
// control of the chosen type triggers, it triggers an additional time."
//
// A different shape from everything above. The effects at the top of this file
// replace a MUTATION — a number of tokens, a number of counters — and live in
// front of applyMutations' switch. This one replaces a TRIGGERING EVENT, which
// happens in events.js before any mutation exists, so it cannot live there and
// is exported for the event bus to ask.
//
// Deliberately narrow. "Another creature you control of the chosen type" is
// four conditions and every one of them matters:
//   another        — the Throne does not double its own triggers
//   creature       — not an artifact's or an enchantment's
//   you control    — not the opponent's
//   of the chosen  — the type stamped as the Throne entered (CR 614.12)
const TRIGGER_AGAIN =
  /if a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time/i;

/**
 * How many EXTRA times `listener`'s triggered ability fires, given who
 * controls it. Zero on any board without such an effect, which is nearly all
 * of them.
 */
export const extraTriggerTimes = (state, listener, side) => {
  if (!listener) return 0;
  // 0.5.1: read the DERIVED line, so a type granted by the Throne's own
  // "chosen type in addition to its other types" clause counts here too.
  if (!/creature/i.test(effectiveTypeLine(listener))) return 0;

  const field = state?.[fieldKeyFor(side)] || [];
  let extra = 0;
  field.forEach(source => {
    if (source.instanceId === listener.instanceId) return;        // "another"
    if (!TRIGGER_AGAIN.test(String(source.rulesText || ''))) return;
    const chosen = String(source.chosenType || '').toLowerCase();
    // No chosen type means it doubles NOTHING. An unstamped Throne doubling
    // every trigger is the over-claim direction, and the one nobody notices.
    if (!chosen) return;
    if (!effectiveTypeLine(listener).toLowerCase().includes(chosen)) return;
    extra += 1;
  });
  return extra;
};

/**
 * Roaming Throne is also "the chosen type in addition to its other types".
 * Read derived rather than written into `typeLine`, so the printed line stays
 * printed and a re-read can never compound.
 */
export const effectiveTypeLine = (card, staticsMap = null) => {
  const base = String(card?.typeLine || '');
  // 0.7.0 P6 — types an ATTACHED permanent adds ("…is an Assassin in addition
  // to its other types"). Read DERIVED here, through the same function that
  // already answered the chosen-type question, rather than stamped onto
  // `typeLine`: the header above records why, and a stamp would have needed a
  // second mechanism and a restore site, which is the collision three separate
  // scoping clusters walked into independently.
  const added = staticsMap && typeof staticsMap.get === 'function'
    ? (staticsMap.get(card?.instanceId)?.addedTypes || []) : [];
  const withAdded = added.reduce((line, t) =>
    line.toLowerCase().includes(String(t).toLowerCase()) ? line : `${line} ${t}`, base);
  // 0.7.12 Z7 — and the types a static REMOVES. Arixmethes, Slumbering Isle
  // "isn't a creature as long as it has a slumber counter on it", and until now
  // nothing in the engine could express that at all: this function only ever
  // added, so a 12/12 Kraken blocked while the card said it was a land.
  // Subtraction comes AFTER the additions, so a clause that both grants and
  // removes ("it's a land. (It's not a creature.)") lands the right way round.
  // An empty list is a no-op, which is every caller that passes no map.
  const removed = staticsMap && typeof staticsMap.get === 'function'
    ? (staticsMap.get(card?.instanceId)?.removedTypes || []) : [];
  const afterRemoval = removed.reduce((line, t) =>
    line.replace(new RegExp(`\\b${String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'ig'), ''), withAdded)
    .replace(/\s{2,}/g, ' ').replace(/\s+—\s*$/, '').trim();

  const chosen = card?.chosenType;
  if (!chosen) return afterRemoval;
  if (!/is the chosen type in addition to its other types/i.test(String(card?.rulesText || ''))) return afterRemoval;
  return afterRemoval.toLowerCase().includes(String(chosen).toLowerCase()) ? afterRemoval : `${afterRemoval} ${chosen}`;
};

/**
 * Does this card carry ANY replacement effect this module implements?
 *
 * One question with one answer, so a caller does not have to know that there
 * are two families here — the mutation-replacing ones (`collectReplacements`)
 * and the trigger-count one (`extraTriggerTimes`). `coverage-report` asked the
 * first and therefore filed Roaming Throne as a card doing nothing.
 */
export const hasReplacementEffect = (card) => {
  const text = String(card?.rulesText || '');
  return TOKEN_MULTIPLY.test(text) || COUNTER_MULTIPLY.test(text) ||
    COUNTER_PLUS.test(text) || TRIGGER_AGAIN.test(text);
};
