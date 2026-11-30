# EDHREC cluster 552 — Sneak, web-slinging, beam me up and teamwork

The newest sets' casting keywords, measured over every Commander-legal
card: 67 cards whose dead rows were one of four keywords and what the
spells read of them. Three are alternative costs that also return a
creature its caster controls to its owner's hand; the fourth taps
creatures as an additional cost.

- "Sneak {cost}" — 26 of the 27 cards that print it or grant it: Splinter's
  Technique, Raphael, the Nightwatcher, Shredder's Technique, Shark
  Shredder, Killer Clone, Dark Leo & Shredder.
- "Teamwork N" and "if this spell was cast using teamwork" — the keyword on
  all 17 cards that print it, and what it buys on 11 of the 18 cards: HULK
  SMASH!, We Say Thee Nay!, Earth's Mightiest Heroes, Go Nuts!, Murdock's
  Crusade.
- "Web-slinging {cost}" — all 11 cards: Spider-Sense, Spider-Man, Brooklyn
  Visionary, Peter Parker // Amazing Spider-Man, Silk, Web Weaver,
  Spider-Man India.
- "Beam me up {cost}" — all 11 cards: Federation Resupply, Final Frontier,
  Open Communications, Scotty, Miracle Worker, There's Coffee in that
  Nebula.

