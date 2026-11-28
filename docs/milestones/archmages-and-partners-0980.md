# 0.98.0 — Archmages and Partners

Two Commander rules clusters, and the first whose work began at a Brew Night
table. 0.97.0 let a table agree to a commander the format does not allow; the
one it was built for, **Tasha, Unholy Archmage**, could be cast, but the
engine could not resolve her three loyalty abilities by itself. Now it does,
and it does the same for the cards across the Commander pool that share her
lines. And two commanders can share the command zone as partners, where before
only a commander and its Background could.

## 549 — Watches until your next turn, and an opponent's cards

**Tasha, Unholy Archmage** plays as printed.

- **+1** — until your next turn, a creature that attacks you or Tasha gets a
  -1/-1 counter. The watch is the game's, not hers: it stands if she dies,
  lasts through every other player's turn, and ends as your next turn begins.
  It names Tasha herself, so an attack on another planeswalker of yours is
  not hers, and it keeps watching her under another player's control.
- **−2** — the opponent you target chooses a creature card from their own
  graveyard and it enters under your control. A human opponent is shown their
  creature cards and picks; it keeps ward {2} for as long as it stays.
- **−6** — the opponent you target reveals from the top of their library
  until three creature cards are showing. Those enter under your control and
  the rest go to that player's graveyard.

Each line has kin, and the reader built for her serves them. **Jace, Architect
of Thought**, **Vraska the Unseen**, **Jace, Reality Sculptor**, **Tamiyo,
Inquisitive Student // Tamiyo, Seasoned Scholar** and **Tamiyo Meets the Story
Circle** watch until your next turn. **Curse of Unbinding** and **Visions of
Dread** put an opponent's card onto the battlefield under your control, and
Visions of Dread's flashback costs less by the greatest mana value among your
commanders. **Open the Way**, **Mind Grind**, **The Ring Goes South**,
**Skyserpent Seeker**, **Mirko Vosk, Mind Drinker** and **U.S.S. Voyager, Lone
Wanderer** reveal until a counted number of cards of a kind; Open the Way's X
is capped at the number of players as it is announced, and The Ring Goes South
counts the Ring-bearer the Ring has just made legendary. It is the shared line
that is new: what else these cards print plays as well as it did before, so
both Jaces still refuse their other two abilities.

Fourteen of her kin still refuse the line they share with her, Don't Move,
Garruk, Curse Breaker and Dack Fayden, Helping Hand among them.

## 550 — Partners, companions and the draft

**Two commanders.** A deck may be led by two commanders that both print
**Partner** (Tymna the Weaver and Thrasios, Triton Hero), by two that name
each other with **Partner with** (Pippin, Warden of Isengard and Merry, Warden
of Isengard), by two of the same partner group (**Friends forever**,
**Character select**, **Survivors**, **Father & son**), or by a **Doctor's
companion** beside a Time Lord Doctor (K-9, Mark I and The Tenth Doctor). Each
has its own command-zone entry, its own tax and its own commander damage; the
deck's colour identity is the two together; and each is asked about separately
when it would leave the battlefield. Different partner abilities never pair,
and a pair that may not share the command zone is refused with the reason.
Only the partner line is new: a partner's other abilities play as well as they
did before, and The Tenth Doctor's own two do not play yet.

- **On the home screen** the second picker, which held a Background, now
  reads **Partner** for a commander that takes one and offers the cards that
  may stand beside it. A decklist that names two commanders that pair seats
  both, at your seat and the practice seats.
- **At Brew Night** a partner is offered with **Stand beside**, the deck's
  list tags both commanders, and crowning the partner swaps the two.
- **Partner with** is also its trigger: when the creature enters, the player
  you target may search their library for the named card, reveal it and take
  it.

**Cheaper for the right target.** "This spell costs {N} less to cast if it
targets …" is read on 38 cards — **Price of Fame** at a legendary creature,
**Titanic Brawl**, **Luminous Rebuke**, **Mystical Dispute**, **Animist's
Might**. The price follows the target you name. Savage Stomp's discount is
read too, but its fight does not play yet. Five cards still refuse their
discount: Not of This World, Bitter Downfall, Lullmage's Domination, Brush
Off and Revoke Demise.

**Only during the declare attackers step.** Sixteen spells may be cast only
during the declare attackers step, fourteen of them only by a player who was
attacked in it. **Heavy Fog**, **Deep Wood** and **Assassin's Blade** now
play that way: still true once the attacker has died or left combat, and not
true for a battle you protect. The timing is read on Tears of Rage and Harsh
Justice too, but their effects do not play yet.

