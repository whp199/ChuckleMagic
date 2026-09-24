# EDHREC cluster 141 — event amounts

"That much" and "that many": an effect sized by the event that fired its
trigger — the life lost or gained, the damage dealt or received, the counters
put. Vilis, Body of Knowledge, Cold-Eyed Selkie, Starwinder, Niv-Mizzet,
Visionary, Kediss, Super State, Balefire Dragon, Stuffy Doll, Repercussion,
Angel of Destiny, Pain for All, Hornet Nest, Simic Ascendancy, Quilled
Greatwurm, Power Fist, Nykthos Paragon, Questing Beast, Chandra's Incinerator,
Wrathful Red Dragon and Wrathful Raptors; and the damage triggers that fired
for the wrong damage.

## The number

The amount is read off the event's payload (`engine/eventAmount.js`), which a
stacked trigger already keeps: a saved, captured or mirrored trigger still
knows it, and nothing new is stamped. Every rung that resolves a trigger hands
it on — the inline rung, the stacked rung, the may question (the human's
prompt carries it), a targeted trigger and an "any target" trigger. It is an
ordinary X (`xFrom: { kind: 'eventAmount' }`), so the draw, damage, life,
counter and token emitters read it as they read any X; with no event there is
no number, and nothing is emitted.

A damage trigger that names who was hit ("deals combat damage to an
opponent") reads what that one source dealt that one player; one that names
nobody ("deals combat damage during your turn") reads everything the source
dealt in the step.

## What fires

- A damage condition is read by its subject: "whenever a creature you control
  deals combat damage to an opponent" is a trigger on your creatures. It had
  been scoped to the opponents' creatures, so Coastal Piracy never drew for
  its own attacker and did draw when one opponent hit another; Kediss,
  Questing Beast and Phyrexian Obliterator stacked triggers for other seats'
  combat.
- A trigger that names who was hit fires once per source and recipient: a
  trampler's hit on its blocker no longer spends its hit on the player, and a
  noncombat source hitting three opponents triggers Niv-Mizzet three times.
- "Deals noncombat damage" has an event (Niv-Mizzet, Chandra's Incinerator);
  "a commander you control" and a creature type ("a Human deals damage to
  you", "a Dragon you control is dealt damage") gate the subject; "during your
  turn" and "during an opponent's turn" gate any trigger (Quilled Greatwurm,
  Kefka, Ruler of Ruin).
- "A source deals damage to this creature" (Phyrexian Obliterator) is any
  source — an instant too — hitting the listener.
- "Whenever a creature is dealt damage" reaches every listener, not only an
  attached one (Repercussion, the Wrathful Dragons).
- "Whenever one or more +1/+1 counters are put on a creature you control"
  (Simic Ascendancy): anyone's counters.

## Who deals it, and to whom

- "It deals that much damage": the trigger's subject deals it — Kediss's
  commander, Super State's and Pain for All's enchanted creature — with its
  own lifelink. It is noncombat damage (no commander damage), so Kediss
  triggers Niv-Mizzet.
- To each other opponent (Kediss, Super State), the chosen player (Stuffy
  Doll, whose as-enters choice is now offered), that creature's controller
  (Repercussion; also Rampaging Ferocidon's "1 damage to that creature's
  controller"), each creature that player controls (Balefire Dragon, from the
  stack).
- "You and that player each gain that much life" (Angel of Destiny).

## Counts into bodies

Hornet Nest's Insects, Simic Ascendancy's growth counters, Quilled
Greatwurm's +1/+1 counters on the creature that dealt the damage, Power
Fist's on the equipped creature, Nykthos Paragon's on each creature (once a
turn; the once was inert on the life events and is read now).

## Aimed

- Questing Beast: a planeswalker the damaged player controls, and only that
  player's (`targetSeat` from the event); Chandra's Incinerator the same with
  a creature or planeswalker.
- Wrathful Red Dragon and Raptors: any target that is not a Dragon (a
  Dinosaur), dealt by the damaged creature.

## The three seats

- The practice seat takes a may that grows its own side (Selkie, Nykthos)
  unless the draw would empty its library; names the opponent with the least
  life for Stuffy Doll (an engine seat had named itself, and then pinged
  itself every turn); aims Questing Beast on the damaged seat, the
  Incinerator at the most valuable creature its damage kills there, and the
  Wrathful Dragons at the opponent with the least life.
- A model's stack line names the number an event-sized trigger will read. A
  trigger no rung serves (Ingenious Artillerist's "that much", which counts
  entering artifacts) still reaches the enactor.
- The human is asked the may with the number, clicks a target on the damaged
  seat, and picks from targets that exclude the Dragons.

## The audit

The probe now hands each trigger only the facts its own event carries. It
used to hand every ability a damage, a life loss and a life gain of three, so
Ingenious Artillerist's entry trigger scored as emitting; it is dead now,
honestly. A trigger reading "that much" of an event that carries no number is
never credited as a decision.

## Also

- "Whenever you cast your first spell during each opponent's turn" (Alela,
  Cunning Conqueror; Wavebreak Hippocamp) was read as an opponent's cast and
  handed the enactor a phantom on each of your own; a turn phrase is now when,
  not who, and "first" is the first spell of that turn.
- "Whenever a creature deals damage to you, destroy it" (No Mercy; Mikaeus,
  the Unhallowed's Humans) destroys the creature that dealt it; the engine
  seat used to pick a creature of its own choosing.
- "… to a player or planeswalker" is no longer also read as combat damage to
  a player, which stacked a second, empty item beside Psychic Frog's and
  Grateful Apparition's real trigger.

"Whenever one or more … enter" never fired: the entry observer read only
"enters". It is served where "This ability triggers only once each turn"
makes a delivery per permanent exact (Welcoming Vampire, Enduring Innocence,
Tocasia's Welcome — which now reads "under your control" as your side —
Elvish Warmaster, whose "Elves" now read as Elf); a batch trigger without the
rider is no longer credited. A spent once-a-turn listener no longer stacks a
phantom trigger for the enactor.

## Not done

- Phyrexian Obliterator's sacrifice ("that source's controller sacrifices that
  many permanents").
- The Ur-Dragon and The Earth King (a count of the creatures that attacked).
- Wedding Ring, Well of Lost Dreams, Selfless Squire (prevented damage), All
  Will Be One (counters on players), The Key to the Vault, Hunter's Insight,
  Quartzwood Crasher, Chandra's Incinerator's cost, Valgavoth's "for the first
  time during each of their turns".
- Mikaeus, the Unhallowed's "destroy it" (the Human that dealt the damage).
- A declined may still spends Nykthos Paragon's once a turn (as
  Terrasymbiosis's does); only the human declines one.

## The review

Two reviewers (the rungs and the matching; the audit and the seats) found:

- phantom triggers from the damage self-checks, which lacked the seat and the
  state: Quilled Greatwurm blocking on an opponent's turn, and — a
  regression — The Cabbage Merchant trampling into an opponent;
- "whenever an opponent is dealt damage" firing for a creature once the
  damage observer reached every listener;
- an engine seat naming itself for Stuffy Doll, drawing past its library for
  Starwinder's "that many", and aiming Chandra's Incinerator at the first
  creature rather than the one worth killing;
- an event-sized clause beside an unreadable sentence resolving to nothing,
  where the enactor could have read it;
- the human's question without its number, a planeswalker named "creature"
  in a refusal, and a subject that left and came back still dealing damage.

All are fixed with tests; so are the older phantoms and misreadings they
found beside them (above). A rule that would have refused every unmatched
wrapper engine-wide was tried and withdrawn: Blood Artist's matcher refuses
its own "another creature dies", and the wrapper is what serves it today.

## Validation

12,280 passing tests plus one expected failure across 666 files (43 new). The
live top 3,000 reads 2,397/3,000 and 4,730/5,935 (+12 cards, +21 rows;
Ingenious Artillerist, which counts entering artifacts, demoted honestly);
the fixed top 1,000 is unchanged at 977/1,000 and 1,782/1,825; the supplied
corpus gains Kefka's back face and Power Fist (294/310, 535/586); the presets
are unchanged. Four scenes were driven through the table
(`scripts/drive-events-141.mjs`) — the drive caught the human's may prompt
dropping the number. Four-seat Practice pods passed in 102 s, 90 s, 99 s and
227 s (a fourteen-turn Scute Swarm game) with no stalls, refusals or
fallbacks.
