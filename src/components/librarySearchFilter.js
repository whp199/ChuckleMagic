import {effectiveTypeLine} from '../engine/replacements';
import {spellManaValue} from '../engine/delayedMana';
import {compileAbilities} from '../engine/abilities';
import {hasKeyword} from '../services/rules';
import {cardHasCreatureSubtype} from '../engine/creatureTypeEffects';
import {cardColors} from '../engine/colors';
// What a library search will let the player TAKE (0.6.3 H2).
//
// Lifted out of LibrarySearchModal so it can be unit-tested. It was a closure
// inside the component, and the only way to find out what it permitted was to
// render the modal and look — which is how it went unnoticed that every
// basic-land ramp spell in the game fell past every branch below to the last
// line, `return () => true`. Migration Path offered a 90-card library,
// Arixmethes included, for a search that reads "up to two basic land cards".
//
// Precedence, strongest first:
//   cardFilter     the explicit descriptor from the compiled search rung
//                  (0.3.4 V1) — the same shape abilities.matchesSearchFilter
//                  reads, so the picker and the engine agree
//   subtype        an explicit ETB-tutor subtype
//   fetchSubtypes  an explicit fetch-land subtype list
//   basicOnly      an explicit basic-land restriction on its own
//   heuristics     a guess from the card's rules text — legacy, and the reason
//                  the explicit channels exist
//   ()=>true       nothing said anything: allow anything

const BASICS = ['forest', 'island', 'swamp', 'mountain', 'plains'];

const isBasicLand = (card) => {
  const name = (card.name || '').toLowerCase();
  const type = (card.typeLine || '').toLowerCase();
  return BASICS.includes(name) || (type.includes('basic') && type.includes('land'));
};

