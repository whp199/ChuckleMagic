// 0.51.0 — the battlefield's keyword and status indicators (the MTG Arena
// convention): a strip of small glyph chips on every creature — summoning
// sick, haste while it is doing work, flying, reach, double strike, first
// strike, deathtouch, trample — and a live power/toughness chip over the
// printed box.
//
// Reported: nothing on the board said which creatures could attack or {T},
// and a granted or lost keyword (an anthem's trample, Lightning Greaves'
// haste, Darksteel Mutation stripping a flier) was invisible until the card
// was hovered. The printed P/T on the art was the only P/T in the lane, so a
// pumped, shrunk or damaged creature read as its printed self.
//
// Every answer here is the RULES ENGINE's answer, never a second parser:
//   - creature-ness is `effectiveTypeLine` (an animated land, a crewed
//     Vehicle and a face-down 2/2 count; an uncrewed Vehicle and a land
//     carrying a stale `summoningSickness` flag do not)
//   - a keyword is `hasKeywordWithStatics` (printed, counters, temporary
//     grants, statics grants, `lostKeywords`, `losesAbilities`)
//   - the sickness chip is exactly `canDeclareAttacker`'s test
//     (`summoningSickness && !haste`), so it can never disagree with what the
//     attack button allows
//   - live P/T is `getStats(card, statics record)`, the read the hover
//     preview and the combat math already make.
// A badge is therefore wrong only when the engine is equally wrong.
//
// Pure, like cardMenuModel.js: a card and the statics map in, a plain view
// out. KeywordBadges.jsx draws it. Tabletop builds one Map per seat per game
// state (`liveViewsForSeat`) and hands each lane the SAME Map while nothing
// drawn changed (`createLiveViewMemo`), so `React.memo(SeatLane)` keeps
// skipping lanes on a priority pass or a log line.

import { hasKeywordWithStatics, getStats, toNumber } from '../services/rules';
import { effectiveTypeLine } from '../engine/replacements';
import { zoneKey } from '../engine/seats';
import { isClass } from '../engine/classLevels';

// 0.51.0 (fix pass) — the lane's on-screen chip factor (`--cm-chip-k`) is
// laneDensity.js's `chipScale`, beside the scales it answers to.
export { chipScale, CHIP_MIN_PX, CHIP_MAX_K } from './laneDensity';

// The keyword chips, in display order. `key` is the engine's keyword name,
// `slug` the DOM/CSS id (`data-cm-kw`). Another keyword is one row here and
// one icon/colour in KeywordBadges.jsx.
export const BADGE_KEYWORDS = Object.freeze([
  Object.freeze({ key: 'flying', slug: 'flying', label: 'Flying', title: 'Flying — can be blocked only by creatures with flying or reach.' }),
  Object.freeze({ key: 'reach', slug: 'reach', label: 'Reach', title: 'Reach — can block creatures with flying.' }),
  Object.freeze({ key: 'double strike', slug: 'double-strike', label: 'Double strike', title: 'Double strike — deals first-strike and regular combat damage.' }),
  Object.freeze({ key: 'first strike', slug: 'first-strike', label: 'First strike', title: 'First strike — deals combat damage before creatures without first strike.' }),
  Object.freeze({ key: 'deathtouch', slug: 'deathtouch', label: 'Deathtouch', title: 'Deathtouch — any damage it deals to a creature is lethal.' }),
  Object.freeze({ key: 'trample', slug: 'trample', label: 'Trample', title: 'Trample — combat damage beyond lethal to its blockers carries over to what it attacks.' })
]);

const HASTE_STATUS = Object.freeze({
  slug: 'haste', label: 'Haste', dim: false,
  title: 'Haste — it can attack and use {T} abilities even though it came under its controller\'s control this turn.'
});

const isWholeNumber = (v) => /^-?\d+$/.test(String(v ?? '').trim());
const tone = (now, ref) => (now > ref ? 'up' : now < ref ? 'down' : 'same');

