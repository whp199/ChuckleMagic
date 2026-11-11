# EDHREC cluster 533 — Copies with exceptions

Ten cards that make a copy — a token that's a copy, or a permanent that
becomes one — with a printed exception. A copy takes the copiable values of
what it copies and nothing else (no counters, damage, tapped state or other
effects), and the exception is part of what the copy is, so a copy of the
copy has it too.

Lazotep Quarry: "{X}{2}, {T}, Sacrifice a Desert: Exile target creature
card with mana value X from your graveyard. Create a token that's a copy of
it, except it's a 4/4 black Zombie. Activate only as a sorcery."

**Reads.** The card is chosen first and X is its mana value: the human
picks among the creature cards in their own graveyard, pays {X}{2}, and
sacrifices a Desert (the Quarry itself will do). The card is exiled and the
token is a 4/4 black Zombie with the card's name, cost and abilities. An
engine seat with four other lands to keep takes the costliest creature card
it can pay for. The card gone, or of another mana value, as the ability
resolves, nothing is exiled.

Likeness Looter: "{X}: This creature becomes a copy of target creature card
in your graveyard with mana value X, except it has flying and this ability.
Activate only as a sorcery."

**Reads.** The same choice and the same X. The Looter becomes that card for
good, with flying and this ability, keeping its counters, damage and tapped
state; the card stays in the graveyard, and the kept ability can change it
again. An engine seat becomes the costliest card it can pay for that costs
more than what the Looter is now.

Brudiclad, Telchor Engineer: "At the beginning of combat on your turn,
create a 2/1 blue Phyrexian Myr artifact creature token. Then you may choose
a token you control. If you do, each other token you control becomes a copy
of that token."

**Reads.** The Myr is made first, then its controller chooses a token (the
Myr included) or none, and every other token becomes a copy of it for good.
The human is asked; an engine seat chooses the token that makes its tokens
biggest in total, and none when no choice would.

Saheeli, Sublime Artificer: "−2: Target artifact you control becomes a copy
of another target artifact or creature you control until end of turn,
except it's an artifact in addition to its other types."

**Reads.** Two targets in printed order; the first becomes a copy of the
second, an artifact as well, until cleanup. An engine seat uses it before
its combat on an untapped artifact that could attack, copying its
hardest-hitting creature. Either target gone, nothing happens.

Gogo, Mysterious Mime: "At the beginning of combat on your turn, you may
have Gogo become a copy of another target creature you control until end of
turn, except its name is Gogo, Mysterious Mime. If you do, Gogo and that
creature each get +2/+0 and gain haste until end of turn and attack this
turn if able."

**Reads.** The "may" is the target: none chosen, nothing happens. Chosen,
Gogo is a copy that keeps its own name until cleanup, and both creatures get
+2/+0 and haste and must attack this turn. An engine seat copies its best
other creature.

Thousand-Faced Shadow: "When this creature enters from your hand, if it's
attacking, create a token that's a copy of another target attacking
creature. The token enters tapped and attacking."

**Reads.** The trigger hears an entry from its controller's hand only
(ninjutsu; never a cast, which enters from the stack) and only while the
Shadow is attacking, as it triggers and as it resolves. The token enters
tapped and attacking the opponent or planeswalker its controller chooses.
An engine seat now ninjutsus the Shadow in while another of its creatures
is still attacking.

Twilight Diviner: "Whenever one or more other creatures you control enter,
if they entered or were cast from a graveyard, create a token that's a copy
of one of them. This ability triggers only once each turn."

**Reads.** One trigger for creatures that enter together, once a turn. The
copy is of one of those that entered or were cast from a graveyard: the
human chooses among several, an engine seat copies the biggest. A mass
return from graveyards now tells each creature's origin, which Celes, Rune
Knight reads too.

Yenna, Redtooth Regent: "{2}, {T}: Choose target enchantment you control
that doesn't have the same name as another permanent you control. Create a
token that's a copy of it, except it isn't legendary. If the token is an
Aura, untap Yenna, then scry 2. Activate only as a sorcery."

**Reads.** An enchantment with a namesake under the same control is no
target, as it is aimed and as it resolves. The token is not legendary; an
Aura token asks what it enchants, and once it is on the battlefield Yenna
untaps and her controller scries 2. An engine seat uses it after its
combat on its best enchantment.

