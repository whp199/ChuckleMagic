# 0.94.0 — Dice and Daylight

Ten Commander rules clusters serve rows that did nothing before. From this
release on a cluster is a family of cards that share one mechanism rather than
a single card. The first five families come from the 5,000 most-played cards;
the last five are sentences printed on many cards, measured over every
Commander-legal card.

## 529 — Twenty-sided tables

**Delina, Wild Mage** copies a creature once per roll and asks whether to roll
again. **Ancient Brass Dragon** and **Ancient Bronze Dragon** choose their
targets once the roll is known. **Wand of Wonder** casts up to X of the
opponents' instants and sorceries without paying for them, **Lae'zel's
Acrobatics** flickers its caster's creatures once or twice, **The Deck of Many
Things** takes the hand off its roll, and **Treasure Chest** pays out by its
table. Wyll's Reversal still refuses.

## 530 — Modes bought with a budget

**Great Train Heist**, **Smuggler's Surprise**, **Lively Dirge** and **Final
Showdown** carry out the modes chosen for them one after another, asking as
each happens for the cards to keep, the creature, the card type or the
sacrifice it needs. **Season of Gathering**, **Season of Weaving**, **Season
of the Burrow** and **Season of Loss** are cast with up to five {P} of modes,
a mode as often as the budget buys it. **Tooth and Nail** resolves by the same
steps.

## 531 — Free off the top

Ten triggers find a card and let their controller cast it without paying its
mana cost as the trigger resolves: **Malcolm, Alluring Scoundrel**,
**Sunbird's Invocation**, **The Key to the Vault**, **Descendants' Path**,
**Powerbalance**, **Mind's Dilation**, **Jodah, the Unifier**, **Silent-Blade
Oni**, **Gríma, Saruman's Footman** and **Geode Golem**. The card is revealed
from the top of a library, exiled until a kind of card appears, looked at in
an opponent's hand, just discarded, or the commander in the command zone; what
is not cast goes to the bottom in a random order, back where it was, or stays
exiled. A commander cast for free still pays its tax, and cast triggers that
say "from your hand" or "a legendary spell" now check it.

## 532 — Other players' cards, played from exile

**Grenzo, Havoc Raiser**, **Nashi, Moon Sage's Scion**, **Party Thrasher**,
**Dragonhawk, Fate's Tempest**, **Gonti, Night Minister**, **Mnemonic
Betrayal**, **Tinybones, the Pickpocket**, **Tinybones, Bauble Burglar**,
**Cunning Rhetoric**, **Bloodsoaked Insight** and **Thief of Sanity** exile
cards, most of them an opponent's, and let one player play or cast them for a
while, with mana of any color or type or for life. A card exiled face down is
shown only to the player who may play it.

## 533 — Copies with exceptions

**Lazotep Quarry** and **Abyssal Harvester** make a token copy of a graveyard
card as a 4/4 black Zombie or a Nightmare. **Likeness Looter** and **Court of
Vantress** become a copy that keeps their ability, **Saheeli, Sublime
Artificer** and **Gogo, Mysterious Mime** copy until end of turn,
**Brudiclad, Telchor Engineer** turns every other token into the chosen one,
and **Thousand-Faced Shadow**, **Twilight Diviner** and **Yenna, Redtooth
Regent** make their token copies.

## 534 — Day and night

The game has day and night. Thirty-five daybound cards turn over as it
changes, thirty-two older Werewolves transform at upkeep on the previous
turn's casts, and twelve cards make it day or night or trigger when it
changes — **Duskwatch Recruiter**, **Outland Liberator**, **Tovolar, Dire
Overlord** and **The Celestus** among them. The phase header shows which it
is. Of the family's 79 cards, 71 are executable (30 before).

## 535 — Kept tapped, and who may block

Nine sentences about untapping, attacking and blocking are served on 171
cards. A permanent may stay tapped at its controller's untap step and keeps
what it holds for as long as it does (**Vedalken Shackles**); a creature
attacks only a player who controls an Island (**Dandân**), can't be blocked by
Walls, must be blocked if able, can't attack or block alone (**Toby, Beastie
Befriender**), or blocks only within a power bound (**Sidar Kondo of
Jamuraa**); a spell lures every able blocker (**Roar of Challenge**). Of the
family's 226 cards, 171 are executable (56 before). Blocking an additional
creature (Brave the Sands) is not served yet.

## 536 — Prevented, redirected, regenerated

"Prevent all damage that would be dealt to or by …", "prevent the next N
damage", "the next N damage … is dealt to … instead" and regeneration of the
creature an Aura or Equipment is on are served on 185 cards (**Diamond
Weapon**, **Loyal Unicorn**, **Ring of Xathrid**, **Kiora, the Crashing
Wave**). Of the family's 291 cards, 200 are executable (58 before).

## 537 — What a kick buys

Kicker's remaining forms are served on 86 cards: a kicked spell resolves as
its "If this spell was kicked, … instead" text, a kicked creature enters with
its counters and fires its "if it was kicked" trigger, "Kicker {A} and/or
{B}" records each kicker paid, a kicker is paid with a sacrifice, life or a
land returned to hand, and multikicker counts **Comet Storm**'s targets. Of
the family's 112 cards, 85 are executable (12 before).

## 538 — Seven old keywords

Soulshift, replicate, enlist, champion, phasing, reinforce and rampage work
as their rules say on 96 cards (**Brighthearth Banneret**, **Shattering
Spree**, **Wanderwine Prophets**, **Yavimaya Steelcrusher**). Of the family's
140 cards, 93 are executable (34 before). Haunt, ripple, recover, epic,
provoke and amplify still refuse.

## Every seat

Each mechanic works for the human and the model seats. The practice AI uses
them too, by simple policies: it casts Great Train Heist with one mode, pays a
kick it can afford, shields a creature that is about to die or else its own
life total, and keeps a permanent tapped while it still holds
something. It never reinforces, never activates a shield or a block-binding
ability on its own, and does not cast Comet Storm unprompted.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-529-538.mjs` (scenario
`keywords-529-538`) plays 53 flows through the table. Every cluster's fresh
four-seat Practice game finished with zero stalls or validator refusals.

The full suite passes 18,672 tests plus one expected failure across 1,100
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.93.1 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,863 → 2,890 of 3,000 | 5,654/5,894 → 5,701/5,888 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304 → 305 of 310 | 560 → 562 of 583 |

Of the 36 buckets this batch made executable in the top 5,000, 27 rank inside
the top 3,000; the top 5,000 goes from 4,574 to 4,610 executable buckets and
from 9,250 to 9,315 served rows.

Over every Commander-legal card (32,642), executable cards go from 21,630 to
22,103 and served rows from 40,908 of 58,684 to 41,882 of 58,638; 699 cards
gained a served row or became executable. Four cards past rank 8,000 lose a
row that was served on a wrong reading and is now refused: Essence Reliquary
(its bounce ignored the attached Auras) and Polliwallop, Punishing Punch and
Thing Swing (their doubled bite was read as damage from the spell).

## Remaining scope

Not yet served, among others:
- Wyll's Reversal's retargeting and copy;
- blocking an additional creature (Brave the Sands) and Unnatural Moonrise;
- haunt, ripple, recover, epic, provoke and amplify;
- Mystic Confluence's repeated modes, with a tax paid by another player;
- Massacre Girl's chain of -1/-1 for every death this turn.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 539–548.