/**
 * The live view of one battlefield permanent, or null when it is not a
 * creature right now (or is phased out). `active` is whether its controller
 * is the active player: summoning sickness stops attacking only on its
 * controller's own turn, so on every other turn the chip is drawn dimmed
 * (it still stops {T} and {Q} costs).
 *
 * Returns `{ status, keywords, pt, faceDown, classLevel, sig }`:
 *   status    the one status chip — `sick`, or `haste` while haste is what
 *             lets a fresh creature attack — or null
 *   keywords  BADGE_KEYWORDS rows the creature has now (double strike hides
 *             first strike: it includes it)
 *   pt        { power, toughness, shownToughness, damage, powerTone,
 *             toughnessTone, tone, title } — tones against the printed P/T,
 *             or against the CDA/animation base when nothing numeric is
 *             printed; marked damage shows as reduced toughness (Arena)
 *   faceDown  0.51.0 (fix pass) — the card wears the "Face down" label
 *             across its art, so the strip hangs below it instead
 *   classLevel  the card wears the Class "Level N" badge bottom-right, so
 *             the P/T chip stands above it
 *   sig       a string of everything drawn, for the lane memo
 */
export const badgesFor = (card, statics, { active = false } = {}) => {
  if (!card || card.phasedOut) return null;
  if (!/\bcreature\b/i.test(effectiveTypeLine(card, statics))) return null;
  const has = (kw) => hasKeywordWithStatics(card, kw, statics);
  const rec = statics?.get?.(card.instanceId) || null;

  let status = null;
  if (card.summoningSickness) {
    if (has('haste')) status = HASTE_STATUS;
    else {
      const title = (active
        ? 'Summoning sick — it can\'t attack or use {T} abilities this turn.'
        : 'Summoning sick — it can\'t use {T} abilities until its controller\'s next turn.')
        + (rec?.activateAsThoughHaste ? ' Its abilities can be activated anyway.' : '');
      status = { slug: 'sick', label: 'Summoning sick', dim: !active, title };
    }
  }

  const doubleStrike = has('double strike');
  const keywords = BADGE_KEYWORDS.filter(k => (k.key === 'first strike' ? !doubleStrike && has(k.key) : has(k.key)));

  const live = getStats(card, rec);
  const printed = isWholeNumber(card.power) && isWholeNumber(card.toughness);
  const refP = isWholeNumber(card.power) ? toNumber(card.power) : (typeof rec?.basePower === 'number' ? rec.basePower : live.power);
  const refT = isWholeNumber(card.toughness) ? toNumber(card.toughness) : (typeof rec?.baseToughness === 'number' ? rec.baseToughness : live.toughness);
  const damage = Math.max(0, toNumber(card.damageMarked));
  const powerTone = tone(live.power, refP);
  const toughnessTone = damage > 0 ? 'down' : tone(live.toughness, refT);
  const tones = [powerTone, toughnessTone];
  const overall = tones.every(t => t === 'same') ? 'same'
    : !tones.includes('down') ? 'up'
      : !tones.includes('up') ? 'down' : 'mixed';
  const changed = live.power !== refP || live.toughness !== refT;
  const title = `Power ${live.power}, toughness ${live.toughness}`
    + (changed ? (printed ? ` (printed ${card.power}/${card.toughness})` : ` (base ${refP}/${refT})`) : '')
    + (damage > 0 ? ` — ${damage} damage marked, ${live.toughness - damage} toughness left this turn` : '')
    + '.';
  const pt = {
    power: live.power, toughness: live.toughness, shownToughness: live.toughness - damage, damage,
    powerTone, toughnessTone, tone: overall, title
  };

  const faceDown = !!card.faceDown;
  const classLevel = isClass(card);
  const sig = JSON.stringify([status && [status.slug, status.dim, status.title], keywords.map(k => k.slug), pt, faceDown, classLevel]);
  return { status, keywords, pt, faceDown, classLevel, sig };
};

/**
 * Every creature view on one seat's battlefield, keyed by instance id. Only
 * creatures get an entry; a lane draws nothing new for a card without one.
 */
export const liveViewsForSeat = (state, statics, seat) => {
  const views = new Map();
  const active = state?.activePlayer === seat;
  for (const card of state?.[zoneKey(seat, 'Battlefield')] || []) {
    const view = badgesFor(card, statics, { active });
    if (view) views.set(card.instanceId, view);
  }
  return views;
};

/**
 * The content-signature stabiliser. Tabletop builds a fresh Map per game
 * state; this hands back the PREVIOUS Map for a seat whose views draw the
 * same thing (a priority pass, a log line, a step that changed no tone), so
 * the lane's memo still sees an unchanged prop. One instance per consumer.
 */
export const createLiveViewMemo = () => {
  const last = new Map();
  return (seat, views) => {
    const sig = [...views].map(([id, v]) => `${id}=${v.sig}`).join('|');
    const prev = last.get(seat);
    if (prev && prev.sig === sig) return prev.views;
    last.set(seat, { sig, views });
    return views;
  };
};
