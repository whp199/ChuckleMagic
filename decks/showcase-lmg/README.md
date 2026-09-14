# /lmg/ — four models, four Commander decks

Four 100-card Commander lists built for the requested cutthroat character showcase,
using the current ChuckleMagic checkout (0.15.1 plus development work through
cluster 56). The Glimmer twins share one planeswalker character and one seat.
Their deck uses **Adrix and Nev, Twincasters**, a single commander card; no Partner
support is required.

These are powerful, thematic starting lists with tutors, efficient mana and real
finishers. They have not been balanced through repeated games with the four models,
and are not a claim of tournament cEDH performance. Paper-card cost was not a
constraint. The deck names below are suggestions for the showcase.

| Character / model | Deck / commander | Plan | Cards / starting lands | Classified ability rows |
|---|---|---|---|---|
| Gemma-chan / Gemma 4 31B | **Draw, Idiot** — Nekusar, the Mindrazer (UBR) | Draw punishment, wheels, poison | 100 / 36 | 138/138 |
| Capybara / Qwen 3.8 27B | **The Hot Spring Is Closed** — Selvala, Heart of the Wilds (G) | Explosive creature mana, huge attacks, Staff finish | 100 / 35 | 126/126 |
| Glimmer twins / Muse Glimmer | **Twice the Trouble** — Adrix and Nev, Twincasters (GU) | Token multiplication, copies, overwhelming combat | 100 / 35 | 134/134 |
| Suggested: Nemotron / Nemotron 3.5 Lightning 30B-A3B | **Calculated Scrap** — Osgir, the Reconstructor (RW) | Artifact reconstruction, mana engines, giant constructs | 100 / 34 | 147/147 |

Growing Rites of Itlimoc starts as an enchantment; its back face is not counted
among the twins' 35 starting lands. Commander cards are included in each total.

## Decklists

Paste an entire file into the corresponding deck slot. Comment headings are
accepted by the importer. Select the listed commander explicitly: each list
contains other legendary creatures that may also appear in the picker.

- [Gemma-chan — Nekusar](gemma-nekusar.txt)
- [Capybara — Selvala](capybara-selvala.txt)
- [Glimmer twins — Adrix and Nev](glimmer-adrix-nev.txt)
- [Nemotron — Osgir](nemotron-osgir.txt)

## Why these pairings work

### Gemma-chan: apparently generous, immediately vindictive

Nekusar turns “have some cards” into a threat. Wheel of Fortune, Windfall,
Reforge the Soul and Jace's Archivist feed Nekusar, Underworld Dreams,
Sheoldred, Psychosis Crawler and the discard punishers. The persona gets clear
moments to gloat when the table realizes the extra cards hurt.

Keep colored mana plus acceleration and a draw/punishment engine. Prioritize
protecting an engine and then wheeling; an unprotected five-mana commander is
an obvious target. Wheel effects also refill opponents, so avoid firing them
without a payoff unless the hand needs rescuing.

**Nasty line:** enchant Nekusar with Phyresis. A seven-card wheel then produces
seven poison counters for each opponent from Nekusar's damage alone. Seven is
not lethal from zero; another three poisoned draws finish a player. The other
punishers still apply their own printed damage/life-loss effects. Chandra's
Ignition can add another burst from an infected Nekusar.

Niv-Mizzet, Parun plus Curiosity offers a repeating draw/damage chain. It is
bounded by the remaining library and the optional draw decisions: do not assume
it kills three fresh 40-life opponents by itself. Exsanguinate is a separate
large-mana finisher.

Voice cue: smug generosity, theatrical teasing, and offended disbelief when the
table removes her commander. Her strategic aim is still to win.

### Capybara: relaxed manner, alarming mana production

Selvala gives the calmest character the biggest sudden power swing. Mana elves
and land enchantments lead into high-power creatures, Selvala converts their
power to mana, and untappers allow a second burst. Gigantosaurus and Ghalta make
the scale of that mana production easy for viewers to understand.

Keep two or three lands, an early mana source and a way to develop beyond Selvala.
Preserve green mana for her activation. Haste from equipment or Surrak and
Goreclaw makes newly deployed engines and threats matter immediately.

