# EDHREC cluster 345 — Copies

Copies that did nothing:
- Silent Hallcreeper: "Whenever this creature deals combat damage to a
  player, choose one that hasn't been chosen —" its counters, a card, or
  "This creature becomes a copy of another target creature you control.";
- For the Common Good: "Create X tokens that are copies of target token you
  control. Then tokens you control gain indestructible until your next
  turn. You gain 1 life for each token you control.";
- Sunfrill Imitator: "Whenever this creature attacks, you may have it
  become a copy of another target Dinosaur you control, except its name is
  Sunfrill Imitator and it has this ability.";
- Irma, Part-Time Mutant: "At the beginning of combat on your turn, Irma
  becomes a copy of up to one other target creature you control, except her
  name is Irma, Part-Time Mutant and she has this ability. Then put a +1/+1
  counter on her."

**Reads.** "Choose one that hasn't been chosen", with no "this turn", spends
each mode for as long as the object stays on the battlefield: the choices
outlive the turn, and a new visit gets fresh ones. A copy may keep its own
name and this ability, aimed at another creature of a creature type the
copier controls. Sunfrill Imitator's "may" is its target: none chosen, no
copy. "Her" and "him" are the source itself, even beside a target the
ability aims. "Tokens you control" and "for each token you control" are
read as the spell applies, so the copies it just made gain indestructible
and count for life.

**Validation.** 14 focused tests, most at three engine seats:
- the reads;
- Silent Hallcreeper's two different modes, the second a turn later;
- For the Common Good's two copies of a Soldier, three indestructible
  tokens and 3 life;
- Sunfrill Imitator as its controller's Colossal Dreadmaw, a 6/6 that
  keeps its name and ability;
- Irma as a Hill Giant with her name and a +1/+1 counter;
- a human declining Sunfrill Imitator's copy.

The browser drive `scripts/drive-keywords-344-348.mjs` adds two flows:
- at the human's beginning of combat, Irma becomes a copy of their Hill
  Giant and gets a +1/+1 counter;
- the human's attacking Sunfrill Imitator becomes a copy of their Colossal
  Dreadmaw.

The full suite passes 15,753 tests plus one expected failure across 902 files.
A fresh four-seat Practice game finishes in 163 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,786 to 2,788 executable
buckets and from 5,504 to 5,506 served rows (Silent Hallcreeper, For the
Common Good); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,286 to 4,290 executable buckets and from
8,652 to 8,656 served rows.

Not yet served: Gogo, Mysterious Mime's copy with its follow-up, Likeness
Looter's graveyard copy with flying, Saheeli, Sublime Artificer's
artifact-to-copy, Nanogene Conversion's mass copy, Cleaver Skaab's copies of
the sacrificed creature and Kambal's copies of opponents' tokens.

This is the second cluster toward 0.73.0. Arbitrary valid Commander deck
support remains in progress.
