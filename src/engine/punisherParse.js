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
// EDHREC cluster 402 — and the offers: a player who may do something, the
// rest following "If they don't": life lost (Professor Onyx's −8, seven
// times), cards drawn by the controller (Rakdos, Patron of Chaos; "draw a
// card unless target opponent sacrifices a creature of their choice or pays 3
// life", Indulgent Tormentor), or life lost for each card of a kind in the
// controller's graveyard (Fandaniel, Telophoroi Ascian).
//
// A LEAF: imports nothing, so the compiler can read it without a cycle.

const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const num = w => (/^\d+$/.test(w) ? Number(w) : COUNT[String(w).toLowerCase()] ?? null);

const optionOf = (text) => {
  const t = String(text || '').trim();
  const sacrifice = t.match(/^sacrifices? an? (nonland permanent|creature|artifact|enchantment|permanent)(?: of their choice)?$/i);
  if (sacrifice) return { sacrifice: sacrifice[1].toLowerCase() };
  // EDHREC cluster 402 — several, and nontoken ones (Rakdos, Patron of Chaos; Fandaniel).
  const several = t.match(/^sacrifices? (a|an|one|two|three) (nonland, nontoken permanent|nontoken creature|nontoken permanent)s?(?: of their choice)?$/i);
  if (several && num(several[1])) {
    const type = several[2].toLowerCase().replace(/^nonland, nontoken permanent$/, 'nonland permanent').replace(/^nontoken /, '');
    return { sacrifice: type, nontoken: true, ...(num(several[1]) > 1 ? { count: num(several[1]) } : {}) };
  }
  const twoOf = t.match(/^sacrifices? (two|three) (nonland permanent|creature|artifact|enchantment|permanent)s(?: of their choice)?$/i);
  if (twoOf) return { sacrifice: twoOf[2].toLowerCase(), count: num(twoOf[1]) };
  // EDHREC cluster 402 — "pays 3 life" (Indulgent Tormentor).
  const pays = t.match(/^pays? (\d+) life$/i);
  if (pays) return { payLife: Number(pays[1]) };
  // "has this enchantment deal 3 damage to them" (Pia's Revolution).
  const takes = t.match(/^(?:has|have) this \w+ deal (\d+) damage to them$/i);
  if (takes) return { takeDamage: Number(takes[1]) };
  const discard = t.match(/^discards? (a|an|one|two|three|\d+) cards?$/i);
  if (discard && num(discard[1])) return { discard: num(discard[1]) };
  // EDHREC cluster 412 — "tap that permanent" (Charismatic Conqueror): the
  // permanent the event named, while its controller has it untapped.
  if (/^taps? that permanent$/i.test(t)) return { tapSubject: true };
  return null;
};

