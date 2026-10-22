# EDHREC cluster 525 — A shield for a legend

Eiganjo Castle: "{W}, {T}: Prevent the next 2 damage that would be dealt
to target legendary creature this turn."

**Reads.** A prevention shield of that much damage on the legendary
creature (any seat's) the ability targets, from any source, combat or not.
It is used up by the damage it prevents (CR 615.7): 3 damage becomes 1, a
2 is prevented whole, and a 1 leaves 1 of the shield for later; the
simultaneous damage of one combat step shares what is left, so two
blockers' 2 each prevent 2 between them, not 2 apiece. It applies after
the other preventions, is not used by damage that can't be prevented
(Sunspine Lynx), does not follow the creature to a new object, and ends
with the turn. The land's {T}: Add {W} is unchanged. Engine seats can
activate it, aimed at their own most valuable legendary creature, but
their policy never chooses to on its own.

**Validation.** 14 focused tests at every seat:
- the shield read beside the mana ability, which still pays {W};
- an engine seat shields its Isamaru, Hound of Konda: a Lightning Bolt
  deals it 1 and a Shock after it kills it;
- its target policy picks its own Isamaru over Grizzly Bears or an
  opponent's Kenrith, and the Bears is refused as a target;
- the human is offered every seat's legendary creatures, and two Shocks
  spend the shield and then kill Isamaru;
- an opponent's shielded Kenrith blocked by two Grizzly Bears takes 2,
  not 0;
- a Llanowar Elves blocking a shielded Kenrith spends 1 and the Shock
  after it deals 1;
- Sunspine Lynx's "Damage can't be prevented" spends none of it, a
  flickered creature is not shielded, the shield ends with the turn, and
  a target gone before it resolves leaves no shield.

The browser drive `scripts/drive-keywords-519-528.mjs` (scenario
`keywords-519-528`) adds one flow: in response to AI's Lightning Bolt at
the human's Isamaru, the human pays {W}, is refused the Grizzly Bears as
the target and shields Isamaru; the Bolt's 3 damage becomes 1 and Isamaru
lives.

The full suite passes 17,829 tests plus one expected failure across 1,082
files. A fresh four-seat Practice game finishes in 147 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,246 to 9,247
served rows; its 4,572 executable buckets are unchanged.

This is the seventh of ten clusters toward 0.93.0. Arbitrary valid Commander
deck support remains in progress.
