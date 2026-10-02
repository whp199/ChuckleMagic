# EDHREC cluster 249 — explore

Fifty-three Commander-legal cards explore: "Reveal the top card of your
library. Put that card into your hand if it's a land. Otherwise, put a
+1/+1 counter on this creature, then put the card back or put it into your
graveyard." Twelve make Map tokens ("{1}, {T}, Sacrifice this token: Target
creature you control explores. Activate only as a sorcery."), most of them
also on the explore list. Before this cluster, six explore cards and one
Map card counted as working.

**Explore.** One explore is now one engine step. The top card is revealed.
A land goes to the hand; otherwise the creature gets a +1/+1 counter, if it
is still on the battlefield, and its controller chooses where the revealed
card goes. A human is asked by name ("Explore: choose "Grizzly Bears" to put
it into your graveyard, or nothing to leave it on top."). An engine seat
keeps a card it could cast soon (mana value at most its lands plus one) and
puts the rest into the graveyard. Anything the same effect does after the
explore waits for that answer, so Jadelight Ranger's second explore reveals
the card the first one left.

The printed forms read:
- "it explores" and "this creature explores", with "then it explores
  again", "X times" (Jadelight Spelunker's X) and "two times";
- "<its name> explores";
- "target creature you control explores" (a Map token, Enter the Unknown);
- "each Merfolk creature you control explores" (Hakbal of the Surging
  Soul).

Two replacements are read: Topography Tracker doubles each explore, and
Twists and Turns puts a scry 1 before each. "Whenever a creature you
control explores" triggers (Wildgrowth Walker), with the "a land card" and
"a nonland card" forms (Nicanzil, Current Conductor). The Map token is a
predefined token, so every card that makes one makes the same artifact.

Also read for these cards: Merfolk Cave-Diver's "gets +1/+0 until end of
turn and can't be blocked this turn".

**Validation.** 7 focused tests:
- every printed form and the Map token read;
- a land and two nonland explores at three engine seats;
- Jadelight Ranger cast with Wildgrowth Walker out, and Topography
  Tracker's doubling;
- a human's choice both ways;
- a Map token used on a Siren, Hakbal's Merfolk, and Nicanzil's count.

The browser drive casts Cenote Scout, reveals Grizzly Bears, and puts it
into the graveyard from the Explore choice; the Scout gets its counter.
The full suite passes 14,130 tests plus one expected failure across 806
files. A fresh four-seat Practice game finishes in 163 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,674 to 2,675
executable buckets (Get Lost, whose Map tokens now work) and from 5,267 to
5,268 of 5,910 served rows. Measured on their own:
- 47 of the 53 explore cards execute (6 before), with 77 of 91 rows served
  (30 before);
- 8 of the 12 Map cards execute (1 before), with 17 of 23 rows served (8
  before).

Not yet served: Worldwalker Helm's extra Map token and its token copy,
Storm Fleet Negotiator's parley reveal, Brackish Blunder's "if it was
tapped", Deadeye Tracker's two-card graveyard exile, Francisco's "can't
block", and the craft side of Lodestone Needle.

This is the first cluster toward 0.54.0. Arbitrary valid Commander deck
support remains in progress.
