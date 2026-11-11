// EDHREC cluster 529 — the d20 tables whose roll line or outcome rows are more
// than plain effects (Delina, Wild Mage; Wand of Wonder; Lae'zel's Acrobatics;
// The Deck of Many Things; Treasure Chest).
//
// A table prints its roll and its rows as separate lines, so each compiles as
// its own ability and `diceTable` (abilities.js) assembles them. The readers
// here give the compiler the two halves these cards add to that:
//
//   * the ROLL LINE's head — what is chosen before the die is thrown ("choose
//     target creature you control, then roll a d20"), what is done before it
//     (`first`: "Exile all nontoken creatures you control, then roll a d20"),
//     what changes the result before the table is read (`modifier`, with the
//     `floor` a result under the table falls to: "Roll a d20 and subtract the
//     number of cards in your hand. If the result is 0 or less, discard your
//     hand") and what the line itself does with an X the rows define
//     (`then`). It rides the `rollDice` atom, so the line still reads as the
//     roll it is;
//   * an OUTCOME ROW that is a decision, names what the head chose or did ("a
//     copy of that creature", "Return those cards …", "You may roll again")
//     or only defines the line's X ("X is two."). Each is a rung-only atom:
//     engine/rollTable.js runs it, and no emitter ever sees one.
//
// Closed vocabularies, whole lines only. The head reader is asked by the
// sentence parser; the row reader by `diceTable` alone, so a row atom never
// exists outside a table. A row this file cannot read is left to the
// sentence parser, and a table with a row nobody can run is refused whole.
//
// A leaf (no engine imports): the compiler asks it mid-parse.

const clean = (text) => String(text || '').replace(/\([^)]*\)/g, ' ').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();

/** The atoms of a roll line that chooses or does something first, or null. */
export const rollHeadAtoms = (text) => {
  const line = clean(text);
  // Delina, Wild Mage — the target is chosen as the trigger is put on the
  // stack; the die is rolled as it resolves.
  const aimed = line.match(/^choose target (creature you control), then roll a d(\d+)\.?$/i);
  if (aimed) return [{ kind: 'rollDice', count: 1, sides: Number(aimed[2]), target: aimed[1].toLowerCase(), raw: line }];
  // Lae'zel's Acrobatics — its caster's creatures are exiled before the die is thrown.
  const flicker = line.match(/^exile all nontoken creatures you control, then roll a d(\d+)\.?$/i);
  if (flicker) return [{ kind: 'rollDice', count: 1, sides: Number(flicker[1]), first: { kind: 'exileOwnCreatures', nontoken: true }, raw: line }];
  // The Deck of Many Things — the hand's size comes off the roll (CR 706.2),
  // and a result under the table discards the hand.
  const deck = line.match(/^roll a d(\d+) and subtract the number of cards in your hand\. if the result is 0 or less, discard your hand\.?$/i);
  if (deck) return [{ kind: 'rollDice', count: 1, sides: Number(deck[1]), modifier: { sign: -1, of: 'cardsInHand' }, floor: { max: 0, text: 'Discard your hand.' }, raw: line }];
  // Wand of Wonder — the line does everything; its rows only say what X is.
  const wonder = line.match(/^roll a d(\d+)\. each opponent exiles cards from the top of their library until they exile an instant or sorcery card, then shuffles the rest into their library\. you may cast up to X instant and\/or sorcery spells from among cards exiled this way without paying their mana costs\.?$/i);
  if (wonder) return [{ kind: 'rollDice', count: 1, sides: Number(wonder[1]), then: { kind: 'opponentsDigCast', matchTypes: ['instant', 'sorcery'], upToX: true }, raw: line }];
  return null;
};

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const BACK = "return those cards to the battlefield under their owner's control";
const AT_END_STEP = new RegExp(`^${BACK} at the beginning of the next end step\\.?$`, 'i');
const TWICE = new RegExp(`^${BACK}, then exile them again\\. ${BACK} at the beginning of the next end step\\.?$`, 'i');

