# EDHREC cluster 359 — Hexproof from

"Hexproof from" lines that did nothing, and three that worked wrongly:
- Elenda, Saint of Dusk: "Lifelink, hexproof from instants";
- Volatile Stormdrake: "Flying, hexproof from activated and triggered
  abilities";
- Breaker of Creation: "Hexproof from each color";
- Dragonfire Blade: "Equipped creature gets +2/+2 and has hexproof from
  monocolored." and "Equip {4}. This ability costs {1} less to activate for
  each color of the creature it targets.";
- Commander's Plate: "Equip commander {3}";
- Luxior, Giada's Gift: "Equipped permanent isn't a planeswalker and is a
  creature in addition to its other types." and "Equip planeswalker {1}".

**Reads.** Scryfall lists plain "Hexproof" beside "Hexproof from" for these
cards, so Elenda, Volatile Stormdrake and Breaker of Creation were fully
hexproof. A card that prints only "hexproof from" no longer has hexproof.
Its quality now decides what its controller's opponents can't target it
with: a colour, each colour, monocolored or multicolored sources, a card
type (Elenda's instants), or activated and triggered abilities (Volatile
Stormdrake). An Aura being cast is a spell, so an opponent's Aura can still
enchant the Stormdrake. Dragonfire Blade grants its quality. Its equip
compiled to nothing before, so the Blade could never be attached; it now
asks for its target first and costs {1} less for each colour of that
creature. "Equip commander" targets only a commander. "Equip planeswalker"
targets a planeswalker, which Luxior then makes a creature with +1/+1 for
each counter on it. The coverage report credited every Equipment's "Equip"
line, compiled or not. It now credits one only when it compiles. It also
credits "hexproof from" only for a quality the engine enforces.

**Validation.** 16 focused tests, most at three engine seats:
- the reads, the qualities, and no plain hexproof for the three cards;
- Elenda refusing an opponent's Lightning Bolt but not their Prodigal
  Sorcerer's ability or its controller's own Bolt;
- Volatile Stormdrake refusing an opponent's activated and triggered
  abilities, but not their Lightning Bolt or an Aura they cast;
- Dragonfire Blade's creature refusing a monocolored Lightning Bolt but not
  a multicolored Lightning Helix, also in a targeting session, and its
  equip offered;
- Breaker of Creation refusing a coloured spell but not a colorless
  creature's ability;
- Commander's Plate's commander-only equip, and Luxior on Chandra, Torch of
  Defiance as a 4/4 creature.

The browser drive `scripts/drive-keywords-359-363.mjs` adds two flows:
- the human equips Dragonfire Blade to their Grizzly Bears for {3};
- the human's Lightning Bolt can't target the AI's Elenda, Saint of Dusk,
  and kills the AI's Grizzly Bears instead.

The full suite passes 16,040 tests plus one expected failure across 916 files.
A fresh four-seat Practice game finishes in 136 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,800 to 2,801 executable
buckets and from 5,524 to 5,526 served rows; the supplied corpus goes from 301
to 302 executable buckets and from 556 to 557 served rows; the fixed top 1,000
and the presets are unchanged. The top 5,000 goes from 4,339 to 4,340
executable buckets and from 8,754 to 8,756 served rows.

Not yet served: Skrelv, Defector Mite's "hexproof from that color" for a
chosen colour, and Volatile Stormdrake's control exchange and energy.

This is the first cluster toward 0.76.0. Arbitrary valid Commander deck
support remains in progress.
