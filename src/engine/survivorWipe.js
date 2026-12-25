// EDHREC cluster 155 — the survivor wipes: some permanents are CHOSEN, and
// the rest of their kind are sacrificed (or destroyed).
//   Cataclysm            "Each player chooses from among the permanents they
//                        control an artifact, a creature, an enchantment, and
//                        a land, then sacrifices the rest."
//   Cataclysmic Gearhulk the same over nonland permanents, with a planeswalker.
//   Liliana, Dreadhorde  "−9: Each opponent chooses a permanent they control
//   General              of each permanent type and sacrifices the rest."
//   Single Combat        "Each player chooses a creature or planeswalker they
//                        control, then sacrifices the rest."
//   Divine Reckoning     "Each player chooses a creature they control. Destroy
//                        the rest."
//   Slaughter the Strong "Each player chooses any number of creatures they
//                        control with total power 4 or less, then sacrifices
//                        all other creatures they control."
//   Tragic Arrogance     "For each player, you choose from among the
//                        permanents that player controls an artifact, a
//                        creature, an enchantment, and a planeswalker. …"
//   The Eternal Wanderer "−4: For each player, choose a creature that player
//                        controls. Each player sacrifices all creatures they
//                        control not chosen this way."
//   Duneblast, Mount Doom "Choose up to one/two creatures. Destroy the rest."
//
// The choices are questions asked one at a time through the resolution-choice
// channel, in APNAP order: for each board, one question per SLOT (a card type
// the chooser keeps one of, if able — a permanent fills one slot only), or one
// question for "any number with total power N or less", or one global "up to
// N creatures" question. An engine seat answers inline: its own board keeps
// its most valuable permanents, an opponent's board (the controller choosing
// for it) keeps the least valuable. When every board is decided, the rest of
// each board's scope goes at once — sacrificed, or destroyed (indestructible
// survives a destroy).
import { applyMutations } from './mutations';
import { zoneKey, seatIsHuman, labelFor, isEliminated, apnapOrder, opponentsOf, seatsOf } from './seats';
import { registerResumer } from './resumers';
import { permanentValue } from './sequencedTargets';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { reboundsOnResolution } from './rebound';

export const SURVIVOR_WIPE_KEY = 'survivorWipe';
export const PERMANENT_TYPES = ['artifact', 'battle', 'creature', 'enchantment', 'land', 'planeswalker'];

const sourceOf = item => item.card?.originalCard || item.card;
const typed = (card, statics, types) => { const tl = effectiveTypeLine(card, statics).toLowerCase(); return types.some(t => new RegExp(`\\b${t}\\b`).test(tl)); };

/** The permanents of one board the wipe reads. */
export const survivorScope = (state, seat, atom, statics = computeStatics(state)) => (state[zoneKey(seat, 'Battlefield')] || [])
  .filter(c => !c.phasedOut && (atom.scope === 'permanent' ? true
    : atom.scope === 'nonland' ? !typed(c, statics, ['land'])
      : typed(c, statics, String(atom.scope).split(' or '))));

/** The boards, in APNAP order. */
const boardsOf = (state, controller, atom) => {
  const live = apnapOrder(state).filter(s => !isEliminated(state, s));
  return atom.audience === 'opponents' ? live.filter(s => opponentsOf(state, controller).includes(s)) : live;
};

/** Every question, in order: whose board, who answers, which slot. */
const questionsFor = (state, controller, atom) => {
  if (atom.global) return [{ seat: null, chooserSeat: controller, slot: -1 }];
  return boardsOf(state, controller, atom).flatMap(seat => {
    const chooserSeat = atom.chooser === 'controller' ? controller : seat;
    return atom.slots ? atom.slots.map((_, slot) => ({ seat, chooserSeat, slot })) : [{ seat, chooserSeat, slot: -1 }];
  });
};

const keptOf = (p, seat) => p.kept.filter(k => k.seat === seat).flatMap(k => k.ids);

/** What one question may pick from, and how many. */
const optionsFor = (state, p, q, statics) => {
  const atom = p.atom;
  if (atom.global) {
    const cards = seatsOf(state).filter(s => !isEliminated(state, s)).flatMap(s => survivorScope(state, s, atom, statics));
    return { cards, min: 0, max: Math.min(atom.upTo, cards.length) };
  }
  const kept = new Set(keptOf(p, q.seat));
  const pool = survivorScope(state, q.seat, atom, statics).filter(c => !kept.has(c.instanceId));
  if (atom.powerCap != null) return { cards: pool, min: 0, max: pool.length };
  const cards = pool.filter(c => typed(c, statics, atom.slots[q.slot]));
  return { cards, min: cards.length ? 1 : 0, max: cards.length ? 1 : 0 };
};

