# EDHREC cluster 33 — modal land faces

All 21 modal land backs in the fixed top-1000 corpus can now be played by the
human, model opponents and Practice opponents. Pathways offer either land face.
The selected face supplies the battlefield name, mana production, entry text,
color and zero mana value. The physical card retains its ownership and identity.

Land plays require the acting player's main-phase priority, an empty stack and
an available land drop. Graveyard, library-top and exile play permissions also
apply to eligible land faces. The hand shows an explicit back-land action;
land-only permissions do not offer the front spell. Opponent prompts describe
the faces and the `faceIndex` action field.

Life-payment lands use their printed amount, including three life. Unaffordable
payments are disabled and rechecked at settlement. A paid choice cannot charge
twice. The choice and selected face survive capture/reload. Other-zone moves
restore the front face, including bulk bounce. An instant-front land remains in
exile when a blink tries to return it; a Pathway returns front up. A restored
spell front can be cast normally. Older cached face records are refreshed when
needed, while a failed refresh preserves usable cached information.

Validation: 39 focused engine tests, seven face-metadata tests, and four browser
scenarios using the actual hand and choice controls. Browser checks cover both
Pathway mana colors, three-life payment and capture, insufficient life, land-drop
limits, and actual Crucible/Oracle graveyard and library permissions. Full suite:
9,926 passing tests plus one expected failure across 530 files. Lint/build pass
with standing warnings. Browser logs contain no unresolved-effect fallbacks.

The coverage adapter now uses the front face's actual type and measures every
back face, including whether the game can reach it. All 26 two-face cards were
checked: 21 land backs have access; five other backs remain explicitly blocked.
The revised denominator is 1,836 ability/access rows, of which 1,626 are served.
There are 890 executable card buckets and 159 cards with listed gaps. These
figures do not certify complete card behavior; transformation, split halves,
back-face spells and other reported mechanisms still need work.

[Zendikar Rising release notes](https://magic.wizards.com/en/news/feature/zendikar-rising-release-notes-2020-09-10)
describe face-specific play permissions, front-face restoration, and the
instant-front blink result.

Harnesses: `src/engine/__tests__/edhrec-modal-lands.test.js`,
`src/services/__tests__/scryfall-card-names.test.js`, and
`scripts/drive-modal-lands.mjs`. Audit: `tmp/edhrec-modal-lands.json` and `.md`.
The next behavioral audit covers bounce-land return triggers, which currently
use an immediate entry shortcut rather than the stack.
