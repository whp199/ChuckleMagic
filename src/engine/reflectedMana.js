// Mana that depends on what lands could produce: "Add one mana of any color
// that a land an opponent controls could produce" (Exotic Orchard, Fellwar
// Stone), "… of any type that a land you control could produce" (Reflecting
// Pool), "… that a basic land you control …" (Star Compass), "… that a Gate
// you control …" (Gond Gate).
//
// CR 106.7: a land could produce what its mana abilities would add if they
// resolved now. Whether the costs can be paid does not matter, nor whether the
// land is tapped, nor an activation restriction (the Reflecting Pool rulings).
// Mana from another card's trigger (Wild Growth) is not the land's.
//
// Two of these lands may read each other. The answer is the smallest one that
// fits: every such land starts with nothing and gains only what a real source
// feeds it, so two Exotic Orchards alone make nothing, and one Forest makes
// both of them green.
//
// `produce` is `getManaProduction` (services/rules.js), handed in so that this
// module stays below the one that asks it.

import { zoneKey, liveSeats, opponentsOf } from './seats';
import { effectiveTypeLine } from './replacements';
import { commanderIdentity } from './commandZone';
import { rememberText } from './rememberedReads';

const TYPES = ['W', 'U', 'B', 'R', 'G', 'C'];
const LAND_WORDS = new Set(['land', 'plains', 'island', 'swamp', 'mountain', 'forest', 'cave', 'desert', 'gate', 'lair', 'locus', 'sphere', 'town']);
const REFLECTS = /^add one mana of any (colou?r|type) that an? (?:(basic|snow|legendary) )?(\w+) (you control|an opponent controls) could produce\b/i;

export const saysCouldProduce = (text) => /\bcould produce\b/i.test(String(text || ''));

/** The sentence, read: { colorsOnly, words, opponents }, or null for one this cannot read. */
export const reflectedManaOf = (effect) => {
  const m = String(effect || '').match(REFLECTS);
  if (!m || !LAND_WORDS.has(m[3].toLowerCase())) return null;
  return { colorsOnly: !/^type$/i.test(m[1]), words: [m[2], m[3]].filter(Boolean).map(w => w.toLowerCase()), opponents: /opponent/i.test(m[4]) };
};

const printsCouldProduce = rememberText(text => saysCouldProduce(text));
const reflects = (card, record) => printsCouldProduce(card.rulesText || '') || !!record?.manaGrants?.some(saysCouldProduce) ||
  [card.tempActivatedAbilities, card.permanentActivatedAbilities].some(list => list?.some(grant => saysCouldProduce(grant.ability?.raw)));

/**
 * Every seat's lands, for the permanents that ask about them: the statics scan
 * stamps the table on each one, because the payment paths hand the solver a
 * statics map but not always the opponents' boards.
 */
export const stampManaSeats = (state, records, ensure) => {
  if (!state) return;
  const seatView = (seat) => ({ battlefield: state[zoneKey(seat, 'Battlefield')] || [], commanderIdentity: commanderIdentity(state[zoneKey(seat, 'CommandZone')]) });
  liveSeats(state).forEach(seat => {
    const asking = (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && reflects(c, records.get(c.instanceId)));
    if (!asking.length) return;
    const table = [seat, ...opponentsOf(state, seat)].map(seatView);
    asking.forEach(c => { ensure(c.instanceId).manaSeats = table; });
  });
};

// The seats as `card`'s controller sees them, that controller first.
const seatsFor = (card, ctx) => {
  if (ctx.manaSeats) return ctx.manaSeats;
  const [own, ...others] = ctx.staticsMap?.get?.(card.instanceId)?.manaSeats || [];
  return [
    { battlefield: ctx.battlefield || own?.battlefield || [], commanderIdentity: ctx.commanderIdentity ?? own?.commanderIdentity },
    ...(own ? others : (ctx.opponentBattlefields || [ctx.opponentBattlefield || []]).map(battlefield => ({ battlefield })))
  ];
};

const keyOf = (card) => card.instanceId || card;
const isLandNow = (card, words, statics) => {
  const line = effectiveTypeLine(card, statics);
  return !card.phasedOut && ['land', ...words].every(word => new RegExp(`\\b${word}\\b`, 'i').test(line));
};

