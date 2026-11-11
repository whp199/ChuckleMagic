// EDHREC cluster 535 — "You may choose not to untap this artifact during your
// untap step." (CR 502.3) and the effects that last "for as long as this
// artifact remains tapped" (Vedalken Shackles, Amber Prison, Zelyon Sword).
//
// A hold is stamped on the permanent it affects — `tappedHolds: [{ sourceId,
// sourceEnteredAt, sourceName, power?, toughness?, keywords?, freeze? }]` —
// and a control hold rides that permanent's `controlEffects`
// (`requiresSourceTapped`, engine/linkedControl.js). Each lasts while its
// source is that object and tapped; a source already untapped as the effect
// would begin ends it before it starts (CR 611.2b), and a hold that has ended
// stays ended (the state-based sweep drops it). The statics scan reads the
// live holds; the untap step asks whether one is in force.
//
// A leaf: seats, card names and the resumer registry only.
import { seatsOf, zoneKey, findPermanent, allOf, seatIsHuman, labelFor } from './seats';
import { selfNamesOf } from './cardNames';
import { registerResumer } from './resumers';
import { attemptUntap, collectUntapTriggers, noteUntapStepUntaps } from './untap';

const SELF = '(this (?:artifact|creature|land|permanent|enchantment)|[A-Z][^.,]*?)';
const clean = line => String(line || '').replace(/\([^)]*\)/g, '').replace(/[‘’]/g, "'").trim();
/** "this artifact", or the card's own name as its text says it. */
export const namesHoldSource = (phrase, card) => /^this (?:artifact|creature|land|permanent|enchantment)$/i.test(String(phrase || '').trim()) ||
  selfNamesOf(card).some(n => n.toLowerCase() === String(phrase || '').trim().toLowerCase());

const OPTIONAL_UNTAP = new RegExp(`^you may choose not to untap ${SELF} during your untap step\\.?$`, 'i');
/** "You may choose not to untap this artifact during your untap step." — the card's own line. */
export const optionalUntapLine = (line, card) => { const m = OPTIONAL_UNTAP.exec(clean(line)); return !!m && namesHoldSource(m[1], card); };
export const mayStayTapped = card => String(card?.rulesText || '').split('\n').some(line => optionalUntapLine(line, card));

// The sentences the compiler reads as holds (abilities.js EFFECT_TEMPLATES).
export const HOLD_CONTROL_BOUND_RE = new RegExp(`^gain control of target (.+?) for as long as you control ${SELF} and (?:it|\\2) remains tapped\\.?$`, 'i');
export const HOLD_CONTROL_RE = new RegExp(`^gain control of target (.+?) for as long as ${SELF} remains tapped\\.?$`, 'i');
export const HOLD_FREEZE_RE = new RegExp(`^(?:it|that (?:creature|permanent|land|artifact)) doesn't untap during its controller's untap step for as long as ${SELF} remains tapped\\.?$`, 'i');
export const HOLD_PUMP_RE = new RegExp(`^target (.+?) gets ([+-]\\d+)\\/([+-]\\d+)(?: and has ([a-z ]+?))? for as long as ${SELF} remains tapped\\.?$`, 'i');
export const HOLD_KEYWORD_RE = new RegExp(`^target (.+?) has ([a-z ]+?) for as long as ${SELF} remains tapped\\.?$`, 'i');
export const HOLD_PUMP_ALL_RE = new RegExp(`^all creatures get ([+-]\\d+)\\/([+-]\\d+) for as long as ${SELF} remains tapped\\.?$`, 'i');
const HOLD_KEYWORDS = new Set(['flying', 'first strike', 'vigilance', 'haste', 'trample', 'reach', 'lifelink', 'deathtouch', 'menace', 'fear', 'shroud', 'hexproof', 'indestructible']);
/** The keyword list a hold grants ("vigilance"), or null when it names anything else. */
export const holdKeywordsOf = words => {
  const list = String(words || '').toLowerCase().split(/\s*,\s*(?:and\s+)?|\s+and\s+/).map(w => w.trim()).filter(Boolean);
  return list.length && list.every(w => HOLD_KEYWORDS.has(w)) ? list : null;
};
const HOLD_SENTENCES = [[HOLD_CONTROL_BOUND_RE, 2], [HOLD_CONTROL_RE, 2], [HOLD_FREEZE_RE, 1], [HOLD_PUMP_RE, 5], [HOLD_KEYWORD_RE, 3], [HOLD_PUMP_ALL_RE, 3]];
const readsAsHold = (sentence, card) => HOLD_SENTENCES.some(([re, self]) => { const m = re.exec(sentence); return !!m && namesHoldSource(m[self], card); });

