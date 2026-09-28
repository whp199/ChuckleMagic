# EDHREC cluster 160 — mill, draw, life, damage and proliferate replacements

The rest of the "If … would …, … instead" family the top 3,000's dead rows
held, each read on its whole printed sentence.

**Mills** (`replaceMillAmount`, asked by the MILL applier once the amount is
known — a mill sized by counters is sized first): Bruvac the Grandiloquent
("they mill twice that many cards") and The Water Crystal ("that many cards
plus four"), on an OPPONENT of their controller only. The milling player
orders them (CR 616.1): the multiplier first, then the addition, the smaller
total — three cards under both become ten.

**Draws.** Notion Thief: an opponent's draw other than the first in their own
draw step is skipped and the Thief's controller draws instead — a draw event
of theirs, with their own replacements and triggers. `drawStealerFor` reads
every other seat's battlefield in turn order; the draw the Thief makes is
never taken again, so two Thieves on opposite sides cannot loop.

**Life.** "If you would gain life, you gain that much life plus 1 instead"
(Cleric Class's first level, Angel of Vitality) — additive, applied before the
doublers (3 life beside Rhox Faithmender becomes 8). Sulfuric Vortex's "that
player gains no life instead" has the prohibition's whole effect and is read
as one.

**Damage.** Dictate of the Twin Gods (every source, every permanent and
player); Artist's Talent's level 3 (noncombat damage to an opponent or their
permanent, plus 2 — below level 3 nothing); Fated Firepower (plus the fire
counters on it, read as the damage happens); Uncivil Unrest (a creature you
control with a +1/+1 counter on it deals double); Ojer Axonil ("a red source
you control … less than Ojer Axonil's power to an opponent" becomes its power
— the player only, noncombat only, applied last).

**Proliferate.** Tekuthal, Inquiry Dominus: "proliferate twice instead" — a
printed proliferate becomes 2^n of them for n Tekuthals, marked so a batch
resumed after a proliferate choice is not expanded again.

**Drive.** `scripts/drive-replacements-160.mjs`: the human's Glimpse the
Unthinkable beside their Bruvac mills AI for twenty; the human's Divination
under AI's Notion Thief draws AI both cards; the human's Shock beside their
Ojer Axonil deals 4.

**Not done.** Underrealm Lich's "look at the top three … put one into your
hand" (a draw replacement with a choice per draw), Aven Mindcensor's top-four
search, The Mindskinner's "prevent that damage and each opponent mills that
many cards", Pariah's redirection, Lightning, Army of One's temporary doubling.