/** The atoms of an outcome row only the table rung can run, or null. */
export const rollRowAtoms = (text) => {
  const row = clean(text);
  // Delina's token: tapped and attacking, not legendary, exiled at end of combat.
  if (/^create a tapped and attacking token that's a copy of that creature, except it's not legendary and it has "At end of combat, exile this token\."\.?$/i.test(row))
    return [{ kind: 'rollTokenCopy', tappedAttacking: true, nonLegendary: true, exileAtEndOfCombat: true, raw: row }];
  // "Create one of those tokens. You may roll again." — the token the row
  // above describes (`diceTable` copies its recipe here), then the choice.
  if (/^create one of those tokens\. you may roll again\.?$/i.test(row))
    return [{ kind: 'rollTokenCopy', oneOfThose: true, raw: row }, { kind: 'rollAgain', optional: true, raw: row }];
  // Lae'zel's rows: the exiled cards come back at the next end step — after
  // coming back and being exiled again first (two entries) on the high row.
  if (AT_END_STEP.test(row)) return [{ kind: 'rollReturnThose', atNextEndStep: true, raw: row }];
  if (TWICE.test(row)) return [{ kind: 'rollReturnThose', exileAgain: true, raw: row }, { kind: 'rollReturnThose', atNextEndStep: true, raw: row }];
  // The Deck of Many Things' 20: a creature card from any graveyard, chosen
  // as it resolves (no target), with a delayed trigger on that creature.
  if (/^put a creature card from any graveyard onto the battlefield under your control\. when that creature dies, its owner loses the game\.?$/i.test(row))
    return [{ kind: 'rollReanimate', types: ['creature'], anyGraveyard: true, diesOwnerLoses: true, raw: row }];
  // Treasure Chest's 20: any card; an artifact may go onto the battlefield.
  if (/^search your library for a card\. if it's an artifact card, you may put it onto the battlefield\. otherwise, put that card into your hand\. then shuffle\.?$/i.test(row))
    return [{ kind: 'rollSearch', filter: { any: true }, destination: 'hand', mayPut: { type: 'artifact', destination: 'battlefield' }, raw: row }];
  // "X is two." — the row defines the roll line's X and does nothing else.
  const x = row.match(/^X is (one|two|three|four|five|six|\d+)\.?$/i);
  if (x) return [{ kind: 'rollX', amount: WORDS[x[1].toLowerCase()] ?? Number(x[1]), raw: row }];
  return null;
};

/** The row kinds engine/rollTable.js runs; `diceTable` admits a row made of these. */
export const ROLL_ROW_KINDS = ['rollTokenCopy', 'rollAgain', 'rollX', 'rollReturnThose', 'rollSearch', 'rollReanimate'];

/**
 * A row's text without its flavour word ("Trapped! — You lose 3 life.",
 * Treasure Chest's 1): the words name the outcome and have no rules meaning.
 */
export const rollRowText = (text) => String(text || '').replace(/^[A-Z][A-Za-z' ]{0,30}[!?]? — (?=[A-Z])/, '');

/** Does this roll atom carry a head the plain table rung cannot run? */
export const rollHeadStaged = (roll) => !!roll?.target || !!roll?.then || !!roll?.first || !!roll?.modifier;

/**
 * Do a table's rows answer its roll line? A line that reads X needs every
 * row to say what X is, and a line that exiles cards needs every row to end
 * by bringing "those cards" back; an "X is" or a "those cards" row under a
 * line that set up neither is a row about nothing. Either way the table
 * refuses whole.
 */
export const rollRowsAnswer = (roll, rows) => {
  const kinds = (row) => (row.effects || []).map(e => e.kind);
  const definesX = (row) => kinds(row).length === 1 && kinds(row)[0] === 'rollX';
  const returns = (row) => (row.effects || []).at(-1)?.kind === 'rollReturnThose' && !!row.effects.at(-1).atNextEndStep;
  return (roll?.then?.upToX ? rows.every(definesX) : !rows.some(row => kinds(row).includes('rollX'))) &&
    (roll?.first?.kind === 'exileOwnCreatures' ? rows.every(returns) : !rows.some(row => kinds(row).includes('rollReturnThose')));
};
