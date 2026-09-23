# EDHREC cluster 132 — the stax statics (locks and cast limits)

The permanents that stop other players from activating or casting, printed
across the top 3,000 and read by nothing: Cursed Totem, Null Rod, Collector
Ouphe, Stony Silence, Damping Matrix, Linvala, Keeper of Silence, Karn, the
Great Creator, The Immortal Sun, Pithing Needle, Sorcerous Spyglass, Archon of
Emeria, Rule of Law, Deafening Silence, Ethersworn Canonist, Teferi, Time
Raveler and Void Winnower. The attack and block limits (Silent Arbiter,
Crawlspace, Moat and their kin) are the second half of the cluster.

## Activation locks

`engine/namedActivations.js` reads the type locks beside Phyrexian Revoker's
named one: "Activated abilities of creatures can't be activated." (Cursed
Totem), of artifacts (Null Rod, Collector Ouphe, Stony Silence), of artifacts
and creatures "unless they're mana abilities" (Damping Matrix), of artifacts,
creatures and planeswalkers (Clarion Conqueror), of the ones "your opponents
control" (Linvala, Keeper of Silence; Karn, the Great Creator), and "Players
can't activate planeswalkers' loyalty abilities." (The Immortal Sun). The
statics scan stamps each lock on the battlefield permanents it covers, after
every type change, so an animated land or a crewed Vehicle is locked as the
creature it is, and a creature card's cycling or ninjutsu from the hand stays
legal (CR 109.2).

Every activation surface asks the one reader with the ability in hand: the
human's card menu and activation, the mana solver and every tap, equip and
crew, the engine seat's validator and executor, the practice seat, the
response windows and the model's ability list. A lock that spares mana
abilities (Damping Matrix; Pithing Needle's "unless they're mana abilities")
refuses only the other activations: Mind Stone still taps for {C} and its draw
is refused. Mana floated before a lock arrived is still spent.

Grand Abolisher's ability half moved onto the same stamp: on its controller's
turn an opponent's Llanowar Elves makes no mana (the old check missed mana
abilities), and a creature card's cycling from the hand is no longer refused.

Pithing Needle may name a land, and Sorcerous Spyglass is served without its
look at a hand; the engine seat's naming skips cards with only mana abilities.
The Immortal Sun's "draw an additional card" is served too.

## Cast limits

`engine/castLimitShape.js` reads the count limits — "Each player can't cast
more than one spell each turn." (Archon of Emeria, Rule of Law), "…one
noncreature spell…" (Deafening Silence), "Each player who has cast a
nonartifact spell this turn can't cast additional nonartifact spells."
(Ethersworn Canonist; the turn's spell count now counts artifact spells) — and
bind every seat, their controller's too. Teferi, Time Raveler's opponents cast
only in their own main phase with an empty stack (a cascade during a
resolution included). Void Winnower's opponents can't cast a spell with an even
mana value; an X spell is judged again once X is chosen, at every seat's
commit, and the practice seat steps its X down to an odd value. Every cast
site, the response windows (which also now honour Silence, Kutzil and
Drannith), the model's prompt and the practice seat's mana holding read them;
under a one-spell limit the practice seat casts its biggest spell.

Void Winnower's "can't block with creatures with even mana values" stamps the
opponents' even creatures (a token copying nothing and a face-down creature
are 0), and the refusal names it. Archon of Emeria's "Nonbasic lands your
opponents control enter tapped." and Kismet's land clause (credited before but
never applied) tap an opponent's land as it enters, with no shock-land choice.

Teferi's +1 lets its controller cast sorceries as though they had flash until
their next turn; its −3 is "up to one target", then a draw.

## Found in review

An adversarial review found eleven defects (seven distinct), all fixed with
tests: an engine seat's free X cast (cascade, a free exile permission) reached
the stack at X=0 with an even mana value under Void Winnower — the final check
now keys on the printed {X}; an xValue left on a card from an earlier cast
(a bounced Stonecoil Serpent, a regrown Mind Spring) was read as this cast's
X and refused a legal cast — an X counts only where a commit site says it was
chosen; the engine seat's X clamp could land on an even value and drop the
spell — it steps down to an odd one; a block declared before Void Winnower
arrived was called illegal at damage — the lock is checked as blocks are
declared (CR 509.1b); a human's Pithing Needle name choice stopped the
autosave; under Teferi the practice seat held its removal forever for a
response that could never come — it spends it in its own main phase; and the
one-spell sort put a warped card first.

## Validation

Thirty-six tests (`edhrec-activation-locks-132.test.js`,
`edhrec-cast-limits-132.test.js`, fixture `edhrec-stax-132.json`, real
Scryfall text); Phyrexian Revoker's rider assertion now reads the rider as
served.

Driven in the browser (`scripts/drive-stax-132.mjs`, `scenarios/stax-132.json`),
seven scenes, three runs: Cursed Totem's refusals in the card menu (the Elves'
mana, the Sorcerer's ping) with Angel of the Ruins still plainscycling; Damping
Matrix's Mind Stone tapping for {C} with its draw refused, and Stony Silence
refusing crew; The Immortal Sun disabling Teferi; Pithing Needle naming Mind
Stone through the naming modal; Archon of Emeria refusing Lightning Bolt after
Opt; Teferi refusing Bolt on its controller's turn and allowing it in the
human's main phase; Void Winnower refusing Grizzly Bears, and Mind Spring at
X=2 (4) while casting it at X=1 (3). A fresh four-seat Practice pod passed in
87 s with no stalls or refusals.

The fixed top 1,000 is unchanged at 975/1,000 and 1,781/1,825 (none of these
cards is in it but Grand Abolisher, already served); the live top 3,000 reads
2,294/3,000 and 4,538/5,938 (ten cards and sixteen rows gained); the corpus and
presets unchanged.

Deferred: Drana and Linvala's borrowed abilities, Karn's +1 and −2, Sorcerous
Spyglass's look at a hand, and the attack and block limits (next).
