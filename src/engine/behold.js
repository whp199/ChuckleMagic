// EDHREC cluster 563 — Behold (CR 701.62).
// "To behold [a quality], choose a [quality] permanent you control on the
// battlefield or reveal a [quality] card from your hand."
//
// A leaf module: imports only leaf helpers (`./seats`, `./temporaryCharacteristics`,
// `./creatureTypes.json`) so `abilities.js`, `castingTiming.js`, `landEntry.js`,
// `bargain.js`, `resolution.js`, `mutations.js`, and the planner/validator can
// all share one definition without import cycles.
import { asSeat, zoneKey } from './seats';
import { temporaryTypeLine } from './temporaryCharacteristics';
import creatureTypeCatalog from './creatureTypes.json';

const NON_CHANGELING_SUBTYPES = new Set([
  'Jace', 'Chandra', 'Nissa', 'Liliana', 'Gideon', 'Ajani', 'Garruk',
  'Sorin', 'Teferi', 'Vraska', 'Kaya', 'Karn', 'Ugin', 'Elspeth',
  'Bolas', 'Vivien', 'Ashiok', 'Kiora', 'Nahiri', 'Ral', 'Sarkhan',
  'Domri', 'Tamiyo', 'Saheeli', 'Oko', 'Tyvar', 'Kaito', 'Wanderer',
]);

const escapeRe = (s) => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CREATURE_SUBTYPE_RE = new RegExp(
  `(?:^|\\s)(?:${[...creatureTypeCatalog.types].sort((a, b) => b.length - a.length).map(escapeRe).join('|')})(?=\\s|$)`,
  'ig'
);

const titleCaseSubtype = (raw) => {
  const s = String(raw || '').trim();
  if (!s) return '';
  return s[0].toUpperCase() + s.slice(1).toLowerCase();
};

/**
 * Parse a printed quality after "behold" ("an Elf", "a Dragon", "a Jace",
 * "a Gamma creature") into `{ subtype, requireCreature, label }`, or null.
 */
