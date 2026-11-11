// EDHREC cluster 539 — votes, and choices every player makes: the sentences
// (read here; asked and carried out by engine/polls.js).
//
//   "Each player secretly chooses a number 0 or greater, then all players
//    reveal those numbers simultaneously …"                (Wheel of Misfortune)
//   "Each opponent chooses fame or fortune. For each player who chose fame, …"
//                                    (Seize the Spotlight, Master of Ceremonies)
//   "Council's dilemma — Starting with you, each player votes for time or
//    money. For each time vote, …"     (Expropriate, Selvala's Stampede, Tivit)
//   "Will of the council — Starting with you, each player votes for a nonland
//    permanent you don't control. …"                        (Council's Judgment)
//   "Each opponent secretly chooses silence or snitch, then the choices are
//    revealed. …"                                           (Prisoner's Dilemma)
//   "Each player chooses a color. …"                     (Selective Obliteration)
//   "Each player chooses a nonland permanent they control. …"   (Consuming Tide)
//   "Join forces — Starting with you, each player may pay any amount of mana.
//    …"                                       (Minds Aglow, Collective Voyage)
//
// One atom, `poll`: who is asked (`voters`), whether the walk starts with the
// controller (`startsWithYou`), whether the answers are votes (`vote` — an
// additional vote is a vote, CR 701.32d) or kept secret until all are in
// (`secret`), what is asked (`ask`: a word of `options`, a permanent of
// `scope`, a number, a color, an amount of mana) and what the tally does
// (`outcome`, or one `branches` entry per word).
//
// A LEAF: imports nothing. `read` is the compiler's reader of a plain effect
// clause — atoms that emit inline and aim at nothing, or null.

const WORD = '([a-z]+)';
const cap = s => s[0].toUpperCase() + s.slice(1);

// "For each <word> vote, <effect>." / "For each player who chose <word>, <effect>."
const branchOf = (effect, read) => {
  const text = String(effect || '').trim().replace(/\.$/, '');
  if (/^gain control of a creature that player controls until end of turn\. Untap those creatures and they gain haste until end of turn$/i.test(text)) return { kind: 'threaten' };
  if (/^choose a permanent owned by the voter and gain control of it$/i.test(text)) return { kind: 'takeOwned' };
  const both = text.match(/^you and that player each (.+)$/i);
  const atoms = read(both ? both[1] : text.replace(/^you (?=draw\b)/i, ''));
  return atoms ? { kind: 'effects', who: both ? 'both' : 'you', effects: atoms } : null;
};

// One sentence group per word, in the printed order of the words.
const branchesOf = (body, options, lead, read) => {
  const parts = String(body || '').split(new RegExp(`(?=For each ${lead('[a-z]+')}, )`, 'i')).map(s => s.trim()).filter(Boolean);
  if (parts.length !== options.length) return null;
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const m = parts[i].match(new RegExp(`^For each ${lead(WORD)}, (.+)$`, 'i'));
    const branch = m && m[1].toLowerCase() === options[i] ? branchOf(m[2], read) : null;
    if (!branch) return null;
    out.push(branch);
  }
  return out;
};

const wordsOf = list => String(list || '').toLowerCase().split(/,\s*(?:or\s+)?|\s+or\s+/).map(s => s.trim()).filter(Boolean);

/** The poll a sentence group prints, as atoms (the poll, then the spell's own exile), or null. */
export const pollAtomsOf = (wholeText, read) => {
  const full = String(wholeText || '').trim();
  const whole = pollOf(full, read);
  if (whole) return [whole];
  // "Exile Expropriate." — the spell's own disposal follows the poll.
  const exiled = full.match(/^(.+?\.)\s+(Exile [^.]+)\.?$/i);
  const poll = exiled ? pollOf(exiled[1], read) : null;
  return poll ? [poll, { kind: 'unparsed', raw: exiled[2] }] : null;
};

