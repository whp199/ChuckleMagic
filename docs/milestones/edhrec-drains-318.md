# EDHREC cluster 318 — Counted damage and drains

These parsed but did nothing:
- Sanctum of Stone Fangs and Eriette of the Charmed Apple: "each opponent
  loses X life and you gain X life, where X is the number of Shrines /
  Auras you control" (the X was read for the gain only);
- Tezzeret, Master of the Bridge's +2: "Tezzeret deals X damage to each
  opponent, where X is the number of artifacts you control. You gain X
  life.";
- Volcanic Torrent: "X damage to each creature and planeswalker your
  opponents control, where X is the number of spells you've cast this
  turn";
- Thundering Raiju: "put a +1/+1 counter on target creature you control.
  Then this creature deals X damage to each opponent, where X is the number
  of modified creatures you control other than this creature";
- Raid Bombardment: "Whenever a creature you control with power 2 or less
  attacks, this enchantment deals 1 damage to the player or planeswalker
  that creature is attacking";
- Kambal, Profiteering Mayor: "Whenever one or more tokens you control
  enter, each opponent loses 1 life and you gain 1 life";
- Generous Plunderer: its damage to the defending player for each of their
  artifacts, which worked, now says so when there are none.

**Reads.** One X may size two atoms of a sentence, or of two sentences.
New counts: the spells a player cast this turn, and their modified
creatures (an X counted after the counter placed before it in the same
ability). "Each creature and planeswalker your opponents control" is the
opponents' sweep with their planeswalkers. Damage that names no target
("each opponent") is not one, so a trigger's single real target is asked
for. An attack trigger may name the attacker's power ("with power 2 or
less"), and its damage may go to "the player or planeswalker that creature
is attacking". A token batch's side is read: "tokens you control" fires on
its controller's tokens only, "tokens your opponents control" never on
them, and the token batch no longer also stacks an entry trigger nothing
can resolve (Kambal used to leave two on the stack).

**Validation.** 20 focused tests, most at three engine seats:
- the reads;
- Sanctum of Stone Fangs with two Shrines and Eriette with two Auras each
  draining every opponent for 2;
- Tezzeret's +2 with three artifacts;
- Volcanic Torrent as the third spell killing Hill Giant and Jace Beleren
  and sparing Shivan Dragon and its caster's creature;
- Thundering Raiju counting its modified creatures after its counter, and
  Raid Bombardment hitting only the attacked player;
- Generous Plunderer's two damage for two artifacts, Kambal's drain for
  Raise the Alarm with the stack left empty, and a human's Sanctum.

The browser drive `scripts/drive-keywords-314-318.mjs` adds two flows:
- the human's Volcanic Torrent after Lightning Bolt kills the AI's Grizzly
  Bears and spares its Hill Giant;
- the human's Raise the Alarm with Kambal drains each opponent for 1.

The full suite passes 15,169 tests plus one expected failure across 875 files.
A fresh four-seat Practice game finishes in 146 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,446 to 5,447 served
rows; the supplied corpus goes from 552 to 553 served rows; the fixed top
1,000 and the presets are unchanged. The top 5,000 goes from 4,192 to 4,197
executable buckets and from 8,461 to 8,468 served rows.

Not yet served: Zo-Zu the Punisher's "Whenever a land enters" for any
player's land, Ingenious Artillerist's "one or more artifacts … enter"
batch, Kambal's copies of an opponent's tokens, and Eriette's attack lock.

This is the fifth cluster toward 0.67.0. Arbitrary valid Commander deck
support remains in progress.