const powerOf = (state, c) => Math.max(0, Number(effectiveStats(state, c).power) || 0);
const fitsCap = (state, cards, cap) => cards.reduce((n, c) => n + powerOf(state, c), 0) <= cap;

/** An engine seat's answer to one question. */
const policyAnswer = (state, p, q, options, statics) => {
  const own = q.seat === null || q.seat === q.chooserSeat;
  const ranked = [...options.cards].sort((a, b) => permanentValue(b, statics) - permanentValue(a, statics));
  if (p.atom.global) return ranked.filter(c => (state[zoneKey(q.chooserSeat, 'Battlefield')] || []).some(o => o.instanceId === c.instanceId))
    .slice(0, options.max).map(c => c.instanceId);
  if (p.atom.powerCap != null) {
    const out = [];
    for (const c of ranked) if (fitsCap(state, [...out, c], p.atom.powerCap)) out.push(c);
    return out.map(c => c.instanceId);
  }
  // A slot's pick: the most valuable of one's own, the least valuable of an
  // opponent's — preferring a permanent no LATER slot could take instead.
  const later = p.atom.slots.slice(q.slot + 1).flat();
  const single = ranked.filter(c => !typed(c, statics, later));
  const pick = own ? (single[0] || ranked[0]) : ([...single].reverse()[0] || ranked.at(-1));
  return pick && options.max > 0 ? [pick.instanceId] : [];
};

const finish = (state, item, p, ctx) => {
  const atom = p.atom, statics = computeStatics(state), source = sourceOf(item);
  const kept = new Set(p.kept.flatMap(k => k.ids));
  const boards = atom.global ? seatsOf(state).filter(s => !isEliminated(state, s)) : boardsOf(state, item.controller, atom);
  const doomed = boards.flatMap(seat => survivorScope(state, seat, atom, statics).filter(c => !kept.has(c.instanceId)));
  const keptNames = boards.map(seat => {
    const mine = (state[zoneKey(seat, 'Battlefield')] || []).filter(c => kept.has(c.instanceId));
    return `${labelFor(seat)} keeps ${mine.length ? mine.map(c => `"${c.name}"`).join(', ') : 'nothing'}`;
  });
  const line = `[${item.card?.isAbility || item.card?.isTrigger ? 'Ability/Trigger' : 'Spell'}] "${source.name}": ${keptNames.join('; ')} — ${doomed.length} permanent(s) ${atom.action === 'destroy' ? 'destroyed' : 'sacrificed'}.`;
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId), logHistory: [...state.logHistory, line] };
  const ids = doomed.map(c => c.instanceId);
  const muts = ids.length ? [atom.action === 'destroy'
    ? { type: 'DESTROY_ALL', filter: { cardIds: ids, excludeIndestructible: true } }
    : { type: 'SACRIFICE_ALL', filter: { cardIds: ids } }] : [];
  const spell = !item.card?.isAbility && !item.card?.isTrigger;
  return applyMutations(popped, [...muts, ...(p.after || [])], item.controller, { ...ctx, resolvingCard: spell ? item.card : null,
    ...(item.exileOnResolve ? { exileOnResolve: true } : {}), ...(item.exileScope ? { exileScope: item.exileScope } : {}),
    ...(reboundsOnResolution(item) ? { rebound: true } : {}) });
};

const promptFor = (state, item, p, q, options) => {
  const atom = p.atom, name = sourceOf(item).name;
  if (atom.global) return `"${name}": choose up to ${atom.upTo === 1 ? 'one creature' : `${atom.upTo} creatures`} — ${atom.action === 'destroy' ? 'destroy' : 'sacrifice'} the rest.`;
  const whose = q.seat === q.chooserSeat ? 'you control' : `${labelFor(q.seat)} controls`;
  if (atom.powerCap != null) return `"${name}": choose any number of creatures ${whose} with total power ${atom.powerCap} or less — the rest are sacrificed.`;
  const types = atom.slots[q.slot].join(' or ');
  return options.cards.length
    ? `"${name}": choose ${/^[aeiou]/.test(types) ? 'an' : 'a'} ${types} ${whose} to keep.`
    : `"${name}": no ${types} to keep.`;
};

