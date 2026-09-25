// EDHREC cluster 147 — the punisher sentences (read here; resolved by
// engine/punisher.js): a player loses life, or is dealt damage, unless they
// sacrifice a permanent or discard cards.
//
//   "Each opponent loses 3 life unless that player sacrifices a nonland
//    permanent of their choice or discards a card."        (Torment of Hailfire)
//   "that player loses 5 life unless they discard a card."  (Painful Quandary)
//   "Target player loses 3 life unless they sacrifice a nonland permanent of
//    their choice or discard a card."                        (Tergrid's Lantern)
//   "Mogis deals 2 damage to that player unless they sacrifice a creature of
//    their choice."                                         (Mogis)
//
// A LEAF: imports nothing, so the compiler can read it without a cycle.

const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const num = w => (/^\d+$/.test(w) ? Number(w) : COUNT[String(w).toLowerCase()] ?? null);

const optionOf = (text) => {
  const t = String(text || '').trim();
  const sacrifice = t.match(/^sacrifices? an? (nonland permanent|creature|artifact|enchantment|permanent)(?: of their choice)?$/i);
  if (sacrifice) return { sacrifice: sacrifice[1].toLowerCase() };
  const discard = t.match(/^discards? (a|an|one|two|three|\d+) cards?$/i);
  if (discard && num(discard[1])) return { discard: num(discard[1]) };
  return null;
};

/** The punisher one sentence prints, or null. */
export const punisherAtomOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  const loses = s.match(/^(each opponent|target player|target opponent|that player) loses? (\d+) life unless (?:they|that player) (.+)$/i);
  const deals = !loses && s.match(/^(?:~|it|this \w+|[A-Z][\w' ,-]*?) deals (\d+) damage to (that player|each opponent) unless (?:they|that player) (.+)$/);
  if (!loses && !deals) return null;
  const who = (loses ? loses[1] : deals[2]).toLowerCase();
  const options = (loses ? loses[3] : deals[3]).split(/\s+or\s+/i).map(optionOf);
  if (!options.length || options.some(o => !o)) return null;
  return {
    kind: 'punisher',
    who: who === 'each opponent' ? 'eachOpponent' : who === 'that player' ? 'subjectController' : 'target',
    ...(who === 'target opponent' ? { opponentOnly: true } : {}),
    ...(who.startsWith('target') ? { target: who } : {}),
    ...(loses ? { life: Number(loses[2]) } : { damage: Number(deals[1]) }),
    options
  };
};

/** "Repeat the following process X times. <punisher>" (Torment of Hailfire). */
export const repeatedPunisherOf = (wholeText) => {
  const m = String(wholeText || '').trim().match(/^repeat the following process X times\. (.+)$/i);
  const atom = m && punisherAtomOf(m[1]);
  return atom ? { ...atom, repeat: { x: true } } : null;
};

/** "Then for each blight counter on it, <punisher>" (Rottenmouth Viper). */
export const perCounterPunisherOf = (sentence) => {
  const m = String(sentence || '').trim().match(/^(?:then )?for each (\w+) counter on (?:it|this creature|~), (.+)$/i);
  const atom = m && punisherAtomOf(m[2]);
  return atom ? { ...atom, repeat: { counters: m[1].toLowerCase() } } : null;
};
