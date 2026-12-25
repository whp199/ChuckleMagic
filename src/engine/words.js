/** "1 card", "2 cards": a number with its noun, in the real singular and plural. */
export const counted = (n, one, many = `${one}s`) => `${n} ${Number(n) === 1 ? one : many}`;

const HAS_ITS_OWN = /^(?:an?|the|this|that|your|its|any|another|each|every|one|two|three|four|five|x|\d+|up to|at least|exactly|players)\b/i;

/** What a target has to be, as a sentence says it: "a land", "an artifact". Words that bring their own ("another creature", "up to one ...") keep it. */
export const withArticle = what => {
  const words = String(what || '').trim().replace(/^(?:destroy |exile )?target /i, '').replace(/^other /i, 'another ').replace(/^their /i, "an opponent's ");
  return !words || HAS_ITS_OWN.test(words) ? words : `${/^(?:[aeio]|u(?!ni|rza))/i.test(words) ? 'an' : 'a'} ${words}`;
};

/** Why a spell can't be cast with nothing there to target (CR 601.2c); `needs` says which target is missing, for a spell with several. */
export const noLegalTarget = (name, needs = null) => `There is no legal target for ${name}${needs ? `: it needs ${withArticle(needs)}` : ''}.`;
