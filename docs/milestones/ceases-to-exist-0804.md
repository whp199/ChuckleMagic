# 0.8.4 — "Ceases to Exist"

**Tagged 2026-09-02.** Four clusters from the top-1000 blocking list, each
built, adversarially verified and repaired before it landed. Prefixes S16
(three shapes of copying) and S18 (winning, protection from everything,
phasing). Every changed coverage row is a gain; no row moved down in any
corpus.

## S16 — a token copy, sacrificed at the next end step

"Create a token that's a copy of target creature you control. Sacrifice it
at the beginning of the next end step." The Fire Crystal's rider is a
delayed trigger (CR 603.7), not the crystal's own end-step ability — the
end-step scan no longer pushes a phantom trigger for "the next end step"
(Flickerwisp's and Nezahal's same wording go quiet with it; Ball Lightning's
"the end step" still reads). The sweep runs after the printed end-step
triggers, so a token copy of a creature with its own end-step trigger fires
it and is then sacrificed (CR 603.3b). Cursed Mirror's until-end-of-turn
copy restores itself in whichever zone it lands: a Mirror that died as Grave
Titan is Cursed Mirror in the graveyard, while the dies event still names
the Titan (CR 603.10a).

## S16 — a permanent that becomes a copy

Thespian's Stage and The Mycosynth Gardens become a copy of the target in
place, tapped state and counters kept (CR 707.10); "except it has this
ability" writes the activated line back onto the copy (CR 707.9b), so a Stage
that is a Forest taps for {G} and still offers the Stage line. The Gardens'
{X} is bound to the target's mana value and charged from it on both sides.
Shifting Woodland copies a permanent card from the graveyard until end of
turn, through the graveyard pick channel, and its delirium gate ("Activate
only if there are four or more card types among cards in your graveyard") is
an activation condition every surface asks. A second copy in one turn keeps
the first stamp, so cleanup restores the printed card.

## S16 — copying a spell on the stack

Dualcaster Mage, Reflections of Littjara, Twincast and Narset's Reversal. A
copy is a stack object, not a card: it resolves as the original and then
ceases to exist (CR 707.10a); a copied permanent spell becomes a token, and
that token is not "created" (CR 111.13) — Doubling Season and Esix do not see
it, "tokens enter" triggers do. A copied Aura resolves as a token attached to
its target; a token Aura swept off its host ceases to exist rather than
landing in a graveyard (CR 704.5d). "You may choose new targets for the copy"
is the copier's decision: the player is asked on the board with the original
target named, Esc keeps it; the AI re-aims only harmful removal that was
pointed at its own permanent. Reflections' card-type choice is an as-enters
choice with a deck-derived default. Every disposal site — countered, fizzled,
the fallback, the choose-one intake — drops a copy instead of binning it.

## S18 — winning the game

"You win the game" and "you lose the game" compile; the appliers write the
game-over record the table, the stops and the AI loops already honour.
Mechanized Production's "Then if you control eight or more artifacts with the
same name" is evaluated after its own mint; Biovisionary counts by name;
Hellkite Tyrant's twenty artifacts. Bare "the end step" and "the upkeep"
fire on the non-active side too.

## S18 — a player's protection from everything, and phasing

Teferi's Protection, both Oracle wordings. Protection from everything for a
player: not targetable (the any-target menu loses the face; "target
opponent" atoms refuse out loud), damage prevented at the replacement layer,
Curses refused. "Your life total can't change" holds every life change —
spells, combat lifelink, life costs, Phyrexian mana. Both lapse at that
player's next untap step. Phasing: phased-out permanents leave every reader
of the battlefield, attachments travel with the host, and they return at the
controller's untap step with tapped state and counters intact (Slip Out the
Back, Talon Gates of Madara). "Up to one target" on a trigger declines
cleanly when there is nothing to aim at. And a blocked attacker whose
blockers have all left stays blocked (CR 506.4): no damage, or all of it to
the player if it tramples — the flagship use of Slip Out the Back, and every
blocker bounced or exiled before damage.

## Measured

| corpus | 0.8.3 | 0.8.4 |
|---|---|---|
| EDHREC top 1000, cards · abilities | 729 · 1303/1781 | **735 · 1317/1781** |
| merged playtest corpus | 267/310 · 466/577 | **269/310 · 468/577** |
| presets | 424/553 · 759/1015 | **426/553 · 764/1015** |
| suite | 3318 + 1 xfail, 239 files | **3396** + 1 xfail, 243 files |

Per card, against the 0.8.3 JSON: thirteen top-1000 rows up (Cursed Mirror,
Dualcaster Mage, Hellkite Tyrant, Mechanized Production, Narset's Reversal,
Reflections of Littjara, Shifting Woodland, Talon Gates of Madara, Teferi's
Protection, The Fire Crystal, The Mycosynth Gardens, The One Ring, Thespian's
Stage), two merged (Biovisionary, Slip Out the Back), five preset rows
(Cursed Mirror, Hellkite Tyrant, Reconstruct History, Psionic Ritual,
Reflections of Littjara). Zero losses.

## What the verifiers caught before it shipped

- The Fire Crystal's rider was served twice — once as the delayed trigger,
  once as a phantom end-step trigger of the crystal.
- The choose-one intake binned a copied spell into the graveyard.
- A copied Aura arrived unattached; a token Aura swept off its host went to
  the graveyard as a phantom card; the token a copy becomes was doubled by
  Doubling Season.
- Talon Gates' "up to one" was carried as a field nothing read.
- A blocker phased out before damage made its attacker unblocked.

## The rules this release adds

- A copy is a stack object, not a card: it resolves as the original and ceases to exist; a permanent copy becomes a token, and that token was not created.
- A copied Aura resolves attached to its target, as a token.
- "The next end step" is a delayed trigger, never the permanent's own.
- A copy in place keeps its tapped state and counters; the printed card comes back at cleanup.
- Protection from everything for a player is three refusals and one prevention, until that player's next untap.
- A phased-out permanent is not on the battlefield and not gone.
- A blocked creature stays blocked when its blockers leave.

## Deliberately left out

Clever Concealment ("any number of target"), Approach of the Second Sun
(cast-by-name memory), Laboratory Maniac and Thassa's Oracle
(draw-from-empty replacements), The Golden Throne, Vexilus Praetor (a
permanent's protection from everything), the CR 601.2c activation gate for
"target opponent" abilities while the opponent is protected, a free X on The
Mycosynth Gardens (the sentence allows only the target's mana value), and a
copy applied over an animated permanent (layers not modelled).
