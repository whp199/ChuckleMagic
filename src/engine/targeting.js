import { colorHexproofBlocks } from './colorHexproof';
// Targeting rules (0.2.2 Q4). Pure predicates for who can be targeted by
// whom, plus ward/protection/shroud enforcement. The UI consumes these for
// legal-target highlighting and for blocking illegal clicks; the resolution
// engine consumes them for fizzle checks.
//
// Color identity: a card's colors come from its mana cost pips + any color
// words in its type line (for tokens). Good enough for protection checks in
// a 1v1 commander game.

import { hasKeyword, hasKeywordWithStatics, toNumber } from '../services/rules';
import { cardColors } from './colors';
import { printedHexproofFrom, hexproofFromBlocks } from './hexproofFrom';
import { staticsFor } from './statics';
import { spellManaValue } from './delayedMana';
import {CREATURE_TYPES,cardHasCreatureSubtype,typeLineOf} from './creatureTypeEffects';
import {cardTypeProtectionsIn,describedProtectionsIn,describedQualityHolds,protectionWordsIn,CARD_TYPE_QUALITY} from './protectionTypes';
import {grantedAfterControlLock} from './linkedControl';
import { manaLifeWardCost,lifeWardCost,sacrificeWardCost,discardWardCost,wardLineServed} from './wardShape';
import { waterbendWardCost } from './waterbend';
import { liveStationText } from './station';

const text = (card) => (liveStationText(card) || '').toLowerCase();

/**
 * Ward {N}: parse "Ward {2}" → 2 (generic). Returns 0 when no ward.
 *
 * 0.6.3 H4 — gated on the card actually HAVING ward, because the cost is read
 * off its own rules text and an Equipment reading "Equipped creature has ward
 * {2}" would otherwise charge the opponent to target the EQUIPMENT. hasKeyword
 * answers that from Scryfall's structured array now, so the gate is exact.
 *
 * A ward that arrives through the statics layer is deliberately NOT read here:
 * grantedKeywords carries the bare word with no cost attached, and charging {0}
 * is not what the card says. statics.js refuses to grant it at all for the same
 * reason (0.6.3 H3), so the two agree.
 */
export const wardCost = (card, staticsMap = null) => {
  // EDHREC cluster 126 — Nowhere to Run: "Ward abilities of those creatures don't trigger."
  if (staticsMap && typeof staticsMap.get === 'function' && staticsMap.get(card?.instanceId)?.wardSuppressed) return 0;
  // 0.7.0 P6 — a ward the STATICS layer granted, which the record can now
  // carry with its cost. The note above records why this was withheld before:
  // grantedKeywords held the bare word, and charging {0} is not what the card
  // says. It holds the number now, so Winged Boots' ward {4} and Brotherhood
  // Regalia's ward {2} are real for the first time.
  const granted = staticsMap
    ? toNumber(staticsFor(staticsMap, card).keywordParams?.ward) : 0;
  if (!hasKeywordWithStatics(card, 'ward',staticsMap)) return granted;
  const m = text(card).match(/ward\s+\{(\d+)\}/);
  // MAX, not the sum. Two wards are two separate triggers in real Magic and
  // this engine's ward flow charges one; summing would OVER-charge.
  return Math.max(m ? parseInt(m[1], 10) : 0, granted);
};