const pollOf = (text, read) => {
  const done = atom => ({ kind: 'poll', ...atom });

  if (/^each player secretly chooses a number 0 or greater, then all players reveal those numbers simultaneously and determine the highest and lowest numbers revealed this way\. .+? deals damage equal to the highest number to each player who chose that number\. Each player who didn['’]t choose the lowest number discards their hand, then draws seven cards\.?$/i.test(text))
    return done({ voters: 'each', secret: true, ask: 'number', outcome: 'misfortune', draw: 7 });

  const dilemma = text.match(new RegExp(`^each opponent secretly chooses ${WORD} or ${WORD}, then the choices are revealed\\. If each opponent chose \\1, .+? deals (\\d+) damage to each of them\\. If each opponent chose \\2, .+? deals (\\d+) damage to each of them\\. Otherwise, .+? deals (\\d+) damage to each opponent who chose \\1\\.?$`, 'i'));
  if (dilemma) return done({ voters: 'opponents', secret: true, ask: 'word', options: [dilemma[1].toLowerCase(), dilemma[2].toLowerCase()],
    outcome: 'dilemma', damage: { allFirst: Number(dilemma[3]), allSecond: Number(dilemma[4]), mixedFirst: Number(dilemma[5]) } });

  const chosen = text.match(/^each opponent chooses ([a-z]+(?:, [a-z]+)*,? or [a-z]+)\.\s+(For each player who chose .+)$/i);
  if (chosen) {
    const options = wordsOf(chosen[1]), branches = branchesOf(chosen[2], options, w => `player who chose ${w}`, read);
    if (options.length >= 2 && new Set(options).size === options.length && branches && !branches.some(b => b.kind === 'takeOwned'))
      return done({ voters: 'opponents', ask: 'word', options, outcome: 'branches', branches });
  }

  const dilemmaVote = text.match(new RegExp(`^(?:council['’]s dilemma [—–-] )?starting with you, each player votes for ${WORD} or ${WORD}\\.\\s+(.+)$`, 'i'));
  if (dilemmaVote) {
    const options = [dilemmaVote[1].toLowerCase(), dilemmaVote[2].toLowerCase()], body = dilemmaVote[3];
    const base = { voters: 'each', startsWithYou: true, vote: true, ask: 'word', options, outcome: 'branches' };
    const stampede = body.match(/^Reveal cards from the top of your library until you reveal a creature card for each ([a-z]+) vote\. Put those creature cards onto the battlefield, then shuffle the rest into your library\. You may put a permanent card from your hand onto the battlefield for each ([a-z]+) vote\.?$/i);
    if (stampede && stampede[1].toLowerCase() === options[0] && stampede[2].toLowerCase() === options[1])
      return done({ ...base, branches: [{ kind: 'revealCreatures' }, { kind: 'handPuts' }] });
    const branches = options[0] !== options[1] ? branchesOf(body, options, w => `${w} vote`, read) : null;
    if (branches && !branches.some(b => b.kind === 'threaten' || b.who === 'both')) return done({ ...base, branches });
  }

  if (/^(?:will of the council [—–-] )?starting with you, each player votes for a nonland permanent you don['’]t control\. Exile each permanent with the most votes or tied for most votes\.?$/i.test(text))
    return done({ voters: 'each', startsWithYou: true, vote: true, ask: 'permanent', scope: 'nonlandNotYours', outcome: 'exileMostVotes' });

  if (/^each player chooses a color\. Then exile each permanent unless it['’]s colorless or it['’]s only the color its controller chose\.?$/i.test(text))
    return done({ voters: 'each', ask: 'color', outcome: 'exileOffColor' });

  if (/^each player chooses a nonland permanent they control\. Return all nonland permanents not chosen this way to their owners['’] hands\. Then you draw a card for each opponent who has more cards in their hand than you\.?$/i.test(text))
    return done({ voters: 'each', ask: 'permanent', scope: 'nonlandOwn', outcome: 'bounceUnchosen' });

  const join = text.match(/^(?:join forces [—–-] )?starting with you, each player may pay any amount of mana\. (.+)$/i);
  if (join) {
    if (/^Each player draws X cards, where X is the total amount of mana paid this way\.?$/i.test(join[1]))
      return done({ voters: 'each', startsWithYou: true, ask: 'mana', outcome: 'joinDraw' });
    if (/^Each player searches their library for up to X basic land cards, where X is the total amount of mana paid this way, puts them onto the battlefield tapped, then shuffles\.?$/i.test(join[1]))
      return done({ voters: 'each', startsWithYou: true, ask: 'mana', outcome: 'joinSearch' });
  }
  return null;
};

/** "While voting, you may vote an additional time." (Tivit, Seller of Secrets). */
export const EXTRA_VOTE_RE = /^while voting, you may vote an additional time\.?$/i;

/** How a word reads on a button and in the log. */
export const pollWordLabel = cap;
