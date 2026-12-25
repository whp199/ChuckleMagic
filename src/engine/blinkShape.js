// "Exile target creature you control, then return it to the battlefield under
// its owner's control." — one aimed exile and the return of the card it
// exiled, at once or at the beginning of an end step (CR 603.7), under the
// control the text names, tapped or with the counters it names. The card that
// returns is a new object (CR 400.7).
//
// Leaf module: the reading only. abilities.js emits the atom.

// The nouns `legalForFilter` can hold a target to. A phrase with any other
// word is not read at all: a filter with a hole in it would offer targets the
// card never allowed.
const NOUN = String.raw`(?:(?:nonland|nontoken|nonlegendary|nonenchantment|nonartifact|noncreature|non-[A-Z][a-z]+|attacking|blocking|artifact|creature|enchantment|land|planeswalker|permanent|and\/or|or)(?:, or |, | |$))+`;
const TARGET_RE = new RegExp(String.raw`^(${NOUN})\s*(you control|an opponent controls|you don['’]t control|you own|other than this (?:creature|permanent|artifact|enchantment))?\s*(without flying|with flying|(?:with|that has) an? (?:[a-z]+|\+1\/\+1) counter on it)?$`);

/** The target of the exile as the filter phrase the target specs read, or null. */
export const blinkTargetPhrase = (phrase, another = false) => {
  const m = String(phrase || '').trim().match(TARGET_RE);
  if (!m || !/\b(?:artifact|creature|enchantment|land|planeswalker|permanent)\b/.test(m[1])) return null;
  const other = another || /^other than this/.test(m[2] || '');
  const side = /^(?:you|an opponent)/.test(m[2] || '') ? m[2] : '';
  return {
    target: [other ? 'another' : '', m[1].trim().replace(/\band\/or\b/g, 'or'), side === 'you own' ? 'you control' : side,
      (m[3] || '').replace(/^that has/, 'with')].filter(Boolean).join(' '),
    ...(side === 'you own' ? { ownedOnly: true } : {})
  };
};

const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3 };
const RETURN = String.raw`return (?:it|that card|that permanent|the exiled card) to the battlefield( tapped)?(?: under (your|its owner['’]s|their owner['’]s) control)?( tapped)?` +
  String.raw`(?: with (an?|two|three) (?:additional )?(\+1\/\+1|[a-z]+) counters? on it)?( at the beginning of (?:the|that player['’]s) next end step)?`;
export const BLINK_RE = new RegExp(String.raw`^exile (up to one )?((?:an)?other )?target ([^.]+?),? then ${RETURN}\.?$`, 'i');

/** The one-sentence form as an atom, or null when any part of it is not read. */
export const blinkAtom = m => {
  const aimed = blinkTargetPhrase(m[3], !!m[2]);
  if (!aimed) return null;
  const tapped = !!(m[4] || m[6]);
  return { kind: 'blinkTarget', ...aimed, ...(m[1] ? { targetMin: 0 } : {}), returnTo: /^your$/i.test(m[5] || '') ? 'you' : 'owner',
    ...(tapped ? { tapped: true } : {}),
    ...(m[8] ? { entryCounters: { [m[8].toLowerCase()]: COUNT[m[7].toLowerCase()] } } : {}),
    ...(m[9] ? { at: /that player/i.test(m[9]) ? 'ownersNextEndStep' : 'nextEndStep' } : {}) };
};

// The same instruction printed as two sentences: "Exile target creature.
// Return that card to the battlefield … at the beginning of the next end
// step.", "… At the beginning of the next end step, return it …", "You may
// exile target creature. If you do, return that card …" (a card that was
// exiled returns; nothing else hangs on the "if"). A return that something
// follows by name ("If it entered under your control, …") is another rule's.
const EXILE = String.raw`\b(exile (?:up to one )?(?:(?:one |an)?other )?target [^.•\n]+?)\. `;
const RETURNS = String.raw`return (?:it|that card|the exiled card) to the battlefield`;
const LATER = String.raw`at the beginning of (?:the|that player['’]s) next end step`;
const AFTER_RE = new RegExp(`${EXILE}(?:If you do, )?(${RETURNS}[^.•\\n]*? ${LATER})\\.`, 'gi');
const BEFORE_RE = new RegExp(`${EXILE}(${LATER}), (${RETURNS}[^.•\\n]*)\\.(?! If it entered)`, 'gi');
export const joinBlinkSentences = text => String(text || '')
  .replace(AFTER_RE, (_, exile, back) => `${exile}, then ${back.replace(/^R/, 'r')}.`)
  .replace(BEFORE_RE, (_, exile, when, back) => `${exile}, then ${back} ${when.replace(/^A/, 'a')}.`)
  .replace(/\bexile up to one one other target\b/gi, 'exile up to one other target');

/** Does the text exile a target and return the same card to the battlefield? */
export const hasBlinkClause = text => new RegExp(String.raw`\bexiles? [^.•\n]*?\btarget\b[^.•\n]*?(?:,? then |\. (?:if you do, |${LATER}, |at the beginning of [^.,]+, )?)returns? (?:it|them|that card|those cards|that permanent|the exiled cards?) to the battlefield`, 'i').test(String(text || ''));

/** "If it enters as a creature, it enters with an additional +1/+1 counter on it." and "If it's a Spirit, put a +1/+1 counter on it." after a blink. */
export const foldBlinkRiders = atoms => {
  if (!atoms.some(a => a.kind === 'blinkTarget')) return atoms;
  const folded = [];
  for (const a of atoms) {
    const prev = folded[folded.length - 1];
    if (a.kind === 'unparsed' && prev?.kind === 'blinkTarget' && /^If it enters as a creature, it enters with an additional \+1\/\+1 counter on it\.?$/i.test(String(a.raw || '').trim()))
      folded[folded.length - 1] = { ...prev, creatureCounters: { '+1/+1': 1 } };
    else if (a.kind === 'targetSubtypeCounterRider' && prev?.kind === 'blinkTarget') folded.push({ kind: 'conditional', live: true,
      condition: { kind: 'targetSubtype', subtypes: [a.subtype] }, then: [{ kind: 'counter', amount: a.amount, counterType: a.counterType, target: 'that creature', raw: a.raw }], raw: a.raw });
    else folded.push(a);
  }
  return folded;
};
