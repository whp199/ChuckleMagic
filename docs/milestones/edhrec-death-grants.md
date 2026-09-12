# EDHREC cluster 32 — temporary death-return grants

Malakir Rebirth's front face now resolves its complete effect. It requires a
legal creature target and pays black mana when cast; the caster loses two life
only when the spell resolves. The creature gains its own death trigger until
cleanup. That trigger belongs to the creature's controller at death and returns
the same card from its owner's graveyard, tapped, under its owner's control.

The new permanent has no remaining grant. Exile, bounce, a later graveyard
visit, an illegal spell target, and countered spells or triggers do not produce
an incorrect return or life loss. Multiple grants and trigger doublers produce
independent stack items. Ability-loss timestamps, simultaneous deaths, cleanup,
mirrors and captures retain their existing shared behavior.

Validation: 16 focused tests and three real browser scenarios. The browser
casts and pays Malakir Rebirth, saves both its live grant and pending trigger,
uses Bolt in response to invalidate its target, and grants the effect to an
opposing creature. All three browser logs have no unresolved-effect fallbacks.
Full-suite checkpoint: 9,886 passing tests plus one expected failure across
529 files; lint/build pass with standing warnings.

The current front-face audit reads 890 executable card buckets and
1,568/1,764 served effect rows, with 158 cards retaining listed gaps. This does
not yet credit full double-faced-card support: Malakir Mire cannot yet be
chosen as a land play. Modal land faces and a coverage audit of back faces are
the next cluster. General transformation is also still a known gap.

[Zendikar Rising release notes](https://magic.wizards.com/en/news/feature/zendikar-rising-release-notes-2020-09-10)
confirm the no-life-loss result for an illegal target and the single return
across the creature's change of object.

Harnesses: `src/engine/__tests__/edhrec-death-grants.test.js` and
`scripts/drive-death-grants.mjs`; audit output: `tmp/edhrec-death-grants.json`
and `.md`.
