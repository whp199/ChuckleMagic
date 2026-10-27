# 0.93.1 — Blocks and Rewinds

A fix release for a four-seat game that hung in combat, and for what the same
game's debug capture showed beside it.

## The hang: a spell cast before blocks

An opponent attacked the human, who cast Swords to Plowshares on the attacker
in the declare blockers step before declaring blocks. The table waits for
every defender's declaration before anything resolves (CR 509.1), and while a
spell was on the stack the stack panel replaced the combat bar, so **Confirm
Blocks** — the one control that closes the window — was never drawn. Every
pass was held, and the game could not go on.

- **Confirm Blocks is always on screen** while the human owes blocks: under a
  stack, the stack panel draws it in place of its passes, and Space presses
  it. A match saved in that state resumes and plays on.
- **Nothing goes on the stack while a block declaration is owed.** A spell or
  a nonmana ability (turning a permanent face up and foretelling included)
  is refused with a message that says what to do — Confirm Blocks, with no
  blockers if you want none. Mana abilities stay. Sandbox keeps its tools.
- **Being attacked waits for you.** When an opponent's attack is aimed at you
  and you hold a spell or a battlefield ability you could use, the game now
  stops in their declare attackers step (the last moment to remove an
  attacker before blocks) and again after your blocks, whatever the
  opponents' stop row says. Only auto-pass everything turns it off.
- A pass pressed while blocks are owed says what the table is waiting for,
  once per window, instead of doing nothing silently.

## Undo and the Judge's rewind

Undo restored the newest snapshot, and an answered question (a Rhystic Study
tax, a choice, a search) is snapshotted while it is still open: Undo brought
the question back over the Undo button, and answering it recorded the same
snapshot again, so nothing could get back to before the spell that asked it.
Undo and the Judge's rewind now walk past snapshots taken mid-decision, so a
question is undone together with the action that asked it, and a restored
board with something on the stack gives the human a window before it
resolves.

## What the AI seats are told

- The human's rule notices ("Rules: …") never reach a seat's prompt. A refused
  cast from the hand names the card in the human's toast only: the log every
  seat reads used to say which card the human was holding.
- Pod chat names each line's real speaker (lines from other seats were shown
  under the human's name), names the turn by player rather than by an
  internal seat id, and is told what is on the stack and whether blocks have
  been declared. The human's own chat line enters the other seats' memory,
  and an event taunt's seed is no longer printed as something the human said.

## Mana an AI seat chose

A plan that played a land and then tapped it ("play the Forest, tap it, cast
the creature") had every mana tap dropped by the pre-run check, which did not
play the land first: the spell was still cast, but the table chose the
sources (tapping a land the seat meant to keep) and told the seat its plan
had done nothing. The check now plays the land, sets aside the land's own
triggers as the real run does, and no longer counts a free crack of a fetch
land as paying for the taps.

## Log lines

A required-target trigger removed for having no legal target (CR 603.3d) now
says so, instead of a "pushed onto the Stack" line with nothing after it; a
tax request names who is asked to pay rather than claiming to go on the
stack.

## Validation

The full suite passes 17,972 tests plus one expected failure across 1,090
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The coverage reports have no card or ability
regressions against 0.93.0.

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,863/3,000, unchanged | 5,654/5,894, unchanged |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304/310, unchanged | 560/583, unchanged |

The combat browser drivers (combat priority, the AI declare round, the combat
bar) pass, with new legs for both attacked stops; a four-seat Practice game
reached GAME OVER with zero stalls or validator refusals; and a game saved in
the reported state was resumed and finished its combat.
