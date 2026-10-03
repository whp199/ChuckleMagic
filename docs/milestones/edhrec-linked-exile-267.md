# EDHREC cluster 267 — exile until it leaves, and linked exiles

"Exile target … until this enchantment leaves the battlefield" was read
with the duration inside the target's filter. Banishing Light and
Sheltered by Ghosts therefore exiled for good, and the cards that printed
"up to one" or "another" with the duration did nothing:
- Banishing Light: "… exile target nonland permanent an opponent controls
  until this enchantment leaves the battlefield.";
- Touch the Spirit Realm: "… exile up to one target artifact or creature
  until this enchantment leaves the battlefield.";
- Hostage Taker: "… exile another target creature or artifact until this
  creature leaves the battlefield. You may cast that card for as long as it
  remains exiled, and mana of any type can be spent to cast that spell.";
- Skyclave Apparition: "… exile up to one target nonland, nontoken
  permanent you don't control with mana value 4 or less." and "When this
  creature leaves the battlefield, the exiled card's owner creates an X/X
  blue Illusion creature token, where X is the mana value of the exiled
  card.";
- Oblivion Ring and Journey to Nowhere's older wording: an entry exile,
  then "return the exiled card to the battlefield under its owner's
  control" as it leaves.

**Linked exiles** (`engine/linkedExile.js`). An exile by a permanent
stamps the card with the object that exiled it (CR 607.2a), and the stamp
is shed when the card leaves exile. "The exiled card" is read back off that
stamp, so Skyclave Apparition's Illusion and Oblivion Ring's return find
exactly what their own entry took.

**Until it leaves the battlefield.** The duration is not a trigger
(CR 610.3a). The card returns under its owner's control as soon as the
exiling object is no longer on the battlefield as the same object; a
phased-out object has not left. If that object left before its exile
resolved, nothing is exiled (CR 610.3c).

**Hostage Taker's** controller may cast the hostage for as long as it
stays exiled, with mana of any type; a hostage still exiled when the Taker
leaves goes home.

**Targets.** "With mana value N or less" is now part of the target
vocabulary, and "exile another target …" (Oblivion Ring) is read.
Skyclave Apparition never aims at a token, a land, or a card with mana
value above 4. The filter also binds Abrupt Decay, which until now could
take a permanent of any mana value. The first four-seat game after the
change found the practice seat's instant removal still aiming at the
biggest attacker, filter unread, and the validator refusing it; the
responder now aims only where the spell's own filter allows.

**Validation.** 18 focused tests:
- the reads;
- Banishing Light at three engine seats (exiled, destroyed, returned) and
  gone before its trigger resolves (nothing exiled);
- Touch the Spirit Realm bounced;
- Hostage Taker at three engine seats (the hostage cast with blue mana, or
  sent home);
- Skyclave Apparition at three engine seats with the target given and
  choosing its own, and the targets it may not take;
- Journey to Nowhere's two-trigger return;
- the practice seat holding Abrupt Decay against a 4-drop attacker and
  casting it at a 2-drop.

The browser drive adds three flows:
- Hostage Taker takes the opponent's Grizzly Bears, which go home when the
  player's Murder kills the Taker;
- the player casts the hostage Bears from exile with black mana;
- Skyclave Apparition exiles a Hill Giant, and its owner gets a 4/4
  Illusion when the Apparition dies.

The full suite passes 14,351 tests plus one expected failure across 824
files. A fresh four-seat Practice game finishes in 139 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,691 to 2,693
executable buckets and from 5,292 to 5,296 served rows: Skyclave
Apparition, Touch the Spirit Realm and Hostage Taker. Banishing Light and
Sheltered by Ghosts were already counted as served; their exile is now
correct.

Not yet served: Grasp of Fate's "for each opponent, up to one target"
exiles, Archdruid's Charm, Springheart Nantuko, Opposition Agent, The Soul
Stone, Time Wipe and Shark Typhoon's cycling.

This is the fourth cluster toward 0.57.0. Arbitrary valid Commander deck
support remains in progress.
