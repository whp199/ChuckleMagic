# EDHREC cluster 112 — Breach and Tempt

Two spells the gaps list carried as their own mechanisms: the per-player
graveyard take and the tempting offer.

**Breach the Multiverse** (rank 706): "Each player mills ten cards. For each
player, choose a creature or planeswalker card in that player's graveyard.
Put those cards onto the battlefield under your control. Then each creature
you control becomes a Phyrexian in addition to its other types." The
mill-then-reanimate rung Extract from Darkness already had, per player: after
the mill the caster takes one card from EACH graveyard that holds a creature
or planeswalker card. The human is asked one graveyard at a time, in turn
order from the active seat, each question a one-card choice over that
graveyard's candidates (a graveyard with none is skipped; a pick outside the
offer leaves the question standing; every question is capture-eligible); an
engine seat takes the biggest mana value from each. The picks enter under the
caster's control, and then every creature the caster controls — the ones
just taken included — gets the type for good: `ADD_PERMANENT_TYPES` writes
the stamp the effective type line already reads and a zone change already
clears (`permanentAddedTypes`, the field the Warlock entry rider uses), so a
Phyrexian bear that is bounced comes back a bear. The table shows the granted
type on the card.

A table fix this walk found: the card-choice modal was never remounted
between two questions of the same kind, so its picks from the first
graveyard stood when the second opened and the second answer was refused as
"not offered". The modal is now keyed by the question's candidates.

**Tempt with Discovery** (rank 868): "Tempting offer — Search your library
for a land card and put it onto the battlefield. Each opponent may search
their library for a land card and put it onto the battlefield. For each
opponent who searches a library this way, search your library for a land
card and put it onto the battlefield. Then each player who searched a
library this way shuffles." A rung of its own (`engine/temptingOffer.js`)
built from the search rung's machinery: a seat the engine answers for
searches by policy (`SEARCH_LIBRARY_POLICY`, the same picks it makes
inline), a human searches through the table's library-search request. An
engine opponent accepts when it has a land to take and is not ahead of the
caster on lands — a land each is a fair trade for the seat behind and a gift
to the caster from the seat ahead. A human caster's searches — the offer and
one per accepting opponent — are one request for that many lands, opened
after the engine opponents have answered and searched (the printed order has
the caster's first land land before they decide; the policy answers the same
either way). A human opponent's may is an optional search of their own
library: taking a land — or searching and finding none — hands the caster
one more land through an after-search atom that rides the request and is
dropped when the search is declined.

Ten tests: Breach's compile (the per-player shape with the type addition), an
engine caster milling every library and taking the biggest card from each
graveyard with its creatures made Phyrexian, the human's graveyard-by-
graveyard walk with the skipped graveyard, the refused pick and the capture
check, a table with nothing to take, and the type addition itself (once, to
creatures only, never to a creature already of that type, ended by a zone
change); Tempt's compile, the engine opponent's answer, an engine caster
among engine opponents, a human opponent's search and decline, and a human
caster's single request for three lands.

Driven in the browser through the real controls
(`scripts/drive-breach-and-tempt.mjs`, `scenarios/breach-and-tempt.json`):
the human casts Breach, every library loses ten, the human is asked for
their own graveyard, then AI's, AI2's landless graveyard is skipped, then
AI3's; the picks land under the human's control with the Phyrexian badge
showing. Then Tempt: two engine opponents accept and have searched before
the human's library opens for three lands, one declines.

The fixed audit after cluster 112: 971 executable buckets, 1,768/1,829
served rows, 44 gap cards (969 / 1,766 / 46 after cluster 111); the seven
presets are unchanged and the supplied corpus gains Breach the Multiverse
(289/310 cards, 520/586 rows), with no regressions.

Harness: `src/engine/__tests__/edhrec-breach-and-tempt.test.js`.
