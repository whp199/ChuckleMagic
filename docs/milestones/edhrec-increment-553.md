# EDHREC cluster 553 — Four new keywords

A family measured over every Commander-legal card: four keywords of the
newest sets, each defined only by the reminder text its cards print, on
many cards, most of them ranked past 5,000. One reader per keyword serves
every card that prints it.

- "Empower Jace N" (as an effect, a trigger or an ability) and the line
  that counts loyalty among Jaces — 35 cards (Sanctum Lurker, Fatehold
  Charm, Way of the Pyromancer, Jace, Reality Sculptor, Theorist's
  Sanctum).
- "Increment" — 9 cards (Pensive Professor, Topiary Lecturer, Berta, Wise
  Extrapolator, Ambitious Augmenter, Fractal Tender).
- "Storied" and "As long as you have an enduring story, …" — 9 cards
  (Kíli the Resourceful, Thorin Oakenshield, Dáin, Lord of the Iron Hills,
  Fíli the Pathfinder, Bifur, Melodic Rider).
- "Paradigm" — 5 cards (Improvisation Capstone, Germination Practicum,
  Decorum Dissertation, Restoration Seminar, Echocasting Symposium).

**Reads.** Empower Jace N is what its reminder says: "Put N loyalty
counters on a Jace token you control. If you don't control one, first
create a blue Jace planeswalker token with '[−1]: Surveil 1' and '[−3]:
Draw a card.'" It is read the way amass is: one instruction, decided on
the board as it resolves. The token has no starting loyalty, so it enters
at zero and the counters are put on it — a Doubling Season doubles them,
and an empower of zero still makes the token, which the state-based actions
then take. A Jace token is any token planeswalker of the subtype, a token
copy of a Jace card too; with two or more, the human chooses which (a
Doubling Season makes two), and an engine seat empowers the one with the
most loyalty. "Empower Jace X, where X is …" is read as it resolves: the
Islands its controller controls, its creatures, the creatures Overwrite the
Multiverse exiled, and the excess damage Violent Echoes dealt beyond a
creature's lethal damage or a planeswalker's loyalty. Jace, Reality
Sculptor's 0 waits for twenty-five loyalty counters among the Jaces its
controller controls, cards and tokens alike, then exiles all but the bottom
card of each opponent's library.

**Reads.** Increment is the cast trigger "Whenever you cast a spell, if the
amount of mana you spent is greater than this creature's power or
toughness, put a +1/+1 counter on this creature": an intervening if (CR
603.4) on the cast's own record of the mana spent, against the lesser of
the creature's power and toughness as it is when the spell is cast and
again as the trigger resolves. A spell cast without paying its mana cost
spent none; another player's spell is no cast of its controller's.

**Reads.** Storied is read as ascend on a permanent is (CR 702.131b): a
static ability, checked continuously with the state-based actions, that
gives its controller an enduring story for the rest of the game once they
control three or more permanents that are artifacts, legendary or Sagas —
each counted once, the storied permanent itself among them. The designation
is kept on the game, saved with it, swapped with the seats and shown with
the player on the scoreboard. "As long as you have an enduring story, …"
reads it everywhere such a line acts: Fíli the Pathfinder's anthem, Óin
the Brave's and Ori, Keeper of Songs' own bonuses, Thorin Oakenshield's
ward {1} for artifacts and creatures (two card types, each permanent once),
Kíli the Resourceful's free first equip each turn, Dáin, Lord of the Iron
Hills' attack tax, Bifur, Melodic Rider's second trigger for a Dwarf's
ability, and Bombur, Gentle Dreamer's untap step, where he stays tapped
until his controller has one.

