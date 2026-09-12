# EDHREC cluster 37 — color-restricted interaction

Red Elemental Blast and Pyroblast now have complete executable modes. Red
Elemental Blast requires a blue target when cast and when resolving. Pyroblast
can target any spell or permanent, then checks the target’s color when it
resolves. A legal nonblue target leaves the original spell or permanent intact.
The same parser serves the corresponding white, black, red and green wordings.

The shared permanent target filter now enforces color restrictions. Auras that
set a permanent’s color supply that derived color to these checks; printed
mana costs do not override a color-setting effect. Counter filters exclude
abilities and recheck the spell’s current colors. Unknown conditional riders
remain unsupported rather than applying unrestricted destruction.

Validation: 20 focused regressions cover paid casting at all four seats,
mode-specific targeting, nonblue targets, changed colors, transformation Auras,
hexproof, indestructible, returning objects, and saved mode/target state.
Four browser cases verify real payments, illegal-target rejection, both modes,
state capture and a legal nonblue Pyroblast that still triggers Talrand.
Full suite: 10,044 passing tests plus one expected failure across 535 files;
lint/build pass with standing warnings. Focused browser logs are clean.

The fixed audit is 892 executable card buckets and 1,630/1,836 served
ability/access rows, with 156 cards retaining listed gaps. The latest complete
Practice game exposed a Decree of Savagery fallback, which remains a required
follow-up. Release stays at 0.14.0 pending remaining corpus completion.

Harnesses: `src/engine/__tests__/edhrec-color-interaction.test.js` and
`scripts/drive-color-interaction.mjs`. Audit: `tmp/edhrec-color-interaction.json`
and `.md`.
