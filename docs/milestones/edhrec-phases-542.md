# EDHREC cluster 542 — Extra phases, ended turns and untap limits

Sphinx of the Second Sun: "At the beginning of each of your postcombat main
phases, there is an additional beginning phase after this phase."

Ichormoon Gauntlet: "Planeswalkers you control have "[0]: Proliferate" and
"[−12]: Take an extra turn after this one.""

Sundial of the Infinite: "{1}, {T}: End the turn. Activate only during your
turn."

Winter Moon: "Players can't untap more than one nonbasic land during their
untap steps."

Paradox Haze: "At the beginning of enchanted player's first upkeep each
turn, that player gets an additional upkeep step after this step."

Winter Orb: "As long as this artifact is untapped, players can't untap more
than one land during their untap steps."

Bumi, Unleashed: "Whenever Bumi deals combat damage to a player, untap all
lands you control. After this phase, there is an additional combat phase.
Only land creatures can attack during that combat phase."

Shadow of the Second Sun: "At the beginning of each of enchanted player's
postcombat main phases, there is an additional beginning phase after this
phase."

Illusionist's Gambit: "Cast this spell only during the declare blockers
step on an opponent's turn." and "Remove all attacking creatures from combat
and untap them. After this phase, there is an additional combat phase. Each
of those creatures attacks that combat if able. They can't attack you or
planeswalkers you control that combat."

The Millennium Calendar: "Whenever you untap one or more permanents during
your untap step, put that many time counters on The Millennium Calendar."
and "When there are 1,000 or more time counters on The Millennium Calendar,
sacrifice it and each opponent loses 1,000 life."

**Reads.** An additional beginning phase or upkeep step is a grant the turn
takes as the phase or step it follows ends, beside the additional combat
phases and in the same queue of steps, the most recently created first (CR
500.8): a combat granted after the Sphinx's trigger comes before its
beginning phase, one granted earlier comes after. The steps a turn repeats
are counted, so their "at the beginning of" triggers fire again, a stop set
on them holds again, and a save taken inside one restores it. The ribbon
shows which chips the turn still holds ahead — Untap, Upkeep and Draw again
after a postcombat main phase — names the additional phase beside the turn
number, and a click on a chip walks to that step and no further.

**Reads.** Sphinx of the Second Sun: after each of its controller's
postcombat main phases come untap, upkeep and draw again, then the end step.
Permanents untap and phase, upkeep triggers fire and a card is drawn, but
the turn is not a new one: summoning sickness, the once-a-turn loyalty
activation and "until your next turn" stay as they were. An additional main
phase after an additional combat is a postcombat main phase too.

**Reads.** Shadow of the Second Sun: the same phase for the enchanted
player, whoever controls the Aura; on its controller's own turn it says
nothing unless it enchants them.

**Reads.** Paradox Haze: the enchanted player's first upkeep each turn is
followed by one more. The Haze's own trigger reads "first upkeep", so the
additional upkeep — or the upkeep of an additional beginning phase — adds no
third.

**Reads.** Ichormoon Gauntlet: each planeswalker its controller controls
has the two loyalty abilities as its own — one loyalty activation a turn
among all of them, at sorcery speed, and gone with the Gauntlet. The human
chooses what to proliferate; a practice seat takes the extra turn once the
walker survives paying twelve, and the free proliferate when the walker's
own abilities offer it nothing.

**Reads.** Sundial of the Infinite: every spell on the stack is exiled
(abilities and copies cease to exist), every creature leaves combat, the
phases the turn still held are dropped, and the turn goes straight to its
cleanup step with no priority in between: its controller discards to hand
size, then damage and "until end of turn" effects end. The end step never
begins, so nothing triggers at its beginning this turn — a creature owed to
"the next end step" stays, and an extra turn that would lose the game at
its end step ends without it. Only during its controller's own turn.

**Reads.** Winter Orb and Winter Moon: a limit is read as the untap step
begins — the Orb's only while it is untapped then — and binds only the
player whose step it is, so Seedborn Muse still untaps everything. Of the
lands the limit covers, the player untaps one: an engine seat the one that
makes the most mana, a human the one they pick, asked only when more than
one is tapped and after everything else has untapped. With both in play the
nonbasic lands are settled first, then one land in all. The same sentence
over creatures, artifacts or permanents and a count of two is read too.

