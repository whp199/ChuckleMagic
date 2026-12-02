// Scripted-effects registry: replaces the old 15-name whitelist inside
// resolveTopStackItem. Each entry matches a card (by name or oracle pattern)
// and resolves by emitting mutations (applied via engine/mutations.js) and/or
// UI requests the component layer must service (search modal, brainstorm).
//
// resolve({ state, item, controller, ctx }) →
//   { mutations?: [...], requests?: [...] }
// The resolving spell's own zone change is automatic: applyMutations' fallback
// sends unmoved non-permanents to the graveyard, so entries only emit what the
// spell DOES. Entries with `targetSpec` use the cast-time click-to-target flow.

import { mergedCardIds } from './mutate';
import { getStats } from '../services/rules';
import { draftMemoryClause } from './deckLines';
import { effectiveStats, computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { isFetchLand, isTrueFetch, fetchTargets } from './landEntry';
import { soleModalClause, triggerTargetSpec, recursionFilterOf, compileAbilities, toMutations, toCount, evaluateCondition } from './abilities';
import { matchesFilter } from './abilityCosts';
import { ownerOf } from './ownership';
import { canTarget } from './targeting';
import { seatsOf, zoneKey, asSeat, allOf, seatOfPermanent, opponentsOf, seatIsAi, seatIsHuman, labelFor } from './seats';
import { chooseOpponent } from './threat';
import { searchableCards, searchAgentOf } from './searchHosers';
import { putBackChoice } from './putBackPolicy';

// Four-seat series, step 1D: every zone below is reached through the seat
// vocabulary, every human/AI fork asks the seat RECORD (`seatIsHuman`, never
// `=== 'player'`), every AI arm stamps its own `controller` on what it moves,
// and every CHANGE_LIFE target is a lowercase seat id (§0.4 M6).
//
// Wave-3 3E: "the opponent" is a SET or a CHOICE here. `bestOpposingTarget`
// scans EVERY live opponent's field with one valuation; a wipe of "creatures
// you don't control" names `side: 'opponents'` (the applier resolves it to
// the live opponents of the caster); a registry effect that says "target
// player" and cannot ask (Entrapment Maneuver) decides by `chooseOpponent`
// and says `(policy)` in its line only when there was a choice (§0.4 M14).

const BRAINSURGE_RE = /^draw four cards, then put two cards from your hand on top of your library in any order\.?$/im;
const nameIncludes = (...needles) => (card) => {
  // EDHREC cluster 380 — a prepare card is its creature: "Harmonized Trio //
  // Brainstorm" is not Brainstorm (its prepared copy, named for the spell, is).
  // Its abilities on the stack too, whose card names it whole.
  const prepare = card?.layout === 'prepare' || card?.originalCard?.layout === 'prepare';
  const nameLower = (prepare ? String(card?.name || '').replace(/ \/\/ .*?( Ability| Trigger)?$/, '$1') : (card?.name || '')).toLowerCase();
  return needles.some(needle => nameLower.includes(needle));
};

const isCreature = (c) => (c.typeLine || '').toLowerCase().includes('creature');

// Heuristic target pick for AI-cast removal (ported valuation)
/**
 * The auto-pick a registry removal entry falls back to when no target rode the
 * stack item.
 *
 * 0.6.3 H6b — it now asks `canTarget`, which it never did (`grep -c canTarget
 * src/engine/effects.js` was 0). Measured before: Unstable Obelisk's ability,
 * with no target on the item, destroyed a Priest of Titania wearing Lightning
 * Greaves — a creature `legalTargetsForSpec` had already excluded and the
 * player could not have chosen. `allTargetsInvalid` cannot catch it either: it
 * returns false immediately when the item carries no ids at all, so an
 * auto-picked target is never re-checked anywhere else.
 */
const bestOpposingTarget = (state, controller, predicate, source = null) => {
  // Every LIVE opponent's field, one valuation across them all (the one
  // other field at two players).
  const statics = computeStatics(state);
  const candidates = opponentsOf(state, controller).flatMap(oppSide =>
    (state[zoneKey(oppSide, 'Battlefield')] || [])
      .filter(predicate)
      .filter(c => canTarget(source, controller, c, oppSide, statics)));
  if (candidates.length === 0) return null;
  let best = candidates[0];
  let bestValue = -1;
  candidates.forEach(c => {
    let value = c.cmc || 0;
    if (isCreature(c)) {
      const stats = getStats(c);
      value += stats.power + stats.toughness;
    }
    if (c.isCommander || (c.instanceId || '').includes('cmd')) value += 10;
    if (value > bestValue) { bestValue = value; best = c; }
  });
  return best;
};

const findTargetAnywhere = (state, targetId) =>
  allOf(state, 'Battlefield').find(c => c.instanceId === targetId) || null;

// Shared resolver for simple targeted destruction
// ---- Graveyard recursion patterns (0.3.1 S3) -------------------------------
// Shared by the registry entries and by the shape helpers below. Written from
// real oracle text across two 100-card decks, not from paraphrase.
//
// The adjective slot ("nonlegendary", "non-Human", "multicolored") is the part
// the pre-S3 patterns lacked, and it is common enough to matter on its own.
const ADJ = '(?:[\\w-]+\\s+){0,3}';
const GRAVE = '(?:your|a|their|its owner\'s)\\s+graveyard';

// The verb is plural when the subject is ("Each player PUTS a creature card…"
// — Exhume), so both forms have to be accepted.
export const RECURSION_TO_FIELD = new RegExp(
  `(?:returns?|puts?)\\s+(?:target\\s+|a\\s+|each\\s+)?${ADJ}creature\\s+cards?\\s+from\\s+${GRAVE}\\s+(?:to|onto)\\s+the\\s+battlefield`, 'i');

// 0.7.7 O1 — the second alternative ("<A> card or a <B> card") mirrors the
// compiled template in abilities.js. The two must read the same clauses or the
// scripted rung and the compiled atom disagree about which cards a clause
// matches — and this entry's `match` is what decides which rung runs at all.
const OR_ALT = `(?:\\s+or\\s+(?:an\\s+|a\\s+)?${ADJ}cards?)?`;

export const RECURSION_TO_HAND = new RegExp(
  `returns?\\s+(?:another\\s+)?(?:target\\s+|an\\s+|a\\s+)?${ADJ}cards?${OR_ALT}\\s+from\\s+${GRAVE}\\s+to\\s+(?:your|their)\\s+hand`, 'i');

// 0.7.15 ZI — a to-hand recursion whose SAME pick goes to the battlefield when
// a graveyard-size condition holds:
//
//   "Threshold — Return that card from your graveyard to the battlefield
//    instead if there are seven or more cards in your graveyard."
//
// One clause, two destinations, and the condition is a count of LIVE STATE.
// `match` has no state, so the mode cannot be decided there — which is why
// this pair is read at resolution and `match` is deliberately untouched.
//
// The "that card" back-reference is what makes this a MODE of the return
// rather than a second effect, and it is the whole reason RECURSION_TO_FIELD
// cannot see it: that pattern demands the noun phrase "creature card".
const RECURSION_UPGRADE = new RegExp(
  `returns?\\s+(?:(?:that|this)\\s+cards?|it)(?:\\s+from\\s+${GRAVE})?\\s+to\\s+the\\s+battlefield\\s+instead`, 'i');

// Both printed orders. Scryfall's cached wording for the one corpus card is
// "…instead if THERE ARE seven or more cards in your graveyard"; the older
// paraphrase reads "…if seven or more cards ARE in your graveyard".
const GRAVE_SIZE_COND =
  /(?:there are\s+)?([\w]+)\s+or more cards?(?:\s+are)?\s+in\s+(?:your|their)\s+graveyard/i;

/**
 * The graveyard size at which a to-hand recursion upgrades to the battlefield,
 * or null when the clause is absent.
 *
 * Read from the SENTENCE the upgrade lives in, never the whole card: a second
 * ability elsewhere on the permanent can carry its own graveyard-size phrase,
 * and taking the first one anywhere would size this mode off an unrelated one.
 *
 * Returns `NaN` — distinct from null — when the upgrade clause IS printed but
 * its condition is unreadable (a Delirium-style card-type test, an opponent's
 * graveyard, an X). The caller logs that rather than silently taking the base
 * mode, which is the same "reports success while handing over a different deal
 * than printed" shape this whole change exists to remove.
 */
export const recursionUpgradeMin = (text) => {
  const t = String(text || '');
  if (!RECURSION_UPGRADE.test(t)) return null;
  const sentence = t.split(/(?<=\.)\s+|\n/).find(seg => RECURSION_UPGRADE.test(seg)) || t;
  const m = sentence.match(GRAVE_SIZE_COND);
  const n = m ? toCount(m[1]) : null;
  return n === null ? NaN : n;
};

/**
 * What a to-hand recursion clause may pick, or null for "any card".
 *
 * 0.7.7 O1 — this used to answer with ONE type word off a seven-name
 * whitelist, so "a non-Avatar creature card or a planeswalker card" came back
 * as `null` (unrestricted) even where the clause parsed. It now hands back the
 * printed filter and lets `matchesFilter` answer it — that predicate already
 * splits on `or` and, since O1, reads `non-<Type>` — rather than keeping a
 * private and smaller idea of what a filter can say.
 */
export const recursionHandFilter = (text) => {
  const m = String(text || '').toLowerCase().match(
    // EDHREC cluster 158 — "up to one target …" too (Sword of Light and
    // Shadow), the compiled template's own alternation.
    new RegExp(`returns?\\s+(?:another\\s+)?(?:up to one\\s+)?(?:target\\s+|an\\s+|a\\s+)?(${ADJ})cards?${OR_ALT.replace(ADJ, `(${ADJ})`)}\\s+from\\s+${GRAVE}\\s+to\\s+(?:your|their)\\s+hand`, 'i'));
  if (!m) return null;
  const filter = recursionFilterOf(m);
  return filter === 'card' ? null : filter; // null = any card
};

/**
 * 0.7.7 review — "Return THIS card from your graveyard to your hand".
 *
 * A self-reference is not a filter. Before 0.7.7 `recursionHandFilter` mapped
 * any non-type word to `null` and this entry offered the WHOLE graveyard, so a
 * player could pick the right card by hand; after O1 it hands the literal word
 * "this" to `matchesFilter`, which matches nothing, and Metalwork Colossus has
 * already sacrificed two artifacts for an empty picker.
 *
 * Neither behaviour is the card. It returns ONE specific card — itself — and
 * this entry has no way to express that, so rule 9 says refuse and let the
 * enactor, which reads the clause properly, have it.
 */
export const isSelfRecursion = (filter) =>
  /^(this|it|that|these|those)$/i.test(String(filter || '').trim());

// ---- S5/S6 shapes ----------------------------------------------------------

/**
 * Which text to read a ramp clause from.
 *
 * An ACTIVATED ability's stack item carries only its effect half in rulesText
 * (0.3.0 R2 sets it from ability.effectText), so Sakura-Tribe Elder's
 * "Sacrifice this creature: Search your library…" reaches us already stripped
 * of its cost — which is exactly when it should ramp. The permanent itself
 * still carries the whole clause, colon included, and is refused below.
 */
/**
 * 0.7.0 P2 — THE text a registry entry is entitled to read, and the one place
 * that decides it.
 *
 * A registry entry is consulted at `resolution.js`'s scripted rung, ABOVE the
 * compiled rung, and every entry read `(card.originalCard || card).rulesText` —
 * the whole card, never the clause that is actually resolving. On a card whose
 * recursion phrase lives in ONE of several abilities, that made every other
 * ability resolve as the recursion:
 *
 *   Tezzeret, Master of the Bridge  all four loyalty abilities returned an
 *                                   artifact from the graveyard to hand
 *   Liliana, Death's Majesty        +1 minted no Zombie and milled nothing,
 *                                   -7 destroyed nothing; both reanimated
 *
 * An ACTIVATION wrapper carries the chosen `ability` (both the player's path in
 * Tabletop and the AI's in aiExecutor stamp it), so the clause is knowable
 * exactly and is read from there.
 *
 * **The fallback to whole-card text is load-bearing** and is not an oversight.
 * A TRIGGER wrapper built by `events.js` carries no `ability` — the catalog
 * matches its patterns against the card, not against one ability — and four
 * decks' worth of recursion resolves through that path: Sheoldred's upkeep
 * return, Sanctum Gargoyle's and Golbez's ETB, Solemn Simulacrum's ramp. Take
 * the fallback away and all of them go silent at once.
 *
 * The cost of keeping it is named rather than hidden: a card with TWO
 * trigger-producing abilities, one of which contains a recursion phrase, still
 * routes both to the same entry. Sheoldred's "each opponent's upkeep — that
 * player sacrifices a creature" resolves as a reanimation, and The Cruelty of
 * Gix's chapters I and II do the same. Closing it means teaching the trigger
 * funnel which ability fired, which changes what every scan-mode trigger hands
 * the enactor — a milestone with its own drives, not a rider on this one.
 */
export const registryTextOf = (card) => {
  const wrapper = !!(card?.isAbility || card?.isTrigger);
  // The one new preference: a wrapper that KNOWS its ability reads that
  // ability. Everything below is `rampTextOf`'s original rule, unchanged.
  const a = wrapper ? card.ability : null;
  if (a) return a.effectText || a.raw || '';
  // An activated-ability wrapper carries only its effect half in `rulesText`
  // (0.3.0 R2), which is why Sakura-Tribe Elder's ramp reaches its entry
  // already stripped of the sacrifice cost — exactly when it should ramp.
  if (card?.isAbility && card.rulesText) return card.rulesText;
  // A TRIGGER wrapper's `rulesText` is `fallbackRules`, which for a SELF ETB
  // is the prose "Enters the battlefield ability of <name>." and carries no
  // clause at all. Preferring it here would break every ETB tutor and every
  // ramp creature in the corpus; the original card's text is the only thing
  // that can answer, and that is the fallback named above.
  return (card?.originalCard || card)?.rulesText || '';
};

/**
 * 0.7.7 O2 — architecture rule 9 for a scripted registry entry.
 *
 * `recursion-to-hand` performs exactly one thing: it moves one chosen card
 * from a graveyard to a hand. When the clause it is about to claim carries a
 * SIBLING effect the engine can perform — Overlord of the Balemurk's "mill
 * four cards, THEN you may return …" — claiming it serves the return, drops
 * the mill on the floor, and turns an optional return mandatory. It also
 * inverts the rules order: the four milled cards are legal choices for the
 * return, so a picker built before the mill offers the wrong pool. The
 * may-gate rung one step down applies its `preMutations` before opening the
 * prompt and gets both right, so refusing here is what routes the card to it.
 *
 * NARROW ON PURPOSE. Only a sibling an emitter would actually produce
 * mutations for counts. A predicate written on "has more than one atom" would
 * silence every recursion card that merely carries an unreadable rider.
 *
 * 0.7.7 review corrected the population this comment used to claim. MEASURED
 * over the 761-card corpus: TEN cards route to a recursion entry with siblings,
 * not six. Eight have only `unparsed` siblings and keep their rung. Two —
 * Incarnation Technique ("Mill five cards, then return a creature card from
 * your graveyard to the battlefield") and Extract from Darkness — have EMITTING
 * siblings and are the same defect as Overlord of the Balemurk; they were still
 * dropping their mill because this guard was wired into `recursion-to-hand`
 * only. Both entries carry it now.
 *
 * `conditional` is the subtle one, and the reason this probes with STATE. A
 * conditional emits whenever state is present (either its then-atoms or the
 * "condition not met" log line) and emits nothing without it, so probing
 * against no state at all — the §2f trap — would let a real sibling read as
 * inert. The card's own compiled shape is probed against a minimal live board
 * rather than `null`.
 */
// A board with both sides present and every zone an array. Not the live state
// — this is a "would an emitter produce anything for this atom" probe, and the
// answer must not depend on which cards happen to be out. What it buys is that
// a state-reading atom (`conditional` above all) answers honestly instead of
// reading as inert for want of a `state` key.
const PROBE_STATE = {
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player', turn: 1
};

const dropsAnEmittingSibling = (card, ownKinds, recursionRe, isRider = () => false) => {
  const text = registryTextOf(card);
  if (!text) return false;
  const source = card?.originalCard || card;
  return compileAbilities({ ...source, rulesText: text }).some(a => {
    const effects = a.effects || [];
    // Which ability is the entry about to serve? Anchor on the recursion ATOM
    // when the compiler read the clause, and on the entry's own TEXT pattern
    // when it did not. The text arm is not belt-and-braces: Extract from
    // Darkness's "Put a creature card from a graveyard onto the battlefield
    // under your control" has no `target`, so it compiles to `unparsed` and
    // there is no atom to anchor on — while the registry matches the text
    // happily and drops the two mills printed beside it.
    // An atom that CONTAINS the recursion is not a sibling of it. Golbez,
    // Crystal Collector's whole clause is `conditional{then:[regrowth]}` — one
    // effect, wrapped — and treating the wrapper as a sibling refused a card
    // that has always resolved here correctly. Caught by a corpus-wide routing
    // sweep against v0.7.6, not by the suite.
    const holdsOwn = (e) => ownKinds.includes(e.kind) ||
      (e.then || []).some(holdsOwn) || (e.effects || []).some(holdsOwn);
    const isOurs = effects.some(holdsOwn) ||
      (recursionRe && recursionRe.test(String(a.raw || a.effectText || '')));
    if (!isOurs) return false;
    return effects.some(e => !holdsOwn(e) && !isRider(e) && e.kind !== 'unparsed' &&
      // A LOG_MESSAGE-only emission is the emitter ANNOUNCING it did nothing
      // (the 0.3.3 U4 "condition not met" line). Nothing is being dropped, so
      // it must not be read as a sibling worth refusing the whole card over.
      toMutations({ ...a, effects: [e] },
        { controller: 'player', sourceCard: source, state: PROBE_STATE })
        .some(m => m.type !== 'LOG_MESSAGE'));
  });
};

/**
 * The intervening-if a recursion entry is about to walk past (reported live:
 * Golbez, Crystal Collector's "At the beginning of your end step, IF YOU
 * CONTROL FOUR OR MORE ARTIFACTS, return target creature card …" resolved
 * here every end step without the condition ever being read — CR 603.4's
 * resolution-time re-check simply did not exist on this rung, which sits
 * ABOVE the compiled rung that knows how).
 *
 * Recompile the text the entry serves and find the conditional wrapping our
 * own atom. Three answers:
 *   - {}                      — no condition; serve unconditionally.
 *   - { condition }           — readable; resolve() evaluates it live.
 *   - { unreadable: true }    — an "if …" leads the recursion clause but the
 *     compiler could not wrap it (the whole sentence fell to `unparsed`), or
 *     the condition's shape is one evaluateCondition cannot answer. match()
 *     must DECLINE the card so the enactor owns it whole — an unreadable
 *     qualifier narrows, never widens.
 */
const interveningIfFor = (card, ownKinds, recursionRe) => {
  const text = registryTextOf(card);
  if (!text) return {};
  const source = card?.originalCard || card;
  const holdsOwn = (e) => ownKinds.includes(e.kind) ||
    (e.then || []).some(holdsOwn) || (e.effects || []).some(holdsOwn);
  const evaluable = (cond) => !!cond && (
    cond.kind === 'graveyardCount' || cond.kind === 'lifeLost' || !!cond.filter);
  for (const a of compileAbilities({ ...source, rulesText: text })) {
    for (const e of a.effects || []) {
      if (e.kind === 'conditional' && (e.then || []).some(holdsOwn)) {
        return evaluable(e.condition) ? { condition: e.condition } : { unreadable: true };
      }
      // Unreadable only when the "if" and the recursion share a SENTENCE
      // ("if you control four or more artifacts, return target creature
      // card …"). Necromancy's "if it's on the battlefield" sanity clause
      // sits in a different sentence from its reanimation and must not
      // push the card off its rung.
      // (The split also breaks after a period INSIDE a closing quote —
      // Necromancy's granted-Aura text ends `…with Necromancy."` — or the
      // whole blob reads as one sentence and the sanity-if swallows it.)
      if (e.kind === 'unparsed' && String(e.raw || '').split(/(?<=\.["']?)\s+|\n/)
          .some(s => /^\s*(?:then\s+)?if\b/i.test(s) && recursionRe.test(s))) {
        return { unreadable: true };
      }
    }
  }
  return {};
};

// The compiled conditional emitter's "deliberately did nothing" line, kept in
// its exact shape so a declined condition never reads as fall-through.
const conditionNotMetLine = (source, cond) => ({
  type: 'LOG_MESSAGE',
  message: `${source?.name || 'This ability'}: condition not met (${cond?.kind === 'graveyardCount'
    ? `${cond.min}+ cards in ${cond.who === 'opponent' ? "an opponent's" : 'your'} graveyard`
    : `${cond?.min ?? 1}+ ${cond?.filter}${cond?.another ? ', another' : ''}`}) — no effect.`
});

/**
 * The blink family's clause reader (the 0.7.19 review folded NINE confirmed
 * findings into this one shape). It finds THE blink sentence inside the text
 * the entry serves — `registryTextOf`, so a stamped wrapper reads its own
 * clause, never a sibling's — and reads everything from that sentence:
 * which types are legal, whether the target is controller-only, whether the
 * source itself is excluded ("another"), and whether an intervening-if
 * guards the clause.
 *
 * Returns NULL when the clause cannot be read faithfully:
 *   - an intervening-if between the trigger prelude and the exile verb
 *     (Airbender Ascension's quest-counter gate — CR 603.4);
 *   - a target noun phrase outside the closed vocabulary;
 *   - an UNSTAMPED trigger wrapper whose card text carries several trigger
 *     clauses (the wrapper cannot say which fired, and serving the blink to
 *     the wrong one resolved Airbender's any-creature airbend as an
 *     own-only self-blink).
 * A null clause makes resolve() a logged no-op — the pre-0.7.19 behaviour —
 * rather than declining match(), because a declined match would fall to
 * generic-removal, which happily exiles without the return.
 */
const blinkClauseFor = (card) => {
  const clauseText = registryTextOf(card);
  if (!clauseText || MULTI_BLINK_RE.test(clauseText)) return null;
  const idx = clauseText.search(BLINK_RE);
  if (idx === -1) return null;
  if (card?.isTrigger && !card.ability) {
    const heads = (clauseText.match(/(?:^|\.\s+|\n)\s*(?:whenever|when|at the beginning of)\b/gi) || []).length;
    if (heads > 1) return null;
  }
  // The sentence prefix ahead of the exile verb, with the trigger prelude
  // stripped: what remains must not be a condition.
  const sentencePrefix = (clauseText.slice(0, idx).split(/(?<=\.["']?)\s+|\n/).pop() || '')
    .replace(/^at the beginning of [^,]{0,40},\s*/i, '')
    .replace(/^(?:whenever|when) [^,]{0,60},\s*/i, '')
    .replace(/^you may\s*/i, '');
  if (/^(?:then\s+)?if\b/i.test(sentencePrefix)) return null;
  const region = clauseText.slice(idx);
  const m = region.match(/^exile\s+(up to one\s+)?(another\s+|other\s+)?target\s+([a-z' -]+?)(?=[,.]|\s+then\b)/i);
  if (!m) return null;
  const optional = !!m[1];
  const excludeSelf = !!m[2];
  const phrase = (m[3] || '').trim();
  const own = /\byou control\b/i.test(phrase);
  const noun = phrase.replace(/\s*you control\s*$/i, '').trim().toLowerCase();
  // Closed noun vocabulary. Anything else is a clause this family cannot
  // aim, and null NARROWS (resolve no-ops) instead of widening.
  const nounPred = {
    'creature': (tl) => tl.includes('creature'),
    'permanent': () => true,
    'nonland permanent': (tl) => !tl.includes('land'),
    'artifact': (tl) => tl.includes('artifact'),
    'artifact or creature': (tl) => tl.includes('artifact') || tl.includes('creature'),
  }[noun];
  if (!nounPred) return null;
  const sourceId = (card?.originalCard || card)?.instanceId;
  return {
    legal: (c) => !!c && nounPred(String(c.typeLine || '').toLowerCase()) &&
      !(excludeSelf && c.instanceId === sourceId),
    hint: `${noun === 'permanent' ? 'a permanent' : `${excludeSelf ? 'another ' : 'a '}${noun}`}${own ? ' you control' : ''}`,
    optional,
    ...(own ? { side: 'own' } : {})
  };
};

/**
 * 0.7.0 P2 — the non-wrapper type gate 0.6.0 E2 gave `reanimate`, extracted so
 * its three siblings stop being the only entries without it.
 *
 * A PERMANENT's recursion text necessarily lives inside one of its abilities,
 * and the spell resolving is the permanent ENTERING — not that ability. Without
 * the gate, casting Tezzeret, Master of the Bridge returned a free artifact
 * from the graveyard to hand and **the planeswalker never entered the
 * battlefield**, because the scripted rung answered and popped the stack item.
 *
 * A wrapper is exempt: there the ability really is what is resolving.
 */
const scriptedSpellShapeOk = (card) => {
  if (card?.isTrigger || card?.isAbility) return true;
  return /\binstant\b|\bsorcery\b/.test(String(card?.typeLine || '').toLowerCase());
};

const rampTextOf = registryTextOf;

const LAND_RAMP_RE =
  /search your library for (?:a|an|up to (?:one|two|three))\s+((?:basic )?[\w-]+(?:\s+or\s+[\w-]+)?)\s+(?:land\s+)?cards?,?\s*(?:and\/or[^,]*,\s*)?(?:then\s+)?puts?\s+(?:that card|them|it|those cards)\s+onto the battlefield( tapped)?/i;

/**
 * "Search your library for a basic land card, put that card onto the
 * battlefield tapped, then shuffle" -> { basicOnly, subtype, tapped, count }.
 *
 * Only fires when the search actually PUTS the card onto the battlefield —
 * tutors that go to hand belong to etb-tutor-to-hand, and fetchlands to
 * fetch-land, both registered earlier.
 */
export const parseLandRamp = (text) => {
  const t = String(text || '');
  const m = t.match(LAND_RAMP_RE);
  if (!m) return null;

  // The search must not sit behind an activation cost. Evolving Wilds reads
  // "{T}, Sacrifice this land: Search your library for a basic land card…" —
  // matching that here would make it ramp the moment it enters, for free,
  // instead of when its ability is activated. fetch-land owns those.
  const lineStart = t.lastIndexOf('\n', m.index) + 1;
  const line = t.slice(lineStart, m.index);
  if (line.includes(':')) return null;
  const phrase = m[1].toLowerCase().trim();
  // 0.6.3 — "a LAND card" is not "a BASIC land card". Reading the bare noun as
  // basic-only refused every nonbasic the spell is allowed to find, which went
  // unnoticed only because the player's picker was ignoring basicOnly entirely
  // (see land-ramp-search below) and therefore offered the whole library.
  const basicOnly = phrase.startsWith('basic');
  // "a Forest or Mountain card" -> first named subtype we recognise
  const SUBTYPES = ['forest', 'island', 'swamp', 'mountain', 'plains'];

  // 0.6.3 — the NOUN has to be a land noun. The pattern above matches any
  // "search your library for up to two <noun> cards, put them onto the
  // battlefield" sentence, and everything downstream then treats <noun> as a
  // land: Defense of the Heart ("up to two CREATURE cards") was claimed by
  // this entry, so the AI silently fetched two lands off a creature tutor and
  // logged it as if it were right. A noun this cannot read refuses the whole
  // card, which sends it back to the compiler or the enactor intact.
  const noun = phrase.replace(/^basic\s+/, '').trim();
  const isLandNoun = noun === 'land' ||
    noun.split(/\s+or\s+/).every(part => SUBTYPES.includes(part.trim()));
  if (!isLandNoun) return null;

  const subtype = SUBTYPES.find(s => phrase.includes(s)) || 'land';
  const count = /up to two/i.test(t) ? 2 : /up to three/i.test(t) ? 3 : 1;
  return { basicOnly: basicOnly && !SUBTYPES.some(s => phrase.includes(s)), subtype, tapped: !!m[2], count };
};

// ---- S5 shapes -------------------------------------------------------------

/** "Destroy all creatures with mana value 3 or less" -> {type,value,direction} */
export const parseFilteredWipe = (text) => {
  const m = String(text || '').match(
    /destroy all ([a-z]+?)s?\s+with mana value (\d+) or (less|greater)/i);
  if (!m) return null;
  return { type: m[1].toLowerCase(), value: parseInt(m[2], 10), direction: m[3].toLowerCase() };
};

// Blink: exile a permanent and return it immediately, so its ETB fires again.
//
// SINGLE target only, deliberately. Displace ("up to two target creatures")
// and Ghostly Flicker ("two target artifacts, creatures, and/or lands") blink
// several permanents at once, and returning only the first would be worse than
// letting the enactor read the card — the standing "refuse what you can't do
// faithfully" rule. Flickerwisp puts the return in a SECOND sentence, so the
// pattern has to survive a period.
export const BLINK_RE =
  /exile\s+(?:up to one\s+)?(?:another\s+)?target\s+(?:creature|permanent|artifact|nonland permanent)\b[^.]{0,60}\.?\s*(?:then\s+)?returns?\s+(?:it|that card)\s+to the battlefield/i;

/** Multi-target blink, which we deliberately do NOT handle. */
export const MULTI_BLINK_RE = /exile\s+(?:up to\s+)?(?:two|three|four|\d+)\s+target/i;

const destroyTargetResolve = (predicate, restrictionNote) => ({ state, item, controller }) => {
  const statics = computeStatics(state);
  const legal = target => predicate({ ...target, typeLine: effectiveTypeLine(target, statics) }, statics);
  let target = item.targetCardId ? findTargetAnywhere(state, item.targetCardId) : null;
  if (target && !legal(target)) {
    return { mutations: [{ type: 'LOG_MESSAGE', message: `"${item.card.name}" resolves, but its target is no longer legal (${restrictionNote}).` }] };
  }
  // The SOURCE permanent, not the synthetic ability wrapper — protection reads
  // the source's colours (see resolution.js allTargetsInvalid, same fix).
  if (!target) target = bestOpposingTarget(state, controller, legal,
    item.card?.originalCard || item.card);
  if (!target) {
    return { mutations: [{ type: 'LOG_MESSAGE', message: `"${item.card.name}" resolves with no legal target (${restrictionNote}).` }] };
  }
  return {
    mutations: [
      { type: 'LOG_MESSAGE', message: `"${item.card.name}" destroys "${target.name}".` },
      { type: 'MOVE_CARD', cardId: target.instanceId, to: 'graveyard', destroy:true, noRegeneration:/can'?t be regenerated/i.test(item.card.rulesText||'') }
    ],
    destroyedTarget: target
  };
};

// --- Generalized targeted removal (N4c) ---
// Parses oracle text of the form "(destroy|exile) target <type> [modifiers]"
// and builds a legality predicate + cast-time targetSpec, so imported decks'
// removal works without a per-card whitelist entry.
const REMOVAL_VERBS = /(destroy|exile) target ([^.,;]+)/i;

const buildRemovalSpec = (card) => {
  const text = (card?.rulesText || '').replace(/\n/g, ' ');
  const m = text.match(REMOVAL_VERBS);
  if (!m) return null;
  // Graveyard-copy casting uses its compiled zone picker. Keep older
  // graveyard-exile wrappers on their existing routing path.
  if (/^instant or sorcery card from a graveyard and copy it\.?$/i.test(m[2].trim())) return null;
  const verb = m[1].toLowerCase();            // destroy | exile
  // EDHREC cluster 450 — "Destroy target creature if it has mana value 2 or
  // less" (Fatal Push): an "if it has …" is read as the spell resolves, never
  // a limit on what it may target.
  const clause = m[2].toLowerCase().replace(/\s+if it has\b.*$/, '');          // e.g. "creature with power 3 or greater", "nonblack creature", "attacking creature"

  // 0.7.6 V3 — a ZONE is not a permanent. "Exile target player's graveyard"
  // (Nautiloid Ship, Bojuka Bog) names a zone, and the TYPE_WORDS scan below
  // finds nothing in it — so `requiredType` stays null and `legal` falls
  // through to its any-permanent default, which is how the AI would exile a
  // battlefield card in place of a graveyard. The compiled template already
  // refuses zone nouns whole (0.6.0 E8c-2); this is the registry half of the
  // same refusal, and it mattered the moment 0.7.6 V3 narrowed a wrapper's
  // text to a single clause — the rider that had been accidentally shielding
  // this entry went away with it.
  // Narrowed by the 0.7.6 review: refuse only when the TARGET ITSELF is a
  // zone — i.e. the clause names a zone and no permanent type at all. The
  // first cut refused any clause MENTIONING one, which also dropped Izzet
  // Chemister's "exile target instant or sorcery card from your graveyard"
  // and would drop every "creature card in a graveyard" wording.
  const TYPE_NOUNS = /\b(?:creature|artifact|enchantment|planeswalker|land|permanent|card)\b/;
  if (/\b(?:graveyard|hand|library|exile)\b/.test(clause) && !TYPE_NOUNS.test(clause)) return null;

  // Base type requirement
  const TYPE_WORDS = ['creature', 'artifact', 'enchantment', 'planeswalker', 'land', 'permanent'];
  // 0.7.6 review — WORD BOUNDARIES. `clause.includes('land')` matched inside
  // "nonLAND permanent", so Meteor Golem's "destroy target nonland permanent"
  // set requiredType='land' AND nonland=true and the predicate rejected
  // everything: a permanent the card used to destroy became untargetable.
  // The P2(d) caution, paid for.
  const typeClause=clause.replace(/\b(?:mana value|converted mana cost|power|toughness) \d+ or (?:less|greater)\b/g,'');
  const requiredTypes=TYPE_WORDS.filter(t=>new RegExp(`\\b${t}\\b`).test(typeClause));
  const anyType=/\bor\b/.test(typeClause);
  const nonland = clause.includes('nonland');

  // Modifier predicates
  const mvLe = clause.match(/mana value (\d+) or less/);
  const mvGe = clause.match(/mana value (\d+) or greater/);
  const cmcLe = clause.match(/converted mana cost (\d+) or less/);
  const nonColor = clause.match(/non(\w+)/);  // nonblack, nongreen, ...
  const COLOR_MAP = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
  const tapped = /\btapped\b/.test(clause);
  const attacking = /\battacking\b/.test(clause);
  const powerGe = clause.match(/power (\d+) or greater/);
  const toughnessLe = clause.match(/toughness (\d+) or less/);

  const legal = (c) => {
    const tl = (c.typeLine || '').toLowerCase();
    if (nonland && tl.includes('land')) return false;
    const matchesType=t=>t==='permanent'||new RegExp(`\\b${t}\\b`).test(tl);
    if(requiredTypes.length&&!(anyType?requiredTypes.some(matchesType):requiredTypes.every(matchesType)))return false;
    if (mvLe && (c.cmc || 0) > parseInt(mvLe[1], 10)) return false;
    if (cmcLe && (c.cmc || 0) > parseInt(cmcLe[1], 10)) return false;
    if (mvGe && (c.cmc || 0) < parseInt(mvGe[1], 10)) return false;
    if (nonColor && COLOR_MAP[nonColor[1]]) {
      const color = COLOR_MAP[nonColor[1]];
      if ((c.color || '').toUpperCase().includes(color)) return false;
      // Also check mana cost pips for colored identity
      if ((c.manaCost || '').toUpperCase().includes(`{${color}}`)) return false;
    }
    if (tapped && !c.tapped) return false;
    if (attacking && !c.attacking) return false;
    if (powerGe) {
      const p = parseInt(c.power, 10);
      if (Number.isNaN(p) || p < parseInt(powerGe[1], 10)) return false;
    }
    if (toughnessLe) {
      const t = parseInt(c.toughness, 10);
      if (Number.isNaN(t) || t > parseInt(toughnessLe[1], 10)) return false;
    }
    return true;
  };

  const hint = `${verb === 'exile' ? 'exile' : 'destroy'} target ${clause}`;
  return { verb, legal, hint };
};

// Clauses the generic-removal entry may ignore, because either another rung
// owns them or they are genuinely nothing in this engine. Anything NOT on
// this list is a rider it cannot execute, and its presence makes the entry
// decline the card entirely.
const REMOVAL_IGNORABLE = [
  // The removal resolver carries this prohibition on its destruction mutation.
  /can'?t be regenerated/i,
  // Alternative casting costs belong to the CAST flow, not to resolution
  // (0.3.4 V2, 0.4.2 Y7). Deadly Rollick and Vandalblast.
  /cast this spell without paying its mana cost/i,
  /rather than pay (?:this spell'?s|its) mana cost/i,
  /^overload\s+(?:\{[^}]+\}\s*)+$/i
];

/** Sentences on a removal card that are neither the removal itself nor
 *  something another rung owns. Reminder text in parens is not rules text.
 *  EDHREC cluster 558 — "Destroy target creature, then proliferate." (Spread
 *  the Sickness, Wanderer's Strike): the proliferate after ", then" in the
 *  removal sentence is a rider of its own, so the entry declines and the
 *  compiled spell rung, which reads both, does both. */
export const removalRiders = (card) => String(card?.rulesText || '')
  .replace(/\([^)]*\)/g, ' ')
  .split(/\n|(?<=\.)\s+/)
  .map(s => s.trim())
  .filter(Boolean)
  .flatMap(s => { const then = /(destroy|exile) target/i.test(s) && s.match(/,\s*then\s+(proliferate)\.?$/i); return then ? [then[1]] : [s]; })
  .filter(s => !/(destroy|exile) target/i.test(s))
  .filter(s => !REMOVAL_IGNORABLE.some(re => re.test(s)));

export const EFFECT_REGISTRY = [
  {
    id: 'counterspell',
    match: card => /^(counterspell|cancel)$/i.test(card?.name || ''),
    resolve: ({ state, item }) => {
      const stack = state.stack || [];
      // Explicit target first, else top-of-stack beneath this spell
      let target = null;
      if (item.targetCardId) {
        target = stack.find(s => s.instanceId === item.targetCardId || s.card?.instanceId === item.targetCardId);
      }
      if (!target && !item.targetCardId) {
        const beneath = stack.filter(s => s.instanceId !== item.instanceId);
        target = beneath[beneath.length - 1] || null;
      }
      if (!target) {
        return { mutations: [{ type: 'LOG_MESSAGE', message: `"${item.card.name}" resolves, but there was no spell to counter.` }] };
      }
      if ((target.card?.name || '').toLowerCase().includes('abrupt decay')) {
        return { mutations: [{ type: 'LOG_MESSAGE', message: `"${item.card.name}" resolves, but "Abrupt Decay" cannot be countered!` }] };
      }
      const mutations = [{ type: 'COUNTER_STACK_ITEM', stackItemId: target.instanceId }];
      return { mutations };
    }
  },

  {
    id: 'ramp-search',
    match: nameIncludes('grow from the ashes', 'cultivate', "kodama's reach", 'rampant growth'),
    resolve: ({ state, item, controller }) => {
      const nameLower = (item.card.name || '').toLowerCase();
      const kicked = item.card.isKicked || false;

      // EDHREC cluster 319 — under an opponent's Opposition Agent the search is
      // the policy's below, and its finds are exiled for the Agent's controller.
      const agent = searchAgentOf(state, asSeat(controller, 'ai'));
      if (seatIsHuman(state, controller) && !agent) {
        // The player picks via the library-search modal
        let slotConfig;
        if (nameLower.includes('grow from the ashes')) {
          slotConfig = [{ id: 'battlefield', label: 'To Battlefield (Tapped)', count: kicked ? 2 : 1, tapped: true }];
        } else if (nameLower.includes('rampant growth')) {
          slotConfig = [{ id: 'battlefield', label: 'To Battlefield (Tapped)', count: 1, tapped: true }];
        } else {
          slotConfig = [
            { id: 'battlefield', label: 'To Battlefield (Tapped)', count: 1, tapped: true },
            { id: 'hand', label: 'To Hand', count: 1 }
          ];
        }
        return {
          requests: [{
            type: 'search',
            slotConfig,
            sourceCardName: item.card.name + (kicked ? ' [Kicked]' : ''),
            // 0.6.3 — all four of these read "basic land card", and this
            // request used to carry no filter at all. It was correct in the
            // picker only because the picker's name heuristic happens to
            // substring-match "cultivate"/"reach"/"growth"/"ashes"; a reprint
            // under any other name silently offered the whole library. Say
            // what the card says instead of relying on what it is called.
            cardFilter: { types: ['land'], basicOnly: true },
            basicOnly: true
          }]
        };
      }

      // AI resolves programmatically: pick basics from its library
      const isBasicLand = (c) => {
        const name = (c.name || '').toLowerCase();
        const type = (c.typeLine || '').toLowerCase();
        return ['forest', 'island', 'swamp', 'mountain', 'plains'].includes(name) ||
          (type.includes('basic') && type.includes('land'));
      };
      // EDHREC cluster 316 — a search Aven Mindcensor or Ashiok limits (engine/searchHosers.js).
      const basics = searchableCards(state, asSeat(controller, 'ai')).filter(isBasicLand);
      const toBattlefield = [];
      const toHand = [];

      const pickTwoDifferent = () => {
        if (basics.length === 0) return [];
        const first = basics[0];
        const different = basics.find(c => c.name !== first.name);
        return different ? [first, different] : basics.slice(0, 2);
      };

      if (nameLower.includes('grow from the ashes')) {
        (kicked ? pickTwoDifferent() : basics.slice(0, 1)).forEach(c => toBattlefield.push(c));
      } else if (nameLower.includes('rampant growth')) {
        basics.slice(0, 1).forEach(c => toBattlefield.push(c));
      } else {
        const picks = pickTwoDifferent();
        if (picks[0]) toBattlefield.push(picks[0]);
        if (picks[1]) toHand.push(picks[1]);
      }

      const mutations = [{type:'LIBRARY_SEARCHED',controller},{ type: 'LOG_MESSAGE', message: `"${item.card.name}" resolves. ${labelFor(controller)} searches its library...` }];
      if (agent) [...toBattlefield, ...toHand].forEach(land => mutations.push({ type: 'AGENT_EXILE', cardId: land.instanceId, owner: asSeat(controller, 'ai'), agent }));
      else {
      toBattlefield.forEach(land => mutations.push({ type: 'MOVE_CARD', cardId: land.instanceId, to: 'battlefield', controller, tapped: true, summoningSickness: false }));
      toHand.forEach(land => mutations.push({ type: 'MOVE_CARD', cardId: land.instanceId, to: 'hand', controller }));
      }
      mutations.push({ type: 'SHUFFLE_LIBRARY', controller });
      return { mutations };
    }
  },

  {
    id: 'etb-tutor-to-hand',
    // "When ~ enters, you may search your library for an <X> card, reveal it,
    // put it into your hand, then shuffle." (Elvish Harbinger and kin.)
    // Matches trigger wrappers too via the original card's oracle text.
    match: (card) => {
      // 0.7.0 P2 — an ETB tutor is a TRIGGER; the creature's own resolution is
      // it entering. Without the gate, casting the creature ran the tutor and
      // the creature never arrived.
      if (!scriptedSpellShapeOk(card)) return false;
      const text = registryTextOf(card).toLowerCase();
      return /(when|whenever).{0,40}enters/.test(text) &&
        /search your library for an? (\w+) card/.test(text) &&
        text.includes('into your hand');
    },
    resolve: ({ state, item, controller }) => {
      const source = item.card?.originalCard || item.card;
      const text = (source.rulesText || '').toLowerCase();
      const subtype = (text.match(/search your library for an? (\w+) card/) || [])[1] || 'creature';
      const pretty = subtype[0].toUpperCase() + subtype.slice(1);
      const displayName = source.name || item.card.name;

      if (seatIsHuman(state, controller) && !searchAgentOf(state, asSeat(controller, 'ai'))) {
        return {
          requests: [{
            type: 'search',
            sourceCardName: displayName,
            subtype,
            slotConfig: [{ id: 'hand', label: `To Hand (${pretty})`, count: 1 }]
          }]
        };
      }

      // AI: find the first matching card in its library, to hand, then shuffle
      const matches = searchableCards(state, asSeat(controller, 'ai')).filter(c =>
        effectiveTypeLine(c,computeStatics(state)).toLowerCase().includes(subtype) ||
        (c.name || '').toLowerCase().includes(subtype));
      if (matches.length === 0) {
        return { mutations: [{type:'LIBRARY_SEARCHED',controller},{ type: 'LOG_MESSAGE', message: `"${displayName}" ETB: ${labelFor(controller)} searches its library but finds no ${pretty} card (fails to find).` }, { type: 'SHUFFLE_LIBRARY', controller }] };
      }
      const pick = matches[0];
      // EDHREC cluster 319 — an opponent's Opposition Agent exiles the find for its controller.
      const agent = searchAgentOf(state, asSeat(controller, 'ai'));
      return {
        mutations: [
          {type:'LIBRARY_SEARCHED',controller},
          ...(agent ? [{ type: 'AGENT_EXILE', cardId: pick.instanceId, owner: asSeat(controller, 'ai'), agent }] : [
          { type: 'LOG_MESSAGE', message: `"${displayName}" ETB: ${labelFor(controller)} searches its library for "${pick.name}" and puts it into its hand.` },
          { type: 'MOVE_CARD', cardId: pick.instanceId, to: 'hand', controller }]),
          { type: 'SHUFFLE_LIBRARY', controller }
        ]
      };
    }
  },

  {
    id: 'fetch-land',
    // Activated sac-search ability (Evolving Wilds / true fetches). The ability
    // stack item wraps the land as originalCard; the fetch itself was already
    // sacrificed by the activation-cost path. True fetches pay 1 life.
    match: (card) => {
      const source = card?.originalCard || card;
      // This legacy resolver finds one land. Multi-card searches use the
      // compiled search path, which preserves count and shared-type rules.
      return !!(card?.isAbility && isFetchLand(source) && !/search your library for up to (?:two|three|four|\d+)\b/i.test(source.rulesText || ''));
    },
    resolve: ({ state, item, controller }) => {
      const source = item.card?.originalCard || item.card;
      const { subtypes, basicOnly } = fetchTargets(source);
      const lifeCost = isTrueFetch(source) ? 1 : 0;
      const subtypeLabel = basicOnly ? 'basic land' : subtypes.join(' or ');

      const matches = (lib) => (lib || []).filter(c => {
        const tl = (c.typeLine || '').toLowerCase();
        const nm = (c.name || '').toLowerCase();
        if (!tl.includes('land')) return false;
        if (basicOnly && !tl.includes('basic')) return false;
        return subtypes.some(s => tl.includes(s) || nm.includes(s));
      });

      const lifeMutation = lifeCost > 0
        ? [{ type: 'CHANGE_LIFE', target: controller, amount: -lifeCost }]
        : [];

      if (seatIsHuman(state, controller) && !searchAgentOf(state, asSeat(controller, 'ai'))) {
        return {
          requests: [{
            type: 'fetchSearch',
            sourceCardName: source.name,
            fetchSubtypes: subtypes,
            basicOnly,
            // 0.3.0 R2: the player pays activation costs when the ability is
            // activated (rules-correct), and the ability compiler reads the
            // printed "Pay 1 life" from the cost clause. Charging lifeCost
            // again here would double it — which is what shipped through
            // 0.2.2, where the old handler also paid 1 life on activation.
            lifeCost: 0,
            slotConfig: [{ id: 'battlefield', label: `To Battlefield (${subtypeLabel})`, count: 1, tapped: !isTrueFetch(source) }]
          }]
        };
      }

      // AI auto-fetch: first matching land to the battlefield (tapped for slow
      // fetches, untapped for true fetches), then shuffle.
      const lib = searchableCards(state, asSeat(controller, 'ai'));
      const found = matches(lib)[0];
      const who = labelFor(controller);
      const mutations = [
        {type:'LIBRARY_SEARCHED',controller},
        { type: 'LOG_MESSAGE', message: `${who} sacrifices "${source.name}" to search its library for a ${subtypeLabel} card.` },
        ...lifeMutation
      ];
      // EDHREC cluster 319 — an opponent's Opposition Agent exiles the find for its controller.
      const agent = searchAgentOf(state, asSeat(controller, 'ai'));
      if (found && agent) {
        mutations.push({ type: 'AGENT_EXILE', cardId: found.instanceId, owner: asSeat(controller, 'ai'), agent });
      } else if (found) {
        mutations.push({ type: 'MOVE_CARD', cardId: found.instanceId, to: 'battlefield', controller, tapped: !isTrueFetch(source), summoningSickness: false });
        mutations.push({ type: 'LOG_MESSAGE', message: `${who} puts "${found.name}" onto the battlefield${isTrueFetch(source) ? '' : ' tapped'}.` });
      } else {
        mutations.push({ type: 'LOG_MESSAGE', message: `${who} fails to find a matching land.` });
      }
      mutations.push({ type: 'SHUFFLE_LIBRARY', controller });
      return { mutations };
    }
  },

  {
    id: 'brainstorm',
    // EDHREC cluster 266 — and Brainsurge's "Draw four cards, then put two
    // cards from your hand on top of your library in any order": the printed
    // count, the same two put back.
    match: (card) => nameIncludes('brainstorm')(card) || BRAINSURGE_RE.test(registryTextOf(card)),
    resolve: ({ state, controller, item }) => {
      const draws = BRAINSURGE_RE.test(registryTextOf(item?.card)) ? 4 : 3;
      const name = (item?.card?.originalCard || item?.card)?.name || 'Brainstorm';
      if (seatIsHuman(state, controller)) {
        return { requests: [{ type: 'brainstorm', draw: draws }] };
      }
      // AI: draw 3 (or 4), put the 2 lowest-scoring cards back on top
      const seat = asSeat(controller, 'ai');
      const library = state[zoneKey(seat, 'Library')] || [];
      const drawCount = Math.min(draws, library.length);
      const futureHand = [...(state[zoneKey(seat, 'Hand')] || []), ...library.slice(0, drawCount)];
      const putBack = putBackChoice(state, seat, futureHand, 2);

      const mutations = [
        { type: 'LOG_MESSAGE', message: `${labelFor(controller)}'s "${name}" resolves: draw ${draws}, put 2 back.` },
        { type: 'DRAW_CARDS', controller, amount: drawCount }
      ];
      // EDHREC cluster 464 — the cards put back are not named.
      putBack.forEach(c => mutations.push({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'library', controller, position: 'top', unrevealed: true }));
      return { mutations };
    }
  },

  {
    id: 'whelming-wave',
    match: nameIncludes('whelming wave'),
    resolve: ({ state, item }) => {
      const isSeaMonster = (c) => {
        const type = (c.typeLine || '').toLowerCase();
        return type.includes('kraken') || type.includes('leviathan') ||
          type.includes('octopus') || type.includes('serpent');
      };
      const bounced = allOf(state, 'Battlefield')
        .filter(c => isCreature(c) && !isSeaMonster(c));
      const mutations = [{
        type: 'LOG_MESSAGE',
        message: `"${item.card.name}" resolves: ${bounced.length} non-sea-monster creature(s) return to their owners' hands.`
      }];
      bounced.forEach(c => mutations.push({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'hand' }));
      return { mutations };
    }
  },

  {
    id: 'board-wipe',
    // Wrath of God / Day of Judgment / Damnation: destroy all creatures.
    // Blasphemous Act (13 dmg): approximated as toughness <= 13.
    // In Garruk's Wake: creatures you don't control. Toxic Deluge -X/-X:
    // approximated as toughness <= X (X from cast).
    match: nameIncludes('wrath of god', 'day of judgment', 'damnation',
      'blasphemous act', "in garruk's wake", 'toxic deluge'),
    resolve: ({ item }) => {
      const name = (item.card.name || '').toLowerCase();
      let filter = { types: ['creature'], excludeIndestructible: true };
      let note = 'destroys all creatures';

      if (name.includes('blasphemous act')) {
        filter = { types: ['creature'], toughnessMax: 13, excludeIndestructible: true };
        note = 'deals 13 damage to each creature (toughness 13 or less dies)';
      } else if (name.includes("in garruk's wake")) {
        // `'opponents'` — every live seat but the caster's, resolved by the
        // applier against the batch's controller.
        filter = { types: ['creature'], side: 'opponents', excludeIndestructible: true };
        note = "destroys each creature you don't control";
      } else if (name.includes('toxic deluge')) {
        const x = item.card.xValue || 0;
        filter = { types: ['creature'], toughnessMax: x, excludeIndestructible: true };
        note = `gives each creature -${x}/-${x} (toughness ${x} or less dies)`;
      }

      return {
        mutations: [
          { type: 'LOG_MESSAGE', message: `"${item.card.name}" resolves: ${note}. Indestructible creatures survive.` },
          { type: 'DESTROY_ALL', filter, noRegeneration:/can'?t be regenerated/i.test(item.card.rulesText||'') }
        ]
      };
    }
  },

  {
    // 0.7.19 — Martial Coup: "Create X 1/1 white Soldier creature tokens. If
    // X is 5 or more, destroy all other creatures." Registry rather than
    // compiled ON PURPOSE: "other" means other than the new Soldiers, so the
    // wipe must land BEFORE the mint — an ordering the compiled path cannot
    // express (its atoms emit in printed order). X is the cast's own X, the
    // toxic-deluge read.
    id: 'martial-coup',
    match: nameIncludes('martial coup'),
    resolve: ({ item, controller }) => {
      const x = Math.max(0, parseInt(item.card.xValue, 10) || 0);
      const mutations = [{
        type: 'LOG_MESSAGE',
        message: x === 0
          ? `"${item.card.name}" resolves with X=0 — no tokens, no wipe.`
          : `"${item.card.name}" resolves with X=${x}: ${x} Soldier token(s)${x >= 5 ? ' — and every other creature is destroyed first' : ''}.`
      }];
      if (x >= 5) {
        mutations.push({ type: 'DESTROY_ALL', filter: { types: ['creature'], excludeIndestructible: true } });
      }
      if (x > 0) {
        mutations.push({
          type: 'CREATE_TOKEN', controller,
          name: 'Soldier Token', typeLine: 'Token Creature — Soldier',
          power: 1, toughness: 1, color: 'white', amount: x,
          rulesText: '1/1 white Soldier creature token.', custom: true
        });
      }
      return { mutations };
    }
  },

  {
    // 0.7.19 — Entrapment Maneuver: "Target player sacrifices an attacking
    // creature of their choice. You create X 1/1 white Soldier creature
    // tokens, where X is that creature's toughness." The target degenerates
    // to the OPPONENT (the FACE_PHRASE convention — the only aim worth
    // offering in heads-up), and the sacrifice is THEIR choice: an AI victim
    // gives up its lowest effective toughness (least value lost AND fewest
    // tokens handed over); a player victim picks on the cardPick channel,
    // each candidate's toughness precomputed here so the completion handler
    // reads a number rather than re-deriving stats. No attackers is an
    // honest nothing.
    id: 'entrapment-maneuver',
    match: nameIncludes('entrapment maneuver'),
    resolve: ({ state, item, controller }) => {
      // "Target player": a registry effect cannot ask, so the controller's
      // policy decides among the live opponents WITH an attacking creature
      // (`wipe`: the largest board); at one opponent it is that opponent and
      // the line is today's.
      const opponents = opponentsOf(state, controller);
      const withAttackers = opponents.filter(s => (state[zoneKey(s, 'Battlefield')] || []).some(c => c.attacking));
      const victim = withAttackers.length > 1
        ? chooseOpponent(state, controller, { purpose: 'wipe', candidates: withAttackers })
        : (withAttackers[0] || opponents[0] || null);
      const attackers = victim ? (state[zoneKey(victim, 'Battlefield')] || []).filter(c => c.attacking) : [];
      if (attackers.length === 0) {
        return {
          mutations: [{
            type: 'LOG_MESSAGE',
            message: victim
              ? `"${item.card.name}": ${labelFor(victim)} controls no attacking creature — nothing is sacrificed.`
              : `"${item.card.name}": no opponent to target — nothing is sacrificed.`
          }]
        };
      }
      const policyNote = withAttackers.length > 1 ? ' (policy: largest board)' : '';
      const fieldKey = zoneKey(victim, 'Battlefield');
      const toughnessOf = (c) => {
        const t = effectiveStats(state, c).toughness;
        return Number.isFinite(t) ? Math.max(0, t) : 0;
      };
      const soldierMint = (n, forSide) => ({
        type: 'CREATE_TOKEN', controller: forSide,
        name: 'Soldier Token', typeLine: 'Token Creature — Soldier',
        power: 1, toughness: 1, color: 'white', amount: n,
        rulesText: '1/1 white Soldier creature token.', custom: true
      });
      if (seatIsAi(state, victim)) {
        const pick = [...attackers].sort((a, b) => toughnessOf(a) - toughnessOf(b))[0];
        const x = toughnessOf(pick);
        return {
          mutations: [
            { type: 'LOG_MESSAGE', message: `"${item.card.name}": ${labelFor(victim)}${policyNote} sacrifices "${pick.name}" (toughness ${x}) — ${x} Soldier token(s) for the caster.` },
            { type: 'MOVE_CARD', cardId: pick.instanceId, to: 'graveyard', controller: victim, sacrifice:true },
            ...(x > 0 ? [soldierMint(x, controller)] : [])
          ]
        };
      }
      return {
        requests: [{
          type: 'cardPick', zone: fieldKey,
          candidateIds: attackers.map(c => c.instanceId),
          count: 1, min: 1, action: 'sacrificeForTokens',
          // Cancel gives up the LEAST — this pick costs its own controller.
          autoPick: 'smallest',
          rider: {
            tokensFor: controller,
            toughnessOf: Object.fromEntries(attackers.map(c => [c.instanceId, toughnessOf(c)]))
          },
          label: `sacrifice an attacking creature — ${labelFor(controller)} gets Soldier tokens equal to its toughness`,
          sourceCardName: item.card.name
        }]
      };
    }
  },

  {
    // 0.6.0 E11b — Victimize: choose two creature cards in your graveyard,
    // sacrifice a creature, the chosen return tapped. A chained graveyard
    // pick: the first pick STASHES its ids on the follow-up (no mutations
    // yet — the return is contingent on the sacrifice landing), the
    // sacrifice pick applies both halves. Targets are resolution-time
    // picks, the E11a house rule for non-battlefield zones.
    id: 'victimize',
    match: nameIncludes('victimize'),
    resolve: ({ state, item, controller }) => {
      const gyKey = zoneKey(asSeat(controller, 'ai'), 'Graveyard');
      const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
      const isCreatureCard = (c) => (c.typeLine || '').toLowerCase().includes('creature');
      const gyCreatures = (state[gyKey] || []).filter(isCreatureCard);
      const fieldCreatures = (state[fieldKey] || []).filter(isCreatureCard);
      if (gyCreatures.length === 0 || fieldCreatures.length === 0) {
        return { mutations: [{ type: 'LOG_MESSAGE', message: `"${item.card.name}": ${gyCreatures.length === 0 ? 'no creature card in the graveyard' : 'no creature to sacrifice'} — the spell does nothing.` }] };
      }
      if (seatIsHuman(state, controller)) {
        const wantN = Math.min(2, gyCreatures.length);
        return {
          requests: [{
            type: 'cardPick', zone: gyKey,
            filterTypes: ['creature'], count: wantN, min: wantN,
            action: 'stash',
            label: `choose ${wantN === 2 ? 'two creature cards' : 'a creature card'} in your graveyard — they return tapped after the sacrifice`,
            sourceCardName: item.card.name,
            then: {
              zone: fieldKey, filterTypes: ['creature'],
              count: 1, min: 1, action: 'sacrificeThenReturn', tapped: true,
              // Cancel gives up the CHEAPEST — this pick costs its own
              // controller, unlike the opponent-facing destroys.
              autoPick: 'smallest',
              label: 'sacrifice a creature — the chosen cards return tapped',
              sourceCardName: item.card.name
            }
          }]
        };
      }
      const sac = [...fieldCreatures].sort((a, b) => (a.cmc || 0) - (b.cmc || 0))[0];
      const back = [...gyCreatures].sort((a, b) => (b.cmc || 0) - (a.cmc || 0)).slice(0, 2);
      return {
        mutations: [
          { type: 'LOG_MESSAGE', message: `"${item.card.name}": ${labelFor(controller)} sacrifices "${sac.name}" and returns ${back.map(c => `"${c.name}"`).join(', ')} tapped.` },
          { type: 'MOVE_CARD', cardId: sac.instanceId, to: 'graveyard', sacrifice:true },
          ...back.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller, tapped: true }))
        ]
      };
    }
  },

  {
    // 0.6.0 E9b — Chaos Warp: tuck the target into its OWNER's library,
    // shuffle, then reveal-and-route the top (permanent → battlefield,
    // else it stays on top, revealed). The reveal is the REVEAL_TOP_ROUTE
    // verb; the tuck routes through MOVE_CARD so CR 400.3 ownership holds.
    id: 'chaos-warp',
    match: nameIncludes('chaos warp'),
    targetSpec: { legal: () => true, hint: 'any permanent' },
    resolve: ({ state, item }) => {
      const targetId = item.targetCardIds?.[0] || item.targetCardId;
      const target = findTargetAnywhere(state, targetId);
      if (!target) {
        return { mutations: [{ type: 'LOG_MESSAGE', message: `"${item.card.name}": the target is gone — the spell does nothing.` }] };
      }
      // Ownership is answered in ONE place (rule 8): the same ownerOf the
      // MOVE_CARD below consults, or the shuffle and the reveal could run
      // on a different library than the tuck (review-caught drift).
      const ownerSide = ownerOf(target, seatOfPermanent(state, targetId) || 'ai');
      // CR 903.9b — a commander headed for the library may go to the
      // command zone instead, and this engine cannot recover a commander
      // from a library at all. Policy: the owner always takes the zone
      // (the near-universal real choice, declared); the reveal half still
      // happens — the library was never searched or changed, no shuffle.
      if (target.isCommander) {
        return {
          mutations: [
            { type: 'LOG_MESSAGE', message: `"${item.card.name}": "${target.name}" goes to the Command Zone instead of the library (CR 903.9b).` },
            // EDHREC cluster 551 — a merged commander's other cards are shuffled in (engine/mutate.js).
            { type: 'MOVE_CARD', cardId: targetId, to: 'commandZone', insteadOf: 'library' },
            ...(target.mergedCards ? [{ type: 'SHUFFLE_LIBRARY', controller: ownerSide }] : []),
            { type: 'REVEAL_TOP_ROUTE', controller: ownerSide, match: 'permanent', matchTo: 'battlefield', otherTo: 'top' }
          ]
        };
      }
      return {
        mutations: [
          { type: 'LOG_MESSAGE', message: `"${item.card.name}": "${target.name}" is shuffled into its owner's library.` },
          { type: 'MOVE_CARD', cardId: targetId, to: 'library' },
          { type: 'SHUFFLE_LIBRARY', controller: ownerSide },
          { type: 'REVEAL_TOP_ROUTE', controller: ownerSide, match: 'permanent', matchTo: 'battlefield', otherTo: 'top' }
        ]
      };
    }
  },

  {
    id: 'beast-within',
    match: nameIncludes('beast within'),
    targetSpec: { legal: () => true, hint: 'any permanent' },
    resolve: (args) => {
      const result = destroyTargetResolve(() => true, 'any permanent')(args);
      if (result.destroyedTarget) {
        // "That permanent's controller creates" — the seat whose field it sat on.
        const holder = seatOfPermanent(args.state, result.destroyedTarget.instanceId) || 'ai';
        result.mutations.push({
          type: 'CREATE_TOKEN', controller: holder, name: 'Beast',
          typeLine: 'Token Creature — Beast', power: 3, toughness: 3, amount: 1,
          rulesText: '3/3 green Beast creature token.'
        });
      }
      return result;
    }
  },

  {
    id: 'putrefy',
    match: nameIncludes('putrefy'),
    targetSpec: {
      legal: (c) => /creature|artifact/.test((c.typeLine || '').toLowerCase()),
      hint: 'a creature or artifact'
    },
    resolve: destroyTargetResolve(
      (c) => /creature|artifact/.test((c.typeLine || '').toLowerCase()),
      'creature or artifact')
  },

  {
    id: 'abrupt-decay',
    match: nameIncludes('abrupt decay'),
    targetSpec: {
      legal: (c) => !(c.typeLine || '').toLowerCase().includes('land') && (c.cmc || 0) <= 3,
      hint: 'a nonland permanent with mana value 3 or less'
    },
    resolve: destroyTargetResolve(
      (c) => !(c.typeLine || '').toLowerCase().includes('land') && (c.cmc || 0) <= 3,
      'nonland, mana value 3 or less')
  },

  {
    id: 'heroic-intervention',
    match: nameIncludes('heroic intervention'),
    resolve: ({ state, item, controller }) => {
      const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
      const ids = (state[fieldKey] || []).map(c => c.instanceId);
      return {
        mutations: [
          { type: 'LOG_MESSAGE', message: `"${item.card.name}": ${labelFor(controller)}'s permanents gain hexproof and indestructible until end of turn.` },
          { type: 'GRANT_TEMP', cardIds: ids, flags: ['hexproof', 'indestructible', 'hasHeroicStatus'] }
        ]
      };
    }
  },

  {
    id: 'overwhelming-stampede',
    match: nameIncludes('overwhelming stampede'),
    resolve: ({ state, item, controller }) => {
      const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
      const creatures = (state[fieldKey] || []).filter(isCreature);
      const greatestPower = creatures.reduce((max, c) => Math.max(max, effectiveStats(state, c).power), 0);
      return {
        mutations: [
          { type: 'LOG_MESSAGE', message: `"${item.card.name}": ${labelFor(controller)}'s creatures get +${greatestPower}/+${greatestPower} and trample until end of turn.` },
          {
            type: 'GRANT_TEMP',
            cardIds: creatures.map(c => c.instanceId),
            tempPower: greatestPower,
            tempToughness: greatestPower,
            flags: ['hasTrampleStatus']
          }
        ]
      };
    }
  },

  {
    id: 'elvish-promenade',
    match: nameIncludes('elvish promenade'),
    resolve: ({ state, item, controller }) => {
      const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
      const elfCount = (state[fieldKey] || [])
        .filter(c => (c.typeLine || '').toLowerCase().includes('elf')).length;
      if (elfCount === 0) {
        return { mutations: [{ type: 'LOG_MESSAGE', message: `"${item.card.name}" resolves, but ${labelFor(controller)} controls no Elves.` }] };
      }
      return {
        mutations: [
          { type: 'LOG_MESSAGE', message: `"${item.card.name}": creating ${elfCount} 1/1 Elf Warrior token(s).` },
          {
            type: 'CREATE_TOKEN', controller, name: 'Elf Warrior',
            typeLine: 'Token Creature — Elf Warrior', power: 1, toughness: 1,
            amount: elfCount, rulesText: '1/1 green Elf Warrior creature token.'
          }
        ]
      };
    }
  },

  {
    id: 'reanimate',
    // Graveyard recursion to the BATTLEFIELD (Reanimate, Persist, Exhume,
    // Unburial Rites, Liliana's −3). Oracle-pattern matched so imported decks
    // work without a per-card entry.
    //
    // 0.3.1 S3 widened this after measuring two real decks. The old patterns
    // required the exact phrase "target creature card from your graveyard",
    // which missed:
    //   - an adjective before the noun ("target NONLEGENDARY creature card" — Persist)
    //   - "a graveyard" / "their graveyard" ("put target creature card from A
    //     graveyard onto the battlefield" — Reanimate itself did not match!)
    //   - "each player puts a creature card from their graveyard" (Exhume)
    // Life cost is read from "lose life equal to its mana value" (Reanimate).
    match: (card) => {
      // 0.6.0 E2 — two refusals, both from live mis-executions found while
      // scoping the four-decks corpus (docs/milestones/four-decks-060.md):
      //
      // (1) A PERMANENT's recursion text necessarily lives inside one of its
      // abilities, and the resolving spell is the permanent ENTERING — not
      // that ability. Matching the full text meant casting Kroxa and Kunoros
      // (or Liliana, Necromancy, Virtue of Persistence…) performed a free,
      // costless reanimation at cast, probe-pinned 2026-08-21. A trigger or
      // ability WRAPPER still matches on its original card's text — that is
      // the path Sheoldred's upkeep trigger and Liliana's −3 resolve
      // through, and there the recursion really is what is resolving.
      // 0.7.0 P2 — the gate is `scriptedSpellShapeOk` now, shared with the
      // three sibling entries that never had one.
      if (!scriptedSpellShapeOk(card)) return false;
      const text = registryTextOf(card).toLowerCase();
      // (2) A recursion phrase behind a reflexive gate ("you may exile five
      // cards from your graveyard. When you do, return target creature
      // card…" — Kroxa) has a COST this entry cannot charge. Claiming it
      // reanimates for free; refuse the whole card and let the enactor (or
      // the E11 machinery) own it.
      const sentence = text.split(/[.\n]/).find(s => RECURSION_TO_FIELD.test(s));
      if (sentence && /\b(?:when|if) you do\b/.test(sentence)) return false;
      // (3) A card put onto the battlefield under ANOTHER player's control
      // (The Beamtown Bullies: "… under their control. It gains haste. Goad
      // it. …") is not this entry's return: it put the card under its
      // owner's control and dropped every rider. engine/opponentReanimation.js
      // owns that sentence group.
      if (sentence && /\bunder their control\b/.test(sentence)) return false;
      if (!RECURSION_TO_FIELD.test(text)) return false;
      // 0.7.7 review — the same rule-9 refusal O2 gave `recursion-to-hand`,
      // which was wired into ONE of the two recursion entries and should
      // always have been in both. Incarnation Technique ("Mill five cards,
      // then return a creature card from your graveyard to the battlefield")
      // is structurally identical to Overlord of the Balemurk and was still
      // resolving here with its mill dropped on the floor; Extract from
      // Darkness is the second. Both now fall to a rung that serves the whole
      // clause. Same narrow predicate: only a sibling an emitter would
      // actually produce mutations for counts.
      // Same intervening-if posture as recursion-to-hand (the Golbez fix).
      if (interveningIfFor(card, ['reanimate'], RECURSION_TO_FIELD).unreadable) return false;
      // EDHREC cluster 237 — "Suspect it." is a rider on the returned card
      // (It Doesn't Add Up), applied from the pick below.
      // EDHREC cluster 555 — and "You take the initiative." (From the
      // Catacombs), taken once the card has returned.
      return !dropsAnEmittingSibling(card, ['reanimate'], RECURSION_TO_FIELD, e => (e.kind === 'suspect' && e.scope === 'it') || e.kind === 'takeInitiative');
    },
    resolve: ({ state, item, controller }) => {
      const source = item.card?.originalCard || item.card;
      // CR 603.4 — the intervening-if is re-checked as the trigger resolves.
      const reGate = interveningIfFor(item.card, ['reanimate'], RECURSION_TO_FIELD);
      if (reGate.condition && !evaluateCondition(state, reGate.condition, controller, source)) {
        return { mutations: [conditionNotMetLine(source, reGate.condition)] };
      }
      const text = (source.rulesText || '').toLowerCase();
      // 0.7.9 X3 — WHOSE graveyard. `RECURSION_TO_FIELD` has accepted "from A
      // graveyard" since 0.3.1, but this resolve hardcoded the controller's
      // OWN pile, so Reanimate — whose printed text is "Put target creature
      // card from A graveyard onto the battlefield under your control", and
      // whose entire purpose is taking the best thing your opponent lost —
      // could never reach it. Executed on the real card with only the AI's
      // graveyard stocked: it resolved, moved nothing, and logged "PLAYER has
      // no creature cards in their graveyard" while an Archon of Cruelty sat
      // in the other pile.
      //
      // "your graveyard" stays own-pile-only (Zombify, Unburial Rites). Nine
      // corpus cards read the wider form: Reanimate, Necromancy, Animate Dead,
      // The Cruelty of Gix III, Coalstoke Gearhulk, From the Catacombs,
      // Captain N'ghathrod, Extract from Darkness, Breach the Multiverse.
      // The pile rule is `reanimatePiles` (below the registry), shared with
      // the fizzle gate and the engine seats' target check.
      const anyGraveyard = /from (?:a|its owner's) graveyard/.test(text);
      const own = asSeat(controller, 'ai');
      const piles = reanimatePiles(state, source, controller);
      const pileOf = (seat) => (state[zoneKey(seat, 'Graveyard')] || []);
      // EDHREC cluster 133 — a creature sacrificed to cast this spell was on
      // the battlefield when its target was chosen (CR 601.2c before 601.2h).
      const sacrificedForCast = new Set(item.costSacrificedIds || []);
      const creatures = reanimateCandidates(state, source, controller).filter(c => !sacrificedForCast.has(c.instanceId));

      if (creatures.length === 0) {
        const where = piles.length > 2 ? 'any' : 'either';
        return { mutations: [{ type: 'LOG_MESSAGE', message: `"${source.name}" resolves, but there ${anyGraveyard ? `is no creature card in ${where} graveyard` : `is no creature card in ${labelFor(controller)}'s graveyard`}.` }] };
      }

      // Life cost: "you lose life equal to that card's mana value" (Reanimate)
      const lifePerMv = /lose life equal to (its|that card's) mana value/.test(text);
      // 0.7.4 T2 — the GAIN twin (Sister Hospitaller: "You gain life equal
      // to its mana value"). Reported live: the reanimation worked, the
      // rider silently vanished, and the log claimed a clean resolve — the
      // rule-9 shape. The amount depends on the PICK, so it travels as a
      // marker and is computed from the picked card, exactly as lifePerMv.
      const gainPerMv = /gain life equal to (its|that card's|that creature's) mana value/.test(text);
      // 0.7.7 W3 — "…and attach this enchantment to it" (Necromancy).
      // Reported live: the reanimation worked and the enchantment sat
      // unattached, which since 0.7.6 V2 also breaks its own
      // leaves-the-battlefield sacrifice clause — every host-bound rule now
      // reads attachedTo. Another member of the rider class 0.7.4 T2 named,
      // and it travels the same way: a marker on the request, applied from
      // the pick.
      const attachSource = /attach (?:this enchantment|it) to (?:it|that creature)/i.test(text);
      // EDHREC cluster 237 — "Suspect it." (It Doesn't Add Up), the same kind of rider.
      const suspectIt = /(?:^|[.\n]\s*)suspect it\b/i.test(text);
      // EDHREC cluster 555 — From the Catacombs: "… onto the battlefield under
      // your control with a corpse counter on it. You take the initiative. If
      // that creature would leave the battlefield, exile it instead of putting
      // it anywhere else." The counter and the exile replacement ride the
      // returned card (mutations.js `leavesToExile`, unearth's replacement
      // alone); the initiative is taken once it has returned.
      const entryCounter = (text.match(/onto the battlefield under your control with an? ([a-z+/-]+) counter on it/) || [])[1] || null;
      const takesInitiative = /(?:^|[.\n]\s*)you take the initiative\b/.test(text);
      const leavesToExile = /\bif that creature would leave the battlefield, exile it instead of putting it anywhere else\b/.test(text);
      const grantHaste = /\bthat creature gains haste\b/i.test(text);
      const exileAtEndStep = /\bexile it at the beginning of the next end step\b/i.test(text);
      const putRiders = (grantHaste || exileAtEndStep)
        ? { ...(grantHaste ? { haste: true } : {}), ...(exileAtEndStep ? { departure: 'exile', sourceName: source.name } : {}), sourceName: source.name }
        : null;
      const named = item.targetCardId ? creatures.find(c => c.instanceId === item.targetCardId) : null;

      if (seatIsHuman(state, controller) && !named) {
        return {
          requests: [{
            type: 'graveyardPick',
            destination: 'battlefield',
            sourceCardName: source.name,
            lifePerMv,
            gainPerMv,
            attachSource,
            suspectIt,
            ...(putRiders ? { riders: putRiders } : {}),
            ...(entryCounter ? { entryCounter } : {}), ...(takesInitiative ? { takesInitiative } : {}), ...(leavesToExile ? { leavesToExile } : {}),
            candidates: creatures.map(c => ({
              instanceId: c.instanceId, name: c.name, manaCost: c.manaCost,
              cmc: c.cmc || 0, power: c.power, toughness: c.toughness,
              typeLine: c.typeLine, imageUrl: c.imageUrl
            }))
          }]
        };
      }

      // AI (or pre-targeted human cast/splice): return the named target, else
      // highest-MV creature from the eligible piles.
      const best = named || [...creatures].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
      const fromSeat = piles.find(seat => pileOf(seat).some(c => c.instanceId === best.instanceId));
      const fromFoe = fromSeat !== own;
      const mutations = [
        { type: 'LOG_MESSAGE', message: `"${source.name}": ${labelFor(controller)} returns "${best.name}" from ${fromFoe ? `${labelFor(fromSeat)}'s` : 'its'} graveyard to the battlefield.` },
        { type: 'MOVE_CARD', cardId: best.instanceId, to: 'battlefield', controller,
          ...(putRiders ? { putRiders } : {}),
          ...(entryCounter ? { entryCounters: { [entryCounter]: 1 } } : {}), ...(leavesToExile ? { leavesToExile: { sourceName: source.name } } : {}) }
      ];
      // EDHREC — the AI's Necromancy attaches itself too (0.7.7 W3 gave the
      // human path this; the AI's entered unattached, so its printed
      // leave-sacrifice could never find the creature).
      if (attachSource) mutations.push({ type: 'ATTACH_AURA', auraId: source.instanceId, hostId: best.instanceId, sourceName: source.name });
      if (suspectIt) mutations.push({ type: 'SUSPECT', cardId: best.instanceId, sourceName: source.name });
      if (lifePerMv && (best.cmc || 0) > 0) {
        mutations.push({ type: 'CHANGE_LIFE', target: controller, amount: -(best.cmc || 0) });
      }
      if (gainPerMv && (best.cmc || 0) > 0) {
        mutations.push(
          { type: 'CHANGE_LIFE', target: controller, amount: (best.cmc || 0) },
          { type: 'LOG_MESSAGE', message: `"${source.name}": ${labelFor(controller)} gains ${best.cmc || 0} life.` });
      }
      if (takesInitiative) mutations.push({ type: 'TAKE_INITIATIVE', controller });
      return { mutations };
    }
  },

  {
    id: 'land-ramp-search',
    // "Search your library for a basic land card, put that card onto the
    // battlefield tapped, then shuffle" — Solemn Simulacrum, Sakura-Tribe
    // Elder, Farhaven Elf, and the many ramp creatures that share the wording.
    // Generic oracle match so imported decks work; the four named ramp SPELLS
    // keep their own entry above, which wins because it is registered first.
    //
    // Untapped variants ("put it onto the battlefield" with no "tapped") are
    // honoured too — Wood Elves fetches an untapped Forest.
    // 0.7.0 P2 — same gate. rampTextOf IS registryTextOf now.
    match: (card) => scriptedSpellShapeOk(card) && !!parseLandRamp(rampTextOf(card)),
    resolve: ({ state, item, controller }) => {
      const source = item.card?.originalCard || item.card;
      const spec = parseLandRamp(rampTextOf(item.card));
      // EDHREC cluster 555 — "You take the initiative." printed after the
      // search (Explore the Underdark): taken once the search is done.
      const takesInitiative = /(?:^|[.\n]\s*)you take the initiative\b/i.test(rampTextOf(item.card));
      const label = spec.basicOnly
        ? `To Battlefield (Basic land${spec.tapped ? ', tapped' : ''})`
        : `To Battlefield (${spec.subtype}${spec.tapped ? ', tapped' : ''})`;

      if (seatIsHuman(state, controller) && !searchAgentOf(state, asSeat(controller, 'ai'))) {
        return {
          requests: [{
            type: 'search',
            sourceCardName: source.name,
            basicOnly: spec.basicOnly,
            subtype: spec.basicOnly ? '' : spec.subtype,
            // 0.6.3 — the EXPLICIT filter (0.3.4 V1's channel), which the
            // picker honours ahead of its rules-text heuristics. Without it
            // this request arrived carrying only `basicOnly`, a field the
            // picker read solely inside its fetch-land branch, and the search
            // fell through to "allow any card": Migration Path offered
            // Arixmethes and every other nonland in the deck. Same descriptor
            // shape as the compiled search rung (abilities.parseSearchFilter),
            // so both pickers agree on what is legal.
            cardFilter: spec.basicOnly
              ? { types: ['land'], basicOnly: true }
              : (spec.subtype && spec.subtype !== 'land'
                ? { types: ['land'], subtypes: [spec.subtype] }
                : { types: ['land'] }),
            slotConfig: [{ id: 'battlefield', label, count: spec.count, tapped: spec.tapped }],
            ...(takesInitiative ? { afterSearchEffects: [{ kind: 'takeInitiative' }] } : {})
          }]
        };
      }

      // AI resolves programmatically against its own library
      const lib = searchableCards(state, asSeat(controller, 'ai'));
      const matches = lib.filter(c => {
        const tl = (c.typeLine || '').toLowerCase();
        if (!tl.includes('land')) return false;
        if (spec.basicOnly) return tl.includes('basic');
        return tl.includes(spec.subtype) || (c.name || '').toLowerCase().includes(spec.subtype);
      });
      const found = matches.slice(0, spec.count);
      const mutations = [{type:'LIBRARY_SEARCHED',controller},{
        type: 'LOG_MESSAGE',
        message: found.length > 0
          ? `"${source.name}": ${labelFor(controller)} searches its library and puts ${found.map(c => `"${c.name}"`).join(', ')} onto the battlefield${spec.tapped ? ' tapped' : ''}.`
          : `"${source.name}": ${labelFor(controller)} searches its library but finds no matching land.`
      }];
      // EDHREC cluster 319 — an opponent's Opposition Agent exiles the finds for its controller.
      const agent = searchAgentOf(state, asSeat(controller, 'ai'));
      found.forEach(c => mutations.push(agent ? { type: 'AGENT_EXILE', cardId: c.instanceId, owner: asSeat(controller, 'ai'), agent } : {
        type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield',
        controller, tapped: spec.tapped, summoningSickness: false
      }));
      mutations.push({ type: 'SHUFFLE_LIBRARY', controller });
      if (takesInitiative) mutations.push({ type: 'TAKE_INITIATIVE', controller });
      return { mutations };
    }
  },

  {
    id: 'filtered-wipe',
    // "Destroy all creatures with mana value 3 or less" (Austere Command's
    // modes, Culling Ritual-class). Oracle-pattern so imported decks work
    // without a named entry; DESTROY_ALL already understands mvMax (0.3.1 S5).
    match: (card) => {
      const source = card?.originalCard || card;
      return !!parseFilteredWipe(source?.rulesText || '');
    },
    resolve: ({ item, controller }) => {
      const source = item.card?.originalCard || item.card;
      const spec = parseFilteredWipe(source.rulesText || '');
      const bound = spec.direction === 'less' ? `mana value ${spec.value} or less` : `mana value ${spec.value} or greater`;
      return {
        mutations: [
          { type: 'LOG_MESSAGE', message: `"${source.name}" destroys all ${spec.type}s with ${bound}.` },
          {
            type: 'DESTROY_ALL',
            filter: spec.direction === 'less'
              ? { types: [spec.type], mvMax: spec.value, excludeIndestructible: true }
              // "or greater" has no mvMin, so express it as everything the
              // engine can see minus the cheap half: bound it generously.
              : { types: [spec.type], mvMin: spec.value, excludeIndestructible: true },
            controller
          }
        ]
      };
    }
  },

  {
    id: 'yshtola-extra-end-step',
    // Y'shtola Rhul: "At the beginning of your end step, exile target
    // creature you control, then return it to the battlefield under its
    // owner's control. Then if it's the first end step of the turn, there is
    // an additional end step after this step."
    //
    // A NAMED entry ABOVE 'blink' (matchEffect is first-match), because blink
    // was swallowing the additional-end-step sentence silently — reported
    // live, together with the trigger resolving with no target ever asked.
    // The extra step is granted only when the blink actually resolves (a
    // trigger whose target is gone does not resolve, CR 608.2b), and only on
    // the first end step of the turn, read from `endStepOrdinal` at
    // resolution time.
    asksTriggerTarget: true,
    match: (card) => {
      if (!scriptedSpellShapeOk(card)) return false;
      const source = card?.originalCard || card;
      const text = String(source?.rulesText || '');
      return /there is an additional end step after this step/i.test(text) && BLINK_RE.test(text);
    },
    targetSpecFor: (card) => blinkClauseFor(card),
    resolve: ({ state, item }) => {
      const source = item.card?.originalCard || item.card;
      const targetId = item.targetCardIds?.[0] || item.targetCardId;
      const target = findTargetAnywhere(state, targetId);
      if (!target) {
        return { mutations: [{ type: 'LOG_MESSAGE', message: `"${source.name}" resolves with no target to blink.` }] };
      }
      // "under its OWNER's control" — the review drove a stolen creature
      // being returned to the thief permanently. Battlefield side survives
      // only as the fallback hint for unstamped fixtures (the chaos-warp
      // pattern).
      const owner = ownerOf(target, seatOfPermanent(state, targetId) || 'ai');
      const firstEndStep = (state.endStepOrdinal || 1) === 1;
      return {
        mutations: [
          { type: 'LOG_MESSAGE', message: `"${source.name}" blinks "${target.name}" — it leaves and returns.` },
          { type: 'MOVE_CARD', cardId: targetId, to: 'exile', controller: owner },
          // EDHREC cluster 551 — a merged permanent returns as each of its cards (engine/mutate.js).
          ...mergedCardIds(target).map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'battlefield', controller: owner, summoningSickness: true })),
          ...(firstEndStep
            ? [{ type: 'ADD_END_STEP' }]
            : [{ type: 'LOG_MESSAGE', message: `"${source.name}": not the first end step of the turn — no additional end step.` }])
        ]
      };
    }
  },

  {
    id: 'blink',
    // "Exile target creature, then return it to the battlefield under its
    // owner's control" — Displace, Felidar Guardian, Flickerwisp, Ghostly
    // Flicker, Far Traveler. Five cards across two real decks (0.3.1 S5).
    //
    // Modelled as a re-entry rather than a true exile round trip: the card
    // leaves and comes straight back, which is what makes its ETB fire again.
    asksTriggerTarget: true,
    match: (card) => {
      // 0.7.3 S1 — the P2 gate, here too: a PERMANENT whose trigger says
      // "exile target creature, then return it" (Y'shtola Rhul's end step)
      // is not itself a blink SPELL. Casting her used to ask for a target
      // and resolve as a blink. The wrapper stays matchable — there the
      // ability really is what is resolving.
      if (!scriptedSpellShapeOk(card)) return false;
      // registryTextOf, NOT the whole original card: a STAMPED wrapper must
      // match on the clause that actually fired (0.7.19 review — a card's
      // other trigger was being served this entry's template). Routing for
      // unstamped wrappers and spells is unchanged (whole-card fallback).
      const text = registryTextOf(card);
      return BLINK_RE.test(text) && !MULTI_BLINK_RE.test(text);
    },
    // The per-card narrowing lives in targetSpecFor (blinkClauseFor); this
    // static spec survives as the fallback for callers that never pass the
    // card.
    targetSpec: {
      // "another target permanent" is the common wording, so this is broader
      // than creatures — Flickerwisp and Felidar Guardian both blink any
      // permanent.
      legal: (c) => !!c,
      hint: 'a permanent'
    },
    targetSpecFor: (card) => blinkClauseFor(card),
    // The blinked permanent returns under ITS OWN owner's control, not the
    // spell controller's, so `controller` is deliberately unused here.
    resolve: ({ state, item }) => {
      const source = item.card?.originalCard || item.card;
      const targetId = item.targetCardIds?.[0] || item.targetCardId;
      const target = findTargetAnywhere(state, targetId);
      if (!target) {
        return { mutations: [{ type: 'LOG_MESSAGE', message: `"${source.name}" resolves with no target to blink.` }] };
      }
      // "under its OWNER's control" — battlefield side is the CONTROLLER,
      // and returning a stolen creature to the thief made a temporary steal
      // permanent (0.7.19 review). Side survives only as the owner hint.
      const owner = ownerOf(target, seatOfPermanent(state, targetId) || 'ai');
      return {
        mutations: [
          { type: 'LOG_MESSAGE', message: `"${source.name}" blinks "${target.name}" — it leaves and returns.` },
          { type: 'MOVE_CARD', cardId: targetId, to: 'exile', controller: owner },
          // Returning through MOVE_CARD re-runs enterBattlefield, so the
          // creature's ETB trigger fires again — the point of blinking.
          // EDHREC cluster 551 — a merged permanent returns as each of its
          // cards, permanents of their own (engine/mutate.js).
          ...mergedCardIds(target).map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'battlefield', controller: owner, summoningSickness: true }))
        ]
      };
    }
  },

  {
    id: 'recursion-to-hand',
    // "Return target <type> card from your graveyard to your hand" — Eternal
    // Witness, Regrowth, Myr Retriever, Buried Ruin, Stitch Together. Measured
    // as the second-largest recursion cluster in real decks (0.3.1 S3).
    match: (card) => {
      // 0.7.0 P2 — the gate `reanimate` got in 0.6.0 E2 and this entry never
      // did. Tezzeret, Master of the Bridge matched HERE, at card level, so
      // casting the planeswalker returned an artifact to hand and he never
      // entered the battlefield.
      if (!scriptedSpellShapeOk(card)) return false;
      const text = registryTextOf(card).toLowerCase();
      // 0.7.15 ZI — this comment used to read "battlefield recursion wins when a
      // card does both (Stitch Together's threshold mode)", and it was wrong on
      // its own example: RECURSION_TO_FIELD demands the noun phrase "creature
      // card", and Stitch Together's threshold sentence says "that card", so
      // the guard has NEVER seen it. Measured: ZERO cached cards match both
      // patterns, which makes this half currently unreachable. What actually
      // gives battlefield recursion any card matching both is registry ORDER —
      // `reanimate` sits earlier in this array and matchEffect is a first-match
      // find. The clause survives as a backstop for a both-matching card that
      // `reanimate` refuses through its reflexive gate or dropsAnEmittingSibling.
      if (!RECURSION_TO_HAND.test(text) || RECURSION_TO_FIELD.test(text)) return false;
      // "Return THIS card…" names one specific card this entry cannot express.
      if (isSelfRecursion(recursionHandFilter(text))) return false;
      // An "if" the compiler could not read must send the whole card to the
      // enactor, not resolve unconditionally here (see interveningIfFor).
      if (interveningIfFor(card, ['regrowth'], RECURSION_TO_HAND).unreadable) return false;
      return !dropsAnEmittingSibling(card, ['regrowth'], RECURSION_TO_HAND);
    },
    resolve: ({ state, item, controller }) => {
      const source = item.card?.originalCard || item.card;
      // CR 603.4 — the intervening-if is re-checked as the trigger resolves.
      const gate = interveningIfFor(item.card, ['regrowth'], RECURSION_TO_HAND);
      if (gate.condition && !evaluateCondition(state, gate.condition, controller, source)) {
        return { mutations: [conditionNotMetLine(source, gate.condition)] };
      }
      const filter = recursionHandFilter(source.rulesText || '');
      const graveKey = zoneKey(asSeat(controller, 'ai'), 'Graveyard');
      // 0.7.7 O1 — `matchesFilter`, not a substring test: the filter can now be
      // a disjunction with a negated half, and `.includes('non-avatar creature
      // or planeswalker')` is false for every card ever printed.
      let matches = (state[graveKey] || []).filter(c => !filter || matchesFilter(c, filter, source));

      // 0.7.15 ZI — the MODE, chosen here from live state.
      //
      // Read from the WHOLE CARD's rulesText, and that is required rather than
      // lazy: `compileAbilities` splits Stitch Together into two abilities, and
      // `registryTextOf` narrows a wrapper to ONE of them — so the obvious
      // hardening ("read the upgrade from registryTextOf") returns null and
      // silently un-does this. Measured; do not re-break it.
      //
      // Threshold is checked as the spell resolves, and the spell is still on
      // the stack at this point (resolve runs before popStack), so it does not
      // count itself — which is exactly what `state[graveKey]` holds now.
      const upgradeMin = recursionUpgradeMin(source.rulesText || '');
      const upgradeUnreadable = Number.isNaN(upgradeMin);
      const upgraded = !upgradeUnreadable && upgradeMin !== null
        && (state[graveKey] || []).length >= upgradeMin;
      const destination = upgraded ? 'battlefield' : 'hand';
      const notes = upgradeUnreadable ? [{
        type: 'LOG_MESSAGE',
        message: `"${source.name}" has a battlefield mode this engine could not read the condition for — resolving the printed base mode.`
      }] : [];

      // The filter and the destination now come from DIFFERENT sentences, so
      // the pick has to be re-gated: `recursionHandFilter` may answer null
      // ("Return target card from your graveyard to your hand" — Regrowth), and
      // `enterBattlefield` has no permanent-type guard of its own. Population
      // zero today; without this, one imported card puts an Instant on the
      // battlefield as a phantom permanent.
      if (upgraded) {
        matches = matches.filter(c => /\b(?:creature|artifact|enchantment|land|planeswalker|battle)\b/i
          .test(c.typeLine || ''));
      }

      if (matches.length === 0) {
        return { mutations: [...notes, {
          type: 'LOG_MESSAGE',
          message: `"${source.name}" resolves, but ${labelFor(controller)} has no ${filter || 'card'} in their graveyard.`
        }] };
      }

      const named = item.targetCardId ? matches.find(c => c.instanceId === item.targetCardId) : null;
      if (seatIsHuman(state, controller) && !named) {
        return {
          mutations: notes,
          requests: [{
            type: 'graveyardPick',
            destination,
            sourceCardName: source.name,
            filter,
            candidates: matches.map(c => ({
              instanceId: c.instanceId, name: c.name, manaCost: c.manaCost,
              cmc: c.cmc || 0, power: c.power, toughness: c.toughness,
              typeLine: c.typeLine, imageUrl: c.imageUrl
            }))
          }]
        };
      }

      // Pre-targeted (splice/cast) or AI: take back the named or most expensive matching card.
      const best = named || [...matches].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
      return { mutations: [...notes,
        { type: 'LOG_MESSAGE', message: `"${source.name}": ${labelFor(controller)} returns "${best.name}" from its graveyard to ${destination === 'hand' ? 'its hand' : 'the battlefield'}.` },
        { type: 'MOVE_CARD', cardId: best.instanceId, to: destination, controller }
      ] };
    }
  },

  // Generic oracle-pattern removal (N4c) — LAST so named entries win.
  // "(destroy|exile) target <type> [modifiers]" with a cast-time targetSpec.
  {
    id: 'generic-removal',
    match: (card) => {
      // 0.7.6 review — hands off a trigger the COMPILED rung can aim. V3
      // narrowed a wrapper's text to the one ability that fired, which made
      // this entry newly claim seven targeted ETB/damage triggers
      // (Reclamation Sage, Ravenous Chupacabra, Duplicant, Dark Hatchling,
      // Ashen Rider, Trygon Predator, Meteor Golem). Claiming them costs the
      // player the click-to-target prompt — resolution returns handled:false
      // precisely so the Tabletop ask-flow owns the question — and turns
      // "you may destroy" into a mandatory auto-pick. A stamped ability with
      // a target spec belongs to the E7 rung; one WITHOUT a spec (Solemn's
      // land ramp) still comes here, which is what V3 fixed.
      if (card?.ability && triggerTargetSpec(card.ability)) return false;
      // 0.7.3 S1 — the P2 gate: a PERMANENT whose ability text says
      // "destroy target X" is not a removal SPELL. Reclamation Sage's
      // optional ETB used to be claimed here and executed as mandatory
      // cast-time removal. Wrappers pass — an activated ability's clause
      // (Unstable Obelisk's, via h6) really is what is resolving.
      if (!scriptedSpellShapeOk(card)) return false;
      // Skip counterspells / tutors / named riders that match their own entries
      const spec = buildRemovalSpec(card);
      if (!spec) return false;

      // 0.4.2 — this entry destroys ONE permanent and does nothing else, so it
      // must not claim a card that says anything else. It used to guard that
      // with a hand-written name list ("beast within", "putrefy", "abrupt
      // decay"), which is the implement-cards-not-card-text anti-pattern this
      // project moved away from, and it was incomplete: five top-200 cards
      // slipped through and had a REAL rider silently dropped.
      //
      //   Anguished Unmaking  "You lose 3 life."      → free removal
      //   Feed the Swarm      "You lose life equal…"  → free removal
      //   Pongify             the 3/3 Ape token       → victim loses it
      //   Stroke of Midnight  the 1/1 Human token     → victim loses it
      //   Assassin's Trophy   "…search for a basic"   → victim loses it
      //
      // Each is the Ruinous Ultimatum failure wearing a friendlier face: the
      // card reports success while handing somebody a strictly better deal
      // than the one printed. Declining sends them to the compiled spell rung,
      // which can do destroy+life and destroy+token properly — and if it
      // can't either, the card is honestly non-executable.
      if (removalRiders(card).length > 0) return false;

      card.__removalSpec = spec; // memoize for targetSpec/resolve
      return true;
    },
    get targetSpec() { return null; }, // per-card via getEffectTargetSpec below
    resolve: (args) => {
      const spec = args.item.card.__removalSpec || buildRemovalSpec(args.item.card);
      const result = destroyTargetResolve(spec.legal, spec.hint)(args);
      // Exile instead of destroy
      if (spec.verb === 'exile' && result.destroyedTarget) {
        result.mutations = result.mutations.map(m =>
          m.type === 'MOVE_CARD' && m.to === 'graveyard' ? { ...m, to: 'exile' } : m);
        result.mutations = result.mutations.map(m =>
          m.type === 'LOG_MESSAGE' ? { ...m, message: m.message.replace('destroys', 'exiles') } : m);
      }
      return result;
    }
  }
];

/**
 * Play report 2026-09-22 — the piles a battlefield recursion reads: the
 * controller's own for "your graveyard" (Zombify, Unburial Rites); every
 * seat's for "a graveyard" (Reanimate — four-seat series 1D), own pile first
 * so the default pick is unchanged, the others in seat order.
 */
export const reanimatePiles = (state, card, controller) => {
  const own = asSeat(controller, 'ai');
  const anyGraveyard = /from (?:a|its owner's) graveyard/.test(String(card?.rulesText || '').toLowerCase());
  return anyGraveyard ? [own, ...seatsOf(state).filter(s => s !== own)] : [own];
};

/** The creature cards those piles hold — the pool the rung picks from. */
export const reanimateCandidates = (state, card, controller) => {
  const legendaryOnly = /\btarget\s+legendary\s+creature\s+card\b/i.test(String(card?.rulesText || ''));
  return reanimatePiles(state, card, controller).flatMap(seat => (state[zoneKey(seat, 'Graveyard')] || [])
    .filter(c => {
      const tl = (c.typeLine || '').toLowerCase();
      return tl.includes('creature') && (!legendaryOnly || /\blegendary\b/.test(tl));
    }));
};

/**
 * An instant or sorcery the `reanimate` rung resolves whose clause TARGETS
 * ("return target creature card from your graveyard" — Zombify, Unburial
 * Rites, Reanimate), as opposed to Exhume's untargeted "each player puts a
 * creature card". The rung still picks at resolution when no target was
 * announced (the human's graveyard pick, the practice seat); a seat that
 * names one is held to `reanimateCandidates` by the validator and the fizzle
 * gate, and the rung returns that card.
 */
export const targetedReanimateSpell = (card) => {
  if (!card || card.isAbility || card.isTrigger) return false;
  if (!/\b(?:instant|sorcery)\b/i.test(card.typeLine || '')) return false;
  if (!/\btarget\s+(?:[\w-]+\s+){0,3}creature\s+cards?\b/i.test(card.rulesText || '')) return false;
  return matchEffect(card)?.id === 'reanimate';
};

/** Finds the scripted-effect entry for a card, if any. Trigger/ability
 * wrappers are matched on their ORIGINAL card's text (an ETB tutor trigger
 * should resolve like the tutor), while bare triggers with no original card
 * stay unscripted. */
export const matchEffect = (card) => {
  if (!card) return null;
  if ((card.isTrigger || card.isAbility) && !card.originalCard) return null;
  // EDHREC cluster 550 — a card whose text reads what a draft noted or chose
  // (Regicide's "colors chosen as you drafted") is no entry's: nothing was noted.
  if (String(card.rulesText || '').split('\n').some(line => draftMemoryClause(line, card))) return null;
  return EFFECT_REGISTRY.find(entry => entry.match(card)) || null;
};

/** Cast-time targeting spec (click-to-target) for a card, if its effect wants one. */
const rawEffectTargetSpec = (card) => {
  const entry = matchEffect(card);
  if (entry) {
    // A per-card spec builder wins over a static spec: the blink family
    // narrows "target creature you control" to the controller's own side.
    if (entry.targetSpecFor) return entry.targetSpecFor(card);
    if (entry.targetSpec) return entry.targetSpec;
    // Generic removal carries a per-card spec memoized during match()
    if (entry.id === 'generic-removal') {
      const spec = card.__removalSpec || buildRemovalSpec(card);
      return spec ? { legal: spec.legal, hint: spec.hint } : null;
    }
    return null;
  }
  // A sole-modal spell (Casualties of War) has PER-MODE targets, owned by the
  // modal cast flow via modalTargetSpecs. The removal fallback below reads
  // only the FIRST "destroy target X" it finds, which for a modal card is the
  // first bullet — an artifact-only single-target spec for a five-mode spell.
  // Declining here is the X3 posture: an unknown spec is evidence of nothing.
  if (soleModalClause(card)) return null;
  // 0.4.2 — a removal card the registry DECLINED (because it carries a rider
  // that entry cannot execute) still says "destroy target creature", and the
  // target spec is a pure read of that text. Both the click-to-target UI and
  // `canRespond`'s target-awareness need it regardless of which rung ends up
  // resolving the card. Tying it to registry membership meant Swords to
  // Plowshares silently lost its spec the moment the entry stopped claiming
  // it — caught by the X3 test, not by anything I was looking at.
  //
  // 0.7.3 S1 — but only for a card whose SPELL is the removal. A permanent's
  // "destroy target X" necessarily lives inside one of its abilities (the P2
  // reasoning), so reading it here forced a cast-time target onto Unstable
  // Obelisk — and a phantom target is not harmless: the fizzle gate reads it,
  // so the Obelisk itself died to the graveyard when its pointless target
  // left the battlefield, and an empty board made a 3-mana rock uncastable.
  if (!scriptedSpellShapeOk(card)) return null;
  const spec = buildRemovalSpec(card);
  return spec ? { legal: spec.legal, hint: spec.hint } : null;
};

export const getEffectTargetSpec = card => {
  const spec = rawEffectTargetSpec(card);
  return spec ? { ...spec, legal: (target, statics) => spec.legal(target && statics
    ? { ...target, typeLine: effectiveTypeLine(target, statics) } : target, statics) } : null;
};
