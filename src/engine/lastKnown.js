// EDHREC cluster 139 — one record of a permanent as it last existed on the
// battlefield (CR 608.2h). Taken at the only moment the answer exists — just
// before the object leaves — and read later by "for each creature destroyed
// this way", "its controller creates …", "the sacrificed creature's power".
// The object in its new zone is a new object (CR 400.7); nothing may be read
// back off the graveyard card instead.
//
// A record is plain data: seat-valued fields (`controller`, `owner`) are
// registered with the mirror, and records travel in LISTS, never in a map
// keyed by seat.
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { spellManaValue } from './delayedMana';
import { hasKeywordWithStatics } from '../services/rules';

const finite = n => (Number.isFinite(n) ? n : 0);

export const lastKnownRecord = (state, card, seat = null, statics = null) => {
  const map = statics || computeStatics(state);
  const stats = effectiveStats(state, card);
  const typeLine = effectiveTypeLine(card, map);
  // On the battlefield an {X} in the cost is zero (CR 202.3e); a token that
  // is no copy has no mana cost at all.
  const manaValue = spellManaValue({ ...card, xValue: 0 });
  return {
    instanceId: card.instanceId,
    name: card.name,
    manaValue,
    cmc: manaValue,
    power: finite(stats?.power),
    toughness: finite(stats?.toughness),
    typeLine,
    legendary: /\blegendary\b/i.test(typeLine),
    isToken: !!card.isToken,
    // EDHREC cluster 339 — "if the sacrificed permanent was a commander" (Tevesh Szat).
    ...(card.isCommander ? { isCommander: true } : {}),
    // Every creature type (CR 702.73a), for "if the sacrificed creature was a Hamster".
    ...(hasKeywordWithStatics(card, 'changeling', map) ? { lastKnownChangeling: true } : {}),
    controller: seat ?? card.owner ?? null,
    owner: card.owner ?? seat ?? null
  };
};

// A casualty: the record plus what removed it and where it went. `verb` is
// the effect's own word ("destroyed", "sacrificed", "exiled"); `to` is where
// the object was put — a destroyed permanent exiled by a replacement (Rest in
// Peace) was destroyed, but it was not "put into a graveyard this way".
export const casualtyRecord = (state, card, seat, { key, verb, to }, statics = null) => ({
  ...lastKnownRecord(state, card, seat, statics), key, verb, to
});

// "creature", "nontoken creature", "permanent", "noncreature permanent" …
// read against the record's type line as it last existed.
// Whole words: a "Token Artifact — Lander" is no land.
const hasTypeWord = (typeLine, t) => new RegExp(`\\b${String(t).toLowerCase().replace(/[^a-z]/g, '')}\\b`).test(typeLine);
export const casualtyMatches = (record, { types = null, notTypes = null, nontoken = false } = {}) => {
  if (!record) return false;
  if (nontoken && record.isToken) return false;
  const tl = String(record.typeLine || '').toLowerCase();
  if (Array.isArray(types) && types.length && !types.some(t => t === 'permanent' || hasTypeWord(tl, t))) return false;
  if (Array.isArray(notTypes) && notTypes.some(t => hasTypeWord(tl, t))) return false;
  return true;
};

// The records a count reads: its own writer's key, the verb it names, the
// zone it names ("put into a graveyard this way"), and the type filter.
export const casualtiesFor = (records, xFrom) => (Array.isArray(records) ? records : []).filter(r =>
  r && (!xFrom?.key || r.key === xFrom.key) &&
  (!xFrom?.verb || r.verb === xFrom.verb) &&
  (!xFrom?.zone || r.to === xFrom.zone) &&
  casualtyMatches(r, xFrom || {}));