**Lines that do nothing here.** A companion's deck condition (**Lurrus of the
Dream-Den**, **Zirda, the Dawnwaker**) never applies, because these games have
no sideboard: the card is an ordinary card of the deck, or leads it.
Draft-only lines on Conspiracy cards (**Canal Dredger**, **Deal Broker**)
never apply either. Both are now counted as the inert lines they are, so those
four cards play in full. A card whose other abilities refused still refuses
them, as the entry triggers of Yorion, Sky Nomad and Gyruda, Doom of Depths
do.

## Every seat

Each mechanic works for the human and the model seats, and the practice AI
uses them by simple policies. Asked by Tasha's −2, it gives the creature card
it values least; using the −2 itself, it aims at the opponent whose least
creature card is worth most, and holds the ability while no opponent has one.
It names itself for its own Partner with trigger and takes the card. It
prices a spell from the target it has chosen before proposing the cast, so it
does not offer a discounted cast it cannot pay for.

## Verification

Focused suites cover the three engine seats and the human's: 72 tests for
cluster 549 and 76 for cluster 550. The browser drive
`scripts/drive-keywords-549-558.mjs` (scenario `keywords-549-558`) plays
eight flows through the table: Tasha cast as a commander from the command
zone and each of her three abilities, Open the Way, K-9 and The Tenth Doctor
cast from their own command-zone controls with separate tax, Pippin finding
Merry, Price of Fame for {1}{B}, and Heavy Fog under attack. Each cluster's
fresh four-seat Practice game finished with zero stalls or validator
refusals. A partner pair was also seated through the real home screen, from a
tagged list and from the picker, and started a match with both commanders in
the command zone. `scripts/drive-rule0.mjs` and `scripts/drive-hangout.mjs`
still play their Brew Night evenings through.

Both clusters were reviewed before they landed by readers set to break them.
Ten faults were confirmed and fixed: nine in the engine and the room, each
with a test that failed before the fix, and one a miscount in a milestone.
Among them were a watch that stopped following Tasha under another
controller, The Ring Goes South counting before the Ring had tempted, and
practice seats proposing discounted casts they could not pay. These notes
were then checked against the engine the same way, and corrected wherever a
card they named still refused a line.

The full suite passes 21,920 tests plus one expected failure across 1,145
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.97.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,901 → 2,902 of 3,000 | 5,738 → 5,741 of 5,888 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 306/310, unchanged | 570/583, unchanged |

Of the three buckets this batch made executable in the top 5,000, one ranks
inside the top 3,000; the top 5,000 goes from 4,641 to 4,644 executable
buckets and from 9,437 of 10,071 to 9,448 of 10,070 served rows. Both families
were measured over the whole pool, and most of their cards rank further down.

Over every Commander-legal card (32,642), executable cards go from 22,285 to
22,366 and served rows from 42,561 of 58,638 to 42,707 of 58,584; 188 cards
gained a served row or became executable. Two cards have one served row fewer,
a row that had been served wrongly and is now refused (Custodi Peacekeeper;
Paliano, the High City); no other card has fewer. Brew Night's engine-run
marks are rebuilt from this report.

Several existing misreadings were corrected on the way:

- "Whenever a creature attacks you or a planeswalker you control" (Revenge of
  Ravens, Search the Premises) never fired: it was read as watching only its
  controller's own creatures, which never attack their controller.
- An attack on a battle counted as an attack on the player who protects it,
  for every "attacks you" trigger.
- Paliano, the High City tapped for any colour, and a line each of Regicide
  and Custodi Peacekeeper was counted as served, though all three read what
  a draft would have noted. They now refuse those lines.

## What it is honest about

- **Tasha's tile at Brew Night still says "Not measured".** The engine-run
  marks cover the Commander-legal pool, and she is outside it. She plays; the
  badge does not know.
- **A plain "whenever a creature attacks you"** still also fires for an
  attack on a planeswalker you control.
- **Merry, Warden of Isengard's** artifact trigger also fires when Merry
  itself enters, though Merry is no artifact.
- **A lone partner commander** at Brew Night: the "outside the brief" search
  is not held to its colours, so a page can come back thin, its off-colour
  cards set aside under a count because the deck refuses them.
- **Going back a version.** A deck saved with two partner commanders seats
  only the first of them in 0.97.0 and earlier; the second is shuffled into
  the library as an ordinary card.

## Remaining scope

Not yet served, among others:
- reveals sized by exiled creatures, by colours or split among opponents
  (Synthetic Destiny, Aurora Awakener, Dack Fayden, Helping Hand);
- "becomes tapped" delivered to a watch that lasts until your next turn
  (Don't Move);
- every line that reads what a draft noted;
- mutate, and the newest sets' keywords;
- controlling another player's turn (Emrakul, the Promised End).

Classifier coverage is an inventory, not proof of arbitrary-deck support.