**Finishers:** Craterhoof Behemoth, Pathbreaker Ibex and End-Raze Forerunners;
Walking Ballista is the mana outlet. Selvala plus Staff of Domination becomes a
repeatable mana engine when Selvala produces at least six mana per activation:
one green pays Selvala, three mana and tapping Staff untap her, and one mana
untaps Staff. Producing five merely breaks even on that cycle. Seedborn Muse
adds value on opponents' turns without requiring a combo.

The normal draw engines can trigger Gemma's punishers. Removing those engines
may be better than drawing another dozen cards into them.

Voice cue: short, unhurried observations; treats a lethal board as a minor
interruption to a pleasant afternoon.

### Glimmer twins: everything comes in pairs

Adrix and Nev make the sibling theme visible on the board. Parallel Lives and
Doubling Season add more multiplication; Avenger of Zendikar, Scute Swarm,
Rampaging Baloths, Hornet Queen and Deep Forest Hermit supply material. Koma, Esix and Myr Battlesphere supply a stronger upper end and additional
token material.

Keep lands, ramp and a token producer. Doublers need something to double; do not
keep a hand full of multipliers and no engine. Skullclamp, Idol of Oblivion and
the creature draw engines help recover after removal. Craterhoof, Overwhelming
Stampede, Beastmaster Ascension and Overrun turn the board into a finish.

This is the most combat-oriented seat. It has counterspells to stop a faster
combo or protect a decisive turn, but should not spend them on every threat.

Voice cue: two recognizable voices in one character profile. One proposes the
play; the other completes or disputes the thought. They share one hand, one
board, one objective and one game action at a time.

### Nemotron: the deadpan machine

My first choice for the fourth model is **NVIDIA Nemotron 3.5 Lightning
30B-A3B**, played as a literal-minded robot accountant. NVIDIA's model card
identifies a 30B total / 3B active hybrid MoE model and configurable reasoning.
That gives the lineup a fourth model family in a similar total-parameter class;
it does not establish equal strength or equal inference cost. The character
suggestion is creative direction, not a tested claim about its roleplay quality.
[Official model card](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-BF16).