/** What each land on the table could produce: a map from the land to its types. */
const settle = (seats, staticsMap, produce) => {
  const known = new Map();
  const lands = seats.flatMap((seat, i) => {
    const manaSeats = [seat, ...seats.filter((_, k) => k !== i)];
    const view = { battlefield: seat.battlefield, commanderIdentity: seat.commanderIdentity, staticsMap, manaSeats,
      opponentBattlefields: manaSeats.slice(1).map(s => s.battlefield), couldProduce: known };
    return seat.battlefield.filter(c => isLandNow(c, [], staticsMap)).map(land => ({ land, view }));
  });
  const read = ({ land, view }) => {
    const options = produce(land, view)?.options || [];
    return new Set(TYPES.filter(type => options.some(option => option.bundle[type] > 0)));
  };
  lands.forEach(entry => known.set(keyOf(entry.land), read(entry)));
  const mirrors = lands.filter(({ land }) => reflects(land, staticsMap?.get?.(land.instanceId)));
  for (let grew = mirrors.length > 0; grew;) {
    grew = false;
    mirrors.forEach(entry => {
      const types = read(entry);
      if (types.size > known.get(keyOf(entry.land)).size) { known.set(keyOf(entry.land), types); grew = true; }
    });
  }
  return known;
};

// One payment asks about the same boards many times over, and an AI seat plans
// many payments. The last answer is kept beside the stamped table, and used
// again only for the same cards.
const SETTLED = new WeakMap();
const settledFor = (seats, card, ctx, produce) => {
  const table = ctx.staticsMap?.get?.(card.instanceId)?.manaSeats;
  const own = seats[0], identity = String(own.commanderIdentity);
  const last = table && SETTLED.get(table);
  if (last && last.identity === identity && last.cards.length === own.battlefield.length && last.cards.every((c, i) => c === own.battlefield[i])) return last.known;
  const known = settle(seats, ctx.staticsMap, produce);
  if (table) SETTLED.set(table, { cards: [...own.battlefield], identity, known });
  return known;
};

/** The types of mana `card` may choose from for the sentence `spec`, in WUBRG order, colourless last. */
export const reflectedTypes = (spec, card, ctx, produce) => {
  const seats = seatsFor(card, ctx);
  const known = ctx.couldProduce || settledFor(seats, card, ctx, produce);
  const boards = spec.opponents ? seats.slice(1) : seats.slice(0, 1);
  const types = new Set(boards.flatMap(seat => seat.battlefield)
    .filter(land => isLandNow(land, spec.words, ctx.staticsMap))
    .flatMap(land => [...(known.get(keyOf(land)) || [])]));
  return TYPES.filter(type => types.has(type) && !(spec.colorsOnly && type === 'C'));
};

/** Why a card that only copies lands' mana has none to offer now, or null for any other card. */
export const nothingReflectedReason = (card) => {
  const spec = String(card?.rulesText || '').split('\n').map(line => reflectedManaOf(line.replace(/^\{T\}: /i, ''))).find(Boolean);
  if (!spec) return null;
  const land = spec.words.at(-1) === 'land' ? spec.words.join(' ') : spec.words.at(-1).replace(/^./, c => c.toUpperCase());
  return `No ${land} ${spec.opponents ? 'an opponent controls' : 'you control'} could make ${spec.colorsOnly ? 'colored mana' : 'mana'}.`;
};

/**
 * A land's line as CR 106.7 reads it: a mana ability with its cost and its
 * activation restriction taken off, a trigger that adds mana (Crumbling
 * Vestige) as an ability like any other, and an amount that only the cost
 * would set as one mana. Any other line comes back as it is.
 */
export const freeManaLine = (line) => {
  const trigger = line.match(/^when [^,:]+, (add .+)$/i);
  const cut = line.indexOf(':');
  const effect = trigger ? trigger[1] : cut < 0 || /["“”]/.test(line.slice(0, cut)) ? '' : line.slice(cut + 1).trim();
  if (!/^(?:add|choose a colou?r|for each colou?r)\b/i.test(effect)) return line;
  return `{T}: ${effect.replace(/\s*\bactivate only\b[^.]*\.?/i, '')
    .replace(/^add \w+ mana (?:in any combination of colou?rs|of different colou?rs|of any one colou?r)(?=\.|$)/i, 'Add one mana of any color')
    .replace(/^add x mana in any combination of (\{[wubrg]\}) and\/or (\{[wubrg]\})(?=\.|$)/i, 'Add $1 or $2')
    .replace(/ for each [\w+/-]+ counter removed this way\b/i, '')}`;
};
