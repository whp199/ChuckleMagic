import { seatOfPermanent, seatsOf, zoneKey } from './seats';
import { saying } from './fieldTexts';
import { rememberText } from './rememberedReads';
import { turnOrdinal, windowExpiry } from './phases';
import { hasLostAllAbilities, effectiveStats } from './statics';

// EDHREC cluster 302 — Baeloth Barrityl, Entertainer: "Creatures your
// opponents control with power less than Baeloth Barrityl's power are goaded."
export const POWER_GOAD_RE = /^creatures your opponents control with power less than [^.]+?['’]s power are goaded\.?$/i;
const goadsByPower = rememberText(text => text.split('\n').some(line => POWER_GOAD_RE.test(line.replace(/\([^)]*\)/g, '').trim())));
const goadsItsHost = rememberText(text => /(?:enchanted|equipped) creature[^.\n]*\bis goaded\b/i.test(text));
// Asked for every creature that could attack: the texts are sorted once for all of them.
const permanentsSaying = (state, test) => seatsOf(state).flatMap(seat => saying(state[zoneKey(seat, 'Battlefield')], test));
const powerGoaders = (state, card, statics) => {
  const sources = permanentsSaying(state, goadsByPower).filter(s => !s.phasedOut && s.instanceId !== card.instanceId && !hasLostAllAbilities(statics, s));
  if (!sources.length || !/\bcreature\b/i.test(card.typeLine || '')) return [];
  const seat = seatOfPermanent(state, card.instanceId), power = Number(effectiveStats(state, card).power);
  return sources.filter(s => { const by = seatOfPermanent(state, s.instanceId); return by && seat && by !== seat && power < Number(effectiveStats(state, s).power); })
    .map(s => seatOfPermanent(state, s.instanceId));
};

// Goad is a status, not an ability granted to the creature.
// Multiple effects from one player impose only one pair of requirements.
export const goadersOf = (state, card, statics = null, { staticGoads = true } = {}) => {
  if (!card || card.phasedOut) return [];
  const timed = (card.goads || []).filter(g => turnOrdinal(state) < g.expiresAt).map(g => g.controller);
  const auras = permanentsSaying(state, goadsItsHost).filter(a => a.attachedTo === card.instanceId &&
    !a.phasedOut && !hasLostAllAbilities(statics, a));
  // A static goad reads power, which reads the statics: computeStatics asks without it.
  return [...new Set([...timed, ...auras.map(a => seatOfPermanent(state, a.instanceId)), ...(staticGoads ? powerGoaders(state, card, statics) : [])].filter(Boolean))];
};

export const goadStamp = (state, controller) => ({ controller,
  expiresAt: windowExpiry(state, controller, 'endOfNextTurn') });
