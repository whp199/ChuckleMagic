# 0.25.0 — Mirrors and Mists

The desktop app now updates itself, and the Commander work moves past the
fixed top 1,000: the live top 3,000 was surveyed clause by clause and its two
largest shared families are served — token copies and damage prevention.

## Updates, in the app ([the update checker](update-checker.md))

- The desktop app looks for a newer release when it starts (turn that off
  under **Appearance & profile → Updates**) and whenever you click the version
  number on the home screen.
- Nothing downloads until you choose **Download and install**. The Windows
  installer and the AppImage then update themselves with **Restart to update**,
  or the next time you quit; an AppImage is replaced in its own folder under
  the new version's name. The `.deb` is told a new version exists and opens
  the download page, since installing a system package needs administrator
  rights.
- 0.25.0 itself has to be installed by hand once; the releases after it arrive
  through the app.

## The token-copy vocabulary ([cluster 117](edhrec-token-copies.md))

- "Create a token that's a copy of target …" reads counts, "another",
  "nonlegendary", "artifact or creature" and "nonland permanent", and its
  "except" riders: haste, not legendary, an added type, a quoted ability, a
  new size and colour. Kiki-Jiki, Molten Duplication, Quantum Misalignment,
  Electroduplicate, Orthion, Jaxis, The Jolly Balloon Man, Miirym, Extravagant
  Replication and Three Steps Ahead now copy, with their haste and their
  end-step sacrifices.
- Clones learn "any nonland permanent" (Clever Impersonator), added types of
  several words (Glasspool Mimic) and a quoted ability (Phantasmal Image).

## The prevention family ([cluster 118](edhrec-prevention.md))

- Static prevention: Iroas, Dolmen Gate, Glacial Chasm, Crystal Barricade and
  Fog Bank; and the lines that stop prevention — Frenzied Baloth, Questing
  Beast, Sunspine Lynx.
- This-turn prevention: Obscuring Haze (damage from your opponents'
  creatures), Arachnogenesis and Galadhrim Ambush (their tokens, then combat
  damage from every non-Spider or non-Elf creature), Riot Control and Selfless
  Squire (damage to you).

## Also

- 0.24.1's play-report fixes are included ([Paid in Full](paid-in-full-0241.md)).
- The coverage report surveys past the fixed top 1,000 (`--top` up to 5,000)
  and writes every unserved clause in full (`--dead-rows`).

## Validation

11,571 passing tests plus one expected failure across 639 files; lint and the
vite build pass with the standing warnings. The fixed top-1,000 audit, the
seven presets and the supplied corpus are unchanged with no regressions (973
executable buckets, 1,772/1,825 served rows, 41 gap cards; corpus 289/310,
521/586). The live top 3,000 reads 2,226/3,000 cards and 4,381/5,971 rows,
up from 2,202 and 4,352. Every new choice was driven in the dev browser
through the real controls; fresh four-seat Practice pods passed with zero
stalls or validator refusals; the updater was run on a packaged AppImage
against the real release feed and against a local feed with a newer version,
which it downloaded and swapped in place.
