// EDHREC cluster 545 — craft (CR 702.167): "Craft with [materials] [cost]"
// is "[Cost], Exile this permanent, Exile [materials] from among permanents
// you control and/or cards in your graveyard: Return this card to the
// battlefield transformed under its owner's control. Activate only as a
// sorcery."
//
// The compiler reads the line as one activated ability: the mana, the
// `exileSelf` atom and a `craft` atom holding the materials read here; its
// effect is the `craft` return. A material named by a card type or subtype
// alone is a permanent of that kind or a graveyard card of that kind (CR
// 702.167b); the permanent crafting is exiled as its own cost and is never
// its own material. The exiled materials carry the craft's key on their
// exile stamp and the returned permanent carries it as `craftedWith`, so
// "the exiled cards used to craft it" (CR 702.167c) are the ones still in
// exile under that key: a material that leaves exile sheds the stamp, and
// the permanent sheds its key when it leaves the battlefield (CR 400.7).
//
// The module asks nothing of the compiler: callers hand it the statics map.
import catalog from './creatureTypes.json';
import { zoneKey, asSeat, seatsOf } from './seats';
import { effectiveTypeLine } from './replacements';
import { cardColors } from './colors';
import { creatureTypeNames } from './creatureTypeEffects';
import { distinctCardTypes } from './cardTypes';

export const CRAFT_RE = /^craft with (.+?)\s*((?:\{[^}]+\})+)\.?$/i;

const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const CARD_TYPES = ['artifact', 'battle', 'creature', 'enchantment', 'instant', 'land', 'planeswalker', 'sorcery'];
const LAND_TYPES = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Cave', 'Desert', 'Gate'];
const CREATURE_TYPE = new Map(catalog.types.map(t => [t.toLowerCase(), t]));
const singular = w => [w, w.replace(/ies$/, 'y'), w.replace(/ves$/, 'f'), w.replace(/s$/, '')];

// What one material must be: {} is any object; `types` any of the card types;
// `subtype` a creature or land type; `color`; `nonland`; `activated`.
const materialFilter = (noun) => {
  const t = String(noun || '').trim().replace(/\s+cards?$/i, '');
  if (!t) return {};
  if (/^nonlands? with activated abilities$/i.test(t)) return { nonland: true, activated: true };
  const colored = t.match(/^(white|blue|black|red|green) (.+)$/i);
  const words = (colored ? colored[2] : t).split(/\s+and\/or\s+|\s+or\s+/);
  const types = words.map(w => singular(w).find(f => CARD_TYPES.includes(f)));
  if (types.every(Boolean)) return { types, ...(colored ? { color: colored[1].toLowerCase() } : {}) };
  if (colored || words.length !== 1 || !/^[A-Z]/.test(t)) return null;
  const land = singular(t).find(f => LAND_TYPES.includes(f));
  if (land) return { subtype: land, land: true };
  const creature = singular(t.toLowerCase()).map(f => CREATURE_TYPE.get(f)).find(Boolean);
  return creature ? { subtype: creature } : null;
};

/**
 * The materials a craft line names, or null when a word is not read:
 * `{ text, slots: [filter…] }` for a list ("a Dinosaur, a Merfolk, a Pirate,
 * and a Vampire"), else `{ text, filter, min, max }` with `max` null for "or
 * more" and `share: 'cardType'` for "two that share a card type".
 */
export const craftMaterials = (text) => {
  const t = String(text || '').trim();
  const parts = t.split(/,\s*(?:and\s+)?|\s+and\s+/).map(p => p.trim());
  if (parts.length > 1 && parts.every(p => /^an? \S/i.test(p))) {
    const slots = parts.map(p => materialFilter(p.replace(/^an? /i, '')));
    return slots.every(Boolean) ? { text: t, slots } : null;
  }
  const count = t.match(/^(one|two|three|four|five|six|seven|eight|nine|ten)(?: (or more))?(?: (.+))?$/i);
  const n = count ? NUMBER[count[1].toLowerCase()] : 1;
  const noun = count ? count[3] || '' : t;
  if (count && !count[2] && /^that share a card type$/i.test(noun)) return n >= 2 ? { text: t, filter: {}, min: n, max: n, share: 'cardType' } : null;
  // A bare number names nothing ("two"): only "N or more" reads as any object.
  if (count && !count[2] && !noun) return null;
  const filter = materialFilter(noun);
  return filter ? { text: t, filter, min: n, max: count?.[2] ? null : n } : null;
};