export const wardCosts = (card, staticsMap = null) => {
  const record = staticsMap ? staticsFor(staticsMap, card) : null;
  // EDHREC cluster 126 — Nowhere to Run suppresses every ward of the creature.
  if (record?.wardSuppressed) return [];
  const granted = record?.wardCosts || (record?.keywordParams?.ward ? [record.keywordParams.ward] : []);
  const printed = !record?.losesAbilities && hasKeyword(card, 'ward')
    ? [...String(card.rulesText || '').replace(/\([^)]*\)/g, '').matchAll(/^ward\s*\{(\d+)\}/gmi)].map(m=>Number(m[1])) : [];
  const lifePrinted=!record?.losesAbilities&&hasKeyword(card,'ward')?String(card.rulesText||'').split('\n')
    .map(lifeWardCost).filter(n=>n!==null).map(life=>({life})):[];
  // EDHREC cluster 126 — ward paid by sacrificing permanents or discarding cards.
  const otherPrinted=!record?.losesAbilities&&hasKeyword(card,'ward')?String(card.rulesText||'').split('\n')
    .flatMap(line=>{const sac=sacrificeWardCost(line),dis=discardWardCost(line);return [...(sac?[{sacrifice:sac}]:[]),...(dis?[{discard:dis}]:[])];}):[];
  // EDHREC cluster 285 — mana and life together ("Ward—{3}, Pay 3 life.").
  const manaLifePrinted=!record?.losesAbilities&&hasKeyword(card,'ward')?String(card.rulesText||'').split('\n')
    .map(manaLifeWardCost).filter(Boolean):[];
  // EDHREC cluster 557 — mana the payer's artifacts and creatures may help pay ("Ward—Waterbend {4}.").
  const waterbendPrinted=!record?.losesAbilities&&hasKeyword(card,'ward')?String(card.rulesText||'').split('\n')
    .map(waterbendWardCost).filter(n=>n!==null).map(n=>({waterbend:n})):[];
  return [...printed, ...granted,...lifePrinted,...(record?.lifeWardCosts||[]).map(life=>({life})),...otherPrinted,...manaLifePrinted,...waterbendPrinted];
};
export const wardClauseServed=card=>wardLineServed(card?.rulesText);

/**
 * Shroud / hexproof, from the printed keyword OR the continuous-effects layer.
 *
 * 0.6.3 H4 — `staticsMap` is optional but every real caller passes it. These
 * are the two keywords most often GRANTED rather than printed: Lightning
 * Greaves grants shroud, Swiftfoot Boots grants hexproof, and until this took
 * a map both of them protected exactly nobody. H1 made the haste half of those
 * cards real; this is the other half.
 */
export const hasShroud = (card, staticsMap = null) =>
  hasKeywordWithStatics(card, 'shroud', staticsMap);
export const hasHexproof = (card, staticsMap = null) =>
  hasKeywordWithStatics(card, 'hexproof', staticsMap);

// EDHREC — `cardColors` moved to engine/colors.js (a leaf statics.js can
// import); re-exported here so every caller is unchanged.
export { cardColors };

/**
 * "Protection from <color>" clauses on this card → array of color words.
 *
 * 0.6.3 H4 — the printed half is gated on the card HAVING protection, for the
 * same reason wardCost is: an artifact reading "Creatures you control have
 * protection from red" was reading itself as protected from red. `tempProtection`
 * below is a granted flag and is always honoured.
 *
 * Protection is NOT in statics.js's KEYWORD_WORDS, so a protection granted by an
 * anthem or an Equipment still reaches nobody. Named in docs/milestones/granted-keywords-063.md
 * rather than half-implemented here.
 */