/** The punisher one sentence prints, or null. */
export const punisherAtomOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  // EDHREC cluster 402 — "draw a card unless target opponent sacrifices a
  // creature of their choice or pays 3 life" (Indulgent Tormentor): the
  // controller's cards are what the player gives by declining.
  // EDHREC cluster 403 — or the card that died, returned to its controller's
  // hand: "return it to your hand unless target opponent pays 3 life"
  // (Athreos, God of Passage).
  const draws = s.match(/^(?:draw (a|one|two|three) cards?|(return (?:it|that card) to your hand)) unless (target opponent|target player|each opponent) (.+)$/i);
  if (draws) {
    const options = draws[4].split(/\s+or\s+/i).map(optionOf), who = draws[3].toLowerCase();
    if (!options.length || options.some(o => !o) || (!draws[2] && !num(draws[1]))) return null;
    return { kind: 'punisher', who: who === 'each opponent' ? 'eachOpponent' : 'target', ...(who === 'target opponent' ? { opponentOnly: true } : {}),
      ...(who.startsWith('target') ? { target: who } : {}), reward: draws[2] ? { returnSubject: 'hand' } : { draw: num(draws[1]) }, options };
  }
  // EDHREC cluster 555 — and "each player" (Tomb of Annihilation's Veils of
  // Fear and Sandfall Cell): every player, its controller too.
  const loses = s.match(/^(each opponent|each player|target player|target opponent|that player) loses? (\d+) life unless (?:they|that player) (.+)$/i);
  const deals = !loses && s.match(/^(?:~|it|this \w+|[A-Z][\w' ,-]*?) deals (\d+) damage to (that player|each opponent) unless (?:they|that player) (.+)$/);
  if (!loses && !deals) return null;
  const who = (loses ? loses[1] : deals[2]).toLowerCase();
  // EDHREC cluster 555 — one sacrifice of any of three types ("sacrifice a
  // creature, artifact, or land of their choice", Sandfall Cell) is one option.
  const anyOf = (loses ? loses[3] : deals[3]).match(/^sacrifices? an? (creature|artifact|enchantment|land), (creature|artifact|enchantment|land), or (creature|artifact|enchantment|land)(?: of their choice)?$/i);
  const options = anyOf ? [{ sacrifice: `${anyOf[1]}, ${anyOf[2]}, or ${anyOf[3]}`.toLowerCase() }]
    : (loses ? loses[3] : deals[3]).split(/\s+or\s+/i).map(optionOf);
  if (!options.length || options.some(o => !o)) return null;
  return {
    kind: 'punisher',
    who: who === 'each opponent' ? 'eachOpponent' : who === 'each player' ? 'eachPlayer' : who === 'that player' ? 'subjectController' : 'target',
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

/**
 * EDHREC cluster 402 — "<who> may <option>. If they don't, <consequence>."
 * (Professor Onyx's −8, with "Repeat this process six more times."; Rakdos,
 * Patron of Chaos) and "Each opponent who doesn't loses N life for each
 * <card> in your graveyard" (Fandaniel, Telophoroi Ascian).
 */
export const offeredPunisherOf = (wholeText) => {
  const s = String(wholeText || '').trim().replace(/\.$/, '');
  // EDHREC cluster 412 — "they may tap that permanent. If they don't, you
  // create a 1/1 white Vampire creature token with lifelink." (Charismatic
  // Conqueror): declining gives the controller a token (the compiler reads
  // its text into the mutation).
  const token = s.match(/^they may (tap that permanent)\. If they don['’]t, you (create (?:a|an) [^.]+? token(?: with [^.]+)?)$/i);
  if (token) return { kind: 'punisher', who: 'subjectController', reward: { tokenText: token[2] }, options: [optionOf(token[1])] };
  const m = s.match(/^(each opponent|target opponent|target player|they) may (.+?)\. (?:If they don['’]t, (?:they lose (\d+) life|you draw (a|one|two|three) cards?|(return that card under your control with a finality counter on it))|Each opponent who doesn['’]t loses (\d+) life for each ((?:instant|sorcery|creature|artifact|enchantment|land)(?: and (?:instant|sorcery|creature|artifact|enchantment|land))*) card in your graveyard)(?:\. Repeat this process (\w+) more times)?$/i);
  if (!m) return null;
  const who = m[1].toLowerCase(), options = m[2].split(/\s+or\s+/i).map(optionOf);
  if (!options.length || options.some(o => !o) || (m[6] && who !== 'each opponent')) return null;
  const more = m[8] ? num(m[8]) : 0;
  if (m[8] && !more) return null;
  return {
    kind: 'punisher',
    // EDHREC cluster 403 — "they": the player the event named (Meathook Massacre II's dying creature's controller).
    who: who === 'each opponent' ? 'eachOpponent' : who === 'they' ? 'subjectController' : 'target',
    ...(who === 'target opponent' ? { opponentOnly: true } : {}),
    ...(who.startsWith('target') ? { target: who } : {}),
    ...(m[3] ? { life: Number(m[3]) } : m[4] ? { reward: { draw: num(m[4]) } }
      : m[5] ? { reward: { returnSubject: 'battlefield', underYourControl: true, entryCounters: { finality: 1 } } }
      : { lifePer: { per: Number(m[6]), types: m[7].toLowerCase().split(/\s+and\s+/) } }),
    options,
    ...(more ? { repeat: { times: 1 + more } } : {})
  };
};