/** The craft line as its materials and mana cost text, or null. */
export const parseCraft = (clause) => {
  const m = CRAFT_RE.exec(String(clause || '').trim());
  const materials = m ? craftMaterials(m[1]) : null;
  return materials ? { materials, cost: m[2].replace(/\s+/g, '') } : null;
};

// An activated ability is written "[Cost]: [Effect]" (CR 602.1), or is one of
// the keywords that stand for one. Reminder text and quoted abilities (which
// the card grants, and does not have) are set aside first.
const ACTIVATED_KEYWORD_RE = /^(?:equip|fortify|reconfigure|crew|saddle|level up|outlast|unearth|embalm|eternalize|encore|scavenge|transmute|transfigure|reinforce|aura swap|(?:commander )?ninjutsu|craft with|(?:[a-z-]+ )?[a-z]*cycling)\b/i;
export const hasActivatedAbility = (card, statics = null) => {
  const rec = statics?.get?.(card?.instanceId);
  if (rec?.losesAbilities) return false;
  if (rec?.grantedActivations?.length || rec?.equipGrants?.length) return true;
  return String(card?.rulesText || '').split('\n').some(line => {
    const bare = line.replace(/\([^)]*\)/g, '').replace(/"[^"]*"|“[^”]*”/g, '').trim();
    return ACTIVATED_KEYWORD_RE.test(bare) || /:/.test(bare);
  });
};

const matches = (card, filter, onBattlefield, statics) => {
  const line = onBattlefield ? effectiveTypeLine(card, statics) : String(card?.typeLine || '');
  const [left, right = ''] = line.split(/\s[—–-]\s|—/);
  if (filter.types && !filter.types.some(type => new RegExp(`\\b${type}\\b`, 'i').test(left))) return false;
  if (filter.subtype && !(filter.land ? new RegExp(`(?:^|\\s)${filter.subtype}(?:$|\\s)`, 'i').test(right)
    : creatureTypeNames(card, onBattlefield ? statics : null).includes(filter.subtype))) return false;
  if (filter.color && !cardColors(card, onBattlefield ? statics : null).has(filter.color)) return false;
  if (filter.nonland && /\bland\b/i.test(left)) return false;
  if (filter.activated && !hasActivatedAbility(card, onBattlefield ? statics : null)) return false;
  return true;
};

/**
 * The objects `seat` may exile as materials: its other permanents and the
 * cards in its graveyard that are one of the materials. Each is a copy
 * carrying where it is (`targetZoneLabel`, shown under its tile), which
 * listed materials it can be (`craftFills`) and its card types.
 */
export const craftCandidates = (state, seat, atom, source, statics = null) => {
  const own = asSeat(seat, 'ai'), spec = atom?.materials;
  if (!spec) return [];
  const filters = spec.slots || [spec.filter];
  const facts = (card, onBattlefield) => {
    const fills = filters.flatMap((f, i) => (matches(card, f, onBattlefield, statics) ? [i] : []));
    return fills.length ? [{ ...card, targetZoneLabel: onBattlefield ? 'On the battlefield' : 'In your graveyard', craftFills: fills,
      craftTypes: distinctCardTypes([onBattlefield ? effectiveTypeLine(card, statics) : card.typeLine]) }] : [];
  };
  return [
    ...(state?.[zoneKey(own, 'Battlefield')] || []).filter(c => !c.phasedOut && c.instanceId !== source?.instanceId).flatMap(c => facts(c, true)),
    ...(state?.[zoneKey(own, 'Graveyard')] || []).filter(c => c.instanceId !== source?.instanceId).flatMap(c => facts(c, false))
  ];
};

// Can each listed material be a different one of these objects?
const fillsEvery = (slots, picked) => {
  const used = new Set();
  const place = i => i === slots.length || picked.some(c => !used.has(c.instanceId) && c.craftFills.includes(i) &&
    (used.add(c.instanceId), place(i + 1) || (used.delete(c.instanceId), false)));
  return place(0);
};
const shareCardType = picked => picked.length > 0 && picked[0].craftTypes.some(type => picked.every(c => c.craftTypes.includes(type)));

/** Do these candidates (craftCandidates' copies), all different, pay the materials? */
export const craftMaterialsPay = (atom, picked) => {
  const spec = atom?.materials;
  if (!spec || !Array.isArray(picked) || new Set(picked.map(c => c.instanceId)).size !== picked.length) return false;
  if (spec.slots) return picked.length === spec.slots.length && fillsEvery(spec.slots, picked);
  return picked.length >= spec.min && (spec.max === null || picked.length <= spec.max) && (!spec.share || shareCardType(picked));
};

