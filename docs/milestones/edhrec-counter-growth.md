# EDHREC counter growth

Mossborn Hydra and Bristly Bill double the counters present when their abilities
resolve. Doubling adds counters through replacement effects, so Branching
Evolution changes the added amount. The Hydra's landfall uses the stack and
allows responses. Bill reaches current creatures its controller controls,
excluding phased permanents and creatures changed into other card types.

Incubation Druid and Evolution Witness now support Adapt. Activation remains
legal with counters already present; resolution adds counters only when the
same permanent has no +1/+1 counters. The Druid's mana production stays in the
immediate tap flow and becomes three mana after Adapt.

Played interaction tests found that Evolution Witness's existing return effect
had no counter-placement event to trigger it. Counter placement now triggers
that ability once per instruction, including entry counters and proliferate.
Proliferate uses ordinary counter replacements and preserves Saga chapter
observation without double-emitting chapters.

Validation: 19 new behavioral tests, 93 focused tests, and real browser controls
for all four cards. The Witness's target choice survives capture and restore.
The full suite has 9,418 passing tests and one expected failure; lint/build pass
with standing warnings. The fixed top-1000 report has 1,515/1,764 served effect
rows, with 206 cards still carrying gaps. Version remains 0.14.0.

Rules reference: [Ravnica Allegiance release notes](https://magic.wizards.com/en/news/feature/ravnica-allegiance-release-notes-2019-01-16)
describe Adapt's activation and resolution checks; [Bloomburrow release notes](https://magic.wizards.com/en/news/feature/bloomburrow-release-notes)
describe doubling as placing additional counters.
