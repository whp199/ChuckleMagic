// EDHREC cluster 261 — permissions to cast from your own graveyard, printed on
// a permanent and counted per turn:
//   Muldrotha, the Gravetide: "During each of your turns, you may play a land
//     and cast a permanent spell of each permanent type from your graveyard."
//   Lurrus of the Dream-Den: "Once during each of your turns, you may cast a
//     permanent spell with mana value 2 or less from your graveyard."
//   Rivaz of the Claw: "Once during each of your turns, you may cast a Dragon
//     creature spell from your graveyard."
//   Exploration Broodship: "Once during each of your turns, you may cast a
//     permanent spell from your graveyard by sacrificing a land in addition to
//     paying its other costs."
// and the turn's permission an ability grants (Chainer, Nightmare Adept's
// "You may cast a creature spell from your graveyard this turn").
//
// Each permission is a graveyard cast option (abilities.js
// graveyardCastOptions) whose id IS its use key: the source's id, and for
// Muldrotha the permanent type the cast spends ("<id>:creature"). Starting
// with the source's id, it reads through a mirrored seat view as ids do. The cast records the use
// key for the turn (castPayment.js), so the source offers it again next turn.
// Muldrotha's land is the same: one land a turn from the graveyard (the land
// play paths record `<id>:land`). A leaf: seats.js and phases.js.

import { liveStationText } from './station';
import { zoneKey, seatsOf, isEliminated } from './seats';
import { turnOrdinal } from './phases';

const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();
const PERMANENT_TYPES = ['artifact', 'creature', 'enchantment', 'planeswalker', 'battle'];

/** The permission a printed line grants, or null. */
export const graveyardPermissionOf = line => {
  const s = stripReminder(line);
  if (/^during each of your turns, you may play a land and cast a permanent spell of each permanent type from your graveyard\.?$/i.test(s))
    return { eachType: true, land: true, ownTurn: true };
  let m = s.match(/^once during each of your turns, you may cast a permanent spell with mana value (\d+) or less from your graveyard\.?$/i);
  if (m) return { once: true, ownTurn: true, permanent: true, mvMax: Number(m[1]) };
  m = s.match(/^once during each of your turns, you may cast an? (?!artifact\b|enchantment\b)([a-z]+) creature spell from your graveyard\.?$/i);
  if (m) return { once: true, ownTurn: true, creature: true, subtype: m[1] };
  // "… cast an artifact creature spell …", which "enters with a finality counter on it" (Overflow Submatrix).
  m = s.match(/^once during each of your turns, you may cast an? (artifact|enchantment) creature spell from your graveyard(\. if you cast a spell this way, that \1 creature enters with a finality counter on it)?\.?$/i);
  if (m) return { once: true, ownTurn: true, creature: true, type: m[1].toLowerCase(), ...(m[2] ? { entryCounters: { finality: 1 } } : {}) };
  if (/^once during each of your turns, you may cast a permanent spell from your graveyard by sacrificing a land in addition to paying its other costs\.?$/i.test(s))
    return { once: true, ownTurn: true, permanent: true, sacrificeLand: true };
  return null;
};

// EDHREC cluster 543 — and the emblem's: "You may play lands and cast
// permanent spells from your graveyard." (Wrenn and Realmbreaker's −7). No
// count and no turn: every permanent spell, and each land the turn's land
// plays allow, for the rest of the game (CR 114). Its use key is the emblem's
// id, never spent.
const GRAVEYARD_EMBLEM_RE = /^you may play lands and cast permanent spells from your graveyard\.?$/i;
export const graveyardEmblemClause = text => GRAVEYARD_EMBLEM_RE.test(stripReminder(text));
const graveyardEmblemsOf = (state, controller) => seatsOf(state).includes(controller) && !isEliminated(state, controller)
  ? (state.emblems || []).filter(e => e.kind === 'quoted' && e.controller === controller && graveyardEmblemClause(e.text)) : [];

/** This turn's stamp for a use. */
export const permissionTurn = state => `${turnOrdinal(state)}`;

const typesOf = typeLine => PERMANENT_TYPES.filter(t => new RegExp(`\\b${t}\\b`, 'i').test(String(typeLine || '')));
const subtypesOf = typeLine => (String(typeLine || '').split(/\s+[—–-]\s+/)[1] || '').split(/\s+/).filter(Boolean).map(t => t.toLowerCase());
const manaValueOf = card => Number(card?.cmc ?? card?.manaValue) || 0;