Abyssal Harvester: "{T}: Exile target creature card from a graveyard that
was put there this turn. Create a token that's a copy of it, except it's a
Nightmare in addition to its other types. Then exile all other Nightmare
tokens you control."

**Reads.** While a Harvester is on the battlefield every card that reaches
a graveyard is noted for the turn (a death and a discard carry their own
mark), so only this turn's creature cards are offered, from any graveyard.
The token is a Nightmare as well, and its controller's other Nightmare
tokens are exiled. An engine seat takes the costliest such card, and only
one that costs more than the Nightmare token it would give up.

Court of Vantress: "At the beginning of your upkeep, choose up to one other
target enchantment or artifact. If you're the monarch, you may create a
token that's a copy of it. If you're not the monarch, you may have this
enchantment become a copy of it, except it has this ability."

**Reads.** One optional target anywhere on the table. As it resolves the
monarch is offered a token copy; anyone else is offered the Court becoming
the copy for good, keeping this ability. The human answers yes or no. An
engine seat takes the token, and becomes a copy only of a permanent that
costs more than its Court does now (never an Aura, never a copy the legend
rule would cost it).

**Validation.** 91 focused tests at the three engine seats and the human's:
- each card's read, and what stays refused: the same graveyard words on a
  loyalty −X, a lone "if you do" pump, the exile of other tokens without
  its copy;
- Lazotep Quarry: the costliest card a seat can pay for; four lands or
  fewer keep the Quarry; a copy of the Zombie is a 4/4 black Zombie; the
  wrong mana value or a missing card exiles nothing;
- Likeness Looter: counters, damage and tapped state stay; the kept ability
  works again from the copy; a token copy of it has flying and the ability;
- Brudiclad: a Treasure becomes a Wurm and stops making mana; the human may
  choose none; a seat never trades a 5/5 for 2/1s;
- Saheeli: the copy ends at cleanup, the counter on it stays; a tapped or
  just-arrived artifact, a second main phase and 2 loyalty hold the −2;
- Gogo: both creatures are sent to attack; a legendary creature copied
  keeps both on the battlefield; cleanup gives Gogo back;
- Thousand-Faced Shadow: a cast or a put from hand that is not attacking
  makes nothing; the token takes neither counters nor damage;
- Twilight Diviner: one trigger for two returned creatures, none for a
  creature from hand, one for a spell cast from the graveyard, Raise the
  Past through its real text;
- Yenna: both Hondens are illegal once the token exists; a namesake
  arriving in response; the human's Aura choice, then the untap and scry;
- Abyssal Harvester: died, milled and discarded cards are offered and an
  older one is not; the next turn nothing is; a fizzle leaves the other
  Nightmares;
- Court of Vantress: the monarchy is read as it resolves; the Court as a
  Gilded Lotus triggers again at the next upkeep.

The browser drive `scripts/drive-keywords-529-538.mjs` (scenario
`keywords-529-538`) adds ten flows, 533a to 533j, one per card: the human
picks the Quarry's card from their graveyard (a Craw Wurm they cannot pay
for is refused) and sacrifices a Desert; chooses Brudiclad's token; clicks
Saheeli's two targets and sees the copy end with the turn; clicks Gogo's
creature; chooses which returned creature the Diviner copies; puts Yenna's
Aura token on a creature and scries; answers the Court's offer as the
monarch and as another player; pays X for the Looter; is offered only the
card put into a graveyard this turn by the Harvester; and ninjutsus the
Shadow in, names the attacker to copy and whom the token attacks.

No card of the family was skipped.

The full suite passes 18,367 tests plus one expected failure across 1,095
files. A fresh four-seat Practice game finishes in 363 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,887 to 2,889 executable
buckets and from 5,692 to 5,700 served rows (Lazotep Quarry, Likeness Looter,
Brudiclad, Telchor Engineer, Saheeli, Sublime Artificer, Gogo, Mysterious
Mime, Thousand-Faced Shadow, Twilight Diviner, Yenna, Redtooth Regent, Abyssal
Harvester, Court of Vantress); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 4,605 to 4,608
executable buckets and from 9,302 to 9,312 served rows.

This is the fifth of ten clusters toward 0.94.0. Arbitrary valid Commander
deck support remains in progress.
