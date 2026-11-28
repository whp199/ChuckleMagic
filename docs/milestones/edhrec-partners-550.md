# EDHREC cluster 550 — Partners, companions and the draft

A family measured over every Commander-legal card: lines about building the
deck, and about when and for how much a spell is cast, each printed on many
cards, most of them ranked past 5,000. One reader per wording serves every
card that prints it, and the first is a piece of machinery the app has never
had: two commanders that are not a commander and its Background.

- "Partner", "Partner with <name>", "Partner—<group>" — 47 cards (Pippin,
  Warden of Isengard, Brallin, Skyshark Rider, Frodo, Adventurous Hobbit,
  Toothy, Imaginary Friend, Merry, Warden of Isengard).
- "This spell costs {N} less to cast if it targets <a kind of object>." —
  38 of 43 cards (Price of Fame, Savage Stomp, Titanic Brawl, Animist's
  Might, This Town Ain't Big Enough).
- "Doctor's companion" — 27 cards (K-9, Mark I, Barbara Wright, Adric,
  Mathematical Genius, Martha Jones, Sarah Jane Smith).
- Draft-matters lines on Conspiracy cards ("Draft this card face up.",
  "Reveal this card as you draft it …", "As you draft a card, …") — 27
  cards (Canal Dredger, Deal Broker, Paliano, the High City, Aether
  Searcher, Arcane Savant).
- "Cast this spell only during the declare attackers step and only if
  you've been attacked this step." — 16 cards (Tears of Rage, Harsh
  Justice, Assassin's Blade, Heavy Fog, Deep Wood).
- "Companion — <deck condition>" — 10 cards (Lurrus of the Dream-Den,
  Zirda, the Dawnwaker, Jegantha, the Wellspring, Gyruda, Doom of Depths,
  Yorion, Sky Nomad).

**Reads.** Partner (CR 702.124) is read once, in
engine/commanderPermission.js: `commandPair` holds for a commander and its
Background exactly as before, for two commanders that both print "Partner",
for two that each print "Partner with" the other's name, for two that print
the same "Partner—<group>" (Friends forever, Character select, Survivors,
Father & son and any other group), and for a "Doctor's companion" beside a
legendary Time Lord Doctor creature with no other creature types (702.124m).
Different partner abilities never pair; a card that prints two (Amy Pond:
"Partner with Rory Williams" and "Doctor's companion") pairs by either.
`pairRefusal` says in one sentence why a pair may not share the command zone,
and `secondCommanderChoices` offers the cards that may. Every seating path
asks it: the pod setup and the game's own setup (each commander its own
command-zone entry, tax and commander damage, the identity their union, a
return to the command zone asked card by card), the home screen's second
picker — labelled "Background" or "Partner" by what it holds and shown for any
commander that takes one — the importer, and Brew Night, whose second seat
(still `backgroundId` and the "background" slot, so saved nights read as they
did) now holds a partner too, offered with "Stand beside", called a partner
wherever the player or a guest reads it, and written into the deck's list with
both commanders tagged; crowning the partner who stands beside the commander
swaps the two. A list that names two commanders that pair seats both, at any
seat, the practice seats included; two partners that merely open a list are
not guessed.

**Reads.** "Partner with <name>" is also its trigger (702.124j): when the
permanent enters, its controller targets a player, who may search their own
library for the card of that name, reveal it, put it into their hand, and
shuffle. The human is asked for the player and, when it is them, is offered
the search; an engine seat names itself and takes the card. A planeswalker's
("Will Kenrith") is read by its own name.

**Reads.** "This spell costs {N} less to cast if it targets <kind>" is a
cost reduction read off the targets the caster announced (CR 601.2c), before
the total is locked in (601.2f): the discount is taken when any of the
spell's targets is of that kind — a permanent that is tapped, attacking,
blocking, legendary, nontoken or of a colour, of a creature type or "Mount
or Vehicle", controlled by the caster or not, with flying, with a +1/+1
counter or a given mana value; a spell on the stack of a colour or a
creature spell. The human's payment and the engine seats' casts are priced
from the target named; before targets are chosen the cheaper price is open
while something the spell could be aimed at is of that kind (a permanent
it may target, another player's spell), and an engine seat prices every
cast it aims from the target it chose before proposing it. Not of This
World (a spell that targets what a spell targets), Bitter Downfall (damage
dealt this turn), Lullmage's Domination (a graveyard count), Brush Off (a
coloured reduction) and Revoke Demise (its graveyard card is picked as it
resolves, so no target earns the discount) keep refusing.

