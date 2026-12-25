// EDHREC cluster 559 — Splice (CR 702.47): parsing and eligibility leaf.
// Reads "Splice onto Arcane <cost>" and "Splice onto instant or sorcery <cost>"
// (mana and supported non-mana splice costs, honestly flagging unsupported
// costs as unsupported) and checks host eligibility + nonexistent mana costs.

import { parseManaCost, addCosts } from '../services/rules';

const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();
const SPLICE_LINE_RE = /^splice onto (arcane|instant or sorcery)(?:\s*[—–-]\s*(.+?)|\s+((?:\{[^}]+\}\s*)+))\.?$/i;
const VALID_MANA_PIP_RE = /^\{(?:\d+|[WUBRGC]|[WUBRG]\/[WUBRG]|2\/[WUBRG]|[WUBRG]\/P)\}$/i;

const WORD_COUNTS = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12
};
const COLOR_WORDS = { white: 'white', blue: 'blue', black: 'black', red: 'red', green: 'green' };

const parseCountWord = word => {
  const raw = String(word || '').toLowerCase().trim();
  if (/^\d+$/.test(raw)) return parseInt(raw, 10);
  return WORD_COUNTS[raw] ?? null;
};

const singularFilter = raw => {
  const w = String(raw || '').trim();
  if (/s$/i.test(w) && !/(?:ss|us|is|plains)$/i.test(w)) return w.slice(0, -1);
  return w;
};

const splitColorNoun = phrase => {
  const tokens = String(phrase || '').trim().split(/\s+/).filter(Boolean);
  if (tokens.length >= 2 && COLOR_WORDS[tokens[0].toLowerCase()]) {
    return { color: COLOR_WORDS[tokens[0].toLowerCase()], filter: singularFilter(tokens.slice(1).join(' ')) };
  }
  return { color: null, filter: singularFilter(tokens.join(' ')) };
};

const parseManaSegment = segment => {
  const cleaned = String(segment || '').replace(/\s+/g, '');
  if (!cleaned) return null;
  const pips = cleaned.match(/\{[^}]+\}/g);
  if (!pips || pips.join('') !== cleaned) return null;
  if (!pips.every(p => VALID_MANA_PIP_RE.test(p))) return null;
  return { cost: parseManaCost(cleaned), raw: cleaned.toUpperCase() };
};