/** The most objects a payment may hold: every candidate for "or more". */
export const craftMaterialsMax = (atom, candidates) => atom?.materials?.slots?.length ?? atom?.materials?.max ?? candidates.length;

// What an object costs its controller to give up, least first: a graveyard
// card (the costliest first — the back face reads what it is given), a
// token, then a permanent by mana value; a land and the commander last.
const lossOf = c => (c.targetZoneLabel === 'In your graveyard' ? -(Number(c.cmc) || 0) / 100
  : c.isCommander ? 1000 : /\bland\b/i.test(c.typeLine || '') ? 500 : c.isToken ? 1 + (Number(c.power) || 0) / 100 : 10 + (Number(c.cmc) || 0));

/**
 * The materials an engine seat exiles — the ones it misses least — as
 * instance ids, or [] when it cannot pay. `claimed` ids that pay are kept.
 * "Or more" takes every graveyard card that qualifies and tops up to the
 * least it must exile.
 */
export const autoCraftMaterials = (state, seat, atom, source, statics = null, claimed = []) => {
  const spec = atom?.materials;
  if (!spec) return [];
  const pool = [...craftCandidates(state, seat, atom, source, statics)].sort((a, b) => lossOf(a) - lossOf(b));
  const named = (claimed || []).map(id => pool.find(c => c.instanceId === id));
  if (named.length && named.every(Boolean) && craftMaterialsPay(atom, named)) return named.map(c => c.instanceId);
  const ids = cards => cards.map(c => c.instanceId);
  if (spec.slots) {
    // The cheapest assignment: each material's few least-missed objects are enough to find it.
    const options = spec.slots.map((_, i) => pool.filter(c => c.craftFills.includes(i)).slice(0, spec.slots.length));
    let best = null;
    const walk = (i, taken, loss) => {
      if (i === options.length) { if (!best || loss < best.loss) best = { taken, loss }; return; }
      for (const c of options[i]) if (!taken.includes(c)) walk(i + 1, [...taken, c], loss + lossOf(c));
    };
    walk(0, [], 0);
    return best ? ids(best.taken) : [];
  }
  if (spec.share) {
    let best = null;
    pool.forEach((a, i) => pool.slice(i + 1).forEach(b => {
      if (spec.min === 2 && shareCardType([a, b]) && (!best || lossOf(a) + lossOf(b) < best.loss)) best = { taken: [a, b], loss: lossOf(a) + lossOf(b) };
    }));
    return best ? ids(best.taken) : [];
  }
  if (pool.length < spec.min) return [];
  if (spec.max !== null) return ids(pool.slice(0, spec.max));
  const free = pool.filter(c => c.targetZoneLabel === 'In your graveyard');
  return ids(free.length >= spec.min ? free : pool.slice(0, spec.min));
};

/**
 * What an engine seat's own choice of materials takes off its battlefield
 * (the permanents among autoCraftMaterials' picks), or null when it cannot
 * pay: what the practice seat weighs a craft by.
 */
export const craftGivenUp = (state, seat, atom, source, statics = null) => {
  const ids = autoCraftMaterials(state, seat, atom, source, statics);
  if (!ids.length) return null;
  return (state?.[zoneKey(asSeat(seat, 'ai'), 'Battlefield')] || []).filter(c => ids.includes(c.instanceId));
};

/** Could `seat` pay the materials at all? */
export const canCraft = (state, seat, atom, source, statics = null) => {
  const pool = craftCandidates(state, seat, atom, source, statics), spec = atom?.materials;
  if (!spec) return false;
  if (spec.slots) return fillsEvery(spec.slots, pool);
  if (spec.share) return pool.some((a, i) => pool.slice(i + 1).some(b => shareCardType([a, b]))) && spec.min === 2;
  return pool.length >= spec.min;
};

/** The key a craft by `source` stamps: this object, as it is now. */
export const craftKey = (source) => `${source?.instanceId}:${source?.enteredAt ?? 'initial'}:craft`;

/** The exile stamp a material carries (engine/linkedExile.js's shape, bound to no battlefield object). */
export const craftStamp = (source) => ({ id: source?.instanceId, enteredAt: null, name: source?.name || 'its source', craft: craftKey(source) });

/** "The exiled cards used to craft it" (CR 702.167c): the materials still in exile. */
export const craftedWith = (state, permanent) => (permanent?.craftedWith
  ? seatsOf(state).flatMap(seat => (state?.[zoneKey(seat, 'Exile')] || []).filter(c => c.exiledBy?.craft === permanent.craftedWith))
  : []);
