# EDHREC cluster 332 — Copies

Copies that did nothing:
- Skyclave Relic: "When this artifact enters, if it was kicked, create two
  tapped tokens that are copies of this artifact.";
- Nullpriest of Oblivion: "When this creature enters, if it was kicked,
  return target creature card from your graveyard to the battlefield.";
- Sarkhan, Soul Aflame: "Whenever a Dragon you control enters, you may
  have Sarkhan become a copy of it until end of turn, except its name is
  Sarkhan, Soul Aflame and it's legendary in addition to its other types.";
- Machine God's Effigy: a copy of a creature, "except it's an artifact and
  it has "{T}: Add {U}."" (it's not a creature);
- Flesh Duplicate: a copy of a creature, "except it has vanishing 3 if that
  creature doesn't have vanishing";
- Estrid's Invocation: a copy of an enchantment with "At the beginning of
  your upkeep, you may exile this enchantment. If you do, return it to the
  battlefield under its owner's control."

**Reads.** "If it was kicked" on a permanent's own entry trigger is an
intervening if: the kick its cast stamped on it. A copy of the source may
enter tapped. A copy until end of turn may keep the copier's name and be
legendary. A clone's rider may make the copy an artifact only, give it a
quoted mana ability, or give it vanishing with its time counters; the
reminder text after a rider and a following line are no part of it.

**Validation.** 20 focused tests, most at three engine seats:
- the reads;
- a kicked Skyclave Relic's two tapped copies, and none unkicked;
- a kicked Nullpriest of Oblivion returning a Hill Giant, and an unkicked
  one returning nothing;
- Sarkhan as a legendary 5/5 flying Dragon still named Sarkhan;
- Machine God's Effigy as an Artifact Hill Giant that taps for {U};
- Flesh Duplicate's vanishing 3 and three time counters on a Hill Giant
  copy;
- Estrid's Invocation's copy of Phyrexian Arena keeping its upkeep flicker;
- a human asked whether Sarkhan becomes the copy.

The browser drive `scripts/drive-keywords-329-333.mjs` adds two flows:
- the human's Flesh Duplicate copies the AI's Hill Giant with vanishing 3;
- the human's Machine God's Effigy copies the AI's Hill Giant as an
  artifact that taps for {U}.

The full suite passes 15,509 tests plus one expected failure across 889 files.
A fresh four-seat Practice game finishes in 125 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,777 to 2,779 executable
buckets and from 5,477 to 5,482 served rows (Skyclave Relic, Sarkhan, Soul
Aflame, Machine God's Effigy, Flesh Duplicate and Estrid's Invocation); the
fixed top 1,000, the presets and the supplied corpus are unchanged. The top
5,000 goes from 4,247 to 4,250 executable buckets and from 8,572 to 8,578
served rows.

Not yet served: Sakashima the Impostor's quoted delayed bounce, Echoing
Deeps' copy of a land card in a graveyard, Gogo's attack after its copy,
Saheeli's two-target copy and the token copies with their own riders
(Kambal, For the Common Good, Lazotep Quarry).

This is the fourth cluster toward 0.70.0. Arbitrary valid Commander deck
support remains in progress.
