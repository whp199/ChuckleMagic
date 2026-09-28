# EDHREC cluster 159 — counter, token and entry-counter replacements

The replacement sentences the doublers' readers did not reach, each on its
whole printed sentence, in the one layer every rung's mutations pass through
(`engine/replacements.js`).

**Counters.**
- **Winding Constrictor**: "that many plus one of each of those kinds" — every
  kind of counter (a -1/-1 counter too) on an artifact or creature its
  controller controls, and "If you would get one or more counters" on the
  controller as a player.
- **Benevolent Hydra**: "on another creature you control" — the Hydra's own
  counters are not increased.
- **Primal Vigor**: "+1/+1 counters would be put on a creature" — every
  player's creatures.
- **Lae'zel, Vlaakith's Champion**: keyed on the player PUTTING the counters,
  on their own creature or planeswalker or on themselves (an opponent's
  counter on Lae'zel's controller's creature is not "you").
- **Vorinclex, Monstrous Raider**: "If an opponent would put … half that many,
  rounded down" — applied last, so one counter becomes none.
- **Entering with counters** is now asked with the entering permanent's
  controller as the one who puts them (the Vorinclex ruling): a planeswalker's
  starting loyalty doubles under its controller's Vorinclex and halves under
  an opponent's; Innkeeper's Talent's level 3 applies the same way.

**Tokens.**
- **Primal Vigor**: "twice that many" of every player's tokens.
- **Chatterfang, Squirrel General**: "those tokens plus that many 1/1 green
  Squirrel creature tokens" — counted before the doublers, so under Doubling
  Season both halves double.
- **Stridehangar Automaton**: an additional 1/1 flying Thopter artifact
  creature beside ARTIFACT tokens only.
- **Divine Visitation**: each creature token recipe becomes that many 4/4
  white Angels with flying and vigilance; the event's riders (tapped,
  attacking, a delayed departure) are kept, the replaced token's
  characteristics are not; a Treasure stays a Treasure.

**Entering with additional counters** (CR 614.1c printed on another
permanent, `entryCounterGrantOf`, read by `seedEnterCountersFromBoard`):
Renata ("each other creature you control"), Giada ("for each Angel you
already control" — the permanents on the battlefield before this one),
Arwen ("equal to Arwen's toughness"), Dragonstorm Globe ("each Dragon you
control"), Grumgully ("each other non-Human creature"), and Metallic Mimic's
chosen type as before. A subject that is neither "creature" nor a creature
type reads nothing. The seeded counters still pass the counter replacements
(Arwen's under Hardened Scales: toughness plus one).

**Drive.** `scripts/drive-replacements-159.mjs`: the human's Raise the Alarm
beside Chatterfang (two Soldiers, two Squirrels); Grizzly Bears entering
beside Renata and Winding Constrictor (two counters); the human's Liliana of
the Veil entering under an opponent's Vorinclex (one loyalty).

**Not done.** Summon: Fenrir's "When you next cast a creature spell this
turn, that creature enters with an additional +1/+1 counter" (a delayed
entry grant); Semester's End's return with a counter; the mill, draw, life
and damage replacements (cluster 160).
