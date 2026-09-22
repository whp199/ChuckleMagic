# EDHREC cluster 117 — the token-copy vocabulary

The first cluster past the fixed top 1,000. `coverage-report.mjs --top 3000
--dead-rows <file>` (the `--top` cap is now 5,000; `--dead-rows` writes every
unserved clause with its full text) surveyed the live top 3,000: 2,202 of
3,000 cards and 4,352 of 5,971 rows executable, with a long tail of
mechanisms. Clustered by clause, token copies with riders were the largest
shared family, so they came first.

**The copy sentence.** "Create a token that's a copy of target …" now reads a
count ("create five tokens that are copies", Orthion), "another" (the source
is not a legal target: Orthion, Jaxis, Extravagant Replication),
"nonlegendary" (Kiki-Jiki; `legalForFilter` learned the word, so a legendary
creature is refused on every surface — the human's picker says why), and the
types "artifact or creature" (Molten Duplication, Three Steps Ahead's spree
mode) and "nonland permanent" (Extravagant Replication).

**The "except …" riders** (`copyExceptionsOf`, copiable values of the token,
CR 707.9b): "it has haste" and "the token has … and it isn't legendary" (the
forms The Fire Crystal and Helm printed first); "it isn't legendary"
(Quantum Misalignment, and Miirym's copy of the entering Dragon);
"it's an artifact in addition to its other types" (Molten Duplication); a
quoted ability (Electroduplicate's "At the beginning of the end step,
sacrifice this token.", which is then the token's own trigger); and The Jolly
Balloon Man's overlay — a 1/1 red Balloon with flying and haste. A rider
outside the vocabulary refuses the sentence.

**The riders after it.** "It gains haste." / "They gain haste." (Orthion),
"It gains haste until end of turn." (Molten Duplication — the sentence that
means the target or the trigger's subject elsewhere, folded onto the token
only when a token was just made) and `It gains haste and "When this token
dies, draw a card."` (Jaxis; the sentence splitter now also ends a sentence at
a closing quote). A bare pronoun rider with no token before it stays unparsed.
A quoted ability is written onto a token or a clone only when its effect
parses with nothing left over (`quotedAbilityServed`) — dead text on a
permanent is a card that silently does less, which is what the Callidus
Assassin pin already asked of clones.

**The clones.** "any nonland permanent" (Clever Impersonator: the copy choice
offers artifacts, enchantments and planeswalkers, never lands), added types of
more than one word (Glasspool Mimic's Shapeshifter Rogue), and a quoted ability
(Phantasmal Image's sacrifice when it becomes a target — a trigger the engine
already serves).

Fifteen tests (`src/engine/__tests__/edhrec-token-copies.test.js`, fixture
`edhrec-token-copies.json`; fourteen fail on the previous source): the targets
(Kiki-Jiki's nonlegendary refusal from the engine seat's validator too,
"another", "nonland permanent", Molten Duplication's artifact-or-creature),
each copy and its riders, the end-step sacrifices (Electroduplicate's through
the token's own trigger), Jaxis's draw when the copy dies, Miirym's copy of
another nontoken Dragon (not of herself), Extravagant Replication's upkeep
copy, the three clones, and the rider guards. Three Steps Ahead's spree was
checked end to end: its counter and copy modes resolve together for their
two costs.

Driven in the browser through the real controls (`scripts/drive-token-copies.mjs`,
`scenarios/token-copies.json`), four scenes, three runs: the human activates
Kiki-Jiki (the legendary Orthion is refused with the reason, Grizzly Bears is
copied with haste, the copy is sacrificed when the end step begins); casts
Molten Duplication (an artifact copy with haste); casts Clever Impersonator and
picks an opponent's Sol Ring from the copy choice (no land offered); an engine
seat activates Orthion's five-copy ability.

Audits: the fixed top 1,000, the seven presets and the supplied corpus are
unchanged (973 / 1,772 of 1,825 / 41; corpus 289/310, 521/586) with no
regressions; the live top 3,000 gains 13 cards and 15 rows (2,215/3,000,
4,367/5,971): Kiki-Jiki, Molten Duplication, Quantum Misalignment,
Electroduplicate, Orthion (both abilities), Jaxis's activation, The Jolly
Balloon Man, Miirym, Extravagant Replication, Three Steps Ahead, Clever
Impersonator, Glasspool Mimic, Phantasmal Image. Left in the family:
Twinflame (any number of targets and its strive cost), Jaxis's blitz, the
copy-becoming effects (Mirage Mirror, Silent Hallcreeper), Rionya's X,
Kambal's per-token copies, Mimic Vat.
