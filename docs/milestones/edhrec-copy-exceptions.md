# Nonlegendary token copies

Helm of the Host recognizes both its current Oracle wording and its older
conditional wording. Its beginning-of-combat ability uses the stack, copies the
current equipped creature or the appropriate departure information, and gives
every resulting token lasting haste. That haste survives cleanup but is not a
copiable characteristic. The nonlegendary exception is copiable.

Irenicus’s Vile Duplication creates a flying, nonlegendary copy of a creature its
caster controls, including a creature that was already nonlegendary. Its flying
is part of the copy effect. Human and AI casts reject an opposing target before
payment; removal, control changes and countering are checked normally.

The shared copy/token entry path preserves token doubling, source controller,
printed characteristics, and captures. The human spell-target handler now reads
both forms of the ownership restriction used by compiled and registry effects.

Validation: 16 behavioral tests and four browser scenarios pass. Real controls
cover paid cast/equip, saved triggers and spells, immediate attacks, rejecting
an opposing target, a lethal Bolt response and cross-controller Equipment.
The full suite passes 9,826 tests plus one expected failure across 526 files;
lint has zero errors and two standing warnings, and production build passes.
The fixed top-1000 audit is 888 executable card buckets and 1,564/1,764 served
ability rows; 162 cards retain reported gaps. Continue behavioral audits of
previous classifier credits. Release remains 0.14.0.

Rules references: [Dominaria release notes](https://magic.wizards.com/en/news/feature/dominaria-release-notes)
and [Commander Legends: Battle for Baldur’s Gate release notes](https://media.wizards.com/2022/downloads/CLB_Release_Notes/EN_MTGCLB_ReleaseNotes_04282022.pdf).
