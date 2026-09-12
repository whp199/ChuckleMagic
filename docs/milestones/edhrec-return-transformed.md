# EDHREC cluster 45 — returning transformed

Ojer Taq's death trigger returns the same graveyard object tapped as Temple of
Civilization under its owner's control. The new land has a fresh battlefield
identity and no old counters. It causes landfall, and its front-face token
multiplier stops applying. Exile, milling, and discarding do not trigger the
return; countering the trigger or moving its graveyard object prevents it.
Tokens and single-faced clones cannot return this way.

Temple's white mana ability works independently. Its transformation costs two
mana and white plus tapping, requires sorcery timing and three distinct creatures
that attacked that turn, and uses the stack. The source cannot also tap for mana
to pay its own activation. Repeated attacks by the same creature count once;
creatures entering attacking do not count as declared attackers. Capture and
ordinary Resume retain the pending return, the land face, and the attack history.

The browser sequence also exposed Go for the Throat's target filter treating
"nonartifact creature" as requiring an artifact. Negative type requirements now
remain exclusions at casting and resolution, including an AI's explicitly named
target before mana payment. A target that becomes an artifact or land in response
is illegal when the spell resolves.

Twenty-two Ojer regressions and seven target-filter regressions cover all four
seats, ownership, source identity, counters, copies, payment, timing, capture, and
Practice decisions. Four browser cases verify real removal, capture and ordinary
Resume, the following turn's untap, an actual three-creature attack and paid
transformation, Stifle, and a stolen Ojer's return. All pass.

The fixed audit records 902 executable card buckets and 1,648/1,836 served
ability/access rows, with 149 cards retaining listed gaps. The full suite at this
checkpoint passes 10,338 tests plus one expected failure across 548 files.
The release Practice game found a separate Scute Swarm fallback, fixed in
[its follow-up](pod-scute-swarm.md). See the
[0.15.0 release milestone](planeswalkers-at-the-table-0150.md) for final validation.

Rules follow the [Lost Caverns of Ixalan release notes](https://magic.wizards.com/en/news/feature/the-lost-caverns-of-ixalan-release-notes).
Harnesses: `src/engine/__tests__/edhrec-return-transformed.test.js`,
`src/engine/__tests__/edhrec-nonartifact-targets.test.js`, and
`scripts/drive-return-transformed.mjs`.