export const parseBeholdQuality = (raw) => {
  const s = String(raw || '').trim().replace(/^(?:an?|the)\s+/i, '').trim();
  if (!s) return null;
  const creatureMatch = s.match(/^([A-Za-z][A-Za-z'-]*)\s+creature$/i);
  if (creatureMatch) {
    const subtype = titleCaseSubtype(creatureMatch[1]);
    return { subtype, requireCreature: true, label: `${subtype} creature` };
  }
  if (!/^[A-Za-z][A-Za-z'-]*$/.test(s)) return null;
  const subtype = titleCaseSubtype(s);
  return { subtype, requireCreature: false, label: subtype };
};

export const qualityArticleLabel = (quality) => {
  const label = quality?.label || quality?.subtype || 'card';
  const article = /^[AEIOU]/i.test(label) ? 'an' : 'a';
  return `${article} ${label}`;
};

const cardHasChangeling = (card) =>
  /(?:^|\n)\s*changeling\b/i.test(String(card?.rulesText || '')) ||
  (Array.isArray(card?.keywords) && card.keywords.some(k => /^changeling$/i.test(String(k))));

/** Does `card` (on the battlefield or in hand) satisfy the behold quality? */
export const matchesBeholdQuality = (card, quality, { statics = null, onBattlefield = true } = {}) => {
  if (!card || !quality?.subtype) return false;
  const subtype = quality.subtype;
  const rec = statics && typeof statics.get === 'function' ? statics.get(card.instanceId) : null;
  let typeLine;
  if (rec?.typeLineOverride) {
    typeLine = temporaryTypeLine(
      card,
      rec.typeLineOverride,
      rec.typeSetAt ?? 0,
      rec.cardTypeSetAt ?? -1,
      rec.typeGrants || []
    );
  } else {
    const base = (card.permanentAddedTypes || []).reduce((line, type) => {
      if (new RegExp(`\\b${escapeRe(type)}\\b`, 'i').test(line)) return line;
      if (/^(artifact|enchantment|creature|land)$/i.test(type)) {
        const [head, tail] = line.split(/\s*[—–]\s*/);
        return `${type} ${head}${tail ? ` — ${tail}` : ''}`;
      }
      return `${line}${/[—–]/.test(line) ? ' ' : ' — '}${type}`;
    }, String(card.typeLine || ''));
    const withAdded = (rec?.addedTypes || []).reduce((line, t) => {
      if (new RegExp(`\\b${escapeRe(t)}\\b`, 'i').test(line)) return line;
      const [head, tail] = line.split(/\s*[—–]\s*/);
      if (/^(legendary|basic|snow|world)$/i.test(t)) return `${t} ${head}${tail ? ` — ${tail}` : ''}`;
      return /^(artifact|battle|creature|enchantment|kindred|land|planeswalker)$/i.test(t)
        ? `${head} ${t}${tail ? ` — ${tail}` : ''}`
        : `${head} — ${[tail, t].filter(Boolean).join(' ')}`;
    }, base);
    const removed = rec?.removedTypes || [];
    let afterRemoval = removed.reduce(
      (line, t) => line.replace(new RegExp(`\\b${escapeRe(t)}\\b`, 'ig'), ''),
      withAdded
    ).replace(/\s{2,}/g, ' ').replace(/\s+—\s*$/, '').trim();
    if (
      removed.some(t => String(t).toLowerCase() === 'creature') &&
      !/\b(?:creature|kindred|tribal)\b/i.test(afterRemoval.split(/[—–]/)[0])
    ) {
      const [head, rawTail = ''] = afterRemoval.split(/\s*[—–]\s*/);
      const tail = rawTail.replace(CREATURE_SUBTYPE_RE, ' ').replace(/\s+/g, ' ').trim();
      afterRemoval = tail ? `${head.trim()} — ${tail}` : head.trim();
    }
    typeLine = temporaryTypeLine(card, afterRemoval, -1, -1, rec?.typeGrants || []);
  }
  const isCreature = /\bcreature\b/i.test(typeLine) ||
    (!rec?.typeLineOverride && Array.isArray(card.addedTypes) && card.addedTypes.some(t => /^creature$/i.test(String(t))));
  if (quality.requireCreature && !isCreature) return false;
  if (new RegExp(`\\b${escapeRe(subtype)}\\b`, 'i').test(typeLine)) return true;
  if (!rec?.typeLineOverride && card.chosenType &&
      /(?<!\byou control )\bis the chosen type in addition to its other types/i.test(String(card.rulesText || '')) &&
      new RegExp(`^${escapeRe(subtype)}$`, 'i').test(String(card.chosenType))) return true;
  if (!rec?.typeLineOverride) {
    const added = [
      ...(card.tempCharacteristics?.addCreatureSubtypes || []),
      ...(card.addedTypes || []),
      ...(card.addedSubtypes || []),
    ];
    if (added.some(t => new RegExp(`^${escapeRe(subtype)}$`, 'i').test(String(t)))) return true;
  }
  if (!NON_CHANGELING_SUBTYPES.has(subtype) && !(onBattlefield && rec?.losesAbilities) && cardHasChangeling(card)) return true;
  return false;
};

/**
 * Legal choices for beholding `quality` controlled/owned in hand by `controller`.
 * CR 701.62a: choose a permanent you control on the battlefield or reveal a
 * card from your hand (`excludeCardId` skips the spell being cast).
 */
export const beholdCandidates = (state, controller, quality, { excludeCardId = null, statics = null, exile = false } = {}) => {
  const seat = asSeat(controller, 'ai');
  // "Reveal a Dinosaur card from your hand" (Thunderherd Migration) is the half of it that looks at the hand only.
  const battlefield = quality?.fromHand ? [] : (state?.[zoneKey(seat, 'Battlefield')] || [])
    .filter(c => !c.phasedOut && c.instanceId !== excludeCardId && matchesBeholdQuality(c, quality, { statics, onBattlefield: true }));
  const hand = (state?.[zoneKey(seat, 'Hand')] || [])
    .filter(c => c.instanceId !== excludeCardId && matchesBeholdQuality(c, quality, { statics, onBattlefield: false }));
  const bfSet = new Set(battlefield.map(c => c.instanceId));
  const sorted = [...battlefield, ...hand].sort((a, b) => {
    const aBf = bfSet.has(a.instanceId) ? 1 : 0;
    const bBf = bfSet.has(b.instanceId) ? 1 : 0;
    if (exile) {
      // Exiling from hand preserves board state; exiling tokens loses them on LTB.
      const aScore = (a.isToken ? 2000 : aBf * 1000) + (Number(a.cmc) || 0);
      const bScore = (b.isToken ? 2000 : bBf * 1000) + (Number(b.cmc) || 0);
      return aScore - bScore;
    }
    // Revealing a permanent already on the battlefield keeps hand cards hidden.
    const aScore = (aBf ? 0 : 1000) + (Number(a.cmc) || 0);
    const bScore = (bBf ? 0 : 1000) + (Number(b.cmc) || 0);
    return aScore - bScore;
  });
  return {
    battlefield,
    hand,
    all: sorted,
  };
};

export const beholdCandidateZone = (state, controller, cardId) => {
  const seat = asSeat(controller, 'ai');
  if ((state?.[zoneKey(seat, 'Battlefield')] || []).some(c => c.instanceId === cardId)) return 'battlefield';
  if ((state?.[zoneKey(seat, 'Hand')] || []).some(c => c.instanceId === cardId)) return 'hand';
  return null;
};

/**
 * Validate or auto-pick objects to satisfy `atoms` (kind === 'behold').
 * `selectedIds == null` selects engine defaults; `[]` is only valid when count is 0.
 */
export const beholdPick = (card, state, controller, atoms, selectedIds = null, { statics = null } = {}) => {
  const beholdAtoms = (atoms || []).filter(a => a.kind === 'behold');
  if (!beholdAtoms.length) {
    return { count: 0, exile: false, linkedToSource: false, candidates: [], ids: [], exileIds: [], ok: true, atoms: [] };
  }
  const count = beholdAtoms.reduce((n, a) => n + (a.count ?? 1), 0);
  const exile = beholdAtoms.some(a => a.exile);
  const linkedToSource = beholdAtoms.some(a => a.linkedToSource);
  const excludeCardId = card?.instanceId ?? null;
  const perAtomCandidates = beholdAtoms.map(atom =>
    beholdCandidates(state, controller, atom, { excludeCardId, statics, exile: !!atom.exile }).all
  );
  const seen = new Set();
  const candidates = [];
  for (const list of perAtomCandidates) {
    for (const c of list) {
      if (!seen.has(c.instanceId)) {
        seen.add(c.instanceId);
        candidates.push(c);
      }
    }
  }
  let ids = selectedIds;
  if (ids == null) {
    const picked = [];
    const used = new Set();
    let impossible = false;
    for (let i = 0; i < beholdAtoms.length; i++) {
      const need = beholdAtoms[i].count ?? 1;
      const avail = perAtomCandidates[i].filter(c => !used.has(c.instanceId));
      if (avail.length < need) {
        impossible = true;
        break;
      }
      for (let k = 0; k < need; k++) {
        used.add(avail[k].instanceId);
        picked.push(avail[k].instanceId);
      }
    }
    ids = impossible ? [] : picked;
  }
  const uniqueIds = Array.isArray(ids) ? [...new Set(ids)] : [];
  let matchesAll = Array.isArray(ids) && ids.length === count && uniqueIds.length === count;
  if (matchesAll) {
    // Check sequential match against each atom's quality requirement.
    let offset = 0;
    for (let i = 0; i < beholdAtoms.length; i++) {
      const need = beholdAtoms[i].count ?? 1;
      const pool = new Set(perAtomCandidates[i].map(c => c.instanceId));
      for (let k = 0; k < need; k++) {
        if (!pool.has(ids[offset++])) {
          matchesAll = false;
          break;
        }
      }
      if (!matchesAll) break;
    }
  }
  const exileIds = [];
  if (matchesAll) {
    let offset = 0;
    for (let i = 0; i < beholdAtoms.length; i++) {
      const need = beholdAtoms[i].count ?? 1;
      for (let k = 0; k < need; k++) {
        if (beholdAtoms[i].exile) exileIds.push(ids[offset]);
        offset++;
      }
    }
  }
  return {
    count,
    exile,
    linkedToSource,
    candidates,
    ids: matchesAll ? ids : [],
    exileIds,
    ok: matchesAll,
    atoms: beholdAtoms,
  };
};

// Molten Exhale: "You may cast this spell as though it had flash if you
// behold a Dragon as an additional cost to cast it."
const FLASH_BEHOLD_RE = /^you may cast this spell as though it had flash if you behold (an? [A-Za-z][A-Za-z' -]*?) as an additional cost to cast it\.?(?:\s*\([^)]*\))?$/im;

export const printedFlashBehold = (card) => {
  const match = String(card?.rulesText || '').match(FLASH_BEHOLD_RE);
  if (!match) return null;
  const quality = parseBeholdQuality(match[1]);
  return quality ? { kind: 'behold', ...quality, count: 1, flashCondition: true } : null;
};

// Theorist's Sanctum: "As this land enters, you may behold a Jace. If you
// don't, this land enters tapped."
const LAND_BEHOLD_RE = /^as (?:this land|[^,]+) enters, you may behold (an? [A-Za-z][A-Za-z' -]*?)\.\s*if you don['’]t, (?:this land|it|[^.]+) enters tapped\.?(?:\s*\([^)]*\))?$/im;

export const beholdLandClause = (card) => {
  const match = String(card?.rulesText || '').match(LAND_BEHOLD_RE);
  if (!match) return null;
  return parseBeholdQuality(match[1]);
};

export const beholdLandSatisfied = (card, state, controller, { statics = null } = {}) => {
  const quality = beholdLandClause(card);
  if (!quality) return null;
  const { battlefield, hand, all } = beholdCandidates(state, controller, quality, { excludeCardId: card?.instanceId, statics });
  const chosen = all[0] || null;
  const fromZone = chosen
    ? (battlefield.some(c => c.instanceId === chosen.instanceId) ? 'battlefield' : hand.some(c => c.instanceId === chosen.instanceId) ? 'hand' : null)
    : null;
  return {
    quality,
    satisfied: !!chosen,
    chosen,
    fromZone,
  };
};

// Sarkhan, Dragon Ascendant: "When Sarkhan enters, you may behold a Dragon. If you do, create a Treasure token."
export const soleBeholdGate = (ability) =>
  ability?.effects?.length === 1 && ability.effects[0].kind === 'beholdGate' ? ability.effects[0] : null;

export const beholdGateRequest = (state, payload, { statics = null } = {}) => {
  const candidates = beholdCandidates(state, payload.controller, payload.quality, { excludeCardId: payload.excludeCardId || null, statics }).all;
  return {
    type: 'resolutionChoice',
    kind: 'cards',
    controller: payload.controller,
    who: payload.controller,
    audience: payload.controller,
    sourceCardName: payload.sourceName,
    cards: candidates,
    min: 0,
    max: 1,
    declinable: true,
    choiceLabel: `behold ${qualityArticleLabel(payload.quality)}`,
    choiceDescription: `Choose ${qualityArticleLabel(payload.quality)} on your battlefield or in your hand (or Decline).`,
    prompt: `You may behold ${qualityArticleLabel(payload.quality)}.${payload.effectText ? ` If you do, ${payload.effectText}` : ''}`,
    resumeKey: 'beholdGate',
    remainingSeats: [],
    answers: [],
    payload: {
      controller: payload.controller,
      sourceId: payload.sourceId ?? null,
      sourceEnteredAt: payload.sourceEnteredAt ?? null,
      abilityId: payload.abilityId ?? null,
      sourceName: payload.sourceName,
      quality: payload.quality,
      thenMutations: payload.thenMutations || [],
      effectText: payload.effectText ?? null,
      excludeCardId: payload.excludeCardId ?? null,
      resolvingCard: payload.resolvingCard ?? null,
      continuations: payload.continuations || [],
      previousStack: payload.previousStack || [],
      candidateIds: candidates.map(c => c.instanceId),
    },
  };
};

export const expectedBeholdGateRequest = (state, payload, { statics = null } = {}) => {
  if (!state || !payload?.controller || !payload?.quality?.subtype) return null;
  const expected = beholdGateRequest(state, payload, { statics });
  if (!Array.isArray(payload.candidateIds)) return null;
  const liveIds = expected.payload.candidateIds;
  if (payload.candidateIds.length !== liveIds.length || payload.candidateIds.some((id, i) => id !== liveIds[i])) {
    return null;
  }
  return expected;
};

export const aiBeholdGatePick = (state, controller, quality, { excludeCardId = null, statics = null } = {}) => {
  const { all } = beholdCandidates(state, controller, quality, { excludeCardId, statics });
  return all[0] || null;
};