**Reads.** Bumi, Unleashed: the lands untap, a combat phase follows this
one, and for that combat every creature that is not a land can't attack —
Bumi among them. The rule begins and ends with that combat.

**Reads.** Illusionist's Gambit: castable only in the declare blockers step
of an opponent's turn. Every attacking creature leaves combat and untaps,
what blocked them blocks nothing, and in the combat phase that follows each
of those creatures attacks if able — at any player but the caster, and not
at the caster's planeswalkers. With nobody else to attack they stay home.

**Reads.** The Millennium Calendar: the untap step counts what its
controller untapped, the land a limit lets through included, and the
trigger goes on the stack as the upkeep begins with that many time
counters. At 1,000 the state trigger sacrifices it and each opponent loses
1,000 life.

**Validation.** 76 focused tests at the three engine seats and the
human's:
- each card reads; a rule about "that combat" or "those creatures" with no
  combat or removal before it does not;
- the Sphinx's turn step by step, the order of an additional combat granted
  after and before its trigger, a save inside the additional upkeep, the
  human's stop and the armed step timers there, the limit of eight and the
  refusal outside a main or combat phase;
- the Gauntlet's two abilities on its controller's planeswalkers only, one
  activation a turn, twelve loyalty needed, the human's proliferate choice
  and the practice seat's use of each;
- the Sundial with a spell on the stack in a queued, attacked turn; the
  human's cleanup discard before effects end; the extra turn that does not
  lose;
- the Orb untapped, tapped, an opponent's and one's own; Seedborn Muse; the
  human's question, the refused answers, a save of the question, and no
  question with one tapped land; the Moon alone and beside the Orb, two
  questions in turn;
- the Haze on its controller and on an opponent, the ordinal the turn
  after, and no further upkeep in an additional beginning phase;
- the Shadow on its controller and on an opponent, whose trigger is its
  controller's;
- Bumi's second combat: who may be declared, the practice seat's own
  declaration, the rule gone in the main phase, and a save inside it;
- the Gambit's timing, the removal, the compelled attack at another seat,
  the refused attack at the caster, and the two-player table;
- the Calendar's count of four untapped permanents, nothing counted when
  nothing untaps, the thousand-counter trigger at 1,000 and not at 999.

One older test changed: the fixture of `s2b-transposition` gains the
waiting additional phases, the untap step's tally and an additional
combat's rules, whose seats and ids the mirror swaps through names it
already knew.

The browser drive `scripts/drive-keywords-539-548.mjs` (scenario
`keywords-539-548`) adds three flows. With Sphinx of the Second Sun the
human's postcombat main phase begins, the ribbon puts Untap, Upkeep and Draw
ahead again, a click on Upkeep walks into the additional beginning phase,
the human's upkeep stop holds it, Phyrexian Arena triggers in it and the end
step of the same turn follows. Under AI's Winter Orb the human's untap step
waits on which of three tapped lands to untap. And with AI's Lightning Bolt
on the stack the human ends their turn with Sundial of the Infinite: the
Bolt is exiled and the cleanup discard is asked at once.

Emrakul, the Promised End was skipped: "you gain control of target opponent
during that player's next turn" has one seat make every decision of
another's turn (CR 722), which nothing in the engine does yet; its row
stays refused. Limits: an additional untap step does not repeat the
day-and-night check; a land that may stay tapped by its own text is chosen
with the others under a limit instead of being asked about on its own; a
curse other than the two here still resolves through the enactor when it
enchants an opponent; and a practice seat neither ends its own turn with
the Sundial nor casts Illusionist's Gambit.

The full suite passes 18,992 tests plus one expected failure across 1,104
files. A fresh four-seat Practice game finishes in 174 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,896 to 2,900 executable
buckets and from 5,721 to 5,726 served rows (Sphinx of the Second Sun,
Ichormoon Gauntlet, Sundial of the Infinite, Winter Moon, Paradox Haze, Winter
Orb, Bumi, Unleashed, Shadow of the Second Sun, Illusionist's Gambit, The
Millennium Calendar); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 4,629 to 4,636 executable buckets and
from 9,368 to 9,379 served rows.

This is the fourth of ten clusters toward 0.95.0. Arbitrary valid Commander
deck support remains in progress.