export const protectionFrom = (card, staticsMap = null) => {
  const out = [];
  const t = text(card);
  // 0.8.2 S13 — protection GRANTED by an attached Equipment or Aura (the
  // Swords' "protection from black and from green"), read off the statics
  // map when the caller has one; the printed keyword below is unchanged.
  const granted = staticsMap && typeof staticsMap.get === 'function'
    ? staticsMap.get(card?.instanceId)?.keywordParams?.protection : null;
  (granted || []).forEach(c => out.push(String(c).toLowerCase()));
  if (hasKeywordWithStatics(card, 'protection',staticsMap)) {
    if (/\bprotection from everything\b/.test(t)) out.push('everything');
    const mana = t.match(/\bprotection from mana value (\d+) or less\b/);
    if (mana) out.push(`mana value ${mana[1]} or less`);
    const re = /protection from (white|blue|black|red|green|colorless)/g;
    let m;
    while ((m = re.exec(t)) !== null) out.push(m[1]);
    // "protection from black and from red" — the `and from` continuation
    const cont = /and from (white|blue|black|red|green)/g;
    while ((m = cont.exec(t)) !== null) out.push(m[1]);
    // EDHREC cluster 271 — and a creature type after "and from"
    // (Greensleeves: "Protection from planeswalkers and from Wizards").
    const words=protectionWordsIn(t);
    for(const type of CREATURE_TYPES){
      const plural=type.toLowerCase()==='elf'?'elves':type.toLowerCase()==='dwarf'?'dwarves':type.toLowerCase().endsWith('wolf')?type.toLowerCase().replace(/f$/,'ves'):type.toLowerCase()+'s';
      if(new RegExp(`\\bprotection from ${plural}\\b`,'i').test(t)||words.includes(plural)||words.includes(type.toLowerCase()))out.push(`creature type:${type}`);
    }
    // EDHREC cluster 271 — a card type ("Protection from planeswalkers and
    // from Wizards", Emrakul's "protection from instants").
    out.push(...cardTypeProtectionsIn(t),...describedProtectionsIn(t));
  }
  // 0.3.4 V5: protection GRANTED until end of turn (Akroma's Will). This reads
  // rules text, so a boolean flag would have granted nothing at all — the
  // colours have to be carried explicitly. Cleared by the end-of-turn sweep.
  //
  // Note this is the same PARTIAL protection the printed keyword already gets:
  // the engine implements protection's targeting half only, not damage
  // prevention or blocking restrictions.
  (card?.tempProtection || []).filter(color=>!staticsMap?.get(card?.instanceId)?.losesAbilities ||
    card.tempKeywordGrants?.some(g=>g.keyword==='protection:'+String(color).toLowerCase()&&g.timestamp>staticsMap.get(card.instanceId).abilityLossAt) ||
    staticsMap.get(card.instanceId).controlLock&&grantedAfterControlLock(card,'protection:'+String(color).toLowerCase()))
    .forEach(c => out.push(String(c).toLowerCase()));
  return [...new Set(out)];
};

export const protectionBlocksSource = (qualities, source, { onStack = false,staticsMap=null } = {}) => {
  if (qualities.includes('everything')) return true;
  if (!source) return false;
  const original = source.originalCard || source;
  const colors = cardColors(original);
  const value = spellManaValue({ ...original,
    xValue: onStack && !source.isAbility && !source.isTrigger ? original.xValue : 0 });
  return qualities.some(quality => {
    if(quality.startsWith('creature type:'))return cardHasCreatureSubtype(original,quality.slice('creature type:'.length),staticsMap);
    // EDHREC cluster 271 — a card type: the source's type line (an ability's
    // source is the permanent or card it came from).
    if(quality.startsWith(CARD_TYPE_QUALITY))return new RegExp(`\\b${quality.slice(CARD_TYPE_QUALITY.length)}\\b`,'i').test(typeLineOf(original,staticsMap));
    const described = describedQualityHolds(quality,{typeLine:typeLineOf(original,staticsMap),colors:colors.size,manaValue:value});
    if (described !== null) return described;
    const cap = quality.match(/^mana value (\d+) or less$/);
    // EDHREC cluster 266 — protection from colorless (Giver of Runes).
    if (quality === 'colorless') return colors.size === 0;
    return cap ? value <= Number(cap[1]) : colors.has(quality);
  });
};

export const hasProtectionFromSource = (target, source, staticsMap = null, options = {}) =>
  protectionBlocksSource(protectionFrom(target, staticsMap), source, {...options,staticsMap});