const parseNonManaSegment = segment => {
  const text = String(segment || '').trim().replace(/\.$/, '');
  if (!text) return null;

  // Return a/N [color] <type> you control to its owner's hand (Veil of Secrecy)
  const ret = text.match(/^return (a|an|one|two|three|\d+) (.+?) you control to its owner['’]s hand$/i);
  if (ret) {
    const count = parseCountWord(ret[1]);
    const { color, filter } = splitColorNoun(ret[2]);
    if (!count || count < 1 || !filter) return null;
    return { kind: 'sacrifice', self: false, count, filter, ...(color ? { color } : {}), returnToHand: true, spliceCost: true };
  }

  // Tap an/N untapped [color] <type> you control (Hundred-Talon Strike)
  const tap = text.match(/^tap (a|an|one|two|three|four|\d+) untapped (.+?) you control$/i);
  if (tap) {
    const count = parseCountWord(tap[1]);
    const { color, filter } = splitColorNoun(tap[2]);
    if (!count || count < 1 || !filter) return null;
    return { kind: 'tapOther', count, filter, ...(color ? { color } : {}), spliceCost: true };
  }

  // Sacrifice two Mountains / Sacrifice a creature (Torrent of Stone)
  const sac = text.match(/^sacrifice (a|an|one|two|three|four|\d+) (.+?)(?: you control)?$/i);
  if (sac) {
    const count = parseCountWord(sac[1]);
    const { color, filter } = splitColorNoun(sac[2]);
    if (!count || count < 1 || !filter) return null;
    return { kind: 'sacrifice', self: false, count, filter, ...(color ? { color } : {}), spliceCost: true };
  }

  // Exile four cards from your graveyard (Horobi's Whisper)
  const exile = text.match(/^exile (a|an|one|two|three|four|five|six|\d+) cards? from your graveyard$/i);
  if (exile) {
    const count = parseCountWord(exile[1]);
    if (!count || count < 1) return null;
    return { kind: 'exile', count, from: 'graveyard', filter: 'card', spliceCost: true };
  }

  // Discard a/N [land] card(s)
  const discard = text.match(/^discard (a|an|one|two|three|four|\d+) (?:(land) )?cards?$/i);
  if (discard) {
    const amount = parseCountWord(discard[1]);
    if (!amount || amount < 1) return null;
    return { kind: 'discard', amount, ...(discard[2] ? { filter: 'land' } : {}), spliceCost: true };
  }

  // Pay N life
  const life = text.match(/^pay (\d+) life$/i);
  if (life) {
    const amount = parseInt(life[1], 10);
    if (!Number.isInteger(amount) || amount < 1) return null;
    return { kind: 'life', amount, spliceCost: true };
  }

  // An opponent gains N life (Roar of Jukai)
  const oppLife = text.match(/^an opponent gains (\d+) life$/i);
  if (oppLife) {
    const amount = parseInt(oppLife[1], 10);
    if (!Number.isInteger(amount) || amount < 1) return null;
    return { kind: 'opponentLife', amount, spliceCost: true };
  }

  return null;
};

/**
 * Parse a card's Splice line into `{ scope, rawCost, manaCost, manaCostStr, extraCosts, supported, raw }`,
 * or null when the card does not print a splice ability.
 */
export const parseSpliceSpec = (card) => {
  if (!card || card.isToken) return null;
  for (const rawLine of String(card.rulesText || '').split('\n')) {
    const line = stripReminder(rawLine);
    const m = SPLICE_LINE_RE.exec(line);
    if (!m) continue;
    const scope = /^arcane$/i.test(m[1]) ? 'arcane' : 'instantOrSorcery';
    const rawCost = (m[2] ?? m[3] ?? '').trim();
    const segments = rawCost.split(/,\s*/).map(s => s.trim()).filter(Boolean);
    let manaCost = null;
    const manaStrs = [];
    const extraCosts = [];
    let supported = segments.length > 0;
    for (const seg of segments) {
      const mana = parseManaSegment(seg);
      if (mana) {
        manaCost = manaCost ? addCosts(manaCost, mana.cost) : mana.cost;
        manaStrs.push(mana.raw);
        continue;
      }
      const atom = parseNonManaSegment(seg);
      if (atom) {
        extraCosts.push(atom);
        continue;
      }
      supported = false;
      break;
    }
    return {
      scope,
      rawCost,
      manaCost,
      manaCostStr: manaStrs.join(''),
      extraCosts,
      supported,
      raw: line
    };
  }
  return null;
};

export const isSpliceLine = line => SPLICE_LINE_RE.test(stripReminder(line));

export const hasSplice = card => !!parseSpliceSpec(card);

/**
 * True when `spliceCard` can legally splice onto `hostCard` by type/subtype and cost support.
 * CR 702.47a: host spell must match subtype ("Arcane") or types ("instant or sorcery"),
 * must not be face-down, and must be a different card instance.
 */
export const canSpliceOntoSpell = (spliceCard, hostCard) => {
  if (!spliceCard || !hostCard || hostCard.castFaceDown) return false;
  if (spliceCard.instanceId && hostCard.instanceId && spliceCard.instanceId === hostCard.instanceId) return false;
  const spec = parseSpliceSpec(spliceCard);
  if (!spec || !spec.supported) return false;
  const typeLine = String(hostCard.typeLine || '');
  if (spec.scope === 'arcane') return /\bArcane\b/i.test(typeLine);
  return /\b(?:instant|sorcery)\b/i.test(typeLine);
};

/**
 * True when a spell has no printed mana cost (Evermind, Ancestral Vision):
 * that cost is unpayable (CR 202.1b, 118.6), so only an alternative cost or a
 * free cast works. {0} is a cost, and lands are never cast (CR 305.1). A
 * card cast transformed for its disturb cost pays that one (CR 702.146a).
 */
export const hasUnpayableManaCost = (card) =>
  !!card && !card.castDisturbed && typeof card.manaCost === 'string' && !card.manaCost.trim() &&
  /\b(?:artifact|creature|enchantment|instant|sorcery|planeswalker|battle|kindred)\b/i.test(String(card.typeLine || '')) &&
  !/\bland\b/i.test(String(card.typeLine || ''));

/**
 * EDHREC cluster 559 — Fell Beast's Shriek ("For each opponent, tap up to one
 * target creature that player controls and goad it"): one ability whose sole
 * effect is `eachOpponentTapGoad`.
 */
export const soleEachOpponentTapGoad = (ability) =>
  ability?.effects?.length === 1 && ability.effects[0].kind === 'eachOpponentTapGoad'
    ? ability.effects[0] : null;
