# EDHREC cluster 47 — poison and proliferate

Etali, Primal Sickness now gives poison equal to its combat damage when its
separate trigger resolves. Its damage still causes life loss; Stifle stops only
the poison trigger. Player counters persist across turns, seat views, captures
and ordinary Resume. Ten poison counters cause a state-based loss, including
simultaneous losses and removing a seat from a four-player pod. Full nameplates
and collapsed opponent lanes show poison, and the result screen names it.

Proliferate offers players alongside permanents and increases every existing
counter kind on each selection. It neither targets nor offers phased-out
permanents. Practice avoids its own poison and grows opponents' poison. Human
choices pause the remaining instructions of a spell; consecutive proliferations
ask separately. Pending choices survive capture and ordinary Resume, and losses
wait until the spell has finished resolving.

Twenty-two focused tests cover all seats, prevention, source removal, countering,
life locks, simultaneous losses, persistence, seat views, choice validation and
instruction sequencing. Four browser cases exercise paid transformation, actual
combat, Stifle, paid Karn's Bastion activation, player/permanent selection,
collapsed-lane display, capture, ordinary Resume and the duel result screen.
The full suite passes 10,388 tests plus one expected failure across 551 files.
Lint and build pass with existing warnings. All five precons retain zero
classified gaps across 353 unique cards.

The fixed top-1,000 audit advances from 1,649 to 1,650 served rows out of 1,836.
Etali is now 6/6, leaving 148 cards with gaps; executable card buckets remain
902/1,000. Presets and the merged supplied-deck corpus have no regressions.

A fresh four-seat Practice pod finishes in 136 seconds with zero stalls or
validator refusals. All game/chat audit criteria pass, and its full 2,131-line
log contains no unresolved-effect fallbacks.

Player-counter replacement effects and unrelated energy/experience generators
remain outside this cluster. Infect and wither are next: their existing keyword
credit needs a behavioral audit of both combat and noncombat damage.

Rules references: [March of the Machine release notes](https://magic.wizards.com/en/news/feature/march-of-the-machine-release-notes)
and [Phyrexia: All Will Be One release notes](https://magic.wizards.com/en/news/feature/phyrexia-all-will-be-one-release-notes).
Harnesses: `src/engine/__tests__/edhrec-poison.test.js` and `scripts/drive-poison.mjs`.
