// EDHREC cluster 550 — lines that never apply at this table, read so they are
// known to do nothing rather than left unread.
//
// Companion (CR 702.139): "Companion — <condition>" lets a card begin the game
// outside it, revealed, when the whole starting deck meets the condition. A
// Commander game here has no sideboard and nothing outside the game, so the
// ability never applies: the card is an ordinary card of the deck — in the
// ninety-nine, or leading it.
//
// Draft-matters (Conspiracy): "Draft this card face up.", "Reveal this card
// as you draft it …", "As you draft a card, you may …" act only during a
// booster draft, and these games are not drafted. A line that reads what was
// noted or chosen during a draft is NOT one of these: it is left to the
// compiler, which must read it as nothing noted or refuse it.

const ownLine = text => String(text || '').replace(/\s*\([^()]*\)/g, '').trim();

/** "Companion — <condition>": a deck-building condition that never applies here. */
export const companionLine = text => /^Companion\s*[—–]\s*\S.*$/i.test(ownLine(text));

// The sentences that may follow "Reveal this card as you draft it." on one
// line, each a step of the draft itself.
const AFTER_REVEAL = [
  /^The player to your right chooses a color, you choose another color, then the player to your left chooses a third color\.$/i,
  /^Reveal the next card you draft and note its name\.$/i,
  /^You may look at the next card drafted from this booster pack\.$/i,
  /^The next time a player drafts a card from this booster pack, guess that card['’]s name\.$/i,
  /^Then that player reveals the drafted card\.$/i,
  /^After you draft this card, you may add a booster pack to the draft\.$/i
];
// Lines that are wholly about the draft, from their first words.
const DRAFT_OPENERS = [
  /^Draft this card face up\.$/i,
  /^Reveal this card as you draft it and note (?:the player who passed it to you|how many cards you['’]ve drafted this draft round, including this card)\.$/i,
  /^As you draft (?:a|a creature) card, you may [^]+\.$/i,
  /^During the draft, you may turn this card face down\. [^]+\.$/i,
  /^As long as this card is face up during the draft, [^]+\.$/i,
  /^Instead of drafting a card from a booster pack, [^]+\.$/i,
  /^Immediately after the draft, [^]+\.$/i,
  /^Each player passes the last card from each booster pack to a player who drafted a card named [^.]+\.$/i,
  // Before the game, a card "you drafted that isn't in your deck": a game
  // that was not drafted has none, so there is nothing to exile.
  /^Before you shuffle your deck to start the game, you may reveal this card from your deck and exile (?:an? [\w ]+ card|three or more creature cards) you drafted that (?:isn['’]t|aren['’]t) in your deck\.$/i
];

/** A line that acts only during a booster draft (or on cards drafted that are not in the deck). */
export const draftOnlyLine = text => {
  const line = ownLine(text);
  if (DRAFT_OPENERS.some(re => re.test(line))) return true;
  const reveal = line.match(/^Reveal this card as you draft it\.((?: [^.]+\.)+)$/i);
  if (!reveal) return false;
  const rest = reveal[1].trim().match(/[^.]+\./g).map(s => s.trim());
  return rest.length > 0 && rest.every(sentence => AFTER_REVEAL.some(re => re.test(sentence)));
};

// What a draft noted, chose, removed or set aside ("the highest number you
// noted for cards named Garbage Fire", "of the colors chosen as you drafted
// cards named Regicide", Paliano's "any of the chosen colors"). Nothing was
// drafted, so nothing was noted; a line that reads it is refused whole
// rather than read as if it said less.
const DRAFT_MEMORY = /\b(?:you noted|noted for cards named|as you drafted|you drafted|from the draft with cards named|you exiled with cards named|guessed correctly for a card named)\b/i;
export const draftMemoryClause = (clause, card) => DRAFT_MEMORY.test(String(clause || ''))
  || (/\bthe chosen colors\b/i.test(String(clause || '')) && /\bas you draft it\b/i.test(String(card?.rulesText || '')));
