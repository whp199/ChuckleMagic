# EDHREC cluster 157 — cost modifiers

The statics that change what a spell or an ability costs, where the
cost-adjustment layer (statics.js, 0.3.1 S4) read only "<type> spells you
cast cost {N} less/more to cast".

**The taxes and discounts on other spells** (`spellCostClauseOf`, matched
whole, read by `costAdjustmentFor` beside the older clause):
- "Spells your opponents cast cost {1} more to cast" (Grand Arbiter Augustin
  IV, God-Pharaoh's Statue), with a type list ("Artifact and enchantment
  spells your opponents cast", Aura of Silence) or a zone ("… cast from
  graveyards or from exile", Aven Interrupter);
- "Spells you cast from your graveyard (or from exile) cost {2} less"
  (Emet-Selch of the Third Seat, Doc Aurlock) — the zone the card is cast
  from, as the Drannith check reads it;
- "Colorless spells you cast with mana value 7 or greater cost {1} less" (It
  That Heralds the End);
- "Each spell you cast that's a Demon, Horror, or Nightmare costs {1} less"
  (Ancient Cellarspawn — creature types through the catalog).

**The self-reductions.** Per attacking creature (Embercleave, the caster's;
Ancient Stone Idol, anyone's), per card type in the graveyard (Emrakul, the
Promised End), per life the opponents lost this turn (Bloodsoaked Insight),
{1} if an opponent controls no basic lands (Hagra Mauling), and two X
metrics — "the greatest number of artifacts an opponent controls"
(Cavern-Hoard Dragon) and "the total mana value of noncreature artifacts you
control" (Metalwork Colossus). Each is a casting property of the card.

**The activation discounts.** "Activated abilities of creatures (artifacts)
you control cost {2} ({1}) less to activate. This effect can't reduce the mana
in that cost to less than one mana." (Training Grounds, Forensic Gadgeteer)
and "Equip abilities you activate cost {2} less to activate." (Fighter Class,
from level 2 — a Class's lines below its level state nothing) are read by
`manaCostOf` for the source of the ability, generic only and never below one
mana where printed. Voldaren Estate's "This ability costs {1} less to
activate for each Vampire you control" is the Channel rider over a count.

**Drive.** `scripts/drive-cost-modifiers-157.mjs`: an opponent's
God-Pharaoh's Statue makes the human's Grizzly Bears cost {3}{G} (three
Forests cannot cast it, four do); Training Grounds makes Ulvenwald Tracker's
fight cost {G}.

**Not done.** Terror of the Peaks' life tax on targeting spells, Morophon's
coloured discount, Semblance Anvil's imprint, Doc Aurlock's plot discount,
Chandra's Incinerator's noncombat damage.