/**
 * The permission options for `card` in `controller`'s graveyard right now:
 * `[{ useKey, sourceName, sacrificeLand? }]`. `live(source)` says whether a
 * source's abilities count (not phased out, not stripped).
 */
export const graveyardPermissionsFor = (state, card, controller, live = () => true) => {
  if (!state || !card || !controller || /\bland\b/i.test(card.typeLine || '')) return [];
  if (!(state[zoneKey(controller, 'Graveyard')] || []).some(c => c.instanceId === card.instanceId)) return [];
  const uses = state.graveyardPermissionUses || {}, turn = permissionTurn(state);
  const types = typesOf(card.typeLine), out = [];
  for (const source of state[zoneKey(controller, 'Battlefield')] || []) {
    if (source.phasedOut || !live(source)) continue;
    // A line of a station band is there once the band is reached (CR 702.184).
    for (const line of liveStationText(source).split('\n')) {
      const perm = graveyardPermissionOf(line);
      if (!perm || (perm.ownTurn && state.activePlayer !== controller)) continue;
      if ((perm.permanent || perm.eachType) && !types.length) continue;
      if (perm.mvMax != null && manaValueOf(card) > perm.mvMax) continue;
      if (perm.creature && !types.includes('creature') || perm.type && !types.includes(perm.type)) continue;
      if (perm.subtype && !subtypesOf(card.typeLine).includes(perm.subtype.toLowerCase())) continue;
      if (perm.eachType) {
        const free = types.find(t => uses[`${source.instanceId}:${t}`] !== turn);
        if (free) out.push({ useKey: `${source.instanceId}:${free}`, sourceName: source.name });
      } else if (uses[source.instanceId] !== turn) {
        out.push({ useKey: source.instanceId, sourceName: source.name, ...(perm.sacrificeLand ? { sacrificeLand: true } : {}) });
      }
    }
  }
  // The turn's granted permissions (Chainer): `{ seat, turn, creature, id }`,
  // once each; Yawgmoth's Will's `unlimited` one serves every spell.
  for (const grant of state.graveyardTurnPermissions || []) {
    if (grant.seat !== controller || grant.turn !== turn || (!grant.unlimited && uses[grant.id] === turn)) continue;
    if (grant.creature && !types.includes('creature')) continue;
    out.push({ useKey: grant.id, sourceName: grant.sourceName });
  }
  if (types.length) for (const emblem of graveyardEmblemsOf(state, controller)) out.push({ useKey: emblem.id, sourceName: emblem.name });
  return out;
};

/** The counters a permanent cast through `useKey`'s permission enters with, or null. */
export const permissionEntryCounters = (state, controller, useKey) => String((state?.[zoneKey(controller, 'Battlefield')] || []).find(c => c.instanceId === useKey)?.rulesText || '')
  .split('\n').map(line => graveyardPermissionOf(line)?.entryCounters).find(Boolean) || null;

/** Muldrotha's land: may `controller` play a land from the graveyard now, and through which use key? */
export const graveyardLandPermission = (state, controller, live = () => true) => {
  if (!state || state.activePlayer !== controller) return null;
  const uses = state.graveyardPermissionUses || {}, turn = permissionTurn(state);
  for (const source of state[zoneKey(controller, 'Battlefield')] || []) {
    if (source.phasedOut || !live(source)) continue;
    if (String(source.rulesText || '').split('\n').some(line => graveyardPermissionOf(line)?.land) && uses[`${source.instanceId}:land`] !== turn)
      return { useKey: `${source.instanceId}:land`, sourceName: source.name };
  }
  // EDHREC cluster 263 — Yawgmoth's Will: lands from the graveyard this turn
  // (the land drops still count them).
  const grant = (state.graveyardTurnPermissions || []).find(g => g.seat === controller && g.turn === turn && g.lands);
  if (grant) return { useKey: grant.id, sourceName: grant.sourceName };
  const emblem = graveyardEmblemsOf(state, controller)[0];
  return emblem ? { useKey: emblem.id, sourceName: emblem.name } : null;
};

/** The state with `useKey` spent this turn. */
export const spendGraveyardPermission = (state, useKey) => !useKey ? state
  : { ...state, graveyardPermissionUses: { ...(state.graveyardPermissionUses || {}), [useKey]: permissionTurn(state) } };