export const protectionClauseServed = (card) => {
  const clause = String(card?.rulesText || '').trim().replace(/^[A-Z][A-Za-z'!,\- ]{0,44}—\s*/, '');
  return /^protection from (?:everything|mana value \d+ or less)\.?$/i.test(clause) && protectionFrom(card).length > 0 ||
    /^protection from [\w -]+\.?$/i.test(clause) && protectionFrom(card).some(q=>q.startsWith('creature type:')||q.startsWith(CARD_TYPE_QUALITY));
};

/**
 * Can't `source`, a spell or ability of another player, have `target` as its
 * target because of hexproof, whole or "from" a quality? Not while an effect
 * lets it be the target "as though it didn't have hexproof" (Nowhere to Run).
 */
export const hexproofBlocks = (target, source, staticsMap = null, kind = null) => {
  const rec = staticsMap?.get?.(target.instanceId);
  if (rec?.hexproofIgnored) return false;
  const colored = (rec?.lostKeywords?.includes('hexproof') ? [] : target.tempHexproofColors || []).filter(g => (!rec?.losesAbilities || g.timestamp > rec.abilityLossAt || rec.controlLock && grantedAfterControlLock(target,'hexproof:'+g.color)) &&
    !(target.tempKeywordLosses || []).some(loss => loss.keyword === 'hexproof' && loss.timestamp >= g.timestamp)).map(g => g.color);
  // EDHREC cluster 359 — "hexproof from <quality>", printed or granted.
  const fromQualities = [...(rec?.losesAbilities || rec?.lostKeywords?.includes('hexproof') ? [] : printedHexproofFrom(target)), ...(rec?.keywordParams?.hexproofFrom || [])];
  return hasHexproof(target, staticsMap) || colorHexproofBlocks(colored, source, staticsMap) || hexproofFromBlocks(fromQualities, source, staticsMap, kind);
};

/**
 * Can `source` (a spell/ability cast by `sourceController`) legally target
 * `target` (a permanent controlled by `targetController`)?
 * Hexproof blocks opponent-targeting; shroud blocks ALL targeting;
 * protection from <color> blocks sources of that color.
 */
// EDHREC cluster 359 — `kind` names the aiming source when the card alone
// can't say ('spell' for an Aura being cast; see hexproofFrom.js).
export const canTarget = (source, sourceController, target, targetController, staticsMap = null, kind = null) => {
  if (!target) return false;
  const sameSide = sourceController === targetController;
  if (hasShroud(target, staticsMap)) return false;
  const rec = staticsMap?.get?.(target.instanceId);
  if (rec?.shieldedBy?.some(seat => seat !== sourceController)) return false;
  if (!sameSide && hexproofBlocks(target, source, staticsMap, kind)) return false;
  if (hasProtectionFromSource(target, source, staticsMap, { onStack: !source?.wasCast })) return false;
  return true;
};

/**
 * Legal targets for a targeting session: every battlefield permanent the
 * spec accepts AND that passes canTarget. Returns { legalIds: Set, wardBy: Map } —
 * wardBy maps a legal target's instanceId → its ward cost (0 when no ward).
 *
 * `fields` is `{ [seat]: card[] }` — one battlefield per seat, walked in the
 * order given (the four-seat series, step 1C). `playerField` / `aiField` is
 * the two-seat form every existing caller and test uses; it builds the same
 * `fields` for the two seats, player first, so the answer is unchanged.
 */
export const legalTargets = ({ spec, source, sourceController, fields, playerField, aiField, staticsMap = null, state = null }) => {
  const legalIds = new Set();
  const wardBy = new Map();
  const piles = fields && typeof fields === 'object'
    ? fields
    : { player: playerField || [], ai: aiField || [] };
  const consider = (card, controller) => {
    if (spec && !spec.legal(card, staticsMap, state, sourceController, source)) return;
    // 0.7.19 review — a spec that says its target is controller-only
    // ("exile target creature YOU CONTROL") narrows here too, so target
    // highlighting and the AI's response reasoning agree with the click
    // validation instead of drifting from it.
    if ((spec?.side === 'own' || spec?.ownSideOnly) && controller !== sourceController) return;
    if (spec?.opponentOnly && controller === sourceController) return;
    if (spec?.targetSeat && controller !== spec.targetSeat) return;
    if (!canTarget(source, sourceController, card, controller, staticsMap)) return;
    legalIds.add(card.instanceId);
    wardBy.set(card.instanceId, wardCost(card, staticsMap));
  };
  Object.entries(piles).forEach(([seat, cards]) => (cards || []).forEach(c => consider(c, seat)));
  return { legalIds, wardBy };
};
