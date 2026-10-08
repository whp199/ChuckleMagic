# EDHREC cluster 371 — Activation conditions

Activated abilities whose restriction this engine could not check, so the
abilities did nothing:
- Tectonic Edge: "Activate only if an opponent controls four or more
  lands.";
- Speaker of the Heavens: "Activate only if you have at least 7 life more
  than your starting life total and only as a sorcery.";
- Goro-Goro, Disciple of Ryusei: "Activate only if you control an attacking
  modified creature.";
- Lilypad Village: "Activate only if a Bird, Frog, Otter, or Rat entered the
  battlefield under your control this turn.";
- Bloodsoaked Champion's raid: "Activate only if you attacked this turn.";
- Diamond City: "{T}: Move a shield counter from this land onto target
  creature. Activate only if two or more creatures entered the battlefield
  under your control this turn.";
- Metallurgic Summonings: "{3}{U}{U}, Exile this enchantment: Return all
  instant and sorcery cards from your graveyard to your hand. Activate only if
  you control six or more artifacts.".

**Reads.** Each restriction is checked where every activation is checked,
for the human and every engine seat: the most lands any opponent controls,
life against the controller's starting life total, an attacking creature
with a counter, an Equipment or the controller's Aura on it (CR 700.9), the
attacks and creature entries of this turn under the controller's control
(the entries are read through an engine seat's own view now too). Diamond
City moves one shield counter from itself, if it still has one, onto the
target. Metallurgic Summonings returns every instant and sorcery card.

**Validation.** 21 focused tests at three engine seats, each refused before
its condition and allowed after:
- Tectonic Edge at three opponent lands and at four, destroying a Command
  Tower;
- Speaker of the Heavens at 46 and 47 life, and not outside a main phase;
- Goro-Goro beside an attacking Grizzly Bears without and with a +1/+1
  counter;
- Lilypad Village after a Grizzly Bears and after a Spore Frog entered,
  surveilling two cards into the graveyard;
- Bloodsoaked Champion from its graveyard before and after an attack;
- Diamond City after one and two creature entries, its shield counter moving
  onto a Grizzly Bears;
- Metallurgic Summonings with five and six artifacts, returning a Lightning
  Bolt and an Opt and leaving a Grizzly Bears.

The browser drive `scripts/drive-keywords-369-378.mjs` adds two flows:
- the human's Tectonic Edge destroying the AI's Command Tower while the AI
  controls four lands;
- the human's Speaker of the Heavens making an Angel at 47 life.

The full suite passes 16,266 tests plus one expected failure across 928 files.
A fresh four-seat Practice game finishes in 132 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,377 to 4,379
executable buckets and from 8,842 to 8,849 served rows.

Not yet served: Blitzball's "an opponent was dealt combat damage by a
legendary creature this turn", Jeweled Amulet's noted mana, Mistveil Plains's
graveyard card to the bottom of the library, and Sundial of the Infinite.

This is the third of ten clusters toward 0.78.0. Arbitrary valid Commander
deck support remains in progress.