/** Ask or answer questions from `p.index` on; finish when all are answered. */
const advance = (state, item, p, ctx) => {
  let cur = p;
  const statics = computeStatics(state);
  while (cur.index < cur.questions.length) {
    const q = cur.questions[cur.index];
    if (q.seat !== null && isEliminated(state, q.seat)) { cur = { ...cur, index: cur.index + 1 }; continue; }
    const options = optionsFor(state, cur, q, statics);
    if (options.max <= 0) { cur = { ...cur, index: cur.index + 1 }; continue; }
    if (seatIsHuman(state, q.chooserSeat)) {
      return { ...state, pendingResolutionChoice: {
        type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: q.chooserSeat, audience: q.chooserSeat,
        sourceCardName: sourceOf(item).name, resumeKey: SURVIVOR_WIPE_KEY, remainingSeats: [], answers: [],
        cards: options.cards, min: options.min, max: options.max, prompt: promptFor(state, item, cur, q, options),
        // The window counts the power of the picks and takes none past the cap.
        ...(cur.atom.powerCap != null ? { totalPowerMax: cur.atom.powerCap, powers: options.cards.map(c => powerOf(state, c)) } : {}),
        payload: cur } };
    }
    const ids = policyAnswer(state, cur, q, options, statics);
    cur = { ...cur, index: cur.index + 1, kept: [...cur.kept, { seat: q.seat ?? q.chooserSeat, ids }] };
  }
  return finish(state, item, cur, ctx);
};

registerResumer(SURVIVOR_WIPE_KEY, (req, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const p = req.payload, item = (state.stack || []).find(i => i.instanceId === p.itemId);
    if (!item) return state;
    const q = p.questions[p.index], statics = computeStatics(state);
    const options = optionsFor(state, p, q, statics);
    const answer = answers.at(-1)?.answer;
    const ids = [...new Set(Array.isArray(answer) ? answer : [])].filter(id => options.cards.some(c => c.instanceId === id));
    // An answer the printing cannot accept is asked again.
    if (ids.length < options.min || ids.length > options.max ||
        (p.atom.powerCap != null && !fitsCap(state, options.cards.filter(c => ids.includes(c.instanceId)), p.atom.powerCap)))
      return { ...state, pendingResolutionChoice: req };
    // A global choice keeps creatures on several boards: each is recorded
    // under its own controller.
    const kept = p.atom.global
      ? seatsOf(state).map(seat => ({ seat, ids: ids.filter(id => (state[zoneKey(seat, 'Battlefield')] || []).some(c => c.instanceId === id)) })).filter(k => k.ids.length)
      : [{ seat: q.seat, ids }];
    return advance(state, item, { ...p, index: p.index + 1, kept: [...p.kept, ...kept] }, ctx);
  }
}));

/**
 * What the wipe would take from each board if every chooser answered by the
 * engine's policy — the practice seat's forecast before it casts or activates
 * one (it casts only when the opponents lose more).
 */
export const survivorWipeForecast = (state, controller, atom) => {
  const statics = computeStatics(state);
  let p = { atom, questions: questionsFor(state, controller, atom), index: 0, kept: [] };
  for (const q of p.questions) {
    if (q.seat !== null && isEliminated(state, q.seat)) continue;
    const options = optionsFor(state, p, q, statics);
    if (options.max <= 0) continue;
    p = { ...p, kept: [...p.kept, { seat: q.seat ?? q.chooserSeat, ids: policyAnswer(state, p, q, options, statics) }] };
  }
  const kept = new Set(p.kept.flatMap(k => k.ids));
  const boards = atom.global ? seatsOf(state).filter(s => !isEliminated(state, s)) : boardsOf(state, controller, atom);
  return boards.map(seat => ({ seat, doomed: survivorScope(state, seat, atom, statics).filter(c => !kept.has(c.instanceId)) }));
};

/** Resolve a survivor wipe on the stack. `after` rides the settle (Single Combat's cast lock). */
export const resolveSurvivorWipe = (state, item, atom, ctx = {}, after = []) => {
  const p = { itemId: item.instanceId, atom, questions: questionsFor(state, item.controller, atom), index: 0, kept: [], after };
  return advance(state, item, p, ctx);
};