**Reads.** Sneak is an alternative cost and its own timing permission: in
its caster's declare blockers step, once blockers are declared, a card in
hand — a sorcery or a creature as much as an instant — may be cast for its
sneak cost by also returning an unblocked attacking creature its caster
controls to hand. The return is chosen with the spell's other costs, like a
kicker's; a blocked attacker is not offered. A permanent spell cast this
way enters tapped and attacking whom the returned creature attacked,
unblocked (ninjutsu's entry). "If his sneak cost was paid" (Leonardo,
Leader in Blue's entry pump) and "If this spell's sneak cost was paid, they
enter tapped and attacking" (The Last Ronin's Technique's tokens) read the
cast. A card the step allows no other way is cast by sneak without asking
which; an instant asks sneak or its mana cost. An
engine seat sneaks in its own declare blockers step, returning its least
valuable unblocked attacker — never its commander, a token only at 1
power — a creature when it hits harder or has a combat-damage trigger, an
instant or sorcery when it aims at nothing.

**Reads.** Teamwork N is an optional additional cost announced before the
spell's modes and targets: the human is asked whether to use it, then taps
any untapped creatures they control whose total power is N or more (the
picker refuses less). A spell cast using teamwork reads it: "Choose one. If
this spell was cast using teamwork, choose both instead." chooses both
(HULK SMASH!'s bite is now a mode the modal rung takes), "If this spell was
cast using teamwork, that creature also gains trample" and "Also put a
+1/+1 counter on that creature if …" add their rider, "… it deals 4 damage
to that creature instead" (Helicarrier Strike), "… unless its controller
pays {4} instead …" (We Say Thee Nay!) and "… put any number of creature
cards from among them onto the battlefield instead" (Earth's Mightiest
Heroes) have the text they write, and Timeline Inquiry discards only
without it. An engine seat pays teamwork whenever it can, tapping the
fewest creatures it needs least: summoning-sick ones first, then the least
power.

**Reads.** Web-slinging is an alternative cost cast whenever the spell
could be: its cost, and a tapped creature its caster controls returned to
its owner's hand (an untapped one is not offered). Scarlet Spider, Ben
Reilly cast this way enters with +1/+1 counters equal to the returned
creature's mana value, Spiders-Man, Heroic Horde's entry fires only when it
was, and Amazing Spider-Man gives each legendary spell of one or more
colors its controller casts web-slinging {G}{W}{U} (the cheaper when it
has its own). An engine seat casts for the web-slinging cost when it is
the cheaper cast, returning its cheapest nontoken tapped creature, and
counters with Spider-Sense for {U}. A sneaked or web-slung permanent that
leaves the battlefield is a new object (CR 400.7): it keeps neither stamp
nor the returned creature's record, and its next cast asks again.

**Reads.** Beam me up is a route from the graveyard, flashback's shape: the
printed cost, a creature its caster controls returned to its owner's hand,
the spell exiled as it leaves the stack, a sorcery at sorcery speed. During
its controller's main phase Scotty, Miracle Worker gives each instant and
sorcery card in their graveyard beam me up at its mana cost, returning a
creature other than Scotty. Beside a sacrifice the spell asks for itself
(Deadly Dispute under Scotty) the two are separate choices in printed
order: the human is asked for the sacrifice, then the return; an engine
seat sacrifices its least valuable permanent, never Scotty while another
will do, and returns the cheapest of the rest. A search for "a basic land
card or Planet card" (Final Frontier) takes either — it no longer stops at
the basic land — and "an Aura, Equipment, or Spacecraft card" (Federation
Resupply) is read.

**Validation.** 47 focused tests at the three engine seats and the human's:
- each keyword line read, and the riders read both ways: Leonardo's pump,
  the Ronin's attacking tokens, the teamwork modals choosing one or two,
  We Say Thee Nay!'s {2} and {4}, Helicarrier Strike's 2 and 4, Timeline
  Inquiry's discard;
- sneak only in the caster's declare blockers step, blocks made, an
  unblocked attacker to return; another seat's step, a blocked attacker
  and a cast in a main phase are refused;
- an engine seat sneaks Splinter's Technique over its Grizzly Bears and
  Raphael over its 1-power Elves (he enters attacking the Elves' player),
  and keeps Raphael against an equal Bears;
- teamwork taps the fewest creatures the seat needs least; too little
  power is refused; Go Nuts! is cast with both modes at every engine seat,
  HULK SMASH! destroys a Bonesplitter and bites a Hill Giant, We Say Thee
  Nay! counters a Divination whose controller cannot pay {4};
- web-slinging returns only a tapped creature, the cheapest and never a
  commander; Spider-Man, Brooklyn Visionary is web-slung and finds its
  land, Spider-Sense counters for {U}, Scarlet Spider over a Craw Wurm
  enters with six counters, Spiders-Man's entry fires only web-slung, and
  Amazing Spider-Man's grant reaches Raphael and not a nonlegendary card;
- Open Communications and Divination (under Scotty) are cast from the
  graveyard at every engine seat and exiled; Scotty is never the creature
  returned; the human beams up Boarding Action returning the creature they
  pick; no creature means no route; Deadly Dispute under Scotty sacrifices
  and returns the creatures named, in that order, at the human's seat and
  every engine seat's;
- a sneaked Raphael returned to hand and a web-slung Scarlet Spider bounced
  are cast again for their mana cost, with no return and no old counters,
  even from a card that kept a stale stamp.

On the 67 cards of the family, executable cards go from 20 to 49, cards
with every row served from 0 to 45, and rows served from 46 of 160 to 62 of
85 (a keyword line the cast now charges is no longer a row).

The browser drive `scripts/drive-keywords-549-558.mjs` (scenario
`keywords-549-558`) adds four flows: with only {U} open against AI's
Divination, the human is offered Spider-Sense's web-slinging, takes it and
returns their tapped Grizzly Bears (the untapped Craw Wurm is not
offered); in their declare blockers step, AI's Hill Giant blocking their
Craw Wurm, they cast the sorcery Splinter's Technique by sneak, return the
unblocked Bears (the Wurm is not offered) and tutor a Lightning Bolt; asked
whether to cast Go Nuts! using teamwork, they tap the Bears and a Hill
Giant (the Bears alone are refused), choose both modes and the Wurm fights
AI's Giant; and they cast Open Communications from their graveyard by beam
me up, return the Craw Wurm they pick, draw, and the spell is exiled.

HULK SMASH!'s bite mode and the "<kind> card or <kind> card" searches are read
beyond this family, the second kind added to the search vocabulary (Cave,
Desert, Planet, Spacecraft, Town); a kind it does not know leaves the older
reading. Two of the 5,000 most played stay served and now find what they
print, where they found only a basic land before: Scampering Surveyor's "a
basic land card or Cave card" and Starfield Shepherd's "a basic Plains card or
a creature card with mana value 1 or less", the cap the creature's alone; so
does Open the Gates, and the searches of Dance of the Tumbleweeds and Prishe's
Wanderings read so too, though both cards still refuse other lines. Over all
432 cached cards that search a library, none reads less than before. New
Generation's Technique, a sneak card outside the family list, is served too.
An older test counted the table's inline choice overlays: there are twelve
now, with teamwork's.

Still refused: Ninja Teen's level 3 (creature cards in a graveyard given
sneak and cast from there — a graveyard route in the declare blockers step
the engine does not have); Turncoat Kunoichi's "instead exile the chosen
creature" when its sneak cost was paid; Agent Maria Hill's "becomes tapped
to pay a teamwork cost" and Quantum Reduction's flash while cast using
teamwork; Cruel Alliance and Too Evil to Stay Dead, whose teamwork sentence
names another target; Crossover Collaboration's Treasure beside its
exile-and-play; Atlantis Attacks' and Heroic Teamwork's own effects; and
the lines of Spider-Man India, Spider-UK, Arachne, There's Coffee in that
Nebula, Pure Energy and Pattern Buffer Preservation that are not the
keyword. Sneak and web-slinging are offered from the hand only, not for a
commander in the command zone. An engine seat does not sneak a spell that
needs a target.

The full suite passes 22,029 tests plus one expected failure across 1,148
files. A fresh four-seat Practice game finishes in 172 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,902 to 2,903 executable
buckets (Spider-Sense, Splinter's Technique, Raphael, the Nightwatcher,
Spider-Man, Brooklyn Visionary); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 4,645 to 4,646
executable buckets and from 9,449 to 9,449 served rows.

This is the second of eight clusters toward 0.99.0. Arbitrary valid Commander
deck support remains in progress.