**Reads.** "Cast this spell only during the declare attackers step[ and
only if you've been attacked this step]" is a cast restriction
(engine/castingTiming.js): the step, and whether the caster, or a
planeswalker the caster controls, was attacked in it — recorded as attackers
are declared, so it holds once the attacker has left combat, and asked
afresh in an additional combat; a battle the caster protects is not the
caster. The human's cast and every engine seat's ask it, with the reason.

**Reads.** A companion (702.139) begins the game outside it when the whole
deck meets its condition. There is no sideboard here, so the ability never
applies: the card is an ordinary card of the ninety-nine, or leads the deck
(engine/deckLines.js). Credited as the inert line it is.

**Reads.** Draft-matters lines act only during a booster draft, and these
games are not drafted: "Draft this card face up.", the reveals as it is
drafted, "As you draft a card, you may …", the draft's face-down tricks,
and the pregame exile of a drafted card that is not in the deck (there is
none) do nothing, and are credited as inert lines. A line that reads what a
draft noted or chose ("the highest number you noted", "the colors chosen as
you drafted", Paliano's colours) is refused whole: Paliano, the High City
no longer taps for any colour, Regicide is not generic removal, and Custodi
Peacekeeper's tap waits — they were served wrongly before.

**Validation.** 76 focused tests at the three engine seats and the human's:
- every partner ability pairs only with its own kind; a Doctor's companion
  only beside a Time Lord Doctor; a Background pair is what it was; each
  refusal is one sentence; Amy Pond pairs with Rory Williams and with The
  Tenth Doctor, and beside a plain partner is told what she pairs with;
- Tymna and Thrasios start in the command zone, each cast with its own tax,
  each dealing its own commander damage, each its own return; a pair that
  does not pair is refused at setup;
- Pippin finds and reveals Merry and not the Bears, Brallin finds nothing and
  shuffles, Alisaie finds Alphinaud and the planeswalker Will Kenrith finds
  Rowan; the human aims the trigger and is offered the search;
- a list naming two partners seats both; Brew Night stands Thrasios beside
  Tymna, refuses Pippin with the reason, tags both in the list, and strands
  the partner when a commander that cannot pair is crowned, swaps the pair
  when the partner is crowned (by a guest's offer too) and calls it a
  partner on its tile, in the Rule 0 ask and in a guest's prompt;
- Price of Fame costs {1}{B} at a legend and full price otherwise, Luminous
  Rebuke {1}{W} at a tapped creature, Titanic Brawl {G} for its own
  creature with a counter, Mystical Dispute {U} at a blue spell; an engine
  seat attacked with two Swamps removes the legend it can pay for, and
  aims Mystical Dispute, Out of Air and Swampsnare Trap only where it can
  pay — no cast it proposes is refused;
- Heavy Fog is cast only in the declare attackers step by a player attacked
  in it (or whose planeswalker is), still once the attacker has died or
  left combat, not in a later combat or for a battle, and the Craw Wurm
  deals no damage;
- Lurrus leads and is cast from the command zone, Jegantha is cast from the
  hand; Canal Dredger's draft lines are nothing and its tap still works;
  Paliano taps for nothing and Regicide is refused.

Two older pins of the home screen's source were updated for the second
commander a list names (components/__tests__/home-declared-commander,
components/hangout/__tests__/hangout-shell-source).

Over the family's 170 cards, executable cards go from 49 to 110, cards with
every row served from 0 to 90, and rows served from 147 of 411 to 274 of
357 (a cost line or a cast restriction is a way to cast and leaves the
count). Paliano, the High City and Custodi Peacekeeper lose the row that was
wrongly served.

The browser drive `scripts/drive-keywords-549-558.mjs` (scenario
`keywords-549-558`) adds four flows: the human casts K-9, Mark I and The
Tenth Doctor from their own command-zone controls, each with its own tax;
casts Pippin, Warden of Isengard, aims its trigger at themself and takes
Merry from their library; aims Price of Fame at AI's Isamaru, Hound of Konda
and pays {1}{B}; and, attacked by AI's Craw Wurm, casts Heavy Fog in the
declare attackers step and takes no damage.

Not served: the discounts of Not of This World, Bitter Downfall, Lullmage's
Domination, Brush Off and Revoke Demise (above), and every line that reads
what a draft noted, which keeps refusing; the other rows of the family's cards
(Savage Stomp's fight, Tears of Rage's pump, Harsh Justice's redirection,
Yorion's and Gyruda's entries) were not this cluster's.

The full suite passes 21,920 tests plus one expected failure across 1,145
files. A fresh four-seat Practice game finishes in 139 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,740 to 5,741 served
rows (Lurrus of the Dream-Den); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 4,642 to 4,644
executable buckets and from 9,439 to 9,448 served rows.

This is the second cluster after 0.97.0. Arbitrary valid Commander deck
support remains in progress.
