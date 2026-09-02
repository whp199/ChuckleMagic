# 0.8.3 — "Copies"

**Tagged 2026-09-02.** One report that was a ruling, and the copy cluster.
Prefix S15.

## The ruling — Esix and ward

Reported: Esix let a creature with ward be chosen for its copies without
the ward being paid. It did, and it should. Esix, Fractal Bloom says "choose
a creature other than Esix", not "target"; ward (CR 702.21a) triggers only
when the permanent becomes the TARGET of a spell or ability an opponent
controls. A choice is not a target. No change.

## S15 — clones that enter as a copy

"You may have Phyrexian Metamorph enter the battlefield as a copy of any
artifact or creature on the battlefield, except it's an artifact in
addition to its other types." A clone decides what it is BEFORE it arrives,
so the entry funnel (`enterBattlefield`) is where it is served: the AI takes
the best candidate (power plus mana value); the player is asked through the
card-pick channel with the entering card riding the request — it is on no
battlefield until the answer comes back as ENTER_AS_COPY, and Cancel enters
it as itself (a Metamorph that copies nothing is a 0/0 and dies, as
printed). A pick already open falls back to the AI's policy, the Esix rule.

The riders in the vocabulary, each refused whole when unknown: "it's an <X>
in addition to its other types" (a card type joins the head of the type
line, a subtype the tail), "it isn't legendary", "it enters with an
additional +1/+1 counter", "enter tapped", "with flying", "you control",
"another". Phyrexian Metamorph, Spark Double, Mockingbird, Sculpting Steel
and Callidus Assassin read whole; Cursed Mirror's until-end-of-turn copy is
not this shape and stays refused.

## S15 — the Enduring cycle

"When Enduring Vitality dies, if it was a creature, return it to the
battlefield under its owner's control. It's an enchantment." Back from the
graveyard with the creature half of its type line gone ("Enchantment —
Glimmer"); its abilities stay. The intervening-if reads the trigger's
subject snapshot, so the next trip to the graveyard — an enchantment, not a
creature dying — returns nothing.

## S15 — the beginning of combat

A phase event like the upkeep and the draw step; "on your turn" is scoped
by the same gate as "your upkeep". Helm of the Host mints a copy of the
equipped creature that is not legendary, and its "That token gains haste"
is written into the token's text. Innkeeper's Talent and Loyal Apprentice
reach their combat lines.

## Measured

| corpus | 0.8.2 | 0.8.3 |
|---|---|---|
| EDHREC top 1000, cards · abilities | 723 · 1295/1781 | **729 · 1303/1781** |
| merged playtest corpus | 267/310 · 466/577 | 267/310 · 466/577 |
| presets | 423/553 · 758/1015 | **424/553 · 759/1015** |
| suite | 3311 + 1 xfail, 238 files | **3318** + 1 xfail, 239 files |

## The rules this release adds

- A choice is not a target; ward is owed only to a target.
- A clone decides before it arrives; the entering card waits in the request.
- A returned permanent's type line is what it returns as.
