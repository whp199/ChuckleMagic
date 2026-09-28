# EDHREC cluster 170 — land and turn-structure statics

**Lands entering.** "Lands you control enter untapped." (Spelunking, Horizon
Explorer) wins over every enters-tapped instruction — a tapland's own, a shock
land's (no life is asked), and an effect's "onto the battlefield tapped".
"Creatures and nonbasic lands your opponents control enter tapped." (Thalia,
Heretic Cathar): "nonbasic lands" is read inside a type list.

**Blood Moon.** "Nonbasic lands are Mountains." (Blood Moon, Magus of the
Moon): every nonbasic land on the battlefield is a Land — Mountain that has
lost its other abilities and taps for {R} (Urborg stops making lands Swamps).

**Hand size.** "Your maximum hand size is twenty" (Twenty-Toed Toad: the
number words now reach twenty) and "Each opponent's maximum hand size is
reduced by seven" (Jin-Gitaxias, Core Augur).

**Land drops and untap steps.** "Each player may play an additional land on
each of their turns" (Rites of Flourishing) at every land-play gate;
"Untap each creature you control during each other player's untap step"
(Dazzling Theater).

**Drive.** `scripts/drive-lands-170.mjs`: Dismal Backwater enters untapped
beside Spelunking; a Blood Moon Command Tower pays for Lightning Bolt.

**Not done.** Spelunking's entry trigger (Cave bonus), Defense Grid, Norn's
Annex.
