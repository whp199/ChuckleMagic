# EDHREC cluster 557 — Bending in other forms

The four Avatar bending verbs in the forms clusters 216 and 217 left
unread, measured over every Commander-legal card: 38 cards whose dead rows
bend in another place, with another count, or for another creature.

- Waterbend as a cost — "As an additional cost to cast this spell, you may
  waterbend {N}" and "… waterbend {N}", "… discard a card unless you
  waterbend {2}", "Ward—Waterbend {4}" — 8 of the 18 cards that print a
  waterbend row: The Unagi of Kyoshi Island, Spirit Water Revival,
  Waterbending Lesson, Water Whip, Ruinous Waterbending.
- Earthbend with a count or a rider — "earthbend X, where X is the amount of
  mana spent to cast her", "That land becomes an Island in addition to its
  other types", "If that spell is a Lesson, put an additional +1/+1 counter
  on that land" — 3 of 11: Toph, Hardheaded Teacher, The Legend of Kyoshi,
  Toph, Greatest Earthbender.
- Airbend in its other forms — "Choose up to one target creature, then
  airbend all other creatures", "airbend any number of other target nonland
  permanents you control", "you may airbend that creature" — 3 of 6:
  Avatar's Wrath, Appa, Steadfast Guardian, Monk Gyatso.
- Firebending granted — "gains firebending N until end of turn" on a target,
  a pumped target, each creature you control and each one with a counter on
  it — 4 of 6: Fire Nation Palace, Sozin's Comet, Fire Nation Turret, Iroh,
  Dragon of the West.

**Reads.** A waterbend added to a spell's cost is more mana on its total
cost (CR 601.2f), and only that part — `waterbendCap` generic mana — may be
paid by tapping untapped artifacts and creatures, one each; the printed
{U}{U} still needs mana. "You may waterbend {N}" is a choice made as the
spell is cast (CR 601.2b): the human is offered "Waterbend {N}" or "Don't
waterbend" and pays in the payment panel's Waterbend picker, which names
the waterbend part apart ("{1}{U}{U} + Waterbend {6}"). The paying branch
stamps the spell, and a permanent spell carries the stamp to its entry: "If
this spell's additional cost was paid, instead …" (Spirit Water Revival's
shuffle, seven cards and no maximum hand size), "If this spell's additional
cost was paid, whenever a creature dies this turn, you gain 1 life" (Ruinous
Waterbending) and Katara's "discard a card unless her additional cost was
paid" read it. An engine seat waterbends whenever it can pay, but not with
its creatures before its own combat. "Discard a card unless you waterbend
{2}" is a payment its controller may make as the spell resolves (CR
118.12): the human is asked "Waterbend {2}" or "Discard a card", an engine
seat pays whenever it can, and a cost nobody can pay is the discard.
"Ward—Waterbend {4}" is ward's mana with the helpers: the payer is asked,
an engine seat pays when it can, and an engine seat does not aim at it. A
payment the engine works out taps helpers — a Treasure among them, as an
artifact — before it sacrifices any Treasure for mana, and sacrifices one
only when nothing else can pay (as for improvise, whose search now runs
the same way).

**Reads.** Toph, Greatest Earthbender's X is the mana her cast spent, which
the permanent the spell became remembers; put onto the battlefield, she
earthbends 0 and the 0/0 land dies and returns tapped. The Legend of
Kyoshi's chapter II makes the earthbent land an Island for good, with its
{U}; Toph, Hardheaded Teacher's land gets one more counter when the spell
she saw cast is a Lesson.

**Reads.** Avatar's Wrath asks for up to one creature to spare and exiles
every other creature at once, each owner free to cast its card for {2}
while it stays exiled (a token is gone); its second line keeps Drannith
Magistrate's restriction on the table until its caster's next turn begins.
An engine seat spares its own biggest creature and casts it only when the
opponents lose more than it does. Appa's entry airbends any number of the
controller's other nonland permanents; an engine seat takes back only a
nontoken permanent with an entry trigger that costs more than {2} to cast
again. Monk Gyatso's "you may airbend that creature" exiles the creature
its trigger saw targeted, while it is the same object: the human is asked,
and an engine seat airbends it away from an opponent's spell or ability,
never from its own.