const buildPrintedSelectableCheck = ({
  rulesText = '',
  sourceCardName = '',
  subtype = '',
  fetchSubtypes = null,
  basicOnly = false,
  cardFilter = null
} = {}) => {
  const rules = (rulesText || '').toLowerCase();
  const sourceLower = (sourceCardName || '').toLowerCase();

  // 0.3.4 V1: a parsed filter beats every heuristic below.
  // EDHREC cluster 119 — an either-of filter (Waterlogged Teachings, Moonsilver
  // Key): selectable when any member admits the card.
  if (Array.isArray(cardFilter?.anyOf)) {
    const members = cardFilter.anyOf.map(f => buildPrintedSelectableCheck({ cardFilter: f }));
    return (card) => members.some(check => check(card));
  }
  if (cardFilter) {
    const printedStat = v => /\*/.test(String(v ?? '')) ? 0 : Number(v) || 0;
    return (card) => {
      const type = (card.typeLine || '').toLowerCase();
      const name = (card.name || '').toLowerCase();
      // 0.6.0 E8c-3 — "not named X" (Burning-Rune Demon). Checked before
      // `any`, which otherwise short-circuits every restriction.
      if (cardFilter.notName && name === String(cardFilter.notName).toLowerCase()) return false;
      // EDHREC cluster 550 — the card of one name ("Partner with"'s search), as matchesSearchFilter reads it.
      if (cardFilter.exactName && name !== String(cardFilter.exactName).toLowerCase()) return false;
      if(cardFilter.manaCosts&&!cardFilter.manaCosts.includes(String(card.manaCost||'').replace(/\s+/g,'').toUpperCase()))return false;
      if(cardFilter.mvExact!=null&&spellManaValue({...card,xValue:0})!==cardFilter.mvExact)return false;
      if (cardFilter.mvMax != null && (!Number.isFinite(cardFilter.mvMax) ||
          Number(card.cmc ?? card.manaValue ?? 0) > cardFilter.mvMax)) return false;
      // EDHREC cluster 128 — "with mana value 7 or greater" (Conduit of Ruin).
      if (cardFilter.mvMin != null && Number(card.cmc ?? card.manaValue ?? 0) < cardFilter.mvMin) return false;
      if(cardFilter.excludedTypes?.some(t=>type.includes(t)||cardHasCreatureSubtype(card,t)))return false;
      // EDHREC cluster 543 — the colour, as matchesSearchFilter reads it ("any
      // number of colorless nonland cards", Ugin, Eye of the Storms): the
      // picker let a card of any colour be taken.
      if(cardFilter.color&&(cardFilter.color==='colorless'?cardColors(card).size!==0:!cardColors(card).has(cardFilter.color)))return false;
      // EDHREC cluster 119 — the supertype, the printed-stat caps, a keyword
      // and a mana ability: the same qualifiers matchesSearchFilter reads.
      if (cardFilter.legendary && !type.includes('legendary')) return false;
      if (cardFilter.nonlegendary && type.includes('legendary')) return false;
      if (cardFilter.powerMax != null && printedStat(card.power) > cardFilter.powerMax) return false;
      if (cardFilter.powerMin != null && printedStat(card.power) < cardFilter.powerMin) return false;
      if (cardFilter.toughnessMax != null && printedStat(card.toughness) > cardFilter.toughnessMax) return false;
      if (cardFilter.toughnessMin != null && printedStat(card.toughness) < cardFilter.toughnessMin) return false;
      if (cardFilter.keyword && !hasKeyword(card, cardFilter.keyword)) return false;
      if (cardFilter.manaAbility && !compileAbilities(card).some(a => a.kind === 'mana')) return false;
      if (cardFilter.any) return true;
      if (cardFilter.basicOnly && !type.includes('basic')) return false;
      if (cardFilter.types?.length && !cardFilter.types.some(t => type.includes(t))) return false;
      // 0.6.2 G2 — subtypes and NAMES are one disjunctive pool, matching
      // engine/abilities matchesSearchFilter exactly. Harald's "an Elf,
      // Warrior, or Tyvar card" is satisfied by any of the three, and this
      // picker deciding differently from the engine is how a player is
      // offered a card the rung would then refuse.
      const pool = [
        ...(cardFilter.subtypes || []).map(sub => () => type.includes(sub) || name === sub || cardHasCreatureSubtype(card, sub)),
        ...(cardFilter.names || []).map(n => () => name.includes(String(n).toLowerCase()))
      ];
      if (pool.length > 0 && !pool.some(test => test())) return false;
      return true;
    };
  }

  // ETB tutor: an explicit subtype restriction wins over everything else
  if (subtype) {
    const sub = subtype.toLowerCase();
    return (card) => {
      const type = (card.typeLine || '').toLowerCase();
      const name = (card.name || '').toLowerCase();
      return type.includes(sub) || name.includes(sub);
    };
  }

  // Fetch land: restrict to the named land subtypes (optionally basic-only)
  if (fetchSubtypes && fetchSubtypes.length > 0) {
    return (card) => {
      const type = (card.typeLine || '').toLowerCase();
      const name = (card.name || '').toLowerCase();
      if (!type.includes('land')) return false;
      if (basicOnly && !type.includes('basic')) return false;
      return fetchSubtypes.some(s => type.includes(s) || name.includes(s));
    };
  }

  // 0.6.3 H2 — `basicOnly` standing on its own. It used to be read ONLY inside
  // the fetch-land branch above, so land-ramp-search — which sets basicOnly
  // with no subtype and no fetchSubtypes — fell straight past everything below
  // to "allow any card". An explicit restriction the resolver already computed
  // must never lose to a guess, and must never lose to nothing at all.
  //
  // This is a BELT, not the trousers: land-ramp-search and ramp-search now
  // both emit a `cardFilter` too, which is claimed above, and fetch-land
  // always sets a non-empty `fetchSubtypes`. Nothing in the shipped tree
  // reaches this line today. It stays because the shape that produced the bug
  // — an explicit restriction arriving alone — must not be able to fall
  // through to "anything" ever again.
  if (basicOnly) return isBasicLand;

  // Basic Land Check (standard ramp spells)
  if (rules.includes('basic land') ||
      sourceLower.includes('growth') ||
      sourceLower.includes('cultivate') ||
      sourceLower.includes('reach') ||
      sourceLower.includes('ashes')) {
    return isBasicLand;
  }

  // Specific Subtypes (e.g. "Forest card" or "Forest or Mountain card")
  const subtypes = BASICS.filter(s => rules.includes(s));

  if (subtypes.length > 0) {
    return (card) => {
      const type = (card.typeLine || '').toLowerCase();
      const name = (card.name || '').toLowerCase();
      const matchesSubtype = subtypes.some(s => type.includes(s) || name.includes(s));
      return type.includes('land') && matchesSubtype;
    };
  }

  // Fallback: If it just says "land card", allow any land
  if (rules.includes('land')) {
    return (card) => (card.typeLine || '').toLowerCase().includes('land');
  }

  // Ultimate Fallback: Allow selecting any card
  return () => true;
};

export const buildSelectableCheck=({statics=null,...options}={})=>{
 const matches=buildPrintedSelectableCheck(options);
 return card=>matches(statics?{...card,typeLine:effectiveTypeLine(card,statics)}:card);
};
