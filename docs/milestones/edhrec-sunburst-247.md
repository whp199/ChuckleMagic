# EDHREC cluster 247 — sunburst

Sixteen Commander-legal artifacts print sunburst: "This creature enters
with a +1/+1 counter on it for each color of mana spent to cast it", or a
charge counter for a noncreature artifact. Arcbound Wanderer's
"Modular—Sunburst" sizes its modular counters the same way. The keyword
line was not read, and the entry seeder misread the reminder text: the
article "a" in "enters with a +1/+1 counter" counted as one counter. So
every sunburst permanent entered with exactly one counter, however it was
cast and even when it was put onto the battlefield without being cast.

- **The colors spent.** The cast paths stamp the spell with the number of
  colors its payment spent (white through green). That counts mana from
  the floating pool and from each tapped source, less what was left
  floating. Colorless mana is no color, and a creature tapped for convoke
  or improvise spends no mana.
- **The counters.** The seeder reads the stamp for a cast entry only. The
  reminder text names the counter, and the stamp is gone once it is spent.
  An Etched Oracle paid with green, blue, red and a colorless mana enters
  with three +1/+1 counters, a Pentad Prism paid with two colorless enters
  with none, and a Suntouched Myr put onto the battlefield enters with
  none.
- **Arcbound Wanderer** reads "Modular—Sunburst" as modular's death trigger.

The cards' own lines now run:
- Clearwater Goblet gains life equal to its charge counters each upkeep;
- Opaline Bracers gives its creature +X/+X for its own charge counters;
- Suncrusher returns itself to its owner's hand ("Return this creature to
  its owner's hand" is read for any permanent's ability);
- Heliophial deals damage equal to its charge counters, as it was when
  sacrificed;
- Lunar Avenger gains its controller's choice of flying, first strike or
  haste. An activated ability may now carry a choice made as it resolves,
  as a trigger already could.

The same reminder wording is converge's (Crystalline Crawler, in the top
3,000): its counters now follow the colors spent too, where every cast used
to give one.

**Validation.** 8 focused tests:
- the color count and the compiled lines;
- Etched Oracle at three engine seats;
- tapped lands, colorless mana and a non-cast entry;
- Arcbound Wanderer and Clearwater Goblet;
- Opaline Bracers, Suncrusher and Heliophial;
- Lunar Avenger's choice.

The browser drive casts Etched Oracle with a Forest, an Island, a Mountain
and a Plains, and it enters with four +1/+1 counters. The full suite passes
14,110 tests plus one expected failure across 804 files. A fresh four-seat
Practice game finishes in 215 seconds with zero stalls or validator
refusals.

Coverage has no regressions. The report's entry-counter probe now hands
the card a cast's colors, as it hands a kicker or an X. In the top 3,000 the
served rows go from 5,265 to 5,266 of 5,911 (Encroaching Dragonstorm's
return to hand). Measured on the 16 sunburst cards, 15 execute (9 before);
with the keyword lines read as casting facts, the served rows went from 11
of 33 to 17 of 18.

Not yet served: Spinal Parasite's "Remove a counter from target permanent".
The payment solver does not yet prefer more colors for a sunburst spell,
so a player who wants the most counters floats the colors first.

This is the fourth cluster toward 0.53.0. Arbitrary valid Commander deck
support remains in progress.