A smaller alternative is **Ministral 3 14B Instruct**, as an imperious artificer
who calls the others uncultured. Use the same Osgir deck. This would be an
intentional smaller-model challenger.
[Official model card](https://huggingface.co/mistralai/Ministral-3-14B-Instruct-2512).

Osgir turns one useful artifact into two. Reconstruct Sol Ring, Thran Dynamo or
Gilded Lotus for mana; use Myr Battlesphere, Triplicate Titan, Bronze Guardian
and Portal to Phyrexia to take over the board. Goblin Engineer and Daretti help
stock the graveyard. Battlemage's Bracers and Thousand-Year Elixir improve Osgir's
output.

Keep lands, cheap mana and a way to draw/discard or develop an artifact engine.
Sacrifice artifacts for a reason, rather than consuming the mana base for
irrelevant +2/+0 boosts. Reconstruction still costs the exiled card's mana value.

**Finish:** Basalt Monolith plus Forsaken Monument produces four colorless mana
per tap and costs three to untap. Walking Ballista spends the resulting mana;
large artifacts and Bosh offer other routes. An Osgir token copy of a Walking
Ballista or Hangarback Walker does not inherit the original's counters and may
die immediately without an external toughness bonus. Copies of legendary
artifacts also remain subject to the legend rule.

Voice cue: terse calculations, dry corrections and absurdly formal descriptions
of spectacular violence against the board.

## Support and validation

Every name resolves. All four lists pass count, singleton, color-identity and
Scryfall Commander-legality checks. No selected card appears on the official
Commander ban list checked on September 14, 2026.
[Wizards' banned list](https://magic.wizards.com/en/banned-restricted-list).

The repository's current execution audit reports **349/349 card entries
executable and 545/545 ability/access rows served**, summed across the four
decks' distinct-card lists. Shared cards are counted in each deck. This is a
static classifier result, not proof of every printed clause or interaction.
The per-card summary is in [audit.json](audit.json).

Six existing engine test files passed **133 tests** at this checkpoint:
`edhrec-selvala`, `precon-osgir`, `precon-copy-triggers`, `b1-replacements`
(the token doublers), `edhrec-opponent-draw` and `edhrec-infect`, under
`src/engine/__tests__/`.
An additional temporary check passed **24 tests** using the actual proposed
cards: Wheel of Fortune with Nekusar, the same wheel with Phyresis, Spore Swarm
with Adrix and Nev, and Nekusar's extra draw, each from all four seats. Three
consecutive net-positive cycles of Selvala/Staff and Basalt/Monument also passed
from every seat. That check reads its cards from a scratch file and is not
committed. Curiosity's optional draw is now covered by a committed test
(`edhrec-attached-may-gate.test.js`, 16 tests: the trigger stacks on the
enchanted creature's damage and an AI seat draws at the rung; a human seat is
asked; damage to a creature or planeswalker does not fire it). The full
Niv-Mizzet loop, complete combo kills and a model's ability to execute
repeated actions remain unverified.

Five four-seat Practice games were played while the lists were built, every
seat driven by the built-in practice actor (no model calls). Durations are
taken from each game's debug capture; the driver's own clock, which includes
seating the pod, reads about fifteen seconds longer.

1. The first stalled: Nature's Claim was illegally aimed at an ordinary
   attacking creature by the response policy. Nature's Claim was replaced by
   Song of the Dryads, and Krosan Grip, which used the same exposed
   response-selection path, by Acidic Slime and a second Song of the Dryads.
   This adjusts the lists; it does not fix the engine's general
   response-policy bug.
2. The second reached GAME OVER in 86 seconds (Selvala's seat won) with no
   stalls or validator refusals. Its capture exposed an enactor fallback when
   Second Harvest was cast with no tokens; Myr Battlesphere took its slot.
3. The third reached GAME OVER in 142 seconds (Osgir's seat won). Smothering
   Tithe's pay-or-Treasure decision fell to the enactor 35 times; Solemn
   Simulacrum took its slot.
4. The fourth reached GAME OVER in 98 seconds (Nekusar's seat won). Curiosity's
   "you may draw a card" fell to the enactor five times and drew nothing: the
   may-gate rung re-matched the trigger with two subject framings, neither
   carrying the enchanted creature's id. The rung now tries the real subject,
   and the damage matcher reads the damaged party for "deals damage to a
   player / an opponent / you" triggers, so the Aura no longer fires on damage
   to a creature. The committed test above and
   `scripts/drive-attached-may-gate.mjs`, which plays the trigger through the
   live table for an AI seat (it draws at the rung) and for the human seat
   (the may-gate prompt asks, and accepting draws), cover both changes.
5. With the final lists and that fix, the fifth game reached GAME OVER in
   round 15 after 118 seconds: Nekusar's seat won on life, the twins' seat left
   first, then Osgir's, and Selvala's seat was the last opponent standing.
   Zero stalls, zero validator refusals, zero enactor fallbacks over a
   1,267-line log, and every pod criterion of `scripts/drive-aivai.mjs` held.
   Curiosity was not cast in that game.

Five games are a smoke test of engine flow, not a balance result: the same
seat order was used every time and the practice actor is not a language
model.

To repeat the static audit from the repository root (it rewrites
[audit.json](audit.json) and leaves the raw coverage report in `tmp/`):

```sh
node scripts/showcase-audit.mjs
```

## Recording the showcase

Use four seats at 40 life with rules enforcement enabled and an AI in the player
seat. Assign a separate model to each seat. Import or write the four character
profiles; the twins are one profile. The commanders are deck choices, independent
of the planeswalker character portraits.

Do a short rehearsal with the actual endpoints before recording. Practice checks
engine flow, while the chosen models may differ in target choices, optional
abilities, combo execution and table talk. Save the debug capture for that
rehearsal. No paid model calls or actual-model matchup were run while preparing
these lists.

For a character showcase, keep each character's deck. For any claim about which
model plays better, rotate decks and starting seats over several games: this
lineup intentionally gives the characters different strategic jobs. The selected
lists have not yet established an even win-rate distribution.

## What the first faceoff exposed

The first four-model game (Gemma 4, Qwen 3.8, Muse Glimmer and Nemotron 3.5
Lightning through OpenRouter) left two seats without a turn-1 land. Its
capture split the blame. On the engine's side, since fixed: a reply cut off
before its actions was read as a pass (verbose models spent their output on
the rules audit, and no output cap was set), a `faceIndex` on a single-faced
land was refused as "not a land", and replies from abandoned games landed in
the next one as failures. On the models' side, refused correctly: Glimmer
named Simic Signet in its land drop, and both Glimmer and Nemotron tried to
play a land during the declare-attackers step after their main phase had
passed. Expect the smaller or slower models to lose an occasional land drop
to the second kind of miss; the game log's `[Validator]` lines say which.