**Reads.** A firebending grant is the keyword's attack trigger for the turn
— "add N {R}, kept until end of combat" — on each creature that gets it,
gone at end of turn or with its abilities.

**Validation.** 58 focused tests at the three engine seats and the human's:
- the additional cost read optional and mandatory, {X} refused; the sum
  keeps the waterbend part apart and never lets a helper pay the {U}{U};
- Spirit Water Revival waterbent with four creatures, an artifact and a
  summoning-sick Elves, and plain with one helper short; Water Whip and
  Benevolent River Spirit paid by five creatures, one short refused;
  Katara stamped and keeping her card, or discarding; Ruinous Waterbending
  gaining a life for each death; the seat's restraint before combat; the
  human's two branches;
- Waterbending Lesson paid by two creatures, or the discard; the human's
  pay-gate with its decline arm;
- Treasures tapped as helpers and kept for a ward (the engine seats' and
  the human's), a gate, a waterbend spell and an improvise cost; one
  sacrificed only for a {U} nothing else makes;
- The Unagi's ward paid with a Mountain and three creatures, countered two
  short, asked of the human; an engine seat's aim;
- Toph's X from her cast and 0 uncast; the Island chapter and its mana;
  the Lesson's extra counter; two earthbends in one ability refused;
- Monk Gyatso against an opponent's Bolt, not its own Shock, not for
  itself, and the human's may; Appa's pick and the Ally from the recast;
  Avatar's Wrath sparing the Wurm, the opponents' exile locked and the
  caster's not, held when it would cost more; the lock ending on the
  caster's turn; a spell airbent and Whirlwind Technique refused;
- Sozin's Comet's five red mana through combat and gone after; Iroh's
  creatures with counters only; Turret's pump; the Palace's activation.

On the 38 cards of the family, executable cards go from 15 to 22,
cards with every row served from 0 to 17, and rows served from 40
of 94 to 55 of 88 (a waterbend additional cost the cast now charges is no
longer a row).

The browser drive `scripts/drive-keywords-549-558.mjs` (scenario
`keywords-549-558`) adds three flows: the human casts Avatar's Wrath,
spares their Craw Wurm, airbends every other creature and casts their
Grizzly Bears back from exile for {2}; takes Spirit Water Revival's
"Waterbend {6}" in the cast dialog and taps four Grizzly Bears and two
Ornithopters in the Waterbend picker; and answers Waterbending Lesson's
"Waterbend {2}" or "Discard a card" by waterbending with two creatures.

The human's ransom pay-gate (Piru, the Volatile) that cannot pay now also
applies its decline arm, as the unaffordable one already did.

Not served: "waterbend {X}" as an additional cost (Waterbender's
Restoration, Crashing Wave, Foggy Swamp Visions), whose X sizes an effect
the engine does not read; the waterbend activations whose effects are
unread (Yue, the Moon Spirit, Watery Grasp, Water Tribe Rallier, Flexible
Waterbender, Invasion Submersible) and Hama's waterbend cast; Secret of
Bloodbending's control of a player. Two earthbends in one ability (Cracked
Earth Technique, Dai Li Agents) ask for two land targets, a session no spell
or trigger has; Earth Rumble's reflexive fight, Earthshape's grant sized by
that land's power, Fatal Fissure's delayed death trigger, Bumi's "choose up
to X" and Dai Li Indoctrination's "nonland permanent card" discard stay
unread. Aang, Swift Savior's airbend of a spell on the stack, Whirlwind
Technique's two creature targets beside a target player, Fire Nation
Cadets' conditional firebending and Avatar Aang's "whenever you waterbend,
earthbend, firebend, or airbend" keep refusing. The human's commander cast
does not ask for additional costs, so Katara, Seeking Revenge cast as the
human's commander cannot take her optional waterbend.

The full suite passes 22,311 tests plus one expected failure across 1,153
files. A fresh four-seat Practice game finishes in 128 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,903 to 2,904 executable
buckets and from 5,742 to 5,747 served rows (Avatar's Wrath, Fire Nation
Palace, The Unagi of Kyoshi Island, Toph, Hardheaded Teacher); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,652 to 4,656 executable buckets and from 9,461 to 9,470 served rows.

This is the seventh of eight clusters toward 0.99.0. Arbitrary valid
Commander deck support remains in progress.
