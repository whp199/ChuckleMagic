# EDHREC cluster 486 — A colour of your choice for every creature

Two spells that give their caster's creatures protection from a colour
chosen as they resolve:
- Akroma's Blessing: "Choose a color. Creatures you control gain protection
  from the chosen color until end of turn.";
- Brave the Elements: "Choose a color. White creatures you control gain
  protection from the chosen color until end of turn.".

**Choice.** The chosen-colour protection of Mother of Runes and Sejiri
Shelter now reaches every creature its caster controls, or every white one,
as the spell resolves. The human chooses the colour; an engine seat chooses
the colour of what is aimed at its creatures, else the colour most present
among its opponents' creatures. With its cycling, every line of Akroma's
Blessing is served.

**Validation.** 8 focused tests at three engine seats:
- both spells read whole, the white filter on Brave the Elements;
- Akroma's Blessing gives Savannah Lions and Grizzly Bears protection from
  red, the colour of the opposing Shivan Dragon;
- Brave the Elements protects only Savannah Lions;
- the human is asked the colour, red first.

The browser drive `scripts/drive-keywords-479-488.mjs` (scenario
`keywords-479-488`) adds one flow: the human casts Brave the Elements and
chooses red; only Savannah Lions gains protection from it.

The full suite passes 17,454 tests plus one expected failure across 1,043
files. A fresh four-seat Practice game finishes in 152 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,543 to 4,544
executable buckets and from 9,200 to 9,201 served rows.

This is the eighth of ten clusters toward 0.89.0. Arbitrary valid Commander
deck support remains in progress.