**Reads.** Paradigm is the Lessons' "Then exile this spell. After you first
resolve a spell with this name, you may cast a copy of it from exile
without paying its mana cost at the beginning of each of your first main
phases." A paradigm spell that resolves is exiled instead of going to the
graveyard; countered, or fizzled for want of a legal target, it did not
resolve and goes to the graveyard. The first spell of a name its controller
resolves is recorded with the card it exiled — a second of the same name is
exiled and adds nothing — and at the beginning of each of that player's
precombat main phases the record triggers: they may cast a copy of the
exiled card for free (the resolution-cast window cipher's copies use). The
human is asked; an engine seat casts it when its own planner would. Once
the card has left exile there is nothing to copy. The record is kept with
the game: a capture carries it, and a named scenario links it to the
exiled card by its place in exile, as a pending rebound is.

**Validation.** 58 focused tests at the three engine seats and the human's:
- Sanctum Lurker creates the blue Jace token with one loyalty and grows the
  same token next time, and the token surveils; Fatehold Charm draws and
  empowers; Jace, Reality Sculptor's +1 counts its Islands and its 0 is
  refused at twenty-four, then exiles three libraries down to one card;
  Overwrite the Multiverse empowers by the creatures it exiled, and with
  none the token is made and dies; Violent Echoes empowers by the excess
  over a planeswalker's loyalty or a damaged creature's toughness, and not
  at all without one; under a Doubling Season the human chooses between two
  Jace tokens; an engine seat empowers its token copy of Jace Beleren over
  a weaker Jace token, never the Jace card;
- Pensive Professor grows and draws on a one-mana spell, not at 1/3, then
  on a two-mana spell; Topiary Lecturer needs more than its power, and
  neither an Ornithopter's zero mana nor an opponent's spell counts; a
  Professor grown past the mana before its trigger resolves gets nothing;
- Fíli the Pathfinder and two artifacts give the story and the anthem, and
  the story stays when they are gone; two are not enough, and three without
  a storied permanent are none; Thorin's ward, Kíli's free equip (once a
  turn), Dáin's tax (at its controller only), Bifur's doubled Dwarf trigger
  and Bombur's untap each wait for the story; a captured game and a seat's
  view keep it;
- Germination Practicum is exiled as it resolves and a free copy grows the
  creatures at each of its caster's precombat main phases, not another
  player's; a second of the name sets up nothing more; countered, it goes
  to the graveyard; with the card gone from exile nothing triggers; the
  human casts Decorum Dissertation's copy at a player, or declines and the
  card stays; a named scenario saved and loaded keeps the record, and the
  reloaded Lesson still offers its copy.

Over the family's 58 cards, executable cards go from 21 to 51, cards with
every row served from 0 to 43, and rows served from 37 of 121 to 105 of
121.

The browser drive `scripts/drive-keywords-549-558.mjs` (scenario
`keywords-549-558`) adds two flows: the human casts Germination Practicum,
it is exiled, and after the table goes round its paradigm trigger offers a
free copy at the human's precombat main phase, which the human casts; and
under a Doubling Season the human casts Fatehold Charm's first mode, is
asked which of two new Jace tokens takes the loyalty, and activates that
token's −1 to surveil.

Not served: the rows beside the keywords keep refusing where they ask for
something the engine does not have — Sanctum Lurker's planeswalkers that
survive at zero loyalty, Jace's Machinations' loyalty abilities at instant
speed, Countersculpt's "behold a Jace", Inspired Tethermage's and Way of
the Mind Sculptor's loyalty-counter triggers, Improvisation Capstone's and
Echocasting Symposium's own spell text, Balin, Loremaster's discard-and-draw
trigger (its "if you have an enduring story" with it), and the increment
creatures' Fractal lines. A game waiting on the human's choice between two
Jace tokens is not restored from a save, as one waiting on bolster's tie is
not.

The full suite passes 22,087 tests plus one expected failure across 1,149
files. A fresh four-seat Practice game finishes in 183 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,741 to 5,742 served
rows (Germination Practicum, Decorum Dissertation, Restoration Seminar,
Pensive Professor); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 4,646 to 4,649 executable buckets and
from 9,449 to 9,455 served rows.

This is the third of eight clusters toward 0.99.0. Arbitrary valid Commander
deck support remains in progress.
