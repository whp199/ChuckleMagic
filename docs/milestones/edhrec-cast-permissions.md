# EDHREC gaps through the casting permissions and locks

The fifteenth pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: the sentences that change
WHEN or FROM WHERE a spell may be cast, and whether an ability may be
activated — all read by one seam, the cast-timing check every cast site asks
and the one activation check every surface asks. Seven cards, seven rows,
four of them in the top 500.

- **Borne Upon a Wind** and **Emergence Zone** — "You may cast spells this
  turn as though they had flash." A per-seat flag for the turn
  (`state.flashThisTurn`), set by the compiled atom's own applier verb and
  read by `hasInstantTimingPermission` beside the standing permissions; the
  turn change clears it. The may-handler leaves the atom mandatory: a
  permission is not a decision, the same reasoning Explore's extra land drop
  set. Emergence Zone's sacrifice pays through the ordinary ability rung.
- **Sigarda's Aid** — "You may cast Aura and Equipment spells as though they
  had flash." The standing permission reader accepted five fixed scopes;
  it now reads a list of type or subtype words, any one of which the spell's
  type line must carry, and a `non<word>` scope still excludes. An Aura and
  an Equipment go at instant speed; a creature and a plain artifact do not.
- **Silence** and **Ranger-Captain of Eos** — "Your opponents can't cast
  [noncreature] spells this turn." A lock record for the turn — the seat
  that resolved it, the scope, the source — on `state.castLockThisTurn`,
  read by `castForbiddenBySource` for every seat but that one at every cast
  site (the human's cast path and `canCastNow`, the AI validator, the
  practice AI's candidate walk, the AI executor); the turn change clears the
  list. The practice opponent holding its second creature spell through
  both main phases of the locked turn is the browser case.
- **Grand Abolisher** — "During your turn, your opponents can't cast spells
  or activate abilities of artifacts, creatures, or enchantments." The
  spell half was already served (Kutzil's shape); the ability half is
  `activationForbiddenBySource`, asked by `validateCosts` — the one
  activation check — for the activated permanent's effective types, so a
  land's ability still goes and a creature's does not. The sentence is now
  claimed whole.
- **Drannith Magistrate** — "Your opponents can't cast spells from anywhere
  other than their hands." Read by the same cast-forbidding reader from the
  zone the cast paths stamp (`castFrom`: hand, command, graveyard, exile) or,
  for a caller that only holds the card, the card's own zone (`castZoneOf`);
  a card found nowhere reads as a hand cast, so nothing is refused on a
  guess. A commander cast from the command zone is the case the card is
  played for, and the browser case.
- **Underneath.** The next-spell shield (Mistrise Village) and the turn's
  flash flag are depth-0 seat-keyed maps, registered with the mirror; the
  lock list is `{seat, …}` records the seat-value walk swaps. The coverage
  report's card-level measure learned the whole-card statics claim (every
  non-keyword line claimed by `staticClauseServed`), which also moved
  Seedborn Muse's bucket to where its served row already was.

The implementation follows [CR 601.2, 601.3 and 702.8](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **20 new behavioral tests** (`edhrec-cast-permissions.test.js`) cover the
  compiled atoms and their emissions, the permission reader's list scope,
  the whole-card claims; the turn's flag read for the granted seat alone
  (lands excluded), Borne Upon a Wind resolving through the spell rung and
  Emergence Zone through the ability rung, the turn change clearing the flag
  and the lock; Sigarda's Aid admitting an Aura and an Equipment and
  refusing a creature, a plain artifact, an opponent's spell and a
  phased-out source; the lock refusing every other seat with the reason and
  never the locking seat, the noncreature scope letting a creature through,
  Silence resolving in the opponent's upkeep and the AI validator refusing
  that seat's cast, the Ranger-Captain's sacrifice through the ability rung;
  the mirror swapping the flag, the shield and the lock records; Grand
  Abolisher refusing an opponent's creature ability on its controller's turn
  and allowing a land's, the controller's own, any other turn, and nothing
  when phased out; Drannith's zone reader for the hand, the command zone,
  any graveyard, any exile and nowhere, the commander refused from the
  command zone on any turn for every opponent, a graveyard cast refused, a
  hand cast and the controller's own commander allowed, and the AI validator
  refusing the AI's commander under the human's Drannith. One existing pin
  flipped: the shared-statics test's Grand Abolisher claim is now true.
- **Seven real-browser cases** (`scripts/drive-cast-permissions.mjs`,
  `scenarios/cast-permissions.json`): the human's Grizzly Bears refused in
  the beginning of combat, then cast there once Borne Upon a Wind resolves;
  Rancor cast there under Sigarda's Aid while the Bears stay refused;
  Emergence Zone sacrificed there and the Bears following; the practice
  opponent's Drannith Magistrate refusing the human's commander from the
  command zone, a hand cast going, and a fresh board without Drannith
  casting the commander; at two seats the human's Silence, cast with the
  opponent's first Grizzly Bears on the stack, keeping its second in hand
  through both main phases while a control run casts one in each; the
  opponent's Grand Abolisher refusing the human's Prodigal Sorcerer and
  Silence on its turn, and the Sorcerer pinging the Bears through the
  any-target picker on the human's own; and the human's Ranger-Captain of
  Eos locking noncreature spells for the turn.
- The full suite passes **9,183 tests plus one expected failure across 481
  files**. Lint and the production build pass with their standing warnings;
  `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **74 seconds** with zero stalls, zero validator refusals and zero
  fallbacks, every game and chat-audit criterion held.
- The cached top 1,000 is **827/1000 executable card buckets** (from 822)
  and **1473/1773 served effect rows** (from 1466), 253 cards with unserved
  rows (from 259): Silence, Borne Upon a Wind, Grand Abolisher and Drannith
  Magistrate became executable, Seedborn Muse's bucket moved with the
  report's whole-card claim, and Emergence Zone's, Ranger-Captain of Eos's
  and Sigarda's Aid's rows are served. The seven presets and the merged
  corpus (285/310 · 500/574) are unchanged; no card or row regressed.

Known limitations, recorded rather than claimed:

- Grand Abolisher's ability half is enforced at the activation check; a
  mana ability of an opponent's creature or artifact is paid inside the mana
  solvers and is not refused on the Abolisher's turn. With no spell castable
  that turn this reaches only a land's activation paid with creature mana.
- Sigarda's Aid's second line, the Equipment-entry attach, is still
  refused (its "attach it to target creature you control" is not an atom);
  the same shape keeps Hammer of Nazahn's row refused.
- Necromancy's "as though it had flash" with its cleanup-step sacrifice
  rider stays refused: the rider needs a delayed trigger this bus does not
  keep.
- A scenario states the turn's flag or lock only when it says so
  (`flashThisTurn`, `castLockThisTurn`); a loaded board carries neither
  otherwise, like a played board before either resolves.
