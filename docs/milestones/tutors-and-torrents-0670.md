# 0.67.0 — Tutors and Torrents

Five Commander rules clusters serve rows that did nothing before. Three
defects surfaced while building them, each fixed with its cluster:
- an edict's riders (Vraska's Fall's poison counter) were dropped when a
  human answered it alone;
- Kambal, Profiteering Mayor's token triggers fired whichever side's
  tokens entered, and the token batch also stacked two entry triggers
  nothing could resolve;
- an attack trigger naming the attacker's power ("with power 2 or less")
  never fired.

## 314 — Tutors

A land find may have a destination of its own (**Archdruid's Charm**: a
land onto the battlefield tapped, anything else into the hand), the fixed
top 1,000's last but one card with unserved rows. Cultivate's split under
other names (**Flare of Cultivation**, **Claim Territory**, **Navigation
Orb**'s Gates), a search that replaces another when its condition holds
(**Demonic Counsel**'s delirium), mana value caps counted as the search
resolves (**Beseech the Queen**'s lands, **Grim Servant**'s devotion), finds
with different names (**Shared Summons**), Eldrazi and snow filters (**From
Beyond**, **Into the North**), and **Lagomos, Hand of Hatred**'s five
deaths.

## 315 — Other libraries

A search may name another player's library: **Bribery** and **Inevitable
Betrayal** put the opponent's creature onto the battlefield under their
caster's control. **Praetor's Grasp** and **Hoarding Broodlord** exile their
find face down — seen only by its searcher, who may play it for as long as
it stays exiled, and never named in the log. **Fertilid** and **Varragoth,
Bloodsky Sire**'s boast make the target player the searcher.

## 316 — Search hosers

Every search path asks one question — which cards its searcher may find:
the top four under an opponent's **Aven Mindcensor**, none under an
opponent's **Ashiok, Dream Render** for a player's own spell or ability.
The search window shows only those cards, and the whole library is still
shuffled. **Ob Nixilis, Unshackled** takes a creature and 10 life from an
opponent who searches.

## 317 — Modes

Modal cards whose last mode was unread: **Final Act**'s "Each opponent
loses all counters", **Will of the Mardu**'s counts off a target player and
its own board, **Astarion, the Decadent**'s turn ledgers (Feed aims at the
opponent who lost the most), **Retreat to Coralhelm**'s tap or untap,
**Glorious Sunrise**'s granted mana ability and conditional draw, and
**Amazing Acrobatics**' one or two taps.

## 318 — Counted damage and drains

One X for two atoms (**Sanctum of Stone Fangs**, **Eriette of the Charmed
Apple**, **Tezzeret, Master of the Bridge**), the spells cast this turn
(**Volcanic Torrent**'s sweep of the opponents' creatures and
planeswalkers), modified creatures counted after a counter lands
(**Thundering Raiju**), damage to "the player or planeswalker that creature
is attacking" (**Raid Bombardment**), and **Kambal**'s drain for its
controller's tokens.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 21 tests for tutors;
- 18 for other libraries;
- 15 for search hosers;
- 20 for modes;
- 20 for counted damage and drains.

The browser driver `scripts/drive-keywords-314-318.mjs` (scenario
`keywords-314-318`) plays ten flows through the table:
- Archdruid's Charm's Forest entering tapped;
- Flare of Cultivation's Forest onto the battlefield and Plains into the
  hand;
- Bribery taking the AI's Shivan Dragon;
- Praetor's Grasp exiling the AI's Lightning Bolt face down, then cast at
  the AI;
- under the AI's Aven Mindcensor, Diabolic Tutor offered only the top four
  cards;
- the AI's Ob Nixilis taking the human's Grizzly Bears and 10 life after a
  fetch;
- Retreat to Coralhelm's landfall tapping the AI's Grizzly Bears;
- Will of the Mardu's Warriors for the AI's two creatures;
- Volcanic Torrent after Lightning Bolt killing the AI's Grizzly Bears;
- Kambal draining each opponent for Raise the Alarm's Soldiers.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 15,169 tests plus one expected failure across 875 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.66.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 993 → 994 of 1,000 | 1,819 → 1,820 of 1,822 |
| Top 3,000 | 2,752 → 2,764 of 3,000 | 5,432/5,907 → 5,447/5,906 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 299 → 300 of 310 | 551 → 553 of 584 |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,169 to 4,197
executable buckets and from 8,430 to 8,468 served rows.

## Remaining scope

Not yet served, among others:
- Opposition Agent's control of an opponent's search, the last card of the
  fixed top 1,000 with unserved rows;
- graveyard targets inside a modal spell (Naya Charm, Bow of Nylea) and the
  repeated counter-unless-pay modes of Mystic Confluence;
- "Whenever a land enters" for any player's land (Zo-Zu the Punisher) and
  the batch of "one or more artifacts … enter" (Ingenious Artillerist);
- searches behind a payment (Formidable Speaker, Sanctum of Ugin) and
  Scapeshift's lands for lands.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 319–323.