// A sentence of the card that speaks of its own tapped state and is not one
// of the holds above (a storage land's "if this land is tapped", Immovable
// Rod's "becomes untapped"): the engine cannot tell whether something depends
// on the permanent staying tapped, so the choice is put to the human.
const TAPPED_STATE = /\bremains tapped\b|\bbecomes untapped\b|\bis tapped\b/i;
const sentencesOf = card => String(card?.rulesText || '').split('\n').flatMap(line => clean(line).replace(/^[^:"]*?:\s+/, '').split(/(?<=\.)\s+/)).filter(Boolean);
const speaksOfTappedState = card => sentencesOf(card).some(s => !optionalUntapLine(s, card) && TAPPED_STATE.test(s) && !readsAsHold(s, card));

/** The live source of a hold: that object, on the battlefield, tapped — `{ card, seat }` or null. */
export const holdSource = (state, hold) => {
  const found = hold?.sourceId ? findPermanent(state, hold.sourceId) : null;
  return found && found.card.tapped && (found.card.enteredAt ?? null) === (hold.sourceEnteredAt ?? null) ? found : null;
};
export const tappedHoldLive = (state, hold) => !!holdSource(state, hold);

/** The names of the permanents `source` holds while it stays tapped. */
export const heldBy = (state, source) => !source?.tapped ? [] : allOf(state, 'Battlefield').filter(c =>
  (c.tappedHolds || []).some(h => h.sourceId === source.instanceId && (h.sourceEnteredAt ?? null) === (source.enteredAt ?? null)) ||
  (c.controlEffects || []).some(e => e.requiresSourceTapped && e.sourceId === source.instanceId && (e.sourceEnteredAt ?? null) === (source.enteredAt ?? null)))
  .map(c => c.name);

/**
 * What `seat` does with its tapped `card` as its untap step untaps permanents
 * (CR 502.3): 'stay', 'ask' (the human, when something depends on it) or null
 * (it untaps). An engine seat keeps it tapped while a hold is in force.
 */
export const untapChoiceFor = (state, seat, card) => {
  if (!card?.tapped || card.phasedOut || !mayStayTapped(card)) return null;
  const holding = heldBy(state, card).length > 0;
  if (!seatIsHuman(state, seat)) return holding ? 'stay' : null;
  return holding || speaksOfTappedState(card) ? 'ask' : null;
};

/** The state-based sweep: a hold whose source is gone or untapped is dropped for good. */
export const settleTappedHolds = state => {
  if (!allOf(state, 'Battlefield').some(c => c.tappedHolds?.length)) return state;
  const next = { ...state }, logs = [];
  for (const seat of seatsOf(state)) {
    const key = zoneKey(seat, 'Battlefield');
    if (!(state[key] || []).some(c => c.tappedHolds?.length)) continue;
    next[key] = state[key].map(card => {
      if (!card.tappedHolds?.length) return card;
      const live = card.tappedHolds.filter(h => tappedHoldLive(state, h));
      if (live.length === card.tappedHolds.length) return card;
      card.tappedHolds.filter(h => !live.includes(h)).forEach(h => logs.push(`[Untap] "${h.sourceName || 'Its source'}" no longer holds "${card.name}".`));
      const kept = { ...card, tappedHolds: live };
      if (!live.length) delete kept.tappedHolds;
      return kept;
    });
  }
  return logs.length ? { ...next, logHistory: [...(state.logHistory || []), ...logs] } : state;
};

// The human's answer, one permanent at a time, while the untap step waits.
const ask = (state, seat, cardIds) => {
  const card = cardIds.map(id => findPermanent(state, id)).find(found => found?.seat === seat && found.card.tapped)?.card;
  if (!card) return state;
  const held = heldBy(state, card);
  return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'options', controller: seat, who: seat, audience: seat,
    sourceCardName: card.name, resumeKey: 'untapChoice', labels: ['Keep it tapped', 'Untap it'], choiceLabel: 'untap step',
    prompt: `Untap "${card.name}"?`,
    choiceNote: `You may choose not to untap "${card.name}" during your untap step.${held.length ? `\nWhile it stays tapped it holds ${held.map(n => `"${n}"`).join(', ')}.` : ''}`,
    remainingSeats: [], answers: [], payload: { cardId: card.instanceId, rest: cardIds.filter(id => id !== card.instanceId) } } };
};
export const beginUntapChoices = (state, seat, cardIds) => (state.pendingResolutionChoice || !cardIds?.length ? state : ask(state, seat, cardIds));
registerResumer('untapChoice', req => ({ decide: () => null, settle: (state, answers) => {
  const { cardId, rest } = req.payload, seat = req.controller, found = findPermanent(state, cardId);
  let next = state;
  if (found?.seat === seat && found.card.tapped) {
    const logs = [];
    if (answers.at(-1)?.answer === 1) {
      const key = zoneKey(seat, 'Battlefield');
      const untapped = attemptUntap(found.card, logs);
      next = { ...state, [key]: state[key].map(c => (c.instanceId === cardId ? untapped : c)) };
      if (!untapped.tapped) { logs.push(`[Untap] ${labelFor(seat)} untaps "${found.card.name}".`);
        // "Becomes untapped" observers wait for upkeep with the step's others (CR 502.4).
        const triggers = collectUntapTriggers(state, next, () => true);
        if (triggers.length) next.pendingUntapTriggers = [...(state.pendingUntapTriggers || []), ...triggers];
        // EDHREC cluster 542 — and it counts among the step's untaps (The Millennium Calendar).
        next = noteUntapStepUntaps(next, seat, 1); }
    } else logs.push(`[Untap] ${labelFor(seat)} chooses not to untap "${found.card.name}".`);
    next = { ...next, logHistory: [...(next.logHistory || []), ...logs] };
  }
  return ask(next, seat, rest || []);
} }));
